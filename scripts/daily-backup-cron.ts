import { createBackup } from "../src/actions/backups";

async function runScheduledBackup() {
  console.log(`[${new Date().toISOString()}] Starting Shagun Saral 207 Automated Daily Backup...`);
  try {
    const result = await createBackup("AUTOMATED_DAILY");
    if (result.error) {
      console.error(`[ERROR] Backup execution failed:`, result.error);
      process.exit(1);
    } else {
      console.log(`[SUCCESS] ${result.message}`);
      console.log(`Backup file: ${result.data?.fileName}`);
      console.log(`Checksum (SHA-256): ${result.data?.checksumSha256}`);
      console.log(`Record Count: ${result.data?.recordCount}`);
      process.exit(0);
    }
  } catch (err: any) {
    console.error(`[CRITICAL] Unexpected error during automated backup:`, err.message);
    process.exit(1);
  }
}

runScheduledBackup();
