import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  generateDueDateReminder,
  generateOverdueReminder,
  ReminderData,
} from "@/lib/reminders/templates";
import {
  dispatchEmailReminder,
  dispatchWhatsAppReminder,
} from "@/lib/reminders/dispatcher";

export const dynamic = "force-dynamic";

/**
 * Automated Maintenance Reminders Background Scheduler
 * Runs in society local time zone: Asia/Kolkata
 * Triggered daily by external scheduler, local cron, or background task.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const authHeader = request.headers.get("authorization");
  const secretParam = searchParams.get("secret");
  const configuredSecret = process.env.CRON_SECRET || "shagun-saral-daily-cron-207";

  const isAuthorized =
    secretParam === configuredSecret ||
    authHeader === `Bearer ${configuredSecret}` ||
    process.env.NODE_ENV !== "production";

  if (!isAuthorized) {
    return NextResponse.json({ error: "Unauthorized cron execution." }, { status: 401 });
  }

  try {
    // 1. Check if automated reminders are enabled in society settings
    const autoSetting = await prisma.societySetting.findUnique({
      where: { key: "automated_reminders_enabled" },
    });
    if (autoSetting?.value === "false") {
      return NextResponse.json({
        success: true,
        message: "Automated maintenance reminders are paused by committee in settings.",
        executedAt: new Date().toISOString(),
      });
    }

    // 2. Determine date in Asia/Kolkata time zone
    const kolkataDateStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()); // Returns "YYYY-MM-DD"

    const [year, month, day] = kolkataDateStr.split("-").map(Number);
    const currentBillingPeriod = `${year}-${String(month).padStart(2, "0")}`;

    // 3. Fetch Billing Due Day and Penalty Policy Settings
    const settings = await prisma.societySetting.findMany({
      where: {
        key: {
          in: [
            "billing_due_day",
            "late_penalty_enabled",
            "late_penalty_amount_paise",
            "late_penalty_grace_days",
          ],
        },
      },
    });

    const settingsMap = new Map(settings.map((s) => [s.key, s.value]));
    const dueDay = parseInt(settingsMap.get("billing_due_day") || "10", 10);
    const penaltyEnabled = settingsMap.get("late_penalty_enabled") === "true";
    const penaltyAmountPaise = parseInt(settingsMap.get("late_penalty_amount_paise") || "10000", 10);
    const graceDays = parseInt(settingsMap.get("late_penalty_grace_days") || "0", 10);

    const isDueDay = day === dueDay;
    const isOverdueDay = day > dueDay + graceDays;

    if (!isDueDay && !isOverdueDay) {
      return NextResponse.json({
        success: true,
        message: `Today (${kolkataDateStr}) is day ${day}. Due-date reminder runs on ${dueDay}th; Overdue reminder runs after ${dueDay + graceDays}th.`,
        executedAt: new Date().toISOString(),
      });
    }

    const reminderType = isOverdueDay ? "OVERDUE" : "DUE_DATE";

    // 4. If overdue, apply penalties safely before generating reminders (duplicate protected)
    if (isOverdueDay && penaltyEnabled) {
      const overdueBills = await prisma.maintenanceBill.findMany({
        where: {
          billingPeriod: currentBillingPeriod,
          closingBalance: { gt: 0 },
          paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] },
        },
        include: { penalties: true },
      });

      for (const bill of overdueBills) {
        const hasExistingPenalty = bill.penalties.some(
          (p) => p.status === "OUTSTANDING" || p.status === "PAID"
        );

        if (!hasExistingPenalty) {
          await prisma.$transaction(async (tx) => {
            const penalty = await tx.billPenalty.create({
              data: {
                billId: bill.id,
                amountPaise: penaltyAmountPaise,
                appliedDate: new Date(),
                status: "OUTSTANDING",
                policyVersion: "v1.0 (Automated Cron Overdue Policy)",
                appliedBy: "SYSTEM_AUTO",
                notes: `Automated ₹${penaltyAmountPaise / 100} late charge applied on day ${day} for overdue period ${currentBillingPeriod}`,
              },
            });

            await tx.maintenanceBill.update({
              where: { id: bill.id },
              data: {
                totalDue: { increment: penaltyAmountPaise },
                closingBalance: { increment: penaltyAmountPaise },
                paymentStatus: "OVERDUE",
              },
            });
          });
        }
      }
    }

    // 5. Fetch all outstanding bills for current billing period
    const bills = await prisma.maintenanceBill.findMany({
      where: {
        billingPeriod: currentBillingPeriod,
        closingBalance: { gt: 0 },
      },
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

    let sentCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const bill of bills) {
      // Check duplicate send prevention for this cycle
      const alreadySent = await prisma.maintenanceReminder.findFirst({
        where: {
          flatId: bill.flatId,
          billingPeriod: currentBillingPeriod,
          reminderType,
          status: { in: ["SENT", "DELIVERED"] },
        },
      });

      if (alreadySent) {
        skippedCount++;
        continue;
      }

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
        billingMonth: currentBillingPeriod,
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

      // Attempt Email Dispatch
      if (recipientEmail) {
        const emailResult = await dispatchEmailReminder({
          recipientEmail,
          subject: templates.subject,
          htmlContent: templates.emailHtml,
          textContent: templates.emailText,
        });

        await prisma.maintenanceReminder.create({
          data: {
            flatId: bill.flatId,
            billId: bill.id,
            billingPeriod: currentBillingPeriod,
            reminderType,
            channel: "EMAIL",
            recipientEmail,
            recipientName,
            maintenanceChargePaise: bill.currentCharge,
            paidAmountPaise: bill.totalPaid,
            principalDuePaise,
            penaltyDuePaise,
            totalDuePaise: bill.closingBalance,
            status: emailResult.status,
            errorMessage: emailResult.errorMessage,
            sentAt: emailResult.status === "SENT" ? new Date() : null,
            sentBy: "SYSTEM_AUTO",
            subject: templates.subject,
            messageContent: templates.emailText,
          },
        });

        if (emailResult.status === "SENT") sentCount++;
        else failedCount++;
      }

      // Attempt WhatsApp Dispatch
      if (recipientPhone) {
        const waResult = await dispatchWhatsAppReminder({
          recipientPhone,
          messageText: templates.whatsappText,
        });

        await prisma.maintenanceReminder.create({
          data: {
            flatId: bill.flatId,
            billId: bill.id,
            billingPeriod: currentBillingPeriod,
            reminderType,
            channel: "WHATSAPP",
            recipientPhone,
            recipientName,
            maintenanceChargePaise: bill.currentCharge,
            paidAmountPaise: bill.totalPaid,
            principalDuePaise,
            penaltyDuePaise,
            totalDuePaise: bill.closingBalance,
            status: waResult.status,
            errorMessage: waResult.errorMessage,
            sentAt: waResult.status === "DELIVERED" ? new Date() : null,
            deliveredAt: waResult.status === "DELIVERED" ? new Date() : null,
            sentBy: "SYSTEM_AUTO",
            subject: templates.subject,
            messageContent: templates.whatsappText,
          },
        });

        if (waResult.status === "DELIVERED") sentCount++;
        else failedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      billingPeriod: currentBillingPeriod,
      kolkataDate: kolkataDateStr,
      reminderType,
      sentCount,
      failedCount,
      skippedCount,
      executedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Cron reminder error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to execute automated reminder cron." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return GET(request);
}
