import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import ImportExportClient from "./import-export-client";

export const dynamic = "force-dynamic";

export default async function ImportExportPage() {
  const session = await auth();

  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    redirect("/dashboard");
  }

  return <ImportExportClient />;
}
