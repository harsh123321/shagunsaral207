"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { rupeesToPaise } from "@/lib/utils";
import type { PaymentMethod, ExpenseStatus } from "@prisma/client";

/**
 * Record a society expense voucher.
 * Two-Person Approval Rule: Standard expenses require approval by a second committee member.
 * Emergency workflow is clearly labeled and audited.
 */
export async function recordExpense(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const categoryId = formData.get("categoryId") as string;
  let fundId = formData.get("fundId") as string;
  if (!fundId) {
    const defaultFund = await prisma.fund.findFirst({ where: { isActive: true } });
    fundId = defaultFund?.id || "";
  }
  const amountRupees = parseFloat(formData.get("amount") as string);
  const vendorName = formData.get("vendorName") as string;
  const description = formData.get("description") as string;
  const paymentMethod = (formData.get("paymentMethod") as PaymentMethod) || "UPI";
  const paymentRef = (formData.get("paymentRef") as string) || null;
  const transactionDateStr = formData.get("transactionDate") as string;
  const notes = (formData.get("notes") as string) || null;
  const isEmergency = formData.get("isEmergency") === "true";
  const emergencyReason = (formData.get("emergencyReason") as string)?.trim() || null;

  if (!categoryId || !fundId || isNaN(amountRupees) || amountRupees <= 0 || !description) {
    return { error: "Please provide valid category, fund, amount, and description." };
  }

  if (isEmergency && !emergencyReason) {
    return { error: "Emergency expenses strictly require a documented written justification." };
  }

  const amountPaise = rupeesToPaise(amountRupees);
  const transactionDate = transactionDateStr ? new Date(transactionDateStr) : new Date();

  try {
    // Generate voucher number VOU-YYYYMM-XXXX
    const yearMonth = `${transactionDate.getFullYear()}${String(transactionDate.getMonth() + 1).padStart(2, "0")}`;
    const countThisMonth = await prisma.expense.count({
      where: {
        createdAt: {
          gte: new Date(transactionDate.getFullYear(), transactionDate.getMonth(), 1),
          lt: new Date(transactionDate.getFullYear(), transactionDate.getMonth() + 1, 1),
        },
      },
    });
    const transactionId = `VOU-${yearMonth}-${String(countThisMonth + 1).padStart(4, "0")}`;

    // Two-Person Approval Policy:
    // If emergency: recorded as emergency expense with immediate fund deduction, flagged for subsequent committee review
    // If standard: created as PENDING_APPROVAL. Fund is NOT deducted until second committee member approves.
    let initialStatus: ExpenseStatus = "PENDING_APPROVAL";
    let approvedById: string | null = null;
    let approvedAtDate: Date | null = null;

    if (isEmergency) {
      initialStatus = "APPROVED";
      approvedById = session.user.id;
      approvedAtDate = new Date();
    }

    const expense = await prisma.expense.create({
      data: {
        transactionId,
        categoryId,
        fundId,
        amount: amountPaise,
        transactionDate,
        description,
        vendorName: vendorName || null,
        paymentMethod,
        paymentRef,
        status: initialStatus,
        isEmergency,
        emergencyReason,
        notes,
        createdBy: session.user.id,
        approvedBy: approvedById,
        approvedAt: approvedAtDate,
      },
      include: {
        category: true,
        fund: true,
      },
    });

    // Deduct from Fund balance ONLY IF approved (or emergency)
    if (initialStatus === "APPROVED") {
      await prisma.fund.update({
        where: { id: fundId },
        data: {
          balance: { decrement: amountPaise },
        },
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: isEmergency ? "EMERGENCY_EXPENSE" : "CREATE",
        entityType: "Expense",
        entityId: expense.id,
        newValue: JSON.stringify({
          transactionId,
          amountPaise,
          vendorName,
          status: initialStatus,
          isEmergency,
          emergencyReason,
        }),
        reason: isEmergency ? `Emergency expense recorded: ${emergencyReason}` : "Standard expense submitted for two-person review",
      },
    });

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: isEmergency
        ? `Emergency expense ${transactionId} recorded and applied. Documented in committee audit trail.`
        : `Expense voucher ${transactionId} submitted successfully. Awaiting second committee member approval.`,
      transactionId,
      expenseId: expense.id,
    };
  } catch (error: any) {
    console.error("Error recording expense:", error);
    return { error: error.message || "Failed to record expense." };
  }
}

/**
 * Approve an expense voucher.
 * CRITICAL RULE: The creator cannot approve their own expense!
 */
