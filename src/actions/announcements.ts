"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { AnnouncementPriority, AnnouncementStatus } from "@prisma/client";

export async function createAnnouncement(formData: FormData) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  const title = formData.get("title") as string;
  const content = formData.get("content") as string;
  const priority = (formData.get("priority") as AnnouncementPriority) || "NORMAL";
  const isPublic = formData.get("isPublic") === "true";

  if (!title || !content) {
    return { error: "Please provide both title and announcement details." };
  }

  try {
    const announcement = await prisma.announcement.create({
      data: {
        title,
        content,
        priority,
        status: "PUBLISHED",
        isPublic,
        publishDate: new Date(),
        authorId: session.user.id,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "Announcement",
        entityId: announcement.id,
        newValue: JSON.stringify({ title, priority, isPublic }),
      },
    });

    revalidatePath("/dashboard/announcements");
    revalidatePath("/dashboard");
    revalidatePath("/");

    return { success: true, message: "Announcement published successfully." };
  } catch (error: any) {
    return { error: error.message || "Failed to publish announcement." };
  }
}
