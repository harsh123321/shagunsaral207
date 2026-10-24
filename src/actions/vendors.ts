"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

/**
 * Section 14: Agency & Vendor Management
 * Provides service provider directory, emergency contacts, contract renewal alerts,
 * and tracks vendor-wise expenses. Restricts confidential contract financials to committee.
 */

export async function getVendorAgencies() {
  const session = await auth();
  const isCommittee =
    session?.user?.role === "SUPER_ADMIN" || session?.user?.role === "COMMITTEE_MEMBER";

  try {
    const vendors = await prisma.vendorAgency.findMany({
      orderBy: [{ isActive: "desc" }, { category: "asc" }, { name: "asc" }],
    });

    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const sanitized = vendors.map((v) => {
      const isExpiringSoon =
        v.renewalDate && v.renewalDate >= now && v.renewalDate <= thirtyDaysFromNow;
      const isExpired = v.contractEnd && v.contractEnd < now;

      return {
        ...v,
        contractAmountPaise: isCommittee ? v.contractAmountPaise : null,
        paymentTerms: isCommittee ? v.paymentTerms : null,
        notes: isCommittee ? v.notes : null,
        agreementUrl: isCommittee ? v.agreementUrl : null,
        isExpiringSoon,
        isExpired,
      };
    });

    return {
      success: true,
      data: sanitized,
      isCommittee,
    };
  } catch (error: any) {
    console.error("Error fetching vendors:", error);
    return { error: error.message || "Failed to load vendors." };
  }
}

export async function addVendorAgency(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const name = (formData.get("name") as string)?.trim();
  const category = (formData.get("category") as string)?.trim();
  const contactPerson = (formData.get("contactPerson") as string)?.trim() || null;
  const phone = (formData.get("phone") as string)?.trim();
  const email = (formData.get("email") as string)?.trim() || null;
  const address = (formData.get("address") as string)?.trim() || null;
  const contractStartStr = formData.get("contractStart") as string;
  const contractEndStr = formData.get("contractEnd") as string;
  const renewalDateStr = formData.get("renewalDate") as string;
  const amountRupees = parseFloat(formData.get("contractAmountRupees") as string);
  const paymentTerms = (formData.get("paymentTerms") as string)?.trim() || null;
  const serviceFrequency = (formData.get("serviceFrequency") as string)?.trim() || null;
  const emergencyContact = (formData.get("emergencyContact") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!name || !category || !phone) {
    return { error: "Agency name, category, and phone number are required." };
  }

  const contractAmountPaise = isNaN(amountRupees) ? null : Math.round(amountRupees * 100);
  const contractStart = contractStartStr ? new Date(contractStartStr) : null;
  const contractEnd = contractEndStr ? new Date(contractEndStr) : null;
  const renewalDate = renewalDateStr ? new Date(renewalDateStr) : contractEnd;

  try {
    const vendor = await prisma.vendorAgency.create({
      data: {
        name,
        category,
        contactPerson,
        phone,
        email,
        address,
        contractStart,
        contractEnd,
        renewalDate,
        contractAmountPaise,
        paymentTerms,
        serviceFrequency,
        emergencyContact,
        notes,
        isActive: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "VendorAgency",
        entityId: vendor.id,
        newValue: JSON.stringify({ name, category, phone }),
        reason: `Added vendor/agency: ${name} (${category})`,
      },
    });

    revalidatePath("/dashboard/vendors");
    return { success: true, message: `Agency ${name} added successfully.` };
  } catch (error: any) {
    console.error("Error adding vendor:", error);
    return { error: error.message || "Failed to add vendor/agency." };
  }
}

export async function updateVendorAgency(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const id = formData.get("id") as string;
  const name = (formData.get("name") as string)?.trim();
  const category = (formData.get("category") as string)?.trim();
  const contactPerson = (formData.get("contactPerson") as string)?.trim() || null;
  const phone = (formData.get("phone") as string)?.trim();
  const email = (formData.get("email") as string)?.trim() || null;
  const address = (formData.get("address") as string)?.trim() || null;
  const contractStartStr = formData.get("contractStart") as string;
  const contractEndStr = formData.get("contractEnd") as string;
  const renewalDateStr = formData.get("renewalDate") as string;
  const amountRupees = parseFloat(formData.get("contractAmountRupees") as string);
  const paymentTerms = (formData.get("paymentTerms") as string)?.trim() || null;
  const serviceFrequency = (formData.get("serviceFrequency") as string)?.trim() || null;
  const emergencyContact = (formData.get("emergencyContact") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;
  const isActive = formData.get("isActive") === "true";

  if (!id || !name || !category || !phone) {
    return { error: "ID, agency name, category, and phone number are required." };
  }

  const contractAmountPaise = isNaN(amountRupees) ? null : Math.round(amountRupees * 100);

  try {
    const previous = await prisma.vendorAgency.findUnique({ where: { id } });
    if (!previous) return { error: "Record not found." };

    const updated = await prisma.vendorAgency.update({
      where: { id },
      data: {
        name,
        category,
        contactPerson,
        phone,
        email,
        address,
        contractStart: contractStartStr ? new Date(contractStartStr) : previous.contractStart,
        contractEnd: contractEndStr ? new Date(contractEndStr) : previous.contractEnd,
        renewalDate: renewalDateStr ? new Date(renewalDateStr) : previous.renewalDate,
        contractAmountPaise: contractAmountPaise ?? previous.contractAmountPaise,
        paymentTerms,
        serviceFrequency,
        emergencyContact,
        notes,
        isActive,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "UPDATE",
        entityType: "VendorAgency",
        entityId: id,
        previousValue: JSON.stringify(previous),
        newValue: JSON.stringify(updated),
        reason: `Updated vendor ${name}`,
      },
    });

    revalidatePath("/dashboard/vendors");
    return { success: true, message: `Agency ${name} updated successfully.` };
  } catch (error: any) {
    return { error: error.message || "Failed to update vendor agency." };
  }
}

export async function deleteVendorAgency(id: string, reason: string) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  if (!id) return { error: "ID is required." };
  if (!reason || reason.length < 5) return { error: "A mandatory reason (min 5 chars) is required." };

  try {
    const vendor = await prisma.vendorAgency.findUnique({ where: { id } });
    if (!vendor) return { error: "Record not found." };

    await prisma.vendorAgency.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "DELETE",
        entityType: "VendorAgency",
        entityId: id,
        previousValue: JSON.stringify(vendor),
        reason: `Removed vendor ${vendor.name}: ${reason}`,
      },
    });

    revalidatePath("/dashboard/vendors");
    return { success: true, message: `Agency ${vendor.name} removed.` };
  } catch (error: any) {
    return { error: error.message || "Failed to delete agency." };
  }
}
