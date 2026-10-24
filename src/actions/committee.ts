"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

/**
 * Section 12: Committee Member Details Management
 * Restricts private notes and full mutations to authorized committee members,
 * while allowing normal members to view the official society directory.
 */

export async function getCommitteeMembers() {
  const session = await auth();
  const isCommittee =
    session?.user?.role === "SUPER_ADMIN" || session?.user?.role === "COMMITTEE_MEMBER";

  try {
    const members = await prisma.committeeMember.findMany({
      orderBy: [{ isActive: "desc" }, { designation: "asc" }, { name: "asc" }],
    });

    // Sanitize private notes for normal society members
    const sanitized = members.map((m) => ({
      ...m,
      notes: isCommittee ? m.notes : null,
    }));

    return {
      success: true,
      data: sanitized,
      isCommittee,
    };
  } catch (error: any) {
    console.error("Error fetching committee members:", error);
    return { error: error.message || "Failed to load committee members." };
  }
}

export async function addCommitteeMember(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const name = (formData.get("name") as string)?.trim();
  const designation = (formData.get("designation") as string)?.trim();
  const flatNumber = (formData.get("flatNumber") as string)?.trim() || null;
  const phone = (formData.get("phone") as string)?.trim();
  const email = (formData.get("email") as string)?.trim() || null;
  const termStartStr = formData.get("termStart") as string;
  const termEndStr = formData.get("termEnd") as string;
  const responsibilities = (formData.get("responsibilities") as string)?.trim() || null;
  const photoUrl = (formData.get("photoUrl") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!name || !designation || !phone) {
    return { error: "Name, designation, and phone number are required." };
  }

  const termStart = termStartStr ? new Date(termStartStr) : new Date();
  const termEnd = termEndStr ? new Date(termEndStr) : null;

  try {
    const member = await prisma.committeeMember.create({
      data: {
        name,
        designation,
        flatNumber,
        phone,
        email,
        termStart,
        termEnd,
        responsibilities,
        photoUrl,
        notes,
        createdById: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "CommitteeMember",
        entityId: member.id,
        newValue: JSON.stringify({ name, designation, phone }),
        reason: `Added committee member: ${name} (${designation})`,
      },
    });

    revalidatePath("/dashboard/committee");
    return { success: true, message: `Committee member ${name} added successfully.` };
  } catch (error: any) {
    console.error("Error adding committee member:", error);
    return { error: error.message || "Failed to add committee member." };
  }
}

export async function updateCommitteeMember(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const id = formData.get("id") as string;
  const name = (formData.get("name") as string)?.trim();
  const designation = (formData.get("designation") as string)?.trim();
  const flatNumber = (formData.get("flatNumber") as string)?.trim() || null;
  const phone = (formData.get("phone") as string)?.trim();
  const email = (formData.get("email") as string)?.trim() || null;
  const termStartStr = formData.get("termStart") as string;
  const termEndStr = formData.get("termEnd") as string;
  const responsibilities = (formData.get("responsibilities") as string)?.trim() || null;
  const photoUrl = (formData.get("photoUrl") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;
  const isActive = formData.get("isActive") === "true";

  if (!id || !name || !designation || !phone) {
    return { error: "ID, name, designation, and phone number are required." };
  }

  try {
    const previous = await prisma.committeeMember.findUnique({ where: { id } });
    if (!previous) return { error: "Record not found." };

    const updated = await prisma.committeeMember.update({
      where: { id },
      data: {
        name,
        designation,
        flatNumber,
        phone,
        email,
        termStart: termStartStr ? new Date(termStartStr) : previous.termStart,
        termEnd: termEndStr ? new Date(termEndStr) : null,
        responsibilities,
        photoUrl,
        notes,
        isActive,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "UPDATE",
        entityType: "CommitteeMember",
        entityId: id,
        previousValue: JSON.stringify(previous),
        newValue: JSON.stringify(updated),
        reason: `Updated committee member ${name}`,
      },
    });

    revalidatePath("/dashboard/committee");
    return { success: true, message: `Committee member ${name} updated successfully.` };
  } catch (error: any) {
    console.error("Error updating committee member:", error);
    return { error: error.message || "Failed to update committee member." };
  }
}

export async function deleteCommitteeMember(id: string, reason: string) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  if (!id) return { error: "ID is required." };
  if (!reason || reason.length < 5) return { error: "A mandatory reason (min 5 chars) is required." };

  try {
    const member = await prisma.committeeMember.findUnique({ where: { id } });
    if (!member) return { error: "Record not found." };

    await prisma.committeeMember.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "DELETE",
        entityType: "CommitteeMember",
        entityId: id,
        previousValue: JSON.stringify(member),
        reason: `Deleted committee member ${member.name}: ${reason}`,
      },
    });

    revalidatePath("/dashboard/committee");
    return { success: true, message: `Committee member ${member.name} removed.` };
  } catch (error: any) {
    return { error: error.message || "Failed to delete committee member." };
  }
}
