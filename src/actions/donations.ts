"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { rupeesToPaise } from "@/lib/utils";
import type { PaymentMethod, DonationVisibility } from "@prisma/client";

/**
 * Record a society donation
 */
export async function recordDonation(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const flatId = formData.get("flatId") as string;
  const donorName = formData.get("donorName") as string;
  const amountRupees = parseFloat(formData.get("amount") as string);
  const paymentMethod = (formData.get("paymentMethod") as PaymentMethod) || "UPI";
  const transactionRef = (formData.get("transactionRef") as string) || null;
  const purpose = (formData.get("purpose") as string) || "General Society Welfare";
  const isRestricted = formData.get("isRestricted") === "true";
  const visibility = (formData.get("visibility") as DonationVisibility) || "PUBLIC";
  const donationDateStr = formData.get("donationDate") as string;
  const notes = (formData.get("notes") as string) || null;

  if (isNaN(amountRupees) || amountRupees <= 0 || (!donorName && !flatId)) {
    return { error: "Please provide valid donor details and amount." };
  }

  const amountPaise = rupeesToPaise(amountRupees);
  const donationDate = donationDateStr ? new Date(donationDateStr) : new Date();

  try {
    const yearMonth = `${donationDate.getFullYear()}${String(donationDate.getMonth() + 1).padStart(2, "0")}`;
    const countThisMonth = await prisma.donation.count();
    const receiptNumber = `DON-${yearMonth}-${String(countThisMonth + 1).padStart(4, "0")}`;

    const donation = await prisma.donation.create({
      data: {
        receiptNumber,
        flatId: flatId || null,
        donorName: donorName || null,
        amount: amountPaise,
        donationDate,
        paymentMethod,
        transactionRef,
        purpose,
        isRestricted,
        visibility,
        remainingAmount: isRestricted ? amountPaise : 0,
        notes,
        recordedBy: session.user.id,
      },
    });

    // Credit to General Operating Fund or Infrastructure Fund
    const targetFund = await prisma.fund.findFirst({
      where: isRestricted ? { name: { contains: "Sinking" } } : { name: { contains: "General" } },
    });
    if (targetFund) {
      await prisma.fund.update({
        where: { id: targetFund.id },
        data: { balance: { increment: amountPaise } },
      });
    }

    revalidatePath("/dashboard/donations");
    revalidatePath("/dashboard/finance");

    return {
      success: true,
      message: `Donation of ₹${amountRupees.toLocaleString("en-IN")} recorded with thanks. Receipt: ${receiptNumber}`,
      receiptNumber,
    };
  } catch (error: any) {
    return { error: error.message || "Failed to record donation." };
  }
}
