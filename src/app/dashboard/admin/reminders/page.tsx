import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getReminderDashboardData } from "@/actions/reminders";
import RemindersClient from "./reminders-client";

export default async function RemindersPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.role !== "COMMITTEE_MEMBER"
  ) {
    redirect("/dashboard?error=unauthorized_admin");
  }

  const resolvedParams = await searchParams;
  const month = resolvedParams?.month;

  const data = await getReminderDashboardData(month);

  return <RemindersClient initialData={data} />;
}

