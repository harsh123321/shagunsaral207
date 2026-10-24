"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ComplaintStatus } from "@prisma/client";

export async function submitComplaint(formData: FormData) {
  const session = await auth();
  if (!session) return { error: "Authentication required." };

  const title = formData.get("title") as string;
  const category = (formData.get("category") as string) || "General Maintenance";
  const description = formData.get("description") as string;

  if (!title || !description) {
    return { error: "Please enter a subject and detailed description." };
  }

  try {
    const yearMonth = `${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const countThisMonth = await prisma.complaint.count();
    const referenceId = `TKT-${yearMonth}-${String(countThisMonth + 1).padStart(4, "0")}`;

    const complaint = await prisma.complaint.create({
      data: {
        referenceId,
        category,
        title,
        description,
        status: "SUBMITTED",
        submittedById: session.user.id,
      },
    });

    revalidatePath("/dashboard/complaints");
    return { success: true, message: `Ticket ${referenceId} raised successfully.` };
  } catch (error: any) {
    return { error: error.message || "Failed to submit complaint." };
  }
}

export async function updateComplaintStatus(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const complaintId = formData.get("complaintId") as string;
  const status = formData.get("status") as ComplaintStatus;
  const resolutionNote = formData.get("resolutionNote") as string;

  if (!complaintId || !status) return { error: "Invalid request." };

  try {
    await prisma.complaint.update({
      where: { id: complaintId },
      data: {
        status,
        resolvedAt: status === "RESOLVED" || status === "CLOSED" ? new Date() : null,
      },
    });

    if (resolutionNote) {
      await prisma.complaintResponse.create({
        data: {
          complaintId,
          responderId: session.user.id,
          message: resolutionNote,
        },
      });
    }

    revalidatePath("/dashboard/complaints");
    return { success: true, message: "Complaint updated successfully." };
  } catch (error: any) {
    return { error: error.message || "Failed to update complaint." };
  }
}