export async function approveExpense(expenseId: string) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
      include: { creator: { select: { name: true, email: true } } },
    });

    if (!expense) return { error: "Expense not found." };
    if (expense.status === "APPROVED") return { error: "Expense is already approved." };
    if (expense.status === "REJECTED") return { error: "Expense has been rejected and cannot be approved." };

    // STRICT TWO-PERSON APPROVAL CHECK
    if (expense.createdBy === session.user.id) {
      return {
        error: "Two-Person Approval Rule Violation: The creator of an expense cannot approve their own voucher. A different committee member must review and approve it.",
      };
    }

    await prisma.expense.update({
      where: { id: expenseId },
      data: {
        status: "APPROVED",
        approvedBy: session.user.id,
        approvedAt: new Date(),
      },
    });

    // Deduct fund balance now that second person has approved
    if (expense.fundId) {
      await prisma.fund.update({
        where: { id: expense.fundId },
        data: {
          balance: { decrement: expense.amount },
        },
      });
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "EXPENSE_APPROVE",
        entityType: "Expense",
        entityId: expense.id,
        newValue: JSON.stringify({
          approvedBy: session.user.id,
          approverName: session.user.name,
          creatorId: expense.createdBy,
          amountPaise: expense.amount,
        }),
        reason: `Dual approval completed by ${session.user.name}`,
      },
    });

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return { success: true, message: `Voucher ${expense.transactionId} approved by second committee member.` };
  } catch (error: any) {
    console.error("Error approving expense:", error);
    return { error: error.message || "Failed to approve expense." };
  }
}

/**
 * Reject an expense voucher with mandatory documented reason
 */
export async function rejectExpense(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const expenseId = formData.get("expenseId") as string;
  const rejectionReason = (formData.get("rejectionReason") as string)?.trim();

  if (!expenseId || !rejectionReason) {
    return { error: "A specific rejection reason is mandatory to reject an expense voucher." };
  }

  try {
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
    });

    if (!expense) return { error: "Expense not found." };
    if (expense.status === "APPROVED") {
      return { error: "Expense is already approved and posted. Reverse the voucher instead." };
    }
    if (expense.status === "REJECTED") return { error: "Expense is already rejected." };

    await prisma.expense.update({
      where: { id: expenseId },
      data: {
        status: "REJECTED",
        rejectionReason,
        approvedBy: session.user.id, // Recorded as reviewing officer
        approvedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "EXPENSE_REJECT",
        entityType: "Expense",
        entityId: expense.id,
        newValue: JSON.stringify({
          rejectionReason,
          rejectedBy: session.user.id,
        }),
        reason: `Expense rejected: ${rejectionReason}`,
      },
    });

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return { success: true, message: `Voucher ${expense.transactionId} rejected. Reason recorded in audit log.` };
  } catch (error: any) {
    console.error("Error rejecting expense:", error);
    return { error: error.message || "Failed to reject expense." };
  }
}

/**
 * Record non-maintenance society income (Hall booking, interest, penalty, etc.)
 */
export async function recordOtherIncome(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const categoryId = formData.get("categoryId") as string;
  const fundId = formData.get("fundId") as string;
  const amountRupees = parseFloat(formData.get("amount") as string);
  const receivedFrom = formData.get("receivedFrom") as string;
  const description = formData.get("description") as string;
  const paymentMethod = (formData.get("paymentMethod") as PaymentMethod) || "UPI";
  const transactionRef = (formData.get("transactionRef") as string) || null;
  const transactionDateStr = formData.get("transactionDate") as string;

  if (!categoryId || !fundId || isNaN(amountRupees) || amountRupees <= 0 || !description) {
    return { error: "Please provide valid category, fund, amount, and description." };
  }

  const amountPaise = rupeesToPaise(amountRupees);
  const transactionDate = transactionDateStr ? new Date(transactionDateStr) : new Date();

  try {
    const yearMonth = `${transactionDate.getFullYear()}${String(transactionDate.getMonth() + 1).padStart(2, "0")}`;
    const countThisMonth = await prisma.incomeTransaction.count({
      where: {
        createdAt: {
          gte: new Date(transactionDate.getFullYear(), transactionDate.getMonth(), 1),
          lt: new Date(transactionDate.getFullYear(), transactionDate.getMonth() + 1, 1),
        },
      },
    });
    const transactionId = `INC-${yearMonth}-${String(countThisMonth + 1).padStart(4, "0")}`;

    const income = await prisma.incomeTransaction.create({
      data: {
        transactionId,
        categoryId,
        fundId,
        amount: amountPaise,
        transactionDate,
        description,
        receivedFrom: receivedFrom || null,
        paymentMethod,
        transactionRef,
        recordedBy: session.user.id,
      },
    });

    // Credit Fund balance
    await prisma.fund.update({
      where: { id: fundId },
      data: {
        balance: { increment: amountPaise },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "IncomeTransaction",
        entityId: income.id,
        newValue: JSON.stringify({ transactionId, amountPaise, receivedFrom }),
      },
    });

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Income record ${transactionId} credited successfully.`,
    };
  } catch (error: any) {
    console.error("Error recording income:", error);
    return { error: error.message || "Failed to record income." };
  }
}
