"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { paiseToRupees } from "@/lib/utils";

/**
 * Ensure at least one society bank account exists.
 * Seed default State Bank of India account if none found.
 */
async function ensureDefaultBankAccount() {
  const existing = await prisma.bankAccount.findFirst();
  if (!existing) {
    return await prisma.bankAccount.create({
      data: {
        bankName: "State Bank of India",
        accountNumber: "40928371920",
        accountType: "CURRENT",
        branch: "Gandhinagar Sector 11",
        ifscCode: "SBIN0001234",
        statementBalance: 0,
        isActive: true,
      },
    });
  }
  return existing;
}

/**
 * Retrieve all bank accounts for committee review.
 */
export async function getBankAccounts() {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  await ensureDefaultBankAccount();

  const accounts = await prisma.bankAccount.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      reconciliations: {
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          reconciler: {
            select: { name: true, email: true },
          },
        },
      },
    },
  });

  return { success: true, data: accounts };
}

/**
 * Get summary of bank reconciliation: ledger balance vs bank statement balance.
 */
export async function getBankReconciliationSummary(bankAccountId?: string) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const defaultAccount = await ensureDefaultBankAccount();
  const targetAccountId = bankAccountId || defaultAccount.id;

  const targetAccount = await prisma.bankAccount.findUnique({
    where: { id: targetAccountId },
    include: {
      reconciliations: {
        orderBy: { periodEnd: "desc" },
        take: 10,
        include: {
          reconciler: {
            select: { name: true, email: true },
          },
        },
      },
    },
  });

  // Calculate society ledger balance from all recorded transactions
  const incomeTotal = await prisma.incomeTransaction.aggregate({
    _sum: { amount: true },
  });
  const expenseTotal = await prisma.expense.aggregate({
    where: { status: "APPROVED" },
    _sum: { amount: true },
  });

  const ledgerBalancePaise = (incomeTotal._sum.amount ?? 0) - (expenseTotal._sum.amount ?? 0);
  const statementBalancePaise = targetAccount?.statementBalance ?? 0;
  const differencePaise = statementBalancePaise - ledgerBalancePaise;

  // Retrieve fund balances for supplementary context
  const funds = await prisma.fund.findMany({
    where: { isActive: true },
    select: { id: true, name: true, purpose: true, isRestricted: true, balance: true },
  });

  return {
    success: true,
    data: {
      account: targetAccount,
      ledgerBalancePaise,
      ledgerBalanceRupees: paiseToRupees(ledgerBalancePaise),
      statementBalancePaise,
      statementBalanceRupees: paiseToRupees(statementBalancePaise),
      lastStatementDate: targetAccount?.lastStatementDate,
      differencePaise,
      differenceRupees: paiseToRupees(differencePaise),
      funds,
      reconciliations: targetAccount?.reconciliations ?? [],
    },
  };
}

/**
 * Record a verified bank statement balance and reconciliation report.
 */
export async function recordBankReconciliation(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const bankAccountId = formData.get("bankAccountId") as string;
  const balanceRupees = parseFloat(formData.get("statementBalance") as string);
  const statementDateStr = formData.get("statementDate") as string;
  const notes = (formData.get("notes") as string) || "";
  const customStatus = (formData.get("status") as string) || null;

  if (!bankAccountId) {
    return { error: "Bank account is required." };
  }

  if (isNaN(balanceRupees) || balanceRupees < 0) {
    return { error: "Please provide a valid non-negative statement balance." };
  }

  const statementBalancePaise = Math.round(balanceRupees * 100);
  const statementDate = statementDateStr ? new Date(statementDateStr) : new Date();

  // Calculate current ledger balance
  const incomeTotal = await prisma.incomeTransaction.aggregate({
    _sum: { amount: true },
  });
  const expenseTotal = await prisma.expense.aggregate({
    where: { status: "APPROVED" },
    _sum: { amount: true },
  });

  const ledgerBalancePaise = (incomeTotal._sum.amount ?? 0) - (expenseTotal._sum.amount ?? 0);
  const differencePaise = statementBalancePaise - ledgerBalancePaise;

  const status =
    customStatus ||
    (differencePaise === 0 ? "RECONCILED" : Math.abs(differencePaise) < 100000 ? "PENDING_REVIEW" : "DISCREPANCY");

  try {
    const periodStart = new Date(statementDate.getFullYear(), statementDate.getMonth(), 1);
    const periodEnd = statementDate;

    // Update account with statement balance
    await prisma.bankAccount.update({
      where: { id: bankAccountId },
      data: {
        statementBalance: statementBalancePaise,
        lastStatementDate: statementDate,
      },
    });

    // Create reconciliation record
    const reconciliation = await prisma.bankReconciliation.create({
      data: {
        bankAccountId,
        periodStart,
        periodEnd,
        statementBalance: statementBalancePaise,
        ledgerBalance: ledgerBalancePaise,
        difference: differencePaise,
        unreconciledCount: differencePaise === 0 ? 0 : 1,
        status,
        notes: notes || `Reconciliation recorded as of ${statementDate.toLocaleDateString()}`,
        reconciledById: session.user.id,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "BANK_RECONCILE",
        entityType: "BankReconciliation",
        entityId: reconciliation.id,
        newValue: JSON.stringify({
          bankAccountId,
          statementBalancePaise,
          ledgerBalancePaise,
          differencePaise,
          status,
        }),
      },
    });

    revalidatePath("/dashboard/admin/bank-reconciliation");
    revalidatePath("/dashboard/finance");
    return {
      success: true,
      message: `Bank reconciliation recorded successfully (${status}).`,
    };
  } catch (error: any) {
    console.error("Error recording bank reconciliation:", error);
    return { error: error.message || "Failed to record bank reconciliation." };
  }
}

/**
 * Create a new society bank account.
 */
export async function createBankAccount(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const bankName = (formData.get("bankName") as string)?.trim();
  const accountNumber = (formData.get("accountNumber") as string)?.trim();
  const accountType = (formData.get("accountType") as string)?.trim() || "CURRENT";
  const branch = (formData.get("branch") as string)?.trim() || null;
  const ifscCode = (formData.get("ifscCode") as string)?.trim() || null;
  const initialBalanceRupees = parseFloat((formData.get("initialBalance") as string) || "0");

  if (!bankName || !accountNumber) {
    return { error: "Bank name and account number are required." };
  }

  const statementBalance = isNaN(initialBalanceRupees) ? 0 : Math.round(initialBalanceRupees * 100);

  try {
    const newAccount = await prisma.bankAccount.create({
      data: {
        bankName,
        accountNumber,
        accountType,
        branch,
        ifscCode,
        statementBalance,
        isActive: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "BankAccount",
        entityId: newAccount.id,
        newValue: JSON.stringify({ bankName, accountNumber, accountType, branch }),
      },
    });

    revalidatePath("/dashboard/admin/bank-reconciliation");
    return { success: true, message: `Bank account ${bankName} created successfully.` };
  } catch (error: any) {
    return { error: error.message || "Failed to create bank account." };
  }
}
