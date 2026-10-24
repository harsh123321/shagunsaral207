import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import ComplaintsClient from "./complaints-client";

export default async function ComplaintsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const complaints = await prisma.complaint.findMany({
    include: {
      submittedBy: true,
      responses: {
        include: { responder: true },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <ComplaintsClient
      complaints={complaints}
      userRole={session.user.role}
      userId={session.user.id}
    />
  );
}
