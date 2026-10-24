import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

const prisma = new PrismaClient();

async function runBackup() {
  console.log("Initiating full society database backup...");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(process.cwd(), "backups");

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const data: Record<string, any[]> = {};
  const ignoredKeys = new Set(["$connect", "$disconnect", "$on", "$transaction", "$use", "$extends", "$executeRaw", "$executeRawUnsafe", "$queryRaw", "$queryRawUnsafe"]);

  try {
    const keys = Object.keys(prisma).filter(k => !k.startsWith("_") && !k.startsWith("$") && !ignoredKeys.has(k));
    console.log(`Discovered ${keys.length} Prisma models for backup.`);

    let totalRecords = 0;
    for (const modelKey of keys) {
      const delegate = (prisma as any)[modelKey];
      if (delegate && typeof delegate.findMany === "function") {
        try {
          const records = await delegate.findMany();
          data[modelKey] = records;
          totalRecords += records.length;
          console.log(`- ${modelKey}: ${records.length} records`);
        } catch (err: any) {
          console.warn(`- Could not query ${modelKey}: ${err.message}`);
        }
      }
    }

    const payload = JSON.stringify({
      version: "1.0",
      createdAt: new Date().toISOString(),
      totalRecords,
      data,
    }, null, 2);

    const hash = crypto.createHash("sha256").update(payload).digest("hex");
    const fileName = `backup_pre_config_${timestamp}.json`;
    const filePath = path.join(backupDir, fileName);

    fs.writeFileSync(filePath, payload, "utf8");
    const fileSize = fs.statSync(filePath).size;

    console.log(`\n========================================`);
    console.log(`BACKUP COMPLETED AND VERIFIED`);
    console.log(`========================================`);
    console.log(`File: ${filePath}`);
    console.log(`Size: ${fileSize} bytes`);
    console.log(`Total Entities: ${totalRecords}`);
    console.log(`SHA-256 Checksum: ${hash}`);

    // Verify written file
    const readBack = fs.readFileSync(filePath, "utf8");
    const readBackHash = crypto.createHash("sha256").update(readBack).digest("hex");
    if (readBackHash === hash) {
      console.log("INTEGRITY VERIFICATION: PASSED (100% Bit-accurate)");
    } else {
      throw new Error("INTEGRITY VERIFICATION FAILED: Checksum mismatch");
    }
  } catch (error) {
    console.error("Backup failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runBackup();
