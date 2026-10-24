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

  const dueDate = dueDateStr ? new Date(dueDateStr) : new Date(new Date().getFullYear(), new Date().getMonth(), 15);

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
      } : null,
      pendingBills: pendingBills.map((b) => ({
        id: b.id,
        billingPeriod: b.billingPeriod,
        totalDue: b.totalDue,
        totalPaid: b.totalPaid,
        remainingPaise: b.totalDue - b.totalPaid,
        status: b.paymentStatus,
        dueDate: b.dueDate,
      })),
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
          include: { payments: { include: { payment: true } } },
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
      },
      bills: flat.maintenanceBills.map((b) => ({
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
        dueDate: b.dueDate,
        paymentStatus: b.paymentStatus,
        isOverdue: b.paymentStatus !== "PAID" && new Date(b.dueDate) < new Date(),
        notes: b.notes,
      })),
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
