import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import FinanceClient from "./finance-client";
import type { ExpenseStatus } from "@prisma/client";

export default async function FinancePage() {
  const session = await auth();
  if (!session) redirect("/login");

  const isResident = session.user.role === "RESIDENT";

  // For transparency, normal members can only see finalized, approved expenses.
  // Drafts, pending approvals, and voided/reversed internal items are committee-only.
  const expenseWhere = isResident
    ? {
        status: { in: ["APPROVED", "PAID"] as ExpenseStatus[] },
        isReversed: false,
      }
    : {};

  const incomeWhere = isResident
    ? {
        isReversed: false,
      }
    : {};

  const [funds, expenses, incomes, expenseCategories, incomeCategories] = await Promise.all([
    prisma.fund.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.expense.findMany({
      where: expenseWhere,
      include: {
        category: true,
        fund: true,
        creator: {
          select: { id: true, name: true, email: true },
        },
        approver: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { transactionDate: "desc" },
      take: 100,
    }),
    prisma.incomeTransaction.findMany({
      where: incomeWhere,
      include: {
        category: true,
        fund: true,
      },
      orderBy: { transactionDate: "desc" },
      take: 100,
    }),
    prisma.expenseCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.incomeCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <FinanceClient
      funds={funds}
      expenses={expenses}
      incomes={incomes}
      expenseCategories={expenseCategories}
      incomeCategories={incomeCategories}
      userRole={session.user.role}
      currentUserId={session.user.id}
    />
  );
}
