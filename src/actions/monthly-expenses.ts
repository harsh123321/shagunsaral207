"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

/**
 * Section 4: Dedicated Monthly Expenses Server Actions
 * Handles month-wise expense reporting, month-over-month comparisons,
 * two-person approval tracking, and transparent member viewing.
 */

export async function getMonthlyExpensesData(selectedMonth?: string) {
  const session = await auth();
  const isCommittee =
    session?.user?.role === "SUPER_ADMIN" || session?.user?.role === "COMMITTEE_MEMBER";

  // Default to current calendar month in "YYYY-MM" format
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const targetMonth = selectedMonth || currentMonthStr;

  const [yearStr, monthStr] = targetMonth.split("-");
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  // Calculate previous month bounds
  const prevMonthDate = new Date(year, month - 2, 1);
  const prevStartDate = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 1);
  const prevEndDate = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth() + 1, 0, 23, 59, 59, 999);

  try {
    // 1. Fetch expenses for target month
    const expenses = await prisma.expense.findMany({
      where: {
        transactionDate: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        category: true,
        creator: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true, email: true } },
        documents: true,
      },
      orderBy: { transactionDate: "desc" },
    });

    // 2. Compute approved expenses for target month
    const approvedExpenses = expenses.filter((e) => e.status === "APPROVED" || e.status === "PAID");
    const currentMonthApprovedPaise = approvedExpenses.reduce((sum, e) => sum + e.amount, 0);

    // 3. Compute pending approval amount
    const pendingExpenses = expenses.filter((e) => e.status === "PENDING_APPROVAL" || e.status === "DRAFT");
    const pendingApprovalPaise = pendingExpenses.reduce((sum, e) => sum + e.amount, 0);

    // 4. Compute previous month approved expenses
    const prevExpenses = await prisma.expense.findMany({
      where: {
        transactionDate: {
          gte: prevStartDate,
          lte: prevEndDate,
        },
        status: { in: ["APPROVED", "PAID"] },
      },
      select: { amount: true },
    });
    const prevMonthApprovedPaise = prevExpenses.reduce((sum, e) => sum + e.amount, 0);

    // 5. Month-over-month difference
    const diffPaise = currentMonthApprovedPaise - prevMonthApprovedPaise;
    const diffPercentage =
      prevMonthApprovedPaise > 0
        ? ((currentMonthApprovedPaise - prevMonthApprovedPaise) / prevMonthApprovedPaise) * 100
        : currentMonthApprovedPaise > 0
        ? 100
        : 0;

    // 6. Category-wise breakdown for target month
    const categoryBreakdown: Record<string, { name: string; amountPaise: number; count: number }> = {};
    for (const exp of approvedExpenses) {
      const catName = exp.category.name;
      if (!categoryBreakdown[catName]) {
        categoryBreakdown[catName] = { name: catName, amountPaise: 0, count: 0 };
      }
      categoryBreakdown[catName].amountPaise += exp.amount;
      categoryBreakdown[catName].count += 1;
    }

    // 7. Categories for adding/editing expenses
    const categories = await prisma.expenseCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });

    // 8. Normal members should only see approved expenses (transparency)
    const displayExpenses = isCommittee
      ? expenses
      : expenses.filter((e) => e.status === "APPROVED" || e.status === "PAID");

    return {
      success: true,
      targetMonth,
      currentUserId: session?.user?.id || null,
      isCommittee,
      metrics: {
        currentMonthApprovedPaise,
        prevMonthApprovedPaise,
        diffPaise,
        diffPercentage: Math.round(diffPercentage * 10) / 10,
        pendingApprovalPaise,
        totalEntriesCount: expenses.length,
        approvedEntriesCount: approvedExpenses.length,
        pendingEntriesCount: pendingExpenses.length,
      },
      categoryBreakdown: Object.values(categoryBreakdown).sort((a, b) => b.amountPaise - a.amountPaise),
      expenses: displayExpenses.map((e) => ({
        id: e.id,
        transactionId: e.transactionId,
        date: e.transactionDate,
        amount: e.amount,
        description: e.description,
        purpose: e.purpose,
        vendorName: e.vendorName,
        paymentMethod: e.paymentMethod,
        paymentRef: e.paymentRef,
        status: e.status,
        isEmergency: e.isEmergency,
        emergencyReason: e.emergencyReason,
        category: { id: e.category.id, name: e.category.name },
        creator: e.creator ? { id: e.creator.id, name: e.creator.name } : null,
        approver: e.approver ? { id: e.approver.id, name: e.approver.name } : null,
        approvedAt: e.approvedAt,
        rejectionReason: e.rejectionReason,
        isReversed: e.isReversed,
        reversalReason: e.reversalReason,
        documentCount: e.documents.length,
      })),
      categories,
    };
  } catch (error: any) {
    console.error("Error fetching monthly expenses:", error);
    return { error: error.message || "Failed to load monthly expenses." };
  }
}

/**
 * Reverse or Void an existing expense
 */
export async function reverseExpense(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required to void/reverse expenses." };
  }

  const expenseId = formData.get("expenseId") as string;
  const reversalReason = (formData.get("reversalReason") as string)?.trim();

  if (!expenseId) return { error: "Expense ID is required." };
  if (!reversalReason || reversalReason.length < 5) {
    return { error: "A mandatory written justification (min 5 chars) is required to reverse an expense." };
  }

  try {
    const expense = await prisma.expense.findUnique({ where: { id: expenseId } });
    if (!expense) return { error: "Expense not found." };
    if (expense.isReversed) return { error: "This expense is already reversed." };

    await prisma.$transaction(async (tx) => {
      await tx.expense.update({
        where: { id: expenseId },
        data: {
          isReversed: true,
          reversalReason,
          reversedAt: new Date(),
          status: "CANCELLED",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "REVERSE",
          entityType: "Expense",
          entityId: expense.id,
          previousValue: JSON.stringify({ status: expense.status, amount: expense.amount }),
          newValue: JSON.stringify({ isReversed: true, reversalReason, status: "CANCELLED" }),
          reason: `Expense ${expense.transactionId} reversed by ${session.user.name}: ${reversalReason}`,
        },
      });
    });

    revalidatePath("/dashboard/monthly-expenses");
    revalidatePath("/dashboard/finance");
    return { success: true, message: `Expense ${expense.transactionId} has been reversed and voided.` };
  } catch (error: any) {
    return { error: error.message || "Failed to reverse expense." };
  }
}
