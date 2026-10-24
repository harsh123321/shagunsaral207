"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

/**
 * Section 13: Manager & Staff Management
 * Restricts salary, contracts, and emergency contact details to authorized committee members.
 * Normal society members can only access the directory info (name, role, shift, contact).
 */

export async function getStaffMembers() {
  const session = await auth();
  const isCommittee =
    session?.user?.role === "SUPER_ADMIN" || session?.user?.role === "COMMITTEE_MEMBER";

  try {
    const staff = await prisma.staffMember.findMany({
      orderBy: [{ status: "asc" }, { category: "asc" }, { name: "asc" }],
    });

    const sanitized = staff.map((s) => ({
      ...s,
      salaryPaise: isCommittee ? s.salaryPaise : null,
      emergencyContact: isCommittee ? s.emergencyContact : null,
      notes: isCommittee ? s.notes : null,
      documentUrl: isCommittee ? s.documentUrl : null,
    }));

    return {
      success: true,
      data: sanitized,
      isCommittee,
    };
  } catch (error: any) {
    console.error("Error fetching staff:", error);
    return { error: error.message || "Failed to load staff records." };
  }
}

export async function addStaffMember(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const name = (formData.get("name") as string)?.trim();
  const category = (formData.get("category") as string)?.trim();
  const contactNumber = (formData.get("contactNumber") as string)?.trim();
  const status = (formData.get("status") as string)?.trim() || "ACTIVE";
  const startDateStr = formData.get("startDate") as string;
  const shiftSchedule = (formData.get("shiftSchedule") as string)?.trim() || null;
  const responsibilities = (formData.get("responsibilities") as string)?.trim() || null;
  const emergencyContact = (formData.get("emergencyContact") as string)?.trim() || null;
  const salaryRupees = parseFloat(formData.get("salaryRupees") as string);
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!name || !category || !contactNumber) {
    return { error: "Name, category, and contact number are required." };
  }

  const salaryPaise = isNaN(salaryRupees) ? null : Math.round(salaryRupees * 100);
  const startDate = startDateStr ? new Date(startDateStr) : new Date();

  try {
    const staff = await prisma.staffMember.create({
      data: {
        name,
        category,
        contactNumber,
        status,
        startDate,
        shiftSchedule,
        responsibilities,
        emergencyContact,
        salaryPaise,
        notes,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "StaffMember",
        entityId: staff.id,
        newValue: JSON.stringify({ name, category, contactNumber, status }),
        reason: `Added staff member: ${name} (${category})`,
      },
    });

    revalidatePath("/dashboard/staff");
    return { success: true, message: `Staff member ${name} added successfully.` };
  } catch (error: any) {
    console.error("Error adding staff:", error);
    return { error: error.message || "Failed to add staff member." };
  }
}

export async function updateStaffMember(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const id = formData.get("id") as string;
  const name = (formData.get("name") as string)?.trim();
  const category = (formData.get("category") as string)?.trim();
  const contactNumber = (formData.get("contactNumber") as string)?.trim();
  const status = (formData.get("status") as string)?.trim() || "ACTIVE";
  const shiftSchedule = (formData.get("shiftSchedule") as string)?.trim() || null;
  const responsibilities = (formData.get("responsibilities") as string)?.trim() || null;
  const emergencyContact = (formData.get("emergencyContact") as string)?.trim() || null;
  const salaryRupees = parseFloat(formData.get("salaryRupees") as string);
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!id || !name || !category || !contactNumber) {
    return { error: "ID, name, category, and contact number are required." };
  }

  const salaryPaise = isNaN(salaryRupees) ? null : Math.round(salaryRupees * 100);

  try {
    const previous = await prisma.staffMember.findUnique({ where: { id } });
    if (!previous) return { error: "Staff record not found." };

    const updated = await prisma.staffMember.update({
      where: { id },
      data: {
        name,
        category,
        contactNumber,
        status,
        shiftSchedule,
        responsibilities,
        emergencyContact,
        salaryPaise: salaryPaise ?? previous.salaryPaise,
        notes,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "UPDATE",
        entityType: "StaffMember",
        entityId: id,
        previousValue: JSON.stringify(previous),
        newValue: JSON.stringify(updated),
        reason: `Updated staff member ${name}`,
      },
    });

    revalidatePath("/dashboard/staff");
    return { success: true, message: `Staff member ${name} updated successfully.` };
  } catch (error: any) {
    return { error: error.message || "Failed to update staff record." };
  }
}

export async function deleteStaffMember(id: string, reason: string) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  if (!id) return { error: "ID is required." };
  if (!reason || reason.length < 5) return { error: "A mandatory reason (min 5 chars) is required." };

  try {
    const staff = await prisma.staffMember.findUnique({ where: { id } });
    if (!staff) return { error: "Record not found." };

    await prisma.staffMember.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "DELETE",
        entityType: "StaffMember",
        entityId: id,
        previousValue: JSON.stringify(staff),
        reason: `Removed staff ${staff.name}: ${reason}`,
      },
    });

    revalidatePath("/dashboard/staff");
    return { success: true, message: `Staff member ${staff.name} removed.` };
  } catch (error: any) {
    return { error: error.message || "Failed to delete staff member." };
  }
}
