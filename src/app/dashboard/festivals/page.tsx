import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import FestivalsClient from "./festivals-client";

export default async function FestivalsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  // Fetch all festivals with contributions & expenses
  const [festivals, flats] = await Promise.all([
    prisma.festival.findMany({
      include: {
        contributions: {
          include: { flat: true },
          orderBy: { paymentDate: "desc" },
        },
        expenses: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { startDate: "desc" },
    }),
    prisma.flat.findMany({
      include: { block: true },
      orderBy: [{ block: { name: "asc" } }, { flatNumber: "asc" }],
    }),
  ]);

  return (
    <FestivalsClient
      festivals={festivals}
      flats={flats}
      userRole={session.user.role}
    />
  );
}
