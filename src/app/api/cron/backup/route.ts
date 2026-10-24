import { NextResponse } from "next/server";
import { createBackup } from "@/actions/backups";

export const dynamic = "force-dynamic";

/**
 * Daily Automated Backup Cron Endpoint
 * Can be invoked by external scheduled cron jobs, GitHub Actions, or local schedulers.
 * Protected via CRON_SECRET query parameter or Authorization Bearer header.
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
    const res = await createBackup("AUTOMATED_DAILY");
    if (res.error) {
      return NextResponse.json({ success: false, error: res.error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: res.message,
      data: res.data,
      executedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || "Cron execution failed." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}
