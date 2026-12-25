import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const srcDb = path.join(process.cwd(), "data", "sepehr.db");
const backupDir =
  process.env.BACKUP_DIR ||
  path.join("D:", "anitgraviti", "file_anti", "reports_and_guides", "backups");

fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const destDb = path.join(backupDir, `sepehr-backup-${stamp}.db`);

// Read-only WAL-consistent snapshot using VACUUM INTO
const db = new DatabaseSync(srcDb, { readOnly: true });
const escapedDest = destDb.replace(/\\/g, "/").replace(/'/g, "''");
db.exec(`VACUUM INTO '${escapedDest}'`);
db.close();

const verify = new DatabaseSync(destDb, { readOnly: true });
const integrity = verify.prepare("PRAGMA integrity_check").all();
const counts = {
  cars: verify.prepare("SELECT COUNT(*) c FROM cars").get().c,
  parts: verify.prepare("SELECT COUNT(*) c FROM parts").get().c,
  orders: verify.prepare("SELECT COUNT(*) c FROM orders").get().c,
  customers: verify.prepare("SELECT COUNT(*) c FROM customers").get().c,
  discounts: verify.prepare("SELECT COUNT(*) c FROM discounts").get().c,
  admin_users: verify.prepare("SELECT COUNT(*) c FROM admin_users").get().c,
};
verify.close();

console.log(JSON.stringify({ destDb, bytes: fs.statSync(destDb).size, integrity, counts }, null, 2));
