"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { rupeesToPaise, paiseToRupees } from "@/lib/utils";
import type { OccupancyStatus, PaymentMethod, PaymentStatus } from "@prisma/client";

/**
 * Generate monthly bills for all active flats for a given billing period (e.g., "2026-10")
 */
export async function generateMonthlyBills(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const billingPeriod = formData.get("billingPeriod") as string; // Format: "YYYY-MM"
  const dueDateStr = formData.get("dueDate") as string; // Format: "YYYY-MM-DD"

  if (!billingPeriod || !/^\d{4}-\d{2}$/.test(billingPeriod)) {
    return { error: "Invalid billing period format. Expected YYYY-MM." };
  }

  // Fetch configured billing due day (default: 10th of each month)
  const dueDaySetting = await prisma.societySetting.findUnique({
    where: { key: "billing_due_day" },
  });
  const dueDay = parseInt(dueDaySetting?.value || "10", 10);
  const [periodYear, periodMonth] = billingPeriod.split("-").map(Number);
  const defaultDueDate = new Date(periodYear, periodMonth - 1, dueDay, 23, 59, 59);
  const dueDate = dueDateStr ? new Date(dueDateStr) : defaultDueDate;

  try {
    // 1. Get active maintenance rates from database
    const activeRates = await prisma.maintenanceRate.findMany({
      where: { isActive: true },
    });

    const ownerRate = activeRates.find((r) => r.occupancyType === "OWNER_OCCUPIED")?.rateInPaise || 300000;
    const rentedRate = activeRates.find((r) => r.occupancyType === "RENTED")?.rateInPaise || 330000;

    // Check vacant policy
    const vacantSetting = await prisma.societySetting.findUnique({
      where: { key: "VACANT_FLAT_BILLING_RATE" },
    });
    const vacantPolicy = vacantSetting?.value || "OWNER_RATE";
    const vacantRate = vacantPolicy === "RENTED_RATE" ? rentedRate : ownerRate;

    // 2. Fetch all 192 flats
    const flats = await prisma.flat.findMany({
      include: { block: true },
      orderBy: [{ block: { name: "asc" } }, { flatNumber: "asc" }],
    });

    // 3. Check for existing bills in this billing period
    const existingBills = await prisma.maintenanceBill.findMany({
      where: { billingPeriod },
      select: { flatId: true },
    });
    const existingFlatIds = new Set(existingBills.map((b) => b.flatId));

    let createdCount = 0;
    let skippedCount = 0;

    for (const flat of flats) {
      if (existingFlatIds.has(flat.id)) {
        skippedCount++;
        continue;
      }

      // Determine rate by occupancy status from database
      let baseAmount = ownerRate;
      if (flat.occupancyStatus === "RENTED") {
        baseAmount = rentedRate;
      } else if (flat.occupancyStatus === "VACANT") {
        baseAmount = vacantRate;
      }

      // Calculate carry-forward arrears from previous unpaid/partial bills
      const previousUnpaid = await prisma.maintenanceBill.findMany({
        where: {
          flatId: flat.id,
          billingPeriod: { lt: billingPeriod },
          paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] },
        },
      });

      const carryForwardArrears = previousUnpaid.reduce((sum, b) => sum + (b.totalDue - b.totalPaid), 0);
      const totalDue = baseAmount + carryForwardArrears;

      // Generate bill number: BILL-YYYYMM-FLATCODE
      const billNumber = `BILL-${billingPeriod.replace("-", "")}-${flat.flatCode}`;

      await prisma.maintenanceBill.create({
        data: {
          billNumber,
          flatId: flat.id,
          billingPeriod,
          occupancyStatus: flat.occupancyStatus,
          rateApplied: baseAmount,
          openingBalance: carryForwardArrears,
          currentCharge: baseAmount,
          adjustments: 0,
          totalDue,
          totalPaid: 0,
          closingBalance: totalDue,
          dueDate,
          paymentStatus: "UNPAID",
          generatedBy: session.user.id,
          notes: `Monthly maintenance bill for ${billingPeriod}`,
        },
      });

      createdCount++;
    }

    // Log audit trail
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "BILL_GENERATE",
        entityType: "MaintenanceBill",
        newValue: JSON.stringify({
          billingPeriod,
          createdCount,
          skippedCount,
          totalFlats: flats.length,
        }),
      },
    });

    revalidatePath("/dashboard/maintenance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Generated ${createdCount} bills for ${billingPeriod}. ${skippedCount} flats were already billed.`,
      createdCount,
      skippedCount,
    };
  } catch (error: any) {
    console.error("Error generating monthly bills:", error);
    return { error: error.message || "Failed to generate monthly bills." };
  }
}

/**
 * Fetch detailed prefill data for recording payment on a flat
 */
