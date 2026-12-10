"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { OccupancyStatus } from "@prisma/client";

export async function updateFlatOccupancy(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const flatId = formData.get("flatId") as string;
  const occupancyStatus = formData.get("occupancyStatus") as OccupancyStatus;
  const ownerName = formData.get("ownerName") as string;
  const ownerPhone = formData.get("ownerPhone") as string;
  const ownerEmail = formData.get("ownerEmail") as string;
  const tenantName = formData.get("tenantName") as string;
  const tenantPhone = formData.get("tenantPhone") as string;
  const tenantEmail = formData.get("tenantEmail") as string;

  if (!flatId || !occupancyStatus) {
    return { error: "Missing required flat details." };
  }

  try {
    const flat = await prisma.flat.update({
      where: { id: flatId },
      data: {
        occupancyStatus,
        ownerName: ownerName || null,
        ownerPhone: ownerPhone || null,
        ownerEmail: ownerEmail?.trim() ? ownerEmail.trim().toLowerCase() : null,
        tenantName: tenantName || null,
        tenantPhone: tenantPhone || null,
        tenantEmail: tenantEmail?.trim() ? tenantEmail.trim().toLowerCase() : null,
      },
      include: { block: true },
    });

    // Record occupancy history
    await prisma.occupancyHistory.create({
      data: {
        flatId: flat.id,
        newStatus: occupancyStatus,
        ownerName: ownerName || null,
        tenantName: tenantName || null,
        changedBy: session.user.id,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "UPDATE",
        entityType: "Flat",
        entityId: flat.id,
        newValue: JSON.stringify({
          flatCode: flat.flatCode,
          occupancyStatus,
          ownerName,
          tenantName,
          ownerEmail: flat.ownerEmail,
        }),
      },
    });

    revalidatePath("/dashboard/blocks");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/admin/reminders");

    return {
      success: true,
      message: `Flat ${flat.flatCode} updated successfully.`,
    };
  } catch (error: any) {
    console.error("Error updating flat:", error);
    return { error: error.message || "Failed to update flat." };
  }
}

/**
 * Direct server action to update resident/owner contact details (email, phone, name)
 * Used directly from the Reminders table and Flat Management.
 */
export async function updateFlatContactInfo({
  flatId,
  ownerName,
  ownerEmail,
  ownerPhone,
}: {
  flatId: string;
  ownerName?: string;
  ownerEmail?: string;
  ownerPhone?: string;
}) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    const trimmedEmail =
      ownerEmail !== undefined
        ? ownerEmail.trim()
          ? ownerEmail.trim().toLowerCase()
          : null
        : undefined;
    const trimmedPhone =
      ownerPhone !== undefined
        ? ownerPhone.trim()
          ? ownerPhone.trim()
          : null
        : undefined;
    const trimmedName =
      ownerName !== undefined
        ? ownerName.trim()
          ? ownerName.trim()
          : null
        : undefined;

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return { error: "Please provide a valid email address (e.g. resident@example.com)." };
    }

    const flat = await prisma.flat.update({
      where: { id: flatId },
      data: {
        ...(trimmedName !== undefined ? { ownerName: trimmedName } : {}),
        ...(trimmedEmail !== undefined ? { ownerEmail: trimmedEmail } : {}),
        ...(trimmedPhone !== undefined ? { ownerPhone: trimmedPhone } : {}),
      },
      include: { block: true },
    });

    revalidatePath("/dashboard/admin/reminders");
    revalidatePath("/dashboard/admin/flats");
    revalidatePath("/dashboard/maintenance");

    return {
      success: true,
      message: `Contact updated for Flat ${flat.flatCode} (${trimmedEmail || "No email"}).`,
      data: {
        id: flat.id,
        flatCode: flat.flatCode,
        ownerName: flat.ownerName,
        ownerEmail: flat.ownerEmail,
        ownerPhone: flat.ownerPhone,
      },
    };
  } catch (error: any) {
    console.error("Error updating flat contact:", error);
    return { error: error.message || "Failed to update contact info." };
  }
}

/**
 * Retrieve all flats with their block, floor, flatNumber, and contact info for admin view.
 */
export async function getFlatMapping() {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const flats = await prisma.flat.findMany({
    include: { block: true },
    orderBy: [{ block: { name: "asc" } }, { floor: "asc" }, { flatNumber: "asc" }],
  });

  return { success: true, data: flats };
}

/**
 * Bulk update flat codes, numbers, and emails.
 */
export async function updateFlatMapping(
  updates: {
    flatId: string;
    flatCode: string;
    flatNumber: string | number;
    ownerEmail?: string;
    ownerPhone?: string;
    ownerName?: string;
  }[]
) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const codeSet = new Set<string>();
  const numberSet = new Set<string>();
  for (const u of updates) {
    const flatNumStr = String(u.flatNumber);
    if (codeSet.has(u.flatCode) || numberSet.has(flatNumStr)) {
      return { error: "Duplicate flatCode or flatNumber in payload." };
    }
    codeSet.add(u.flatCode);
    numberSet.add(flatNumStr);
  }

  try {
    await prisma.$transaction(async (tx) => {
      for (const u of updates) {
        const flatNumberInt = parseInt(String(u.flatNumber), 10) || 0;
        const trimmedEmail =
          u.ownerEmail !== undefined
            ? u.ownerEmail.trim()
              ? u.ownerEmail.trim().toLowerCase()
              : null
            : undefined;

        await tx.flat.update({
          where: { id: u.flatId },
          data: {
            flatCode: u.flatCode,
            flatNumber: flatNumberInt,
            ...(trimmedEmail !== undefined ? { ownerEmail: trimmedEmail } : {}),
            ...(u.ownerPhone !== undefined ? { ownerPhone: u.ownerPhone.trim() || null } : {}),
            ...(u.ownerName !== undefined ? { ownerName: u.ownerName.trim() || null } : {}),
          },
        });
      }
    });

    revalidatePath("/dashboard/blocks");
    revalidatePath("/dashboard/admin/flats");
    revalidatePath("/dashboard/admin/reminders");
    return { success: true, message: "Flat details and contact emails updated successfully." };
  } catch (error: any) {
    return { error: error.message || "Failed to update flat mapping." };
  }
}
