import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import BlocksClient from "./blocks-client";

export default async function BlocksPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [blocks, flats] = await Promise.all([
    prisma.block.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.flat.findMany({
      include: {
        block: true,
        maintenanceBills: {
          take: 3,
          orderBy: { billingPeriod: "desc" },
        },
      },
      orderBy: [{ block: { name: "asc" } }, { flatNumber: "asc" }],
    }),
  ]);

  return (
    <BlocksClient
      blocks={blocks}
      flats={flats}
      userRole={session.user.role}
    />
  );
}
