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
  const tenantName = formData.get("tenantName") as string;
  const tenantPhone = formData.get("tenantPhone") as string;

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
        tenantName: tenantName || null,
        tenantPhone: tenantPhone || null,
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
        }),
      },
    });

    revalidatePath("/dashboard/blocks");
    revalidatePath("/dashboard");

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
 * Retrieve all flats with their block, floor and flatNumber for admin mapping view.
 * Only accessible to committee roles.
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
 * Bulk update flat codes and numbers.
 * Validates uniqueness before applying.
 */
export async function updateFlatMapping(updates: { flatId: string; flatCode: string; flatNumber: string | number }[]) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  // Basic validation: ensure no duplicate flatCodes or flatNumbers.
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
        await tx.flat.update({
          where: { id: u.flatId },
          data: { flatCode: u.flatCode, flatNumber: flatNumberInt },
        });
      }
    });
    revalidatePath("/dashboard/blocks");
    revalidatePath("/dashboard/admin/flats");
    return { success: true, message: "Flat mapping updated successfully." };
  } catch (error: any) {
    return { error: error.message || "Failed to update flat mapping." };
  }
}
