/**
 * Shagun Saral 207 — Email & WhatsApp Reminder Dispatcher
 * Strictly handles real provider validation and delivery tracking
 */

import nodemailer from "nodemailer";

export interface DispatchResult {
  success: boolean;
  channel: "EMAIL" | "WHATSAPP";
  status: "SENT" | "DELIVERED" | "FAILED";
  providerId?: string;
  errorMessage?: string;
  rawResponse?: string;
}

/**
 * Validate Indian phone number (10 digits, optional +91 or 0 prefix)
 */
export function formatIndianPhoneNumber(phone: string): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.length === 10) {
    return `91${cleaned}`;
  }
  if (cleaned.length === 11 && cleaned.startsWith("0")) {
    return `91${cleaned.substring(1)}`;
  }
  if (cleaned.length === 12 && cleaned.startsWith("91")) {
    return cleaned;
  }
  return null;
}

/**
 * Validate email address format
 */
export function isValidEmail(email: string): boolean {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Create reusable Nodemailer transporter singleton
 */
let cachedTransporter: nodemailer.Transporter | null = null;

function getTransporter() {
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = parseInt(process.env.SMTP_PORT || "587", 10);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    return null;
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });
  }

  return cachedTransporter;
}

/**
 * Send email reminder via configured SMTP provider
 */
export async function dispatchEmailReminder({
  recipientEmail,
  subject,
  htmlContent,
  textContent,
}: {
  recipientEmail: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}): Promise<DispatchResult> {
  if (!isValidEmail(recipientEmail)) {
    return {
      success: false,
      channel: "EMAIL",
      status: "FAILED",
      errorMessage: `Invalid recipient email address format: "${recipientEmail}"`,
    };
  }

  const transporter = getTransporter();
  const fromEmail = process.env.SMTP_FROM || `"Shagun Saral 207" <${process.env.SMTP_USER}>`;

  if (!transporter) {
    return {
      success: false,
      channel: "EMAIL",
      status: "FAILED",
      errorMessage:
        "Email service not configured. Please configure SMTP_USER and SMTP_PASS in .env to enable live delivery.",
    };
  }

  try {
    const info = await transporter.sendMail({
      from: fromEmail,
      to: recipientEmail.trim(),
      subject: subject,
      text: textContent,
      html: htmlContent,
    });

    console.log(`[Email Dispatcher] Live message sent to ${recipientEmail}. MessageId: ${info.messageId}`);

    return {
      success: true,
      channel: "EMAIL",
      status: "SENT",
      providerId: info.messageId,
      rawResponse: JSON.stringify({
        messageId: info.messageId,
        response: info.response,
        accepted: info.accepted,
      }),
    };
  } catch (err: any) {
    console.error(`[Email Dispatcher Error] Failed to send to ${recipientEmail}:`, err);
    return {
      success: false,
      channel: "EMAIL",
      status: "FAILED",
      errorMessage: err.message || "Failed to communicate with SMTP provider.",
    };
  }
}

/**
 * Send WhatsApp reminder via Official WhatsApp Business Cloud API
 */
export async function dispatchWhatsAppReminder({
  recipientPhone,
  messageText,
  templateVariables,
}: {
  recipientPhone: string;
  messageText: string;
  templateVariables?: Record<string, string>;
}): Promise<DispatchResult> {
  const formattedPhone = formatIndianPhoneNumber(recipientPhone);
  if (!formattedPhone) {
    return {
      success: false,
      channel: "WHATSAPP",
      status: "FAILED",
      errorMessage: `Invalid phone number format: "${recipientPhone}". Requires a valid 10-digit Indian mobile number.`,
    };
  }

  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    return {
      success: false,
      channel: "WHATSAPP",
      status: "FAILED",
      errorMessage:
        "WhatsApp Business API credentials not configured. Please configure WHATSAPP_API_TOKEN and WHATSAPP_PHONE_NUMBER_ID in environment settings to enable live WhatsApp messaging.",
    };
  }

  try {
    const url = `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: formattedPhone,
        type: "text",
        text: { preview_url: false, body: messageText },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return {
        success: false,
        channel: "WHATSAPP",
        status: "FAILED",
        errorMessage: data.error?.message || `WhatsApp API error ${response.status}`,
        rawResponse: JSON.stringify(data),
      };
    }

    return {
      success: true,
      channel: "WHATSAPP",
      status: "DELIVERED",
      providerId: data.messages?.[0]?.id,
      rawResponse: JSON.stringify(data),
    };
  } catch (err: any) {
    return {
      success: false,
      channel: "WHATSAPP",
      status: "FAILED",
      errorMessage: err.message || "Failed to communicate with WhatsApp Business API.",
    };
  }
}
