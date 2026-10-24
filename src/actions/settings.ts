"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export interface SocietySettingsMap {
  society_name: string;
  society_location: string;
  billing_due_day: string; // Default "10"
  billing_grace_period_days: string; // Default "0"
  late_penalty_enabled: string; // "true" | "false"
  late_penalty_amount_paise: string; // "10000" (₹100)
  late_penalty_frequency: string; // "ONCE_PER_BILL" | "RECURRING_MONTHLY"
  late_penalty_grace_days: string; // Default "0"
  late_penalty_effective_date: string;
  late_penalty_partial_payment: string; // "APPLY_ON_REMAINING" | "NO_PENALTY_IF_PARTIAL"
  late_penalty_policy_notes: string;
  expense_dual_approval_required: string; // "true"
  expense_emergency_allowed: string; // "true"
  expense_emergency_max_paise: string; // "2500000" (₹25,000)
  backup_automated_daily_enabled: string; // "true"
  backup_daily_schedule_time: string; // "02:00"
  backup_retention_days: string; // "30"
}

const DEFAULT_SETTINGS: SocietySettingsMap = {
  society_name: "Shagun Saral 207",
  society_location: "Gandhinagar, Gujarat, India",
  billing_due_day: "10",
  billing_grace_period_days: "0",
  late_penalty_enabled: "false",
  late_penalty_amount_paise: "10000",
  late_penalty_frequency: "ONCE_PER_BILL",
  late_penalty_grace_days: "0",
  late_penalty_effective_date: "",
  late_penalty_partial_payment: "APPLY_ON_REMAINING",
  late_penalty_policy_notes: "₹100 late penalty is pending committee formal confirmation. Not applied retroactively.",
  expense_dual_approval_required: "true",
  expense_emergency_allowed: "true",
  expense_emergency_max_paise: "2500000",
  backup_automated_daily_enabled: "true",
  backup_daily_schedule_time: "02:00",
  backup_retention_days: "30",
};

/**
 * Retrieve all society settings with default fallbacks
 */
export async function getSocietySettings(): Promise<{ success: boolean; data: SocietySettingsMap; error?: string }> {
  const session = await auth();
  if (!session) {
    return { success: false, data: DEFAULT_SETTINGS, error: "Authentication required." };
  }

  try {
    const records = await prisma.societySetting.findMany();
    const map = { ...DEFAULT_SETTINGS };

    for (const record of records) {
      if (record.key in map) {
        (map as any)[record.key] = record.value;
      }
    }

    return { success: true, data: map };
  } catch (error: any) {
    console.error("Error loading society settings:", error);
    return { success: true, data: DEFAULT_SETTINGS, error: error.message };
  }
}

/**
 * Update society configuration with strict committee authorization and audit logging
 */
export async function updateSocietySettings(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required to update society policies." };
  }

  const updates: Record<string, string> = {};
  const currentSettingsRes = await getSocietySettings();
  const currentMap = currentSettingsRes.data;

  // Extract form fields
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    const val = formData.get(key);
    if (val !== null && val !== undefined) {
      updates[key] = String(val).trim();
    }
  }

  // Handle checkboxes for booleans
  updates.late_penalty_enabled = formData.get("late_penalty_enabled") === "true" ? "true" : "false";
  updates.expense_dual_approval_required = formData.get("expense_dual_approval_required") === "false" ? "false" : "true";
  updates.expense_emergency_allowed = formData.get("expense_emergency_allowed") === "false" ? "false" : "true";
  updates.backup_automated_daily_enabled = formData.get("backup_automated_daily_enabled") === "false" ? "false" : "true";

  // Validate due day (between 1 and 28)
  const dueDayNum = parseInt(updates.billing_due_day || "10", 10);
  if (isNaN(dueDayNum) || dueDayNum < 1 || dueDayNum > 28) {
    return { error: "Billing due day must be between 1 and 28 of the month." };
  }

  try {
    const changes: Record<string, { from: string; to: string }> = {};

    for (const [key, value] of Object.entries(updates)) {
      const prevVal = (currentMap as any)[key] || "";
      if (prevVal !== value) {
        changes[key] = { from: prevVal, to: value };

        await prisma.societySetting.upsert({
          where: { key },
          update: {
            value,
            updatedBy: session.user.id,
          },
          create: {
            key,
            value,
            description: `Configured via Society Settings Hub`,
            updatedBy: session.user.id,
          },
        });
      }
    }

    if (Object.keys(changes).length > 0) {
      await prisma.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "SETTING_UPDATE",
          entityType: "SocietySetting",
          entityId: "SYSTEM_POLICIES",
          newValue: JSON.stringify(changes),
          reason: "Society policies updated via committee administration panel",
        },
      });
    }

    revalidatePath("/dashboard/admin/settings");
    revalidatePath("/dashboard/maintenance");
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: "Society settings updated successfully with full audit trail.",
    };
  } catch (error: any) {
    console.error("Error updating settings:", error);
    return { error: error.message || "Failed to update society settings." };
  }
}
