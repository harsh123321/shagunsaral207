import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import MaintenanceClient from "./maintenance-client";

export default async function MaintenancePage() {
  const session = await auth();
  if (!session) redirect("/login");

  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  // Fetch all maintenance bills, payments, rates, flats, and settings
  const [bills, payments, rates, flats, settingsRecords] = await Promise.all([
    prisma.maintenanceBill.findMany({
      include: {
        flat: {
          include: { block: true },
        },
        penalties: true,
      },
      orderBy: [{ billingPeriod: "desc" }, { flat: { flatCode: "asc" } }],
    }),
    prisma.payment.findMany({
      orderBy: { paymentDate: "desc" },
      take: 100,
    }),
    prisma.maintenanceRate.findMany({
      where: { isActive: true },
      orderBy: { occupancyType: "asc" },
    }),
    prisma.flat.findMany({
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