export async function getFlatPaymentPrefill(flatId: string, billingMonth?: string) {
  const session = await auth();
  if (!session) return { error: "Authentication required." };

  try {
    const flat = await prisma.flat.findUnique({
      where: { id: flatId },
      include: { block: true },
    });
    if (!flat) return { error: "Flat not found." };

    // Get active rate for this flat
    const activeRate = await prisma.maintenanceRate.findFirst({
      where: { occupancyType: flat.occupancyStatus, isActive: true },
    });
    const monthlyRatePaise = activeRate?.rateInPaise || (flat.occupancyStatus === "RENTED" ? 330000 : 300000);

    // Fetch all bills for this flat
    const bills = await prisma.maintenanceBill.findMany({
      where: { flatId },
      include: { penalties: true },
      orderBy: { billingPeriod: "asc" },
    });

    // Unpaid or partially paid bills
    const pendingBills = bills.filter((b) => b.paymentStatus !== "PAID");
    const totalOutstandingPaise = bills.reduce((acc, b) => acc + (b.totalDue - b.totalPaid), 0);

    // Selected month's bill
    const targetMonth = billingMonth || (bills.length > 0 ? bills[bills.length - 1].billingPeriod : "");
    const currentMonthBill = bills.find((b) => b.billingPeriod === targetMonth);

    // Payment history
    const payments = await prisma.payment.findMany({
      where: { flatId },
      include: { allocations: { include: { bill: true } } },
      orderBy: { paymentDate: "desc" },
      take: 10,
    });

    return {
      success: true,
      flat: {
        id: flat.id,
        flatCode: flat.flatCode,
        blockName: flat.block.name,
        floor: flat.floor,
        flatNumber: flat.flatNumber,
        occupancyStatus: flat.occupancyStatus,
        ownerName: flat.ownerName,
        ownerPhone: flat.ownerPhone,
        tenantName: flat.tenantName,
        tenantPhone: flat.tenantPhone,
      },
      monthlyRatePaise,
      totalOutstandingPaise,
      currentMonthBill: currentMonthBill ? {
        id: currentMonthBill.id,
        billingPeriod: currentMonthBill.billingPeriod,
        totalDue: currentMonthBill.totalDue,
        totalPaid: currentMonthBill.totalPaid,
        closingBalance: currentMonthBill.closingBalance,
        status: currentMonthBill.paymentStatus,
        dueDate: currentMonthBill.dueDate,
        principalDue: Math.max(0, currentMonthBill.closingBalance - (currentMonthBill.penalties || []).filter(p => p.status === "OUTSTANDING").reduce((sum, p) => sum + p.amountPaise, 0)),
        penaltyDue: (currentMonthBill.penalties || []).filter(p => p.status === "OUTSTANDING").reduce((sum, p) => sum + p.amountPaise, 0),
        penalties: currentMonthBill.penalties || [],
      } : null,
      pendingBills: pendingBills.map((b) => {
        const penaltyDue = (b.penalties || []).filter(p => p.status === "OUTSTANDING").reduce((sum, p) => sum + p.amountPaise, 0);
        const remainingPaise = b.totalDue - b.totalPaid;
        const principalDue = Math.max(0, remainingPaise - penaltyDue);

        return {
          id: b.id,
          billingPeriod: b.billingPeriod,
          totalDue: b.totalDue,
          totalPaid: b.totalPaid,
          remainingPaise,
          principalDue,
          penaltyDue,
          penalties: b.penalties || [],
          status: b.paymentStatus,
          dueDate: b.dueDate,
        };
      }),
      recentPayments: payments.map((p) => ({
        id: p.id,
        receiptNumber: p.receiptNumber,
        amount: p.amount,
        paymentDate: p.paymentDate,
        paymentMethod: p.paymentMethod,
        transactionRef: p.transactionRef,
      })),
    };
  } catch (error: any) {
    return { error: error.message || "Failed to load flat details." };
  }
}

/**
 * Record a payment with multi-month allocation, partial payments, and transaction safety
 */
