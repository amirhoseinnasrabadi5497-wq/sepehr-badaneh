# PHASE 4 — Database Integrity Report
## Project: SEPEHR BADANEH | سپهر بدنه

**Database path:** `D:\anitgraviti\file_anti\projects\sepehr-badaneh\data\sepehr.db` (SQLite WAL mode, `busy_timeout = 5000`, `foreign_keys = ON`)  
**Schema migrations in Phase 4:** **None** (no destructive or additive schema changes needed).

---

## 1. Preserved Backups (`VACUUM INTO`)

All backups reside on `D:\anitgraviti\file_anti\reports_and_guides\backups\` and were never overwritten or deleted:

| Backup File | Size | `integrity_check` | Role |
|---|---:|---|---|
| `sepehr-backup-2026-12-25T08-35-59-392Z.db` | 139,264 bytes | `ok` | Pre-audit baseline |
| `sepehr-backup-2026-12-25T13-42-02-767Z.db` | 139,264 bytes | `ok` | Pre-Phase-1 baseline |
| `sepehr-backup-2026-12-25T15-40-57-227Z.db` | 139,264 bytes | `ok` | Pre-Phase-2 baseline |
| `sepehr-backup-2026-12-25T16-03-02-404Z.db` | 196,608 bytes | `ok` | Pre-Phase-3 baseline |
| `sepehr-backup-2026-12-25T16-25-55-090Z.db` | 196,608 bytes | `ok` | **Pre-Phase-4 baseline** |

---

## 2. Integrity, Foreign Key & Anomaly Audit

Executed read-only against pre-Phase-4 backup and live database:

- `PRAGMA integrity_check`: **`ok`**
- `PRAGMA foreign_key_check`: **`0` violations**
- Indexes present: **`14`** (covering sessions, customer sessions, OTP lookup/expiry, rate events, orders by customer, parts by car/category/sold_count, normalized customer phone unique partial index, login attempts, audit logs)
- Data anomalies checked:
  - `negativeStock`: `0`
  - `invalidPrices`: `0`
  - `invalidDiscounts`: `0`
  - `badCampaignPercent`: `0`
  - `badCampaignFixed`: `0`
  - `orphanOrderItems`: `0`
  - `orphanPartsCars`: `0`
  - `negativeOrderTotals`: `0`
  - `brokenOrderMath` (`subtotal - discount != total`): `0`
  - `invalidReceiptPaths`: `0`
  - `plaintextOtpCheck`: `0`
- Credential & customer state preservation:
  - `admin_users.password_hash` byte-for-byte identical vs. pre-Phase-4 backup (`true`, SHA-256 digest compared in memory; never logged).
  - `admin_users.totp_enabled`: `0`, `last_totp_step`: `-1` (unchanged).
  - Existing customer `id: 1` remains unverified (`phone_verified_at: NULL`) until completing real OTP verification.

---

## 3. Before / After Table Counts

| Table | Before Phase 4 | After Phase 4 | Match |
|---|---:|---:|---|
| `admin_users` | 1 | 1 | Exact |
| `audit_logs` | 21 | 21 | Exact |
| `cars` | 12 | 12 | Exact |
| `customer_sessions` | 0 | 0 | Exact |
| `customers` | 1 | 1 | Exact |
| `discounts` | 2 | 2 | Exact |
| `login_attempts` | 12 | 12 | Exact |
| `order_items` | 5 | 5 | Exact |
| `orders` | 5 | 5 | Exact |
| `otp_challenges` | 0 | 0 | Exact |
| `otp_rate_events` | 0 | 0 | Exact |
| `parts` | 60 | 60 | Exact |
| `sessions` | 1 | 1 | Exact |
| `store_settings` | 10 | 10 | Exact |

---

## 4. Backup Restoration Drill

Tested inside `tests/phase4-security-integrity.test.ts` (Test 9): copied `sepehr-backup-2026-12-25T16-25-55-090Z.db` to an isolated temporary file, ran `PRAGMA integrity_check` (`ok`), `PRAGMA foreign_key_check` (`0`), verified all table counts matched live DB, and confirmed admin password hash identity. Status: **Verified and passed**.

*(Note: Off-site encrypted automated backup scheduling is NOT implemented and requires external storage/cron setup.)*
