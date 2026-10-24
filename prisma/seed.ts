/**
 * Shagun Saral 207 — Database Seed Script
 * Creates 192 flats across 4 blocks: A(50), B(50), C(46), D(46)
 * Creates initial maintenance rates, expense/income categories, and society settings
 * Creates a super admin account for first-time setup
 */

import { PrismaClient, OccupancyStatus } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🏗️  Seeding Shagun Saral 207 database...\n");

  // ========================================================================
  // 1. Society Settings
  // ========================================================================
  console.log("📋 Creating society settings...");
  const settings = [
    { key: "society_name", value: "Shagun Saral 207", description: "Name of the society" },
    { key: "society_location", value: "Gandhinagar, Gujarat, India", description: "Location" },
    { key: "currency", value: "INR", description: "Currency code" },
    { key: "timezone", value: "Asia/Kolkata", description: "Timezone" },
    { key: "financial_year_start", value: "04", description: "Financial year start month (April)" },
    { key: "billing_due_day", value: "10", description: "Day of month maintenance is due" },
    { key: "late_fee_enabled", value: "false", description: "Whether late fees are charged" },
    { key: "late_fee_percentage", value: "0", description: "Late fee percentage" },
    { key: "payment_allocation_policy", value: "FIFO", description: "Payment allocation: FIFO (oldest first)" },
    { key: "setup_completed", value: "false", description: "Whether initial setup is complete" },
  ];

  for (const setting of settings) {
    await prisma.societySetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  // ========================================================================
  // 2. Blocks
  // ========================================================================
  console.log("🏢 Creating blocks...");
  const blockConfigs = [
    { name: "A", totalFloors: 13, totalFlats: 50, description: "Block A - 13 floors, 50 flats" },
    { name: "B", totalFloors: 13, totalFlats: 50, description: "Block B - 13 floors, 50 flats" },
    { name: "C", totalFloors: 12, totalFlats: 46, description: "Block C - 12 floors, 46 flats" },
    { name: "D", totalFloors: 12, totalFlats: 46, description: "Block D - 12 floors, 46 flats" },
  ];

  const blocks: Record<string, string> = {};

  for (const config of blockConfigs) {
    const block = await prisma.block.upsert({
      where: { name: config.name },
      update: {},
      create: config,
    });
    blocks[config.name] = block.id;
    console.log(`   ✅ Block ${config.name}: ${config.totalFlats} flats`);
  }

  // ========================================================================
  // 3. Flats — 192 total
  // ========================================================================
  console.log("🏠 Creating 192 flats...");

  let totalFlatsCreated = 0;

  for (const [blockName, blockId] of Object.entries(blocks)) {
    const config = blockConfigs.find((b) => b.name === blockName)!;
    const totalFloors = config.totalFloors;
    const totalFlats = config.totalFlats;

    for (let floor = 1; floor <= totalFloors; floor++) {
      const unitsOnFloor = floor === totalFloors ? 2 : 4;
      for (let unit = 1; unit <= unitsOnFloor; unit++) {
        const flatNumber = floor * 100 + unit;
        const flatCode = `${blockName}-${flatNumber}`;

        await prisma.flat.upsert({
          where: { flatCode },
          update: {
            floor,
            flatNumber,
          },
          create: {
            flatCode,
            blockId,
            flatNumber,
            floor,
            occupancyStatus: OccupancyStatus.VACANT,
            isActive: true,
          },
        });
        totalFlatsCreated++;
      }
    }
    console.log(`   ✅ Block ${blockName}: ${totalFlats} flats created`);
  }

  console.log(`   📊 Total flats created: ${totalFlatsCreated}`);

  // Verify count
  const flatCount = await prisma.flat.count();
  if (flatCount !== 192) {
    console.error(`   ❌ ERROR: Expected 192 flats, found ${flatCount}`);
    process.exit(1);
  }
  console.log(`   ✅ Verified: exactly 192 flat records\n`);

  // ========================================================================
  // 4. Maintenance Rates
  // ========================================================================
  console.log("💰 Creating initial maintenance rates...");

  const rateDate = new Date("2024-04-01T00:00:00.000Z"); // Effective from April 2024

  await prisma.maintenanceRate.createMany({
    data: [
      {
        occupancyType: OccupancyStatus.OWNER_OCCUPIED,
        rateInPaise: 300000, // ₹3,000 = 300,000 paise
        effectiveFrom: rateDate,
        isActive: true,
        description: "Owner-occupied flat monthly maintenance",
      },
      {
        occupancyType: OccupancyStatus.RENTED,
        rateInPaise: 330000, // ₹3,300 = 330,000 paise
        effectiveFrom: rateDate,
        isActive: true,
        description: "Rented flat monthly maintenance",
      },
    ],
    skipDuplicates: true,
  });

  console.log("   ✅ Owner-occupied rate: ₹3,000/month");
  console.log("   ✅ Rented rate: ₹3,300/month");

  // ========================================================================
  // 5. Vacant Flat Policy
  // ========================================================================
  console.log("📋 Creating vacant flat billing policy...");

  await prisma.vacantFlatPolicy.create({
    data: {
      policyType: "FULL_OWNER_RATE",
      effectiveFrom: rateDate,
      isActive: true,
    },
  }).catch(() => {
    // Already exists
  });

  console.log("   ✅ Default: Vacant flats billed at owner rate (configurable)\n");

  // ========================================================================
  // 6. Income Categories
  // ========================================================================
  console.log("📂 Creating income categories...");
  const incomeCategories = [
    { name: "Monthly Maintenance", description: "Regular monthly maintenance collections", isSystem: true },
    { name: "Late Fees", description: "Late payment fees, if authorized", isSystem: true },
    { name: "Interest Income", description: "Interest earned on deposits", isSystem: false },
    { name: "Festival Contributions", description: "Festival event contributions", isSystem: true },
    { name: "Donations", description: "Donations received", isSystem: true },
    { name: "Refunds & Recoveries", description: "Refunds and recovered amounts", isSystem: false },
    { name: "Other Income", description: "Other approved income", isSystem: false },
  ];

  for (const cat of incomeCategories) {
    await prisma.incomeCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }
  console.log(`   ✅ ${incomeCategories.length} income categories created`);

  // ========================================================================
  // 7. Expense Categories
  // ========================================================================
  console.log("📂 Creating expense categories...");
  const expenseCategories = [
    { name: "Security", description: "Security guard services", isSystem: true },
    { name: "Housekeeping", description: "Cleaning and housekeeping services", isSystem: true },
    { name: "Lift Maintenance", description: "Elevator maintenance and repairs", isSystem: true },
    { name: "Electricity - Common Areas", description: "Electricity for common areas", isSystem: true },
    { name: "Water & Plumbing", description: "Water supply and plumbing maintenance", isSystem: true },
    { name: "Repairs & Civil Work", description: "Building repairs and civil works", isSystem: false },
    { name: "Gardening", description: "Garden and landscaping maintenance", isSystem: false },
    { name: "Fire & Safety", description: "Fire and safety equipment maintenance", isSystem: false },
    { name: "Insurance", description: "Society insurance premiums", isSystem: false },
    { name: "Administrative", description: "Administrative and office expenses", isSystem: false },
    { name: "Festival Expenses", description: "Festival and celebration expenses", isSystem: true },
    { name: "Community Events", description: "Community event expenses", isSystem: false },
    { name: "Other Expenses", description: "Other approved expenses", isSystem: false },
  ];

  for (const cat of expenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }
  console.log(`   ✅ ${expenseCategories.length} expense categories created`);

  // ========================================================================
  // 8. Funds
  // ========================================================================
  console.log("🏦 Creating funds...");
  const funds = [
    { name: "General Maintenance Fund", description: "Regular maintenance collections", isRestricted: false },
    { name: "Festival Fund", description: "Festival contributions and expenses", isRestricted: true, purpose: "Festivals" },
    { name: "Donation Fund", description: "General donations", isRestricted: false },
  ];

  for (const fund of funds) {
    await prisma.fund.upsert({
      where: { name: fund.name },
      update: {},
      create: fund,
    });
  }
  console.log(`   ✅ ${funds.length} funds created\n`);

  // ========================================================================
  // 9. Super Admin Account
  // ========================================================================
  console.log("👤 Creating super admin account...");

  const adminEmail = "admin@shagunsaral207.com";
  const adminPassword = await hash("Admin@207!", 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: adminPassword,
      name: "System Administrator",
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });

  console.log(`   ✅ Admin created: ${adminEmail}`);
  console.log("   ⚠️  Default password: Admin@207! — CHANGE IMMEDIATELY!\n");

  // Create all permissions for super admin
  const allPermissions = [
    "flat:view", "flat:edit", "flat:create",
    "resident:view", "resident:edit", "resident:create", "resident:deactivate",
    "maintenance:view", "maintenance:generate_bills", "maintenance:edit_rates",
    "maintenance:record_payment", "maintenance:adjust",
    "finance:view", "finance:income_create", "finance:expense_create",
    "finance:expense_approve", "finance:reports", "finance:export", "finance:adjust",
    "festival:view", "festival:create", "festival:edit",
    "festival:record_contribution", "festival:record_expense",
    "donation:view", "donation:record",
    "announcement:view", "announcement:create", "announcement:edit", "announcement:publish",
    "rules:view", "rules:create", "rules:approve",
    "document:view", "document:upload", "document:delete",
    "complaint:view_all", "complaint:manage", "complaint:assign",
    "event:view", "event:create", "event:manage",
    "user:view", "user:create", "user:edit", "user:manage_roles",
    "audit:view", "settings:view", "settings:edit",
  ];

  for (const perm of allPermissions) {
    await prisma.userPermission.upsert({
      where: { userId_permission: { userId: admin.id, permission: perm } },
      update: {},
      create: { userId: admin.id, permission: perm },
    });
  }

  console.log("   ✅ All permissions granted to admin\n");

  // ========================================================================
  // 10. Audit Log — Seed Event
  // ========================================================================
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "CREATE",
      entityType: "System",
      entityId: "seed",
      newValue: JSON.stringify({
        event: "Database seeded",
        blocks: 4,
        flats: 192,
        maintenanceRates: 2,
        incomeCategories: incomeCategories.length,
        expenseCategories: expenseCategories.length,
      }),
      reason: "Initial database seed",
    },
  });

  console.log("============================================");
  console.log("✅ Shagun Saral 207 database seeded successfully!");
  console.log("============================================");
  console.log(`📊 Blocks: 4`);
  console.log(`📊 Flats: 192 (A:50, B:50, C:46, D:46)`);
  console.log(`📊 Maintenance rates: ₹3,000 (owner) / ₹3,300 (rented)`);
  console.log(`📊 Admin: ${adminEmail}`);
  console.log("============================================\n");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
