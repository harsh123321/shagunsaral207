import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import AnnouncementsClient from "./announcements-client";

export default async function AnnouncementsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const announcements = await prisma.announcement.findMany({
    include: { author: true },
    orderBy: { publishDate: "desc" },
  });

  return (
    <AnnouncementsClient
      announcements={announcements}
      userRole={session.user.role}
    />
  );
}
