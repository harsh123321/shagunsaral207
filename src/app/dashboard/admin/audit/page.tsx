import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getAuditLogs } from "@/actions/audit";
import AuditClient from "./audit-client";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    redirect("/dashboard");
  }

  const initialData = await getAuditLogs({ limit: 100 });
  return <AuditClient initialData={initialData} />;
}
