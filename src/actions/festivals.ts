"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { rupeesToPaise } from "@/lib/utils";
import type { PaymentMethod, FestivalContributionType } from "@prisma/client";

/**
 * Create a new festival event
 */
export async function createFestival(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const name = formData.get("name") as string;
  const description = formData.get("description") as string;
  const startDateStr = formData.get("startDate") as string;
  const targetRupees = parseFloat(formData.get("targetAmount") as string);
  const budgetRupees = parseFloat(formData.get("budget") as string);
  const suggestedRupees = parseFloat(formData.get("suggestedAmount") as string);
  const contributionType = (formData.get("contributionType") as FestivalContributionType) || "VOLUNTARY";

  if (!name || !startDateStr) {
    return { error: "Please enter festival name and start date." };
  }

  try {
    const festival = await prisma.festival.create({
      data: {
        name,
        description: description || null,
        startDate: new Date(startDateStr),
        targetAmountPaise: !isNaN(targetRupees) ? rupeesToPaise(targetRupees) : null,
        budgetPaise: !isNaN(budgetRupees) ? rupeesToPaise(budgetRupees) : null,
        suggestedAmountPaise: !isNaN(suggestedRupees) ? rupeesToPaise(suggestedRupees) : null,
        contributionType,
        createdBy: session.user.id,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "Festival",
        entityId: festival.id,
        newValue: JSON.stringify({ name }),
      },
    });

    revalidatePath("/dashboard/festivals");
    return { success: true, message: `Festival "${name}" created successfully.` };
  } catch (error: any) {
    return { error: error.message || "Failed to create festival." };
  }
}

/**
 * Record a festival contribution
 */
export async function recordFestivalContribution(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const festivalId = formData.get("festivalId") as string;
  const flatId = formData.get("flatId") as string;
  const contributorName = formData.get("contributorName") as string;
  const amountRupees = parseFloat(formData.get("amount") as string);
  const paymentMethod = (formData.get("paymentMethod") as PaymentMethod) || "UPI";
  const transactionRef = (formData.get("transactionRef") as string) || null;
  const paymentDateStr = formData.get("paymentDate") as string;
  const notes = (formData.get("notes") as string) || null;

  if (!festivalId || isNaN(amountRupees) || amountRupees <= 0) {
    return { error: "Please enter a valid amount and festival." };
  }

  const amountPaise = rupeesToPaise(amountRupees);
  const paymentDate = paymentDateStr ? new Date(paymentDateStr) : new Date();

  try {
    const yearMonth = `${paymentDate.getFullYear()}${String(paymentDate.getMonth() + 1).padStart(2, "0")}`;
    const countThisMonth = await prisma.festivalContribution.count();
    const receiptNumber = `FEST-${yearMonth}-${String(countThisMonth + 1).padStart(4, "0")}`;

    const contribution = await prisma.festivalContribution.create({
      data: {
        festivalId,
        flatId: flatId || null,
        contributorName: contributorName || null,
        amount: amountPaise,
        paymentDate,
        paymentMethod,
        transactionRef,
        receiptNumber,
        notes,
        recordedBy: session.user.id,
      },
    });

    // Credit to Festival Fund if exists
    const festivalFund = await prisma.fund.findFirst({
      where: { name: { contains: "Festival" } },
    });
    if (festivalFund) {
      await prisma.fund.update({
        where: { id: festivalFund.id },
        data: { balance: { increment: amountPaise } },
      });
    }

    revalidatePath("/dashboard/festivals");
    revalidatePath("/dashboard/finance");

    return {
      success: true,
      message: `Contribution of ₹${amountRupees.toLocaleString("en-IN")} recorded. Receipt: ${receiptNumber}`,
      receiptNumber,
    };
  } catch (error: any) {
    return { error: error.message || "Failed to record festival contribution." };
  }
}

/**
 * Record a festival expense
 */
export async function recordFestivalExpense(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const festivalId = formData.get("festivalId") as string;
  const description = formData.get("description") as string;
  const vendorName = formData.get("vendorName") as string;
  const amountRupees = parseFloat(formData.get("amount") as string);
  const paymentMethod = (formData.get("paymentMethod") as PaymentMethod) || "UPI";
  const paymentRef = (formData.get("paymentRef") as string) || null;

  if (!festivalId || isNaN(amountRupees) || amountRupees <= 0 || !description) {
    return { error: "Please enter valid festival expense details." };
  }

  const amountPaise = rupeesToPaise(amountRupees);

  try {
    await prisma.festivalExpense.create({
      data: {
        festivalId,
        description,
        vendorName: vendorName || null,
        amount: amountPaise,
        paymentDate: new Date(),
        paymentMethod,
        paymentRef,
        status: "APPROVED",
        createdBy: session.user.id,
      },
    });

    // Deduct from Festival Fund
    const festivalFund = await prisma.fund.findFirst({
      where: { name: { contains: "Festival" } },
    });
    if (festivalFund) {
      await prisma.fund.update({
        where: { id: festivalFund.id },
        data: { balance: { decrement: amountPaise } },
      });
    }

    revalidatePath("/dashboard/festivals");
    revalidatePath("/dashboard/finance");

    return { success: true, message: `Festival expense of ₹${amountRupees.toLocaleString("en-IN")} recorded.` };
  } catch (error: any) {
    return { error: error.message || "Failed to record expense." };
  }
}
