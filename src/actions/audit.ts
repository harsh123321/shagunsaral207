"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function getAuditLogs(params?: {
  action?: string;
  entityType?: string;
  search?: string;
  limit?: number;
}) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Audit logs are restricted to authorized committee members." };
  }

  const limit = params?.limit || 100;
  const where: any = {};

  if (params?.action && params.action !== "ALL") {
    where.action = params.action;
  }

  if (params?.entityType && params.entityType !== "ALL") {
    where.entityType = params.entityType;
  }

  if (params?.search) {
    where.OR = [
      { reason: { contains: params.search, mode: "insensitive" } },
      { entityType: { contains: params.search, mode: "insensitive" } },
      { entityId: { contains: params.search, mode: "insensitive" } },
      { actor: { name: { contains: params.search, mode: "insensitive" } } },
    ];
  }

  try {
    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return {
      success: true,
      data: logs,
    };
  } catch (error: any) {
    console.error("Error fetching audit logs:", error);
    return { error: error.message || "Failed to load audit logs." };
  }
}