export async function recordMaintenancePayment(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const flatId = formData.get("flatId") as string;
  const amountRupees = parseFloat(formData.get("amount") as string);
  const paymentMethod = (formData.get("paymentMethod") as PaymentMethod) || "UPI";
  const transactionRef = (formData.get("transactionRef") as string) || null;
  const paymentDateStr = formData.get("paymentDate") as string;
  const remarks = (formData.get("remarks") as string) || null;
  const selectedBillIdsJson = formData.get("billIds") as string; // Optional specific bills to pay

  if (!flatId || isNaN(amountRupees) || amountRupees <= 0) {
    return { error: "Please enter a valid flat and positive payment amount." };
  }

  const paymentAmountPaise = rupeesToPaise(amountRupees);
  const paymentDate = paymentDateStr ? new Date(paymentDateStr) : new Date();

  try {
    return await prisma.$transaction(async (tx) => {
      // 1. Verify flat exists
      const flat = await tx.flat.findUnique({
        where: { id: flatId },
        include: { block: true },
      });
      if (!flat) throw new Error("Flat not found.");

      // 2. Fetch bills to allocate to (oldest unpaid first, or user selected)
      let targetBills: any[] = [];
      if (selectedBillIdsJson) {
        try {
          const selectedIds: string[] = JSON.parse(selectedBillIdsJson);
          if (selectedIds.length > 0) {
            targetBills = await tx.maintenanceBill.findMany({
              where: { id: { in: selectedIds }, flatId },
              orderBy: { billingPeriod: "asc" },
            });
          }
        } catch (e) {
          // fallback to all pending
        }
      }

      if (targetBills.length === 0) {
        targetBills = await tx.maintenanceBill.findMany({
          where: {
            flatId,
            paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] },
          },
          orderBy: { billingPeriod: "asc" },
        });
      }

      // 3. Generate sequential receipt number REC-YYYYMM-XXXX
      const receiptYearMonth = `${paymentDate.getFullYear()}${String(paymentDate.getMonth() + 1).padStart(2, "0")}`;
      const countThisMonth = await tx.payment.count({
        where: {
          createdAt: {
            gte: new Date(paymentDate.getFullYear(), paymentDate.getMonth(), 1),
            lt: new Date(paymentDate.getFullYear(), paymentDate.getMonth() + 1, 1),
          },
        },
      });
      const receiptNumber = `REC-${receiptYearMonth}-${String(countThisMonth + 1).padStart(4, "0")}`;

      // 4. Create master Payment record
      const payment = await tx.payment.create({
        data: {
          receiptNumber,
          flatId,
          amount: paymentAmountPaise,
          paymentDate,
          paymentMethod,
          transactionRef,
          notes: remarks,
          recordedBy: session.user.id,
        },
      });

      // 5. Allocate payment amount across target bills
      let unallocatedPaise = paymentAmountPaise;

      for (const bill of targetBills) {
        if (unallocatedPaise <= 0) break;

        const outstandingOnBill = bill.totalDue - bill.totalPaid;
        if (outstandingOnBill <= 0) continue;

        const allocationAmount = Math.min(unallocatedPaise, outstandingOnBill);

        await tx.paymentAllocation.create({
          data: {
            paymentId: payment.id,
            billId: bill.id,
            amount: allocationAmount,
          },
        });

        const newTotalPaid = bill.totalPaid + allocationAmount;
        const newClosingBalance = bill.totalDue - newTotalPaid;
        let newStatus: PaymentStatus = bill.paymentStatus;

        if (newClosingBalance === 0) {
          newStatus = "PAID";
        } else if (newTotalPaid > 0) {
          newStatus = "PARTIALLY_PAID";
        }

        await tx.maintenanceBill.update({
          where: { id: bill.id },
          data: {
            totalPaid: newTotalPaid,
            closingBalance: newClosingBalance,
            paymentStatus: newStatus,
          },
        });

        unallocatedPaise -= allocationAmount;
      }

      // 6. Record society income in General Operating Fund
      const incomeCategory = await tx.incomeCategory.findFirst({
        where: { name: { contains: "Maintenance" } },
      });
      const generalFund = await tx.fund.findFirst({
        where: { name: { contains: "General" } },
      });

      if (incomeCategory && generalFund) {
        await tx.incomeTransaction.create({
          data: {
            transactionId: `TXN-${receiptNumber}`,
            categoryId: incomeCategory.id,
            fundId: generalFund.id,
            amount: paymentAmountPaise,
            transactionDate: paymentDate,
            paymentMethod,
            transactionRef,
            receivedFrom: `Flat ${flat.flatCode}`,
            description: `Maintenance receipt ${receiptNumber} for Flat ${flat.flatCode}${unallocatedPaise > 0 ? ` (Includes ₹${paiseToRupees(unallocatedPaise)} credit balance)` : ""}`,
            recordedBy: session.user.id,
          },
        });

        // Update Fund balance
        await tx.fund.update({
          where: { id: generalFund.id },
          data: { balance: { increment: paymentAmountPaise } },
        });
      }

      // 7. Audit Log
      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "PAYMENT_RECORD",
          entityType: "Payment",
          entityId: payment.id,
          newValue: JSON.stringify({
            flatCode: flat.flatCode,
            amountPaise: paymentAmountPaise,
            receiptNumber,
            paymentMethod,
            allocatedBillsCount: targetBills.length,
            creditBalancePaise: unallocatedPaise,
          }),
        },
      });

      revalidatePath("/dashboard/maintenance");
      revalidatePath("/dashboard/finance");
      revalidatePath("/dashboard");

      return {
        success: true,
        message: `Payment of ₹${amountRupees.toLocaleString("en-IN")} recorded for Flat ${flat.flatCode}. Receipt: ${receiptNumber}${unallocatedPaise > 0 ? ` (₹${paiseToRupees(unallocatedPaise)} held as advance credit)` : ""}`,
        receiptNumber,
        paymentId: payment.id,
      };
    });
  } catch (error: any) {
    console.error("Error recording payment:", error);
    return { error: error.message || "Failed to record payment." };
  }
}

/**
 * Fetch complete financial profile and history for a specific flat (View Details)
 */
