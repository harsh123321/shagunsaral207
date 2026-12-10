"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  generateDueDateReminder,
  generateOverdueReminder,
  ReminderData,
} from "@/lib/reminders/templates";
import {
  dispatchEmailReminder,
  dispatchWhatsAppReminder,
  formatIndianPhoneNumber,
} from "@/lib/reminders/dispatcher";

/**
 * Get full Reminder Dashboard data for a given billing period
 */
export async function getReminderDashboardData(selectedMonth?: string) {
  const session = await auth();
  if (
    !session ||
    (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")
  ) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const targetMonth = selectedMonth || currentMonthStr;

  try {
    // 1. Fetch Society Settings for Billing & Reminders
    const settingsRecords = await prisma.societySetting.findMany({
      where: {
        key: {
          in: [
            "billing_due_day",
            "late_penalty_enabled",
            "late_penalty_amount_paise",
            "late_penalty_grace_days",
            "automated_reminders_enabled",
            "society_bank_payment_instructions",
          ],
        },
      },
    });

    const settingsMap = new Map(settingsRecords.map((s) => [s.key, s.value]));
    const dueDay = parseInt(settingsMap.get("billing_due_day") || "10", 10);
    const penaltyEnabled = settingsMap.get("late_penalty_enabled") === "true";
    const penaltyAmountPaise = parseInt(settingsMap.get("late_penalty_amount_paise") || "10000", 10);
    const graceDays = parseInt(settingsMap.get("late_penalty_grace_days") || "0", 10);
    const automatedEnabled = settingsMap.get("automated_reminders_enabled") !== "false";
    const paymentInstructions =
      settingsMap.get("society_bank_payment_instructions") ||
      "State Bank of India | A/C: 40928371920 | IFSC: SBIN0001234 | UPI: 9428646087@sbi";

    // 2. Fetch all bills for target billing period
    const bills = await prisma.maintenanceBill.findMany({
      where: { billingPeriod: targetMonth },
      include: {
        flat: {
          include: {
            block: true,
            residents: {
              where: { isActive: true },
              include: { user: true },
            },
          },
        },
        penalties: true,
      },
      orderBy: [{ flat: { block: { name: "asc" } } }, { flat: { flatNumber: "asc" } }],
    });

    // 3. Categorize bills and compute balances
    const targetDate = new Date();
    const [periodYear, periodMonth] = targetMonth.split("-").map(Number);
    const dueDate = new Date(periodYear, periodMonth - 1, dueDay, 23, 59, 59);

    let fullyPaidCount = 0;
    let dueCount = 0;
    let overdueCount = 0;
    let partiallyPaidCount = 0;

    const outstandingEntries: any[] = [];

    for (const bill of bills) {
      const isPaid = bill.closingBalance <= 0 || bill.paymentStatus === "PAID";
      if (isPaid) {
        fullyPaidCount++;
        continue;
      }

      // Bill is outstanding (unpaid or partially paid)
      const penalties = bill.penalties || [];
      const outstandingPenaltyPaise = penalties
        .filter((p) => p.status === "OUTSTANDING")
        .reduce((sum, p) => sum + p.amountPaise, 0);

      const remainingPrincipalPaise = Math.max(
        0,
        bill.closingBalance - outstandingPenaltyPaise
      );

      // Determine overdue status based on current date and grace period
      const graceDate = new Date(dueDate.getTime() + graceDays * 86400000);
      const isOverdue = targetDate > graceDate;
      const isDueToday =
        targetDate.getDate() === dueDay &&
        targetDate.getMonth() === periodMonth - 1 &&
        targetDate.getFullYear() === periodYear;

      if (isOverdue) {
        overdueCount++;
      } else {
        dueCount++;
      }

      if (bill.totalPaid > 0) {
        partiallyPaidCount++;
      }

      // Resolve recipient contact info
      const primaryResident =
        bill.flat.residents.find((r) => r.isPrimary) || bill.flat.residents[0];

      const recipientName =
        primaryResident?.user?.name ||
        bill.flat.ownerName ||
        bill.flat.tenantName ||
        `Resident of ${bill.flat.flatCode}`;

      const recipientEmail =
        primaryResident?.user?.email ||
        bill.flat.ownerEmail ||
        bill.flat.tenantEmail ||
        null;

      const recipientPhone =
        primaryResident?.user?.phone ||
        bill.flat.ownerPhone ||
        bill.flat.tenantPhone ||
        null;

      outstandingEntries.push({
        billId: bill.id,
        flatId: bill.flat.id,
        flatCode: bill.flat.flatCode,
        blockName: bill.flat.block.name,
        floor: bill.flat.floor,
        flatNumber: bill.flat.flatNumber,
        occupancyStatus: bill.occupancyStatus,
        recipientName,
        recipientEmail,
        recipientPhone,
        hasEmail: Boolean(recipientEmail),
        hasPhone: Boolean(recipientPhone),
        maintenanceChargePaise: bill.currentCharge,
        paidAmountPaise: bill.totalPaid,
        remainingPrincipalPaise,
        penaltyPaise: outstandingPenaltyPaise,
        totalDuePaise: bill.closingBalance,
        isOverdue,
        isDueToday,
        paymentStatus: bill.paymentStatus,
        dueDate: bill.dueDate,
      });
    }

    // 4. Fetch Reminder Dispatch History for target month
    const reminders = await prisma.maintenanceReminder.findMany({
      where: { billingPeriod: targetMonth },
      include: {
        flat: true,
        sender: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const statusCounts = {
      queued: reminders.filter((r) => r.status === "QUEUED").length,
      sent: reminders.filter((r) => r.status === "SENT").length,
      delivered: reminders.filter((r) => r.status === "DELIVERED").length,
      failed: reminders.filter((r) => r.status === "FAILED").length,
    };

    // 5. Provider Integration Configurations
    const hasSmtp = Boolean(
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    );
    const hasWhatsApp = Boolean(
      process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
    );

    return {
      success: true,
      targetMonth,
      dueDay,
      penaltyEnabled,
      penaltyAmountPaise,
      graceDays,
      automatedEnabled,
      paymentInstructions,
      providers: {
        email: {
          isConfigured: hasSmtp,
          providerName: hasSmtp ? "SMTP Provider (Active)" : "SMTP Not Configured",
        },
        whatsapp: {
          isConfigured: hasWhatsApp,
          providerName: hasWhatsApp
            ? "WhatsApp Business Cloud API (Active)"
            : "WhatsApp Business API Not Configured",
        },
      },
      metrics: {
        totalBillsCount: bills.length,
        fullyPaidCount,
        dueCount,
        overdueCount,
        partiallyPaidCount,
        outstandingCount: outstandingEntries.length,
        ...statusCounts,
      },
      outstandingEntries,
      reminders: reminders.map((r) => ({
        id: r.id,
        flatId: r.flatId,
        flatCode: r.flat.flatCode,
        recipientName: r.recipientName,
        recipientEmail: r.recipientEmail,
        recipientPhone: r.recipientPhone,
        channel: r.channel,
        reminderType: r.reminderType,
        totalDuePaise: r.totalDuePaise,
        principalDuePaise: r.principalDuePaise,
        penaltyDuePaise: r.penaltyDuePaise,
        status: r.status,
        errorMessage: r.errorMessage,
        sentAt: r.sentAt,
        deliveredAt: r.deliveredAt,
        retryCount: r.retryCount,
        sentByName: r.sender?.name || (r.sentBy === "SYSTEM_AUTO" ? "Automated Job" : "Admin"),
        messagePreview: r.messageContent?.substring(0, 100) + "...",
        createdAt: r.createdAt,
      })),
    };
  } catch (error: any) {
    console.error("Error loading reminder dashboard data:", error);
    return { error: error.message || "Failed to load reminder dashboard data." };
  }
}

/**
 * Preview reminder messages before sending
 */
export async function previewReminderMessage({
  billingPeriod,
  reminderType,
  flatId,
}: {
  billingPeriod: string;
  reminderType: "DUE_DATE" | "OVERDUE";
  flatId: string;
}) {
  const session = await auth();
  if (
    !session ||
    (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")
  ) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    const bill = await prisma.maintenanceBill.findFirst({
      where: { flatId, billingPeriod },
      include: {
        flat: true,
        penalties: true,
      },
    });

    if (!bill) {
      return { error: "No bill found for this flat and billing period." };
    }

    const penalties = bill.penalties || [];
    const penaltyDuePaise = penalties
      .filter((p) => p.status === "OUTSTANDING")
      .reduce((sum, p) => sum + p.amountPaise, 0);

    const principalDuePaise = Math.max(0, bill.closingBalance - penaltyDuePaise);

    const reminderData: ReminderData = {
      flatCode: bill.flat.flatCode,
      billingMonth: billingPeriod,
      maintenanceCharge: bill.currentCharge / 100,
      amountPaid: bill.totalPaid / 100,
      outstandingPrincipal: principalDuePaise / 100,
      applicablePenalty: penaltyDuePaise / 100,
      totalDue: bill.closingBalance / 100,
    };

    const formatted =
      reminderType === "DUE_DATE"
        ? generateDueDateReminder(reminderData)
        : generateOverdueReminder(reminderData);

    return {
      success: true,
      preview: formatted,
    };
  } catch (error: any) {
    return { error: error.message || "Failed to preview reminder message." };
  }
}

/**
 * Bulk Dispatch Reminders for Outstanding Bills
 */
export async function sendBulkMaintenanceReminders(formData: FormData) {
  const session = await auth();
  if (
    !session ||
    (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")
  ) {
    return { error: "Unauthorized. Committee permissions required to dispatch reminders." };
  }

  const billingPeriod = formData.get("billingPeriod") as string;
  const reminderType = (formData.get("reminderType") as string) || "DUE_DATE"; // "DUE_DATE" | "OVERDUE"
  const channel = (formData.get("channel") as string) || "BOTH"; // "EMAIL" | "WHATSAPP" | "BOTH"
  const selectedFlatIdsJson = formData.get("selectedFlatIds") as string;
  const forceResend = formData.get("forceResend") === "true";

  if (!billingPeriod) {
    return { error: "Billing period is required." };
  }

  let targetFlatIds: string[] | null = null;
  if (selectedFlatIdsJson) {
    try {
      targetFlatIds = JSON.parse(selectedFlatIdsJson);
    } catch {
      // ignore
    }
  }

  try {
    // 1. Fetch outstanding bills (exclude paid bills)
    const billWhere: any = {
      billingPeriod,
      closingBalance: { gt: 0 },
      paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] },
    };

    if (targetFlatIds && targetFlatIds.length > 0) {
      billWhere.flatId = { in: targetFlatIds };
    }

    const bills = await prisma.maintenanceBill.findMany({
      where: billWhere,
      include: {
        flat: {
          include: {
            residents: {
              where: { isActive: true },
              include: { user: true },
            },
          },
        },
        penalties: true,
      },
    });

    if (bills.length === 0) {
      return {
        success: true,
        message: "No outstanding bills found requiring reminders. All accounts are settled.",
        dispatchedCount: 0,
        failedCount: 0,
      };
    }

    let dispatchedCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const bill of bills) {
      // Duplicate prevention: check if reminder of this type was already sent successfully this month
      if (!forceResend) {
        const existingSuccess = await prisma.maintenanceReminder.findFirst({
          where: {
            flatId: bill.flatId,
            billingPeriod,
            reminderType,
            status: { in: ["SENT", "DELIVERED"] },
          },
        });

        if (existingSuccess) {
          skippedCount++;
          continue;
        }
      }

      // Calculate principal vs penalty
      const penalties = bill.penalties || [];
      const penaltyDuePaise = penalties
        .filter((p) => p.status === "OUTSTANDING")
        .reduce((sum, p) => sum + p.amountPaise, 0);

      const principalDuePaise = Math.max(0, bill.closingBalance - penaltyDuePaise);

      // Contact details
      const primaryResident =
        bill.flat.residents.find((r) => r.isPrimary) || bill.flat.residents[0];
      const recipientName =
        primaryResident?.user?.name ||
        bill.flat.ownerName ||
        bill.flat.tenantName ||
        `Resident of ${bill.flat.flatCode}`;
      const recipientEmail =
        primaryResident?.user?.email ||
        bill.flat.ownerEmail ||
        bill.flat.tenantEmail ||
        null;
      const recipientPhone =
        primaryResident?.user?.phone ||
        bill.flat.ownerPhone ||
        bill.flat.tenantPhone ||
        null;

      const reminderData: ReminderData = {
        residentName: recipientName,
        flatCode: bill.flat.flatCode,
        billingMonth: billingPeriod,
        maintenanceCharge: bill.currentCharge / 100,
        amountPaid: bill.totalPaid / 100,
        outstandingPrincipal: principalDuePaise / 100,
        applicablePenalty: penaltyDuePaise / 100,
        totalDue: bill.closingBalance / 100,
      };

      const templates =
        reminderType === "DUE_DATE"
          ? generateDueDateReminder(reminderData)
          : generateOverdueReminder(reminderData);

      // Dispatch Email if requested
      if (channel === "EMAIL" || channel === "BOTH") {
        let emailStatus = "FAILED";
        let emailErr: string | undefined;

        if (recipientEmail) {
          const res = await dispatchEmailReminder({
            recipientEmail,
            subject: templates.subject,
            htmlContent: templates.emailHtml,
            textContent: templates.emailText,
          });
          emailStatus = res.status;
          emailErr = res.errorMessage;
        } else {
          emailErr = "No registered email address on file for this flat.";
        }

        await prisma.maintenanceReminder.create({
          data: {
            flatId: bill.flatId,
            billId: bill.id,
            billingPeriod,
            reminderType,
            channel: "EMAIL",
            recipientEmail,
            recipientPhone,
            recipientName,
            maintenanceChargePaise: bill.currentCharge,
            paidAmountPaise: bill.totalPaid,
            principalDuePaise,
            penaltyDuePaise,
            totalDuePaise: bill.closingBalance,
            status: emailStatus,
            errorMessage: emailErr,
            sentAt: emailStatus === "SENT" ? new Date() : null,
            sentBy: session.user.id,
            subject: templates.subject,
            messageContent: templates.emailText,
          },
        });

        if (emailStatus === "SENT") dispatchedCount++;
        else failedCount++;
      }

      // Dispatch WhatsApp if requested
      if (channel === "WHATSAPP" || channel === "BOTH") {
        let waStatus = "FAILED";
        let waErr: string | undefined;

        if (recipientPhone) {
          const res = await dispatchWhatsAppReminder({
            recipientPhone,
            messageText: templates.whatsappText,
          });
          waStatus = res.status;
          waErr = res.errorMessage;
        } else {
          waErr = "No registered phone number on file for this flat.";
        }

        await prisma.maintenanceReminder.create({
          data: {
            flatId: bill.flatId,
            billId: bill.id,
            billingPeriod,
            reminderType,
            channel: "WHATSAPP",
            recipientEmail,
            recipientPhone,
            recipientName,
            maintenanceChargePaise: bill.currentCharge,
            paidAmountPaise: bill.totalPaid,
            principalDuePaise,
            penaltyDuePaise,
            totalDuePaise: bill.closingBalance,
            status: waStatus,
            errorMessage: waErr,
            sentAt: waStatus === "DELIVERED" ? new Date() : null,
            deliveredAt: waStatus === "DELIVERED" ? new Date() : null,
            sentBy: session.user.id,
            subject: templates.subject,
            messageContent: templates.whatsappText,
          },
        });

        if (waStatus === "DELIVERED") dispatchedCount++;
        else failedCount++;
      }
    }

    // Audit Log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "UPDATE",
        entityType: "MaintenanceReminder",
        newValue: JSON.stringify({
          billingPeriod,
          reminderType,
          channel,
          dispatchedCount,
          failedCount,
          skippedCount,
        }),
        reason: `Bulk maintenance reminders dispatched by ${session.user.name} for period ${billingPeriod}`,
      },
    });

    revalidatePath("/dashboard/admin/reminders");

    return {
      success: true,
      message: `Reminders processed: ${dispatchedCount} dispatched successfully, ${failedCount} logged with provider error/missing contact, ${skippedCount} skipped (already sent).`,
      dispatchedCount,
      failedCount,
      skippedCount,
    };
  } catch (error: any) {
    console.error("Error in bulk reminder dispatch:", error);
    return { error: error.message || "Failed to dispatch reminders." };
  }
}

