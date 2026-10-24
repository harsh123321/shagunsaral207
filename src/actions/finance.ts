"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { rupeesToPaise } from "@/lib/utils";
import type { PaymentMethod, ExpenseStatus } from "@prisma/client";

/**
 * Record a society expense voucher
 */
export async function recordExpense(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const categoryId = formData.get("categoryId") as string;
  const fundId = formData.get("fundId") as string;
  const amountRupees = parseFloat(formData.get("amount") as string);
  const vendorName = formData.get("vendorName") as string;
  const description = formData.get("description") as string;
  const paymentMethod = (formData.get("paymentMethod") as PaymentMethod) || "UPI";
  const paymentRef = (formData.get("paymentRef") as string) || null;
  const transactionDateStr = formData.get("transactionDate") as string;
  const notes = (formData.get("notes") as string) || null;

  if (!categoryId || !fundId || isNaN(amountRupees) || amountRupees <= 0 || !description) {
    return { error: "Please provide valid category, fund, amount, and description." };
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

    // Dual approval policy: Expenses > ₹5,000 need approval unless created by Super Admin
    const approvalThresholdPaise = 500000; // ₹5,000
    const initialStatus: ExpenseStatus =
      amountPaise > approvalThresholdPaise && session.user.role !== "SUPER_ADMIN"
        ? "PENDING_APPROVAL"
        : "APPROVED";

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
        notes,
        createdBy: session.user.id,
        approvedBy: initialStatus === "APPROVED" ? session.user.id : null,
        approvedAt: initialStatus === "APPROVED" ? new Date() : null,
      },
      include: {
        category: true,
        fund: true,
      },
    });

    // Deduct from Fund balance if approved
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
        action: "CREATE",
        entityType: "Expense",
        entityId: expense.id,
        newValue: JSON.stringify({
          transactionId,
          amountPaise,
          vendorName,
          status: initialStatus,
        }),
      },
    });

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Expense voucher ${transactionId} recorded successfully (${initialStatus === "PENDING_APPROVAL" ? "Pending Approval" : "Approved"}).`,
      transactionId,
      expenseId: expense.id,
    };
  } catch (error: any) {
    console.error("Error recording expense:", error);
    return { error: error.message || "Failed to record expense." };
  }
}

/**
 * Approve an expense voucher
 */
export async function approveExpense(expenseId: string) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
    });
    if (!expense) return { error: "Expense not found." };
    if (expense.status === "APPROVED") return { error: "Expense is already approved." };

    await prisma.expense.update({
      where: { id: expenseId },
      data: {
        status: "APPROVED",
        approvedBy: session.user.id,
        approvedAt: new Date(),
      },
    });

    // Deduct fund balance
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
        newValue: JSON.stringify({ approvedBy: session.user.id }),
      },
    });

    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return { success: true, message: `Voucher ${expense.transactionId} approved.` };
  } catch (error: any) {
    console.error("Error approving expense:", error);
    return { error: error.message || "Failed to approve expense." };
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