export async function getFlatFinancialProfile(flatId: string) {
  const session = await auth();
  if (!session) return { error: "Authentication required." };

  try {
    const flat = await prisma.flat.findUnique({
      where: { id: flatId },
      include: {
        block: true,
        maintenanceBills: {
          orderBy: { billingPeriod: "desc" },
          include: {
            payments: { include: { payment: true } },
            penalties: true,
          },
        },
      },
    });
    if (!flat) return { error: "Flat not found." };

    // Resident authorization: If role is RESIDENT, ensure this flat belongs to them
    if (session.user.role === "RESIDENT") {
      const residency = await prisma.flatResident.findFirst({
        where: { flatId, userId: session.user.id, isActive: true },
      });
      if (!residency && session.user.email !== flat.ownerEmail && session.user.email !== flat.tenantEmail) {
        return { error: "Access denied. You may only view records for your registered flat." };
      }
    }

    // Direct payments received
    const payments = await prisma.payment.findMany({
      where: { flatId },
      include: { allocations: { include: { bill: true } } },
      orderBy: { paymentDate: "desc" },
    });

    const totalDuePaise = flat.maintenanceBills.reduce((acc, b) => acc + b.totalDue, 0);
    const totalPaidPaise = flat.maintenanceBills.reduce((acc, b) => acc + b.totalPaid, 0);
    const closingOutstandingPaise = flat.maintenanceBills.reduce((acc, b) => acc + (b.totalDue - b.totalPaid), 0);

    // Separate Principal vs Penalty calculations
    const allPenalties = flat.maintenanceBills.flatMap((b) => b.penalties || []);
    const totalPenaltiesPaise = allPenalties.filter((p) => p.status === "OUTSTANDING").reduce((acc, p) => acc + p.amountPaise, 0);
    const totalPenaltiesWaivedPaise = allPenalties.filter((p) => p.status === "WAIVED").reduce((acc, p) => acc + p.waivedAmountPaise, 0);
    const totalPenaltiesPaidPaise = allPenalties.filter((p) => p.status === "PAID").reduce((acc, p) => acc + p.paidAmountPaise, 0);
    const principalDuePaise = Math.max(0, closingOutstandingPaise - totalPenaltiesPaise);

    return {
      success: true,
      flat: {
        id: flat.id,
        flatCode: flat.flatCode,
        blockName: flat.block.name,
        floor: flat.floor,
        flatNumber: flat.flatNumber,
        occupancyStatus: flat.occupancyStatus,
        ownerName: flat.ownerName,
        ownerPhone: flat.ownerPhone,
        ownerEmail: flat.ownerEmail,
        tenantName: flat.tenantName,
        tenantPhone: flat.tenantPhone,
        tenantEmail: flat.tenantEmail,
      },
      summary: {
        totalBillsCount: flat.maintenanceBills.length,
        totalDuePaise,
        totalPaidPaise,
        closingOutstandingPaise,
        principalDuePaise,
        totalPenaltiesPaise,
        totalPenaltiesWaivedPaise,
        totalPenaltiesPaidPaise,
      },
      bills: flat.maintenanceBills.map((b) => {
        const billPenalties = b.penalties || [];
        const penaltyDue = billPenalties.filter((p) => p.status === "OUTSTANDING").reduce((sum, p) => sum + p.amountPaise, 0);
        const principalDue = Math.max(0, b.closingBalance - penaltyDue);

        return {
          id: b.id,
          billNumber: b.billNumber,
          billingPeriod: b.billingPeriod,
          occupancyStatus: b.occupancyStatus,
          rateApplied: b.rateApplied,
          openingBalance: b.openingBalance,
          currentCharge: b.currentCharge,
          adjustments: b.adjustments,
          totalDue: b.totalDue,
          totalPaid: b.totalPaid,
          closingBalance: b.closingBalance,
          principalDue,
          penaltyDue,
          penalties: billPenalties,
          dueDate: b.dueDate,
          paymentStatus: b.paymentStatus,
          isOverdue: b.paymentStatus !== "PAID" && new Date(b.dueDate) < new Date(),
          notes: b.notes,
        };
      }),
      payments: payments.map((p) => ({
        id: p.id,
        receiptNumber: p.receiptNumber,
        amount: p.amount,
        paymentDate: p.paymentDate,
        paymentMethod: p.paymentMethod,
        transactionRef: p.transactionRef,
        notes: p.notes,
        allocations: p.allocations.map((a) => ({
          billPeriod: a.bill.billingPeriod,
          amount: a.amount,
        })),
      })),
    };
  } catch (error: any) {
    return { error: error.message || "Failed to load flat financial history." };
  }
}

/**
 * Configure / update maintenance rates
 */
export async function updateMaintenanceRate(formData: FormData) {
  const session = await auth();
  if (!session || session.user.role !== "SUPER_ADMIN") {
    return { error: "Unauthorized. Super Admin permissions required." };
  }

  const occupancyType = formData.get("occupancyType") as OccupancyStatus;
  const rateRupees = parseFloat(formData.get("rate") as string);
  const effectiveFromStr = formData.get("effectiveFrom") as string;

  if (!occupancyType || isNaN(rateRupees) || rateRupees <= 0) {
    return { error: "Invalid rate details provided." };
  }

  const rateInPaise = rupeesToPaise(rateRupees);
  const effectiveFrom = effectiveFromStr ? new Date(effectiveFromStr) : new Date();

  try {
    // Deactivate previous active rate for this occupancy type
    await prisma.maintenanceRate.updateMany({
      where: { occupancyType, isActive: true },
      data: { isActive: false, effectiveTo: effectiveFrom },
    });

    // Create new rate
    const newRate = await prisma.maintenanceRate.create({
      data: {
        occupancyType,
        rateInPaise,
        effectiveFrom,
        isActive: true,
        createdBy: session.user.id,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "RATE_CHANGE",
        entityType: "MaintenanceRate",
        entityId: newRate.id,
        newValue: JSON.stringify({ occupancyType, rateInPaise, effectiveFrom }),
      },
    });

    revalidatePath("/dashboard/maintenance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Maintenance rate for ${occupancyType} updated to ₹${rateRupees.toLocaleString("en-IN")}/month.`,
    };
  } catch (error: any) {
    console.error("Error updating rate:", error);
    return { error: error.message || "Failed to update rate." };
  }
}

/**
 * Evaluate overdue bills and apply the configurable ₹100 penalty.
 * STRICT POLICY RULES:
 * 1. Checks if late_penalty_enabled is true in society settings.
 *    If false, DO NOT apply any penalties (pending committee confirmation).
 * 2. Checks effective date (does not retroactively apply to historical bills without approval).
 * 3. Prevents duplicate penalties (if frequency is ONCE_PER_BILL).
 * 4. Records penalty in BillPenalty model with policy version, audit log, and recalculates bill balance.
 */