/**
 * Resend a single individual reminder
 */
export async function sendSingleMaintenanceReminder({
  flatId,
  billingPeriod,
  reminderType = "DUE_DATE",
  channel = "EMAIL",
}: {
  flatId: string;
  billingPeriod: string;
  reminderType?: "DUE_DATE" | "OVERDUE";
  channel?: "EMAIL" | "WHATSAPP";
}) {
  const session = await auth();
  if (
    !session ||
    (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")
  ) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    const bill = await prisma.maintenanceBill.findFirst({
      where: { flatId, billingPeriod },
      include: {
        flat: {
          include: {
            residents: {
              where: { isActive: true },
              include: { user: true },
            },
          },
        },
        penalties: true,
      },
    });

    if (!bill) return { error: "Bill not found for this flat." };
    if (bill.closingBalance <= 0) return { error: "This bill is already settled in full." };

    const penalties = bill.penalties || [];
    const penaltyDuePaise = penalties
      .filter((p) => p.status === "OUTSTANDING")
      .reduce((sum, p) => sum + p.amountPaise, 0);

    const principalDuePaise = Math.max(0, bill.closingBalance - penaltyDuePaise);

    const primaryResident =
      bill.flat.residents.find((r) => r.isPrimary) || bill.flat.residents[0];
    const recipientName =
      primaryResident?.user?.name ||
      bill.flat.ownerName ||
      bill.flat.tenantName ||
      `Resident of ${bill.flat.flatCode}`;
    const recipientEmail =
      primaryResident?.user?.email ||
      bill.flat.ownerEmail ||
      bill.flat.tenantEmail ||
      null;
    const recipientPhone =
      primaryResident?.user?.phone ||
      bill.flat.ownerPhone ||
      bill.flat.tenantPhone ||
      null;

    const reminderData: ReminderData = {
      residentName: recipientName,
      flatCode: bill.flat.flatCode,
      billingMonth: billingPeriod,
      maintenanceCharge: bill.currentCharge / 100,
      amountPaid: bill.totalPaid / 100,
      outstandingPrincipal: principalDuePaise / 100,
      applicablePenalty: penaltyDuePaise / 100,
      totalDue: bill.closingBalance / 100,
    };

    const templates =
      reminderType === "DUE_DATE"
        ? generateDueDateReminder(reminderData)
        : generateOverdueReminder(reminderData);

    let status = "FAILED";
    let errorMessage: string | undefined;

    if (channel === "EMAIL") {
      if (recipientEmail) {
        const res = await dispatchEmailReminder({
          recipientEmail,
          subject: templates.subject,
          htmlContent: templates.emailHtml,
          textContent: templates.emailText,
        });
        status = res.status;
        errorMessage = res.errorMessage;
      } else {
        errorMessage = "No registered email address on file.";
      }
    } else {
      if (recipientPhone) {
        const res = await dispatchWhatsAppReminder({
          recipientPhone,
          messageText: templates.whatsappText,
        });
        status = res.status;
        errorMessage = res.errorMessage;
      } else {
        errorMessage = "No registered mobile number on file.";
      }
    }

    const record = await prisma.maintenanceReminder.create({
      data: {
        flatId: bill.flatId,
        billId: bill.id,
        billingPeriod,
        reminderType,
        channel,
        recipientEmail,
        recipientPhone,
        recipientName,
        maintenanceChargePaise: bill.currentCharge,
        paidAmountPaise: bill.totalPaid,
        principalDuePaise,
        penaltyDuePaise,
        totalDuePaise: bill.closingBalance,
        status,
        errorMessage,
        sentAt: status === "SENT" || status === "DELIVERED" ? new Date() : null,
        deliveredAt: status === "DELIVERED" ? new Date() : null,
        sentBy: session.user.id,
        subject: templates.subject,
        messageContent: channel === "EMAIL" ? templates.emailText : templates.whatsappText,
      },
    });

    revalidatePath("/dashboard/admin/reminders");

    return {
      success: status === "SENT" || status === "DELIVERED",
      message:
        status === "SENT" || status === "DELIVERED"
          ? `Reminder dispatched successfully via ${channel} to ${recipientName} (${bill.flat.flatCode}).`
          : `Dispatch attempted: Provider status is ${status}. Note: ${errorMessage || "Provider error"}`,
      status,
      errorMessage,
      recordId: record.id,
    };
  } catch (error: any) {
    return { error: error.message || "Failed to send individual reminder." };
  }
}

