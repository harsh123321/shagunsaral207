/**
 * Shagun Saral 207 — Official Maintenance Reminder Templates
 * Strictly formatted per Society Committee specifications
 */

export interface ReminderData {
  residentName?: string;
  flatCode: string;
  billingMonth: string; // e.g. "October 2026" or "2026-10"
  maintenanceCharge: number; // In Rupees
  amountPaid: number; // In Rupees
  outstandingPrincipal: number; // In Rupees
  applicablePenalty: number; // In Rupees
  totalDue: number; // In Rupees
  paymentInstructions?: string;
}

export function formatBillingMonthDisplay(period: string): string {
  if (!period) return "";
  const parts = period.split("-");
  if (parts.length === 2) {
    const year = parseInt(parts[0]);
    const month = parseInt(parts[1]);
    const d = new Date(year, month - 1, 1);
    return d.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  }
  return period;
}

/**
 * 1. Due-Date Reminder (Sent on or before the 10th of the month)
 */
export function generateDueDateReminder(data: ReminderData): {
  subject: string;
  emailText: string;
  emailHtml: string;
  whatsappText: string;
} {
  const monthDisplay = formatBillingMonthDisplay(data.billingMonth);
  const subject = `Shagun Saral 207 – Maintenance Reminder`;

  const emailText = `Subject: ${subject}

Dear Resident,

This is a reminder that your maintenance payment for ${monthDisplay} is due on the 10th.

Flat: ${data.flatCode}
Maintenance charge: ₹${data.maintenanceCharge.toLocaleString("en-IN")}
Amount paid: ₹${data.amountPaid.toLocaleString("en-IN")}
Outstanding principal: ₹${data.outstandingPrincipal.toLocaleString("en-IN")}
Applicable penalty: ₹${data.applicablePenalty.toLocaleString("en-IN")}
Total amount due: ₹${data.totalDue.toLocaleString("en-IN")}

Please make the payment using the society's approved payment method.${
    data.paymentInstructions ? `\n\nPayment Details:\n${data.paymentInstructions}` : ""
  } If you have already paid, please contact the committee or share your payment reference so that the records can be verified.

Regards,
Shagun Saral 207 Society Committee`;

  const emailHtml = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6;">
  <div style="background-color: #1e3a8a; padding: 20px; border-radius: 8px 8px 0 0; color: white;">
    <h2 style="margin: 0; font-size: 20px;">Shagun Saral 207</h2>
    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Maintenance Due Notification &middot; ${monthDisplay}</p>
  </div>
  <div style="padding: 24px; border: 1px solid #e2e8f0; border-top: none; background-color: #ffffff; border-radius: 0 0 8px 8px;">
    <p>Dear Resident,</p>
    <p>This is a reminder that your maintenance payment for <strong>${monthDisplay}</strong> is due on the <strong>10th</strong>.</p>
    
    <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px;">
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Flat Number:</td>
        <td style="padding: 8px 0; font-weight: bold; text-align: right;">${data.flatCode}</td>
      </tr>
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Maintenance charge:</td>
        <td style="padding: 8px 0; text-align: right;">₹${data.maintenanceCharge.toLocaleString("en-IN")}</td>
      </tr>
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Amount paid:</td>
        <td style="padding: 8px 0; text-align: right; color: #059669;">₹${data.amountPaid.toLocaleString("en-IN")}</td>
      </tr>
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Outstanding principal:</td>
        <td style="padding: 8px 0; text-align: right; font-weight: 600;">₹${data.outstandingPrincipal.toLocaleString("en-IN")}</td>
      </tr>
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Applicable penalty:</td>
        <td style="padding: 8px 0; text-align: right;">₹${data.applicablePenalty.toLocaleString("en-IN")}</td>
      </tr>
      <tr style="background-color: #f8fafc; font-size: 16px;">
        <td style="padding: 12px 8px; font-weight: bold; color: #0f172a;">Total amount due:</td>
        <td style="padding: 12px 8px; font-weight: bold; text-align: right; color: #1e3a8a;">₹${data.totalDue.toLocaleString("en-IN")}</td>
      </tr>
    </table>

    <p style="font-size: 13px; color: #475569;">
      Please make the payment using the society's approved payment method. If you have already paid, please contact the committee or share your payment reference so that the records can be verified.
    </p>

    <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
      <p style="margin: 0; font-weight: bold;">Shagun Saral 207 Society Committee</p>
      <p style="margin: 2px 0 0;">Gandhinagar, Gujarat &middot; Automated Notification</p>
    </div>
  </div>
</div>`;

  const whatsappText = `*Shagun Saral 207 – Maintenance Reminder*

Dear Resident,

This is a reminder that your maintenance payment for *${monthDisplay}* is due on the 10th.

Flat: *${data.flatCode}*
Maintenance charge: ₹${data.maintenanceCharge.toLocaleString("en-IN")}
Amount paid: ₹${data.amountPaid.toLocaleString("en-IN")}
Outstanding principal: ₹${data.outstandingPrincipal.toLocaleString("en-IN")}
Applicable penalty: ₹${data.applicablePenalty.toLocaleString("en-IN")}
*Total amount due: ₹${data.totalDue.toLocaleString("en-IN")}*

Please make the payment using the society's approved payment method. If you have already paid, please contact the committee or share your payment reference so that the records can be verified.

Regards,
*Shagun Saral 207 Society Committee*`;

  return { subject, emailText, emailHtml, whatsappText };
}

/**
 * 2. Overdue Reminder (Sent after due date and grace period)
 */
export function generateOverdueReminder(data: ReminderData): {
  subject: string;
  emailText: string;
  emailHtml: string;
  whatsappText: string;
} {
  const monthDisplay = formatBillingMonthDisplay(data.billingMonth);
  const subject = `Shagun Saral 207 – Overdue Maintenance Payment`;

  const emailText = `Subject: ${subject}

Dear Resident,

Our records show an outstanding maintenance balance for ${monthDisplay}.

Flat: ${data.flatCode}
Outstanding principal: ₹${data.outstandingPrincipal.toLocaleString("en-IN")}
Applicable late charge: ₹${data.applicablePenalty.toLocaleString("en-IN")}
Payments received: ₹${data.amountPaid.toLocaleString("en-IN")}
Total outstanding: ₹${data.totalDue.toLocaleString("en-IN")}

Please arrange payment or contact the committee if you believe the record is incorrect.

The late charge shown above will be included only if it is applicable under the society's approved policy.

Regards,
Shagun Saral 207 Society Committee`;

  const emailHtml = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6;">
  <div style="background-color: #991b1b; padding: 20px; border-radius: 8px 8px 0 0; color: white;">
    <h2 style="margin: 0; font-size: 20px;">Shagun Saral 207</h2>
    <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">Overdue Maintenance Notice &middot; ${monthDisplay}</p>
  </div>
  <div style="padding: 24px; border: 1px solid #e2e8f0; border-top: none; background-color: #ffffff; border-radius: 0 0 8px 8px;">
    <p>Dear Resident,</p>
    <p>Our records show an outstanding maintenance balance for <strong>${monthDisplay}</strong>.</p>
    
    <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px;">
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Flat Number:</td>
        <td style="padding: 8px 0; font-weight: bold; text-align: right;">${data.flatCode}</td>
      </tr>
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Outstanding principal:</td>
        <td style="padding: 8px 0; text-align: right; font-weight: 600;">₹${data.outstandingPrincipal.toLocaleString("en-IN")}</td>
      </tr>
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Applicable late charge:</td>
        <td style="padding: 8px 0; text-align: right; color: #dc2626;">₹${data.applicablePenalty.toLocaleString("en-IN")}</td>
      </tr>
      <tr style="border-bottom: 1px solid #f1f5f9;">
        <td style="padding: 8px 0; color: #64748b;">Payments received:</td>
        <td style="padding: 8px 0; text-align: right; color: #059669;">₹${data.amountPaid.toLocaleString("en-IN")}</td>
      </tr>
      <tr style="background-color: #fef2f2; font-size: 16px;">
        <td style="padding: 12px 8px; font-weight: bold; color: #991b1b;">Total outstanding:</td>
        <td style="padding: 12px 8px; font-weight: bold; text-align: right; color: #991b1b;">₹${data.totalDue.toLocaleString("en-IN")}</td>
      </tr>
    </table>

    <p style="font-size: 13px; color: #475569;">
      Please arrange payment or contact the committee if you believe the record is incorrect.
    </p>

    <p style="font-size: 12px; color: #64748b; font-style: italic;">
      The late charge shown above will be included only if it is applicable under the society's approved policy.
    </p>

    <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
      <p style="margin: 0; font-weight: bold;">Shagun Saral 207 Society Committee</p>
      <p style="margin: 2px 0 0;">Gandhinagar, Gujarat &middot; Official Notice</p>
    </div>
  </div>
</div>`;

  const whatsappText = `*Shagun Saral 207 – Overdue Maintenance Payment*

Dear Resident,

Our records show an outstanding maintenance balance for *${monthDisplay}*.

Flat: *${data.flatCode}*
Outstanding principal: ₹${data.outstandingPrincipal.toLocaleString("en-IN")}
Applicable late charge: ₹${data.applicablePenalty.toLocaleString("en-IN")}
Payments received: ₹${data.amountPaid.toLocaleString("en-IN")}
*Total outstanding: ₹${data.totalDue.toLocaleString("en-IN")}*

Please arrange payment or contact the committee if you believe the record is incorrect.

The late charge shown above will be included only if it is applicable under the society's approved policy.

Regards,
*Shagun Saral 207 Society Committee*`;

  return { subject, emailText, emailHtml, whatsappText };
}