export async function applyOverduePenalties() {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    const settings = await prisma.societySetting.findMany({
      where: {
        key: {
          in: [
            "late_penalty_enabled",
            "late_penalty_amount_paise",
            "late_penalty_frequency",
            "late_penalty_grace_days",
            "late_penalty_effective_date",
          ],
        },
      },
    });

    const settingsMap = new Map(settings.map((s) => [s.key, s.value]));
    const isEnabled = settingsMap.get("late_penalty_enabled") === "true";
    const penaltyAmountPaise = parseInt(settingsMap.get("late_penalty_amount_paise") || "10000", 10); // ₹100 default
    const frequency = settingsMap.get("late_penalty_frequency") || "ONCE_PER_BILL";
    const graceDays = parseInt(settingsMap.get("late_penalty_grace_days") || "0", 10);
    const effectiveDateStr = settingsMap.get("late_penalty_effective_date") || "";
    const effectiveDate = effectiveDateStr ? new Date(effectiveDateStr) : null;

    if (!isEnabled) {
      return {
        success: false,
        message: "Late-payment penalties are currently disabled pending formal committee resolution. No penalties were applied.",
        appliedCount: 0,
      };
    }

    const now = new Date();
    // Fetch unpaid/overdue bills with closing balance > 0
    const bills = await prisma.maintenanceBill.findMany({
      where: {
        paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] },
        closingBalance: { gt: 0 },
      },
      include: {
        penalties: true,
        flat: true,
      },
    });

    let appliedCount = 0;
    let skippedCount = 0;

    for (const bill of bills) {
      // Check grace period
      const graceThreshold = new Date(bill.dueDate.getTime() + graceDays * 86400000);
      if (now <= graceThreshold) {
        skippedCount++;
        continue;
      }

      // Check effective date (prospectively only)
      if (effectiveDate && bill.dueDate < effectiveDate) {
        skippedCount++;
        continue;
      }

      // Check existing penalties on this bill
      const activePenalties = bill.penalties.filter((p) => p.status === "OUTSTANDING" || p.status === "PAID");
      if (frequency === "ONCE_PER_BILL" && activePenalties.length > 0) {
        skippedCount++;
        continue;
      }

      // Apply ₹100 penalty
      await prisma.$transaction(async (tx) => {
        const penalty = await tx.billPenalty.create({
          data: {
            billId: bill.id,
            amountPaise: penaltyAmountPaise,
            appliedDate: now,
            status: "OUTSTANDING",
            policyVersion: "v1.0 (₹100 Overdue Charge)",
            appliedBy: session.user.id,
            notes: `Late-payment penalty of ₹${penaltyAmountPaise / 100} applied for overdue bill ${bill.billNumber}`,
          },
        });

        // Update bill closing balance and totalDue
        await tx.maintenanceBill.update({
          where: { id: bill.id },
          data: {
            totalDue: { increment: penaltyAmountPaise },
            closingBalance: { increment: penaltyAmountPaise },
            paymentStatus: "OVERDUE",
          },
        });

        // Audit log
        await tx.auditLog.create({
          data: {
            actorId: session.user.id,
            action: "PENALTY_APPLY",
            entityType: "BillPenalty",
            entityId: penalty.id,
            newValue: JSON.stringify({
              billNumber: bill.billNumber,
              flatCode: bill.flat.flatCode,
              amountPaise: penaltyAmountPaise,
              frequency,
            }),
            reason: `Late payment penalty applied after due date (${bill.dueDate.toISOString().split("T")[0]})`,
          },
        });
      });

      appliedCount++;
    }

    revalidatePath("/dashboard/maintenance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Processed late penalties: ${appliedCount} applied (₹${penaltyAmountPaise / 100} each), ${skippedCount} skipped (grace period, effective date, or already charged).`,
      appliedCount,
      skippedCount,
    };
  } catch (error: any) {
    console.error("Error applying late penalties:", error);
    return { error: error.message || "Failed to process late penalties." };
  }
}

/**
 * Waive an outstanding penalty with mandatory justification and audit trail.
 */
export async function waivePenalty(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required to waive penalties." };
  }

  const penaltyId = formData.get("penaltyId") as string;
  const waivedReason = (formData.get("waivedReason") as string)?.trim();

  if (!penaltyId || !waivedReason) {
    return { error: "A written justification reason is mandatory to waive a penalty." };
  }

  try {
    const penalty = await prisma.billPenalty.findUnique({
      where: { id: penaltyId },
      include: { bill: true },
    });

    if (!penalty) return { error: "Penalty record not found." };
    if (penalty.status === "WAIVED") return { error: "Penalty has already been waived." };
    if (penalty.status === "PAID") return { error: "Paid penalty cannot be waived. Reverse the payment instead." };

    await prisma.$transaction(async (tx) => {
      await tx.billPenalty.update({
        where: { id: penaltyId },
        data: {
          status: "WAIVED",
          waivedAmountPaise: penalty.amountPaise,
          waivedReason,
          waivedBy: session.user.id,
          waivedAt: new Date(),
        },
      });

      // Recalculate bill totalDue and closing balance
      await tx.maintenanceBill.update({
        where: { id: penalty.billId },
        data: {
          totalDue: { decrement: penalty.amountPaise },
          closingBalance: { decrement: penalty.amountPaise },
        },
      });

      // Audit log
      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "PENALTY_WAIVE",
          entityType: "BillPenalty",
          entityId: penalty.id,
          newValue: JSON.stringify({
            billNumber: penalty.bill.billNumber,
            waivedAmountPaise: penalty.amountPaise,
            waivedReason,
          }),
          reason: `Penalty waived by ${session.user.name}: ${waivedReason}`,
        },
      });
    });

    revalidatePath("/dashboard/maintenance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Penalty of ₹${penalty.amountPaise / 100} on bill ${penalty.bill.billNumber} successfully waived. Documented in audit history.`,
    };
  } catch (error: any) {
    console.error("Error waiving penalty:", error);
    return { error: error.message || "Failed to waive penalty." };
  }
}