/**
 * Retry a failed reminder
 */
export async function retryFailedReminder(reminderId: string) {
  const session = await auth();
  if (
    !session ||
    (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")
  ) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    const reminder = await prisma.maintenanceReminder.findUnique({
      where: { id: reminderId },
      include: { flat: true },
    });

    if (!reminder) return { error: "Reminder record not found." };

    let status = "FAILED";
    let errorMessage: string | undefined;

    if (reminder.channel === "EMAIL") {
      if (reminder.recipientEmail) {
        const res = await dispatchEmailReminder({
          recipientEmail: reminder.recipientEmail,
          subject: reminder.subject || "Shagun Saral 207 – Maintenance Reminder",
          htmlContent: reminder.messageContent,
          textContent: reminder.messageContent,
        });
        status = res.status;
        errorMessage = res.errorMessage;
      } else {
        errorMessage = "Missing recipient email address.";
      }
    } else {
      if (reminder.recipientPhone) {
        const res = await dispatchWhatsAppReminder({
          recipientPhone: reminder.recipientPhone,
          messageText: reminder.messageContent,
        });
        status = res.status;
        errorMessage = res.errorMessage;
      } else {
        errorMessage = "Missing recipient phone number.";
      }
    }

    await prisma.maintenanceReminder.update({
      where: { id: reminderId },
      data: {
        status,
        errorMessage,
        retryCount: { increment: 1 },
        sentAt: status === "SENT" || status === "DELIVERED" ? new Date() : reminder.sentAt,
        deliveredAt: status === "DELIVERED" ? new Date() : reminder.deliveredAt,
      },
    });

    revalidatePath("/dashboard/admin/reminders");

    return {
      success: status === "SENT" || status === "DELIVERED",
      message:
        status === "SENT" || status === "DELIVERED"
          ? `Retry successful! Reminder marked as ${status}.`
          : `Retry result: ${errorMessage || "Provider not configured."}`,
    };
  } catch (error: any) {
    return { error: error.message || "Failed to retry reminder." };
  }
}

/**
 * Toggle automated background reminders
 */
export async function toggleAutomatedReminders(enabled: boolean) {
  const session = await auth();
  if (
    !session ||
    (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")
  ) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  try {
    await prisma.societySetting.upsert({
      where: { key: "automated_reminders_enabled" },
      update: { value: enabled ? "true" : "false" },
      create: {
        key: "automated_reminders_enabled",
        value: enabled ? "true" : "false",
        description: "Whether automated maintenance reminders are dispatched on the 10th and overdue dates",
      },
    });

    revalidatePath("/dashboard/admin/reminders");
    return {
      success: true,
      message: `Automated maintenance reminders have been ${enabled ? "enabled" : "paused"}.`,
    };
  } catch (error: any) {
    return { error: error.message || "Failed to update automated reminder setting." };
  }
}
