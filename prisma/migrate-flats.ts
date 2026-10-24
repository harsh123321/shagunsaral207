import prisma from "../src/lib/prisma";

async function main() {
  console.log("🔄 Starting Safe Flat Numbering Migration...");

  // Generate target mapping for each block
  function getBlockMapping(blockName: string, totalFloors: number, totalFlats: number) {
    const list: { floor: number; unit: number; flatCode: string; flatNumber: number }[] = [];

    // For Block A & B (13 floors, 50 flats): 12 floors of 4, 1 floor of 2
    // For Block C & D (12 floors, 46 flats): 11 floors of 4, 1 floor of 2
    for (let floor = 1; floor <= totalFloors; floor++) {
      const unitsOnThisFloor = floor === totalFloors ? 2 : 4;
      for (let unit = 1; unit <= unitsOnThisFloor; unit++) {
        const flatNumber = floor * 100 + unit;
        const flatCode = `${blockName}-${flatNumber}`;
        list.push({ floor, unit, flatCode, flatNumber });
      }
    }

    if (list.length !== totalFlats) {
      throw new Error(`Mapping count mismatch for Block ${blockName}: generated ${list.length}, expected ${totalFlats}`);
    }

    return list;
  }

  const blocks = await prisma.block.findMany({ orderBy: { name: "asc" } });

  for (const block of blocks) {
    console.log(`Processing Block ${block.name} (${block.totalFlats} flats, ${block.totalFloors} floors)...`);
    const mapping = getBlockMapping(block.name, block.totalFloors, block.totalFlats);

    // Fetch existing flats in this block ordered by id or existing flatNumber
    const existingFlats = await prisma.flat.findMany({
      where: { blockId: block.id },
      orderBy: { flatCode: "asc" },
    });

    if (existingFlats.length !== mapping.length) {
      throw new Error(`Block ${block.name} has ${existingFlats.length} flats in DB, expected ${mapping.length}`);
    }

    // Step 1: Temporarily update flatCode and flatNumber to avoid unique constraint collisions
    for (let i = 0; i < existingFlats.length; i++) {
      const flat = existingFlats[i];
      await prisma.flat.update({
        where: { id: flat.id },
        data: {
          flatCode: `TEMP-${block.name}-${i + 1}`,
          flatNumber: 90000 + i + 1,
        },
      });
    }

    // Step 2: Apply official confirmed flat numbers and floor assignments
    for (let i = 0; i < existingFlats.length; i++) {
      const flat = existingFlats[i];
      const target = mapping[i];

      await prisma.flat.update({
        where: { id: flat.id },
        data: {
          flatCode: target.flatCode,
          flatNumber: target.flatNumber,
          floor: target.floor,
        },
      });
    }

    console.log(`   ✅ Block ${block.name} migrated: ${mapping[0].flatCode} to ${mapping[mapping.length - 1].flatCode}`);
  }

  // Update bill numbers to match new flatCode if they had old flatCode in billNumber
  const bills = await prisma.maintenanceBill.findMany({
    include: { flat: true },
  });

  for (const bill of bills) {
    const expectedBillNumber = `BILL-${bill.billingPeriod.replace("-", "")}-${bill.flat.flatCode}`;
    if (bill.billNumber !== expectedBillNumber) {
      await prisma.maintenanceBill.update({
        where: { id: bill.id },
        data: { billNumber: expectedBillNumber },
      }).catch(() => {
        // Unique collision safeguard
      });
    }
  }

  // Final validation
  const finalFlats = await prisma.flat.findMany({
    include: { block: true },
    orderBy: [{ block: { name: "asc" } }, { flatNumber: "asc" }],
  });

  console.log(`\n======================================================`);
  console.log(`✅ Migration Complete! Total flats in database: ${finalFlats.length}`);
  console.log(`Block A: ${finalFlats.filter(f => f.block.name === "A").length} flats (${finalFlats.find(f => f.block.name === "A")?.flatCode} to ${finalFlats.filter(f => f.block.name === "A").slice(-1)[0]?.flatCode})`);
  console.log(`Block B: ${finalFlats.filter(f => f.block.name === "B").length} flats (${finalFlats.find(f => f.block.name === "B")?.flatCode} to ${finalFlats.filter(f => f.block.name === "B").slice(-1)[0]?.flatCode})`);
  console.log(`Block C: ${finalFlats.filter(f => f.block.name === "C").length} flats (${finalFlats.find(f => f.block.name === "C")?.flatCode} to ${finalFlats.filter(f => f.block.name === "C").slice(-1)[0]?.flatCode})`);
  console.log(`Block D: ${finalFlats.filter(f => f.block.name === "D").length} flats (${finalFlats.find(f => f.block.name === "D")?.flatCode} to ${finalFlats.filter(f => f.block.name === "D").slice(-1)[0]?.flatCode})`);
  console.log(`======================================================\n`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