/**
 * Section 6: Comprehensive Financial Profile & Month-Wise Statement
 * Fully reconciles with ledger, preserves resident privacy, and provides
 * month-by-month accounting across all 12 specified statement columns.
 */
export async function getDetailedFinancialStatement(flatId: string, financialYear: string = "ALL") {
  const session = await auth();
  if (!session) {
    return { error: "Authentication required to access financial profile." };
  }

  // Resident Privacy Check: If RESIDENT role, verify they belong to this flat
  if (session.user.role === "RESIDENT") {
    const isResidentOfFlat = await prisma.flatResident.findFirst({
      where: {
        flatId,
        userId: session.user.id,
        isActive: true,
      },
    });

    // Also check if flat has user's email matching owner or tenant
    const flatRecord = await prisma.flat.findUnique({
      where: { id: flatId },
      select: { ownerEmail: true, tenantEmail: true },
    });

    const emailMatch =
      flatRecord &&
      (flatRecord.ownerEmail?.toLowerCase() === session.user.email?.toLowerCase() ||
        flatRecord.tenantEmail?.toLowerCase() === session.user.email?.toLowerCase());

    if (!isResidentOfFlat && !emailMatch) {
      return { error: "Access denied. Residents can only view their own flat's financial profile." };
    }
  }

  try {
    const flat = await prisma.flat.findUnique({
      where: { id: flatId },
      include: {
        block: true,
      },
    });

    if (!flat) {
      return { error: "Flat record not found." };
    }

    // Monthly maintenance rate
    const currentRate = await prisma.maintenanceRate.findFirst({
      where: { occupancyType: flat.occupancyStatus, isActive: true },
      orderBy: { effectiveFrom: "desc" },
    });
    const monthlyRatePaise = currentRate?.rateInPaise ?? 300000;

    // Build billing period query based on financial year
    // FY 2026-27 runs from 2026-04 to 2027-03
    let periodFilter = {};
    if (financialYear && financialYear !== "ALL") {
      const startYear = parseInt(financialYear.split("-")[0]);
      if (!isNaN(startYear)) {
        const startPeriod = `${startYear}-04`;
        const endPeriod = `${startYear + 1}-03`;
        periodFilter = {
          billingPeriod: {
            gte: startPeriod,
            lte: endPeriod,
          },
        };
      }
    }

    // Fetch all maintenance bills for this flat
    const bills = await prisma.maintenanceBill.findMany({
      where: {
        flatId,
        ...periodFilter,
      },
      include: {
        penalties: true,
        payments: {
          include: {
            payment: true,
          },
        },
      },
      orderBy: { billingPeriod: "asc" },
    });

    // All payments made by this flat
    const allPayments = await prisma.payment.findMany({
      where: {
        flatId,
        isReversed: false,
      },
      orderBy: { paymentDate: "desc" },
    });

    // Last payment
    const lastPayment = allPayments[0] || null;

    // Compute month-wise statement rows
    let cumulativeOpeningDue = bills[0]?.openingBalance || 0;
    let totalOpeningArrears = bills[0]?.openingBalance || 0;
    let totalMaintenanceCharges = 0;
    let totalOtherCharges = 0;
    let totalPenalties = 0;
    let totalPaymentsReceived = 0;
    let totalAdjustmentsAndWaivers = 0;
    let totalPrincipalOutstanding = 0;
    let totalPenaltiesOutstanding = 0;

    let unpaidMonthsCount = 0;
    let partiallyPaidMonthsCount = 0;
    let fullyPaidMonthsCount = 0;
    let oldestOutstandingBill: string | null = null;

    const monthlyStatements = bills.map((bill) => {
      const activePenalties = (bill.penalties || []).filter((p) => p.status !== "WAIVED" && p.status !== "CANCELLED");
      const waivedPenalties = (bill.penalties || []).filter((p) => p.status === "WAIVED");
      const penaltyAmount = activePenalties.reduce((sum, p) => sum + p.amountPaise, 0);
      const waivedPenaltyAmount = waivedPenalties.reduce((sum, p) => sum + p.waivedAmountPaise, 0);

      const otherCharges = bill.adjustments > 0 ? bill.adjustments : 0;
      const adjustmentsDeduction = bill.adjustments < 0 ? Math.abs(bill.adjustments) : 0;

      const openingDue = bill.openingBalance;
      const maintenanceCharge = bill.currentCharge;
      const totalAmountDue = bill.totalDue;
      const amountPaid = bill.totalPaid;
      const outstanding = Math.max(0, totalAmountDue - amountPaid);

      // Principal vs Penalty breakdown
      const penaltyOutstanding = activePenalties
        .filter((p) => p.status === "OUTSTANDING")
        .reduce((sum, p) => sum + (p.amountPaise - p.paidAmountPaise), 0);
      const principalOutstanding = Math.max(0, outstanding - penaltyOutstanding);

      // Update counters
      totalMaintenanceCharges += maintenanceCharge;
      totalOtherCharges += otherCharges;
      totalPenalties += penaltyAmount;
      totalPaymentsReceived += amountPaid;
      totalAdjustmentsAndWaivers += adjustmentsDeduction + waivedPenaltyAmount;
      totalPrincipalOutstanding += principalOutstanding;
      totalPenaltiesOutstanding += penaltyOutstanding;

      if (outstanding > 0 && !oldestOutstandingBill) {
        oldestOutstandingBill = bill.billingPeriod;
      }

      if (bill.paymentStatus === "PAID") {
        fullyPaidMonthsCount++;
      } else if (bill.paymentStatus === "PARTIALLY_PAID") {
        partiallyPaidMonthsCount++;
      } else {
        unpaidMonthsCount++;
      }

      // Collect payment allocations for this specific bill
      const paymentDates = bill.payments.map((p) => new Date(p.payment.paymentDate).toLocaleDateString("en-IN")).join(", ") || "-";
      const paymentMethods = Array.from(new Set(bill.payments.map((p) => p.payment.paymentMethod))).join(", ") || "-";
      const paymentReferences = bill.payments.map((p) => p.payment.transactionRef || p.payment.receiptNumber).join(", ") || "-";

      return {
        id: bill.id,
        billNumber: bill.billNumber,
        month: bill.billingPeriod,
        dueDate: bill.dueDate,
        openingDue,
        maintenanceCharge,
        otherCharges,
        latePenalty: penaltyAmount,
        waivedPenalty: waivedPenaltyAmount,
        totalAmountDue,
        amountPaid,
        paymentDates,
        paymentMethods,
        paymentReferences,
        outstanding,
        principalOutstanding,
        penaltyOutstanding,
        status: bill.paymentStatus,
        penalties: bill.penalties || [],
        paymentAllocations: bill.payments.map((alloc) => ({
          id: alloc.id,
          receiptNumber: alloc.payment.receiptNumber,
          amount: alloc.amount,
          date: alloc.payment.paymentDate,
          method: alloc.payment.paymentMethod,
          ref: alloc.payment.transactionRef,
        })),
      };
    });

    // Grand total due directly reconciles with total principal + penalty outstanding
    const grandTotalDue = totalPrincipalOutstanding + totalPenaltiesOutstanding;

    // Total payments received in the active financial year
    const currentFYStart = new Date("2026-04-01T00:00:00Z");
    const currentFYEnd = new Date("2027-03-31T23:59:59Z");
    const totalReceivedInFY = allPayments
      .filter((p) => p.paymentDate >= currentFYStart && p.paymentDate <= currentFYEnd)
      .reduce((acc, p) => acc + p.amount, 0);

    return {
      success: true,
      profile: {
        flatId: flat.id,
        flatCode: flat.flatCode,
        blockName: flat.block.name,
        flatNumber: flat.flatNumber,
        floor: flat.floor,
        occupancyStatus: flat.occupancyStatus,
        ownerName: flat.ownerName || "Not Registered",
        ownerPhone: flat.ownerPhone || "-",
        ownerEmail: flat.ownerEmail || "-",
        tenantName: flat.tenantName || null,
        tenantPhone: flat.tenantPhone || null,
        monthlyRatePaise,
        outstandingPrincipalPaise: totalPrincipalOutstanding,
        unpaidPenaltiesPaise: totalPenaltiesOutstanding,
        totalOutstandingPaise: grandTotalDue,
        unpaidMonthsCount,
        partiallyPaidMonthsCount,
        fullyPaidMonthsCount,
        lastPaymentDate: lastPayment?.paymentDate || null,
        lastPaymentMethod: lastPayment?.paymentMethod || null,
        lastPaymentAmount: lastPayment?.amount || null,
        lastPaymentReceipt: lastPayment?.receiptNumber || null,
        oldestOutstandingBill: oldestOutstandingBill || "All cleared",
        totalReceivedInFYPaise: totalReceivedInFY,
        selectedFY: financialYear,
        updatedAt: new Date(),
      },
      summary: {
        totalOpeningArrearsPaise: totalOpeningArrears,
        totalMaintenanceChargesPaise: totalMaintenanceCharges,
        totalOtherChargesPaise: totalOtherCharges,
        totalPenaltiesPaise: totalPenalties,
        totalPaymentsReceivedPaise: totalPaymentsReceived,
        totalAdjustmentsAndWaiversPaise: totalAdjustmentsAndWaivers,
        totalPrincipalOutstandingPaise: totalPrincipalOutstanding,
        totalPenaltiesOutstandingPaise: totalPenaltiesOutstanding,
        grandTotalDuePaise: grandTotalDue,
      },
      monthlyStatements,
      paymentHistory: allPayments.map((p) => ({
        id: p.id,
        receiptNumber: p.receiptNumber,
        amount: p.amount,
        paymentDate: p.paymentDate,
        paymentMethod: p.paymentMethod,
        transactionRef: p.transactionRef,
        isVerified: p.isVerified,
        notes: p.notes,
      })),
    };
  } catch (error: any) {
    console.error("Error generating detailed financial statement:", error);
    return { error: error.message || "Failed to load financial statement." };
  }
}

