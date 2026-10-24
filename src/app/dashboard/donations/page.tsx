import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import DonationsClient from "./donations-client";

export default async function DonationsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [donations, flats] = await Promise.all([
    prisma.donation.findMany({
      include: { flat: true },
      orderBy: { donationDate: "desc" },
    }),
    prisma.flat.findMany({
      include: { block: true },
      orderBy: [{ block: { name: "asc" } }, { flatNumber: "asc" }],
    }),
  ]);

  return (
    <DonationsClient
      donations={donations}
      flats={flats}
      userRole={session.user.role}
    />
  );
}
