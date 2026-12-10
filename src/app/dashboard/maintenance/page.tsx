import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import MaintenanceClient from "./maintenance-client";

export default async function MaintenancePage() {
  const session = await auth();
  if (!session) redirect("/login");

  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const isResident = session.user.role === "RESIDENT";

  // If resident: determine their registered flat(s)
  let residentFlatIds: string[] = [];
  if (isResident) {
    const flatResidencies = await prisma.flatResident.findMany({
      where: {
        userId: session.user.id,
        isActive: true,
      },
      select: { flatId: true },
    });

    residentFlatIds = flatResidencies.map((r) => r.flatId);

    // Also match by email if registered in ownerEmail or tenantEmail
    const emailMatches = await prisma.flat.findMany({
      where: {
        OR: [
          { ownerEmail: { equals: session.user.email, mode: "insensitive" } },
          { tenantEmail: { equals: session.user.email, mode: "insensitive" } },
        ],
      },
      select: { id: true },
    });

    for (const match of emailMatches) {
      if (!residentFlatIds.includes(match.id)) {
        residentFlatIds.push(match.id);
      }
    }
  }

  // Filter bills and payments strictly if resident
  const billWhere = isResident ? { flatId: { in: residentFlatIds } } : {};
  const paymentWhere = isResident ? { flatId: { in: residentFlatIds } } : {};
  const flatWhere = isResident ? { id: { in: residentFlatIds } } : {};

  // Fetch data
  const [bills, payments, rates, flats, settingsRecords] = await Promise.all([
    prisma.maintenanceBill.findMany({
      where: billWhere,
      include: {
        flat: {
          include: { block: true },
        },
        penalties: true,
      },
      orderBy: [{ billingPeriod: "desc" }, { flat: { flatCode: "asc" } }],
    }),
    prisma.payment.findMany({
      where: paymentWhere,
      orderBy: { paymentDate: "desc" },
      take: 100,
    }),
    prisma.maintenanceRate.findMany({
      where: { isActive: true },
      orderBy: { occupancyType: "asc" },
    }),
    prisma.flat.findMany({
      where: flatWhere,
      include: { block: true },
      orderBy: [{ block: { name: "asc" } }, { flatNumber: "asc" }],
    }),
    prisma.societySetting.findMany(),
  ]);

  const settingsMap: Record<string, string> = {};
  for (const s of settingsRecords) {
    settingsMap[s.key] = s.value;
  }

  // Map flat to payments for receipt display
  const flatsById = new Map(flats.map((f) => [f.id, f]));
  const enrichedPayments = payments.map((p) => ({
    ...p,
    flat: flatsById.get(p.flatId) || { flatCode: "Unknown", block: { name: "-" } },
  }));

  return (
    <MaintenanceClient
      bills={bills}
      payments={enrichedPayments}
      rates={rates}
      flats={flats}
      userRole={session.user.role}
      currentPeriod={currentPeriod}
      settings={settingsMap}
    />
  );
}