/**
 * Section 2: Reversing a Mistaken or Duplicate Payment
 * Strictly creates an immutable audit trail, reverses bill allocation,
 * and recalculates bill balances without corrupting financial records.
 */
export async function reversePayment(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required to reverse payments." };
  }

  const paymentId = (formData.get("paymentId") as string)?.trim();
  const reversalReason = (formData.get("reversalReason") as string)?.trim();

  if (!paymentId) {
    return { error: "Payment ID is required." };
  }
  if (!reversalReason || reversalReason.length < 5) {
    return { error: "A mandatory written justification (min 5 characters) is required to reverse a financial transaction." };
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        allocations: {
          include: {
            bill: true,
          },
        },
      },
    });

    if (!payment) {
      return { error: "Payment record not found." };
    }

    if (payment.isReversed) {
      return { error: "This payment has already been reversed." };
    }

    // Execute reversal inside a transaction
    await prisma.$transaction(async (tx) => {
      // 1. Mark payment as reversed
      await tx.payment.update({
        where: { id: paymentId },
        data: {
          isReversed: true,
          reversalReason,
          reversedBy: session.user.id,
          reversedAt: new Date(),
        },
      });

      // 2. Unallocate amounts from each bill and recalculate closing balances
      for (const allocation of payment.allocations) {
        const bill = allocation.bill;
        const newTotalPaid = Math.max(0, bill.totalPaid - allocation.amount);
        const newClosingBalance = bill.totalDue - newTotalPaid;
        const newStatus =
          newTotalPaid === 0 ? "UNPAID" : newClosingBalance === 0 ? "PAID" : "PARTIALLY_PAID";

        await tx.maintenanceBill.update({
          where: { id: bill.id },
          data: {
            totalPaid: newTotalPaid,
            closingBalance: newClosingBalance,
            paymentStatus: newStatus,
          },
        });
      }

      // 3. Create AuditLog entry
      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "REVERSE",
          entityType: "Payment",
          entityId: payment.id,
          previousValue: JSON.stringify({
            receiptNumber: payment.receiptNumber,
            amount: payment.amount,
            isReversed: false,
          }),
          newValue: JSON.stringify({
            receiptNumber: payment.receiptNumber,
            amount: payment.amount,
            isReversed: true,
            reversalReason,
          }),
          reason: `Payment receipt ${payment.receiptNumber} reversed by ${session.user.name}: ${reversalReason}`,
        },
      });
    });

    revalidatePath("/dashboard/maintenance");
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Receipt ${payment.receiptNumber} of ₹${payment.amount / 100} has been reversed. Bill dues restored.`,
    };
  } catch (error: any) {
    console.error("Error reversing payment:", error);
    return { error: error.message || "Failed to reverse payment." };
  }
}

/**
 * Section 2 & 6: Authorized Financial Adjustment with Mandatory Reason
 */
export async function recordBillAdjustment(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required to record adjustments." };
  }

  const billId = (formData.get("billId") as string)?.trim();
  const adjustmentRupees = parseFloat(formData.get("adjustmentRupees") as string);
  const adjustmentType = (formData.get("adjustmentType") as string) || "CREDIT"; // CREDIT reduces due, DEBIT increases due
  const reason = (formData.get("reason") as string)?.trim();

  if (!billId) {
    return { error: "Bill ID is required." };
  }
  if (isNaN(adjustmentRupees) || adjustmentRupees <= 0) {
    return { error: "Please provide a valid positive adjustment amount." };
  }
  if (!reason || reason.length < 5) {
    return { error: "A mandatory written justification (min 5 characters) is required for financial adjustments." };
  }

  const deltaPaise = Math.round(adjustmentRupees * 100) * (adjustmentType === "CREDIT" ? -1 : 1);

  try {
    const bill = await prisma.maintenanceBill.findUnique({
      where: { id: billId },
      include: { flat: true },
    });

    if (!bill) {
      return { error: "Bill record not found." };
    }

    const previousAdjustments = bill.adjustments;
    const newAdjustments = previousAdjustments + deltaPaise;
    const newTotalDue = bill.openingBalance + bill.currentCharge + newAdjustments;
    const newClosingBalance = Math.max(0, newTotalDue - bill.totalPaid);
    const newStatus =
      bill.totalPaid >= newTotalDue ? "PAID" : bill.totalPaid > 0 ? "PARTIALLY_PAID" : "UNPAID";

    await prisma.$transaction(async (tx) => {
      await tx.maintenanceBill.update({
        where: { id: billId },
        data: {
          adjustments: newAdjustments,
          totalDue: newTotalDue,
          closingBalance: newClosingBalance,
          paymentStatus: newStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "UPDATE",
          entityType: "MaintenanceBill",
          entityId: bill.id,
          previousValue: JSON.stringify({ adjustments: previousAdjustments, totalDue: bill.totalDue }),
          newValue: JSON.stringify({ adjustments: newAdjustments, totalDue: newTotalDue }),
          reason: `Adjustment (${adjustmentType} of ₹${adjustmentRupees}) by ${session.user.name}: ${reason}`,
        },
      });
    });

    revalidatePath("/dashboard/maintenance");
    return {
      success: true,
      message: `Adjustment of ₹${adjustmentRupees} (${adjustmentType}) recorded on bill ${bill.billNumber}.`,
    };
  } catch (error: any) {
    console.error("Error recording bill adjustment:", error);
    return { error: error.message || "Failed to record adjustment." };
  }
}


