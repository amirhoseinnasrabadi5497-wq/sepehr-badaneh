import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "sepehr.db");

declare global {
  var __sepehrDb: DatabaseSync | undefined;
}

function getColumnNames(db: DatabaseSync, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return new Set(rows.map((r) => r.name));
}

function ensureColumn(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string
): void {
  const cols = getColumnNames(db, table);
  if (!cols.has(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS cars (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_fa TEXT NOT NULL,
      name_en TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      body_style TEXT NOT NULL,
      years TEXT NOT NULL,
      tagline TEXT NOT NULL,
      image_url TEXT NOT NULL,
      accent_color TEXT NOT NULL DEFAULT '#1769F5',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      car_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      name_fa TEXT NOT NULL,
      brand_origin TEXT NOT NULL DEFAULT 'نمونه نمایشی',
      material_note TEXT NOT NULL DEFAULT '',
      color_status TEXT NOT NULL DEFAULT 'خام',
      side TEXT NOT NULL DEFAULT '—',
      price_toman INTEGER NOT NULL,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      stock_count INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      sold_count INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL,
      compatible_car_ids TEXT NOT NULL DEFAULT '',
      gallery_json TEXT NOT NULL DEFAULT '[]',
      weight_kg REAL NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_parts_car_id ON parts(car_id);
    CREATE INDEX IF NOT EXISTS idx_parts_category ON parts(category);
    CREATE INDEX IF NOT EXISTS idx_parts_sold_count ON parts(sold_count DESC);

    CREATE TABLE IF NOT EXISTS discounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'percent',
      value INTEGER NOT NULL DEFAULT 0,
      scope TEXT NOT NULL DEFAULT 'product',
      target_category TEXT,
      target_part_ids TEXT NOT NULL DEFAULT '[]',
      starts_at TEXT,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      addresses_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      totp_secret TEXT,
      totp_pending_secret TEXT,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      recovery_codes_json TEXT NOT NULL DEFAULT '[]',
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      csrf_token TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);

    CREATE TABLE IF NOT EXISTS login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL,
      username TEXT NOT NULL,
      succeeded INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_login_attempts_lookup
      ON login_attempts(ip_address, username, created_at);

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      province TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      postal_code TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      shipping_method TEXT NOT NULL DEFAULT 'barbari',
      shipping_status TEXT NOT NULL DEFAULT 'pending',
      payment_method TEXT NOT NULL DEFAULT 'phone',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      receipt_image_url TEXT NOT NULL DEFAULT '',
      subtotal_toman INTEGER NOT NULL,
      discount_toman INTEGER NOT NULL,
      total_toman INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'registered',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      part_id INTEGER,
      part_name TEXT NOT NULL,
      car_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      unit_price_toman INTEGER NOT NULL,
      discount_percent INTEGER NOT NULL,
      final_unit_price_toman INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      line_total_toman INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (part_id) REFERENCES parts(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_username TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
      ON audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customer_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL,
      session_version INTEGER NOT NULL DEFAULT 1,
      csrf_token TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_customer_sessions_token_hash
      ON customer_sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_customer_sessions_customer_id
      ON customer_sessions(customer_id);

    CREATE TABLE IF NOT EXISTS otp_challenges (
      id TEXT PRIMARY KEY,
      phone_normalized TEXT NOT NULL,
      purpose TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      full_name_pending TEXT NOT NULL DEFAULT '',
      email_pending TEXT NOT NULL DEFAULT '',
      attempt_count INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      resend_count INTEGER NOT NULL DEFAULT 0,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_sent_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      consumed_at TEXT,
      invalidated_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_otp_challenges_phone_purpose
      ON otp_challenges(phone_normalized, purpose, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_otp_challenges_expires_at
      ON otp_challenges(expires_at);

    CREATE TABLE IF NOT EXISTS otp_rate_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      phone_hash TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL,
      challenge_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_otp_rate_phone
      ON otp_rate_events(event_type, phone_hash, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_otp_rate_ip
      ON otp_rate_events(event_type, ip_address, created_at DESC);
  `);

  // Safe additive column migrations for existing databases
  ensureColumn(db, "parts", "is_available", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "parts", "compatible_car_ids", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "parts", "gallery_json", "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, "parts", "weight_kg", "REAL NOT NULL DEFAULT 0");

  ensureColumn(db, "orders", "province", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "orders", "postal_code", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "orders", "shipping_method", "TEXT NOT NULL DEFAULT 'barbari'");
  ensureColumn(db, "orders", "shipping_status", "TEXT NOT NULL DEFAULT 'pending'");
  ensureColumn(db, "orders", "payment_method", "TEXT NOT NULL DEFAULT 'phone'");
  ensureColumn(db, "orders", "payment_status", "TEXT NOT NULL DEFAULT 'pending'");
  ensureColumn(db, "orders", "receipt_image_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "orders", "customer_id", "INTEGER REFERENCES customers(id) ON DELETE SET NULL");
  ensureColumn(db, "admin_users", "last_totp_step", "INTEGER NOT NULL DEFAULT -1");

  // Customer OTP & session-version additive columns (never mark existing phones verified silently)
  ensureColumn(db, "customers", "phone_normalized", "TEXT");
  ensureColumn(db, "customers", "phone_verified_at", "TEXT");
  ensureColumn(db, "customers", "session_version", "INTEGER NOT NULL DEFAULT 1");

  db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);`);

  // Safe canonical backfill of customers.phone_normalized without deleting or merging duplicates
  const existingCusts = db
    .prepare(`SELECT id, phone, phone_normalized FROM customers`)
    .all() as { id: number; phone: string; phone_normalized: string | null }[];

  const normAscii = (raw: string): string | null => {
    const cleaned = raw
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\s\-().\u200b-\u200f\ufeff]/g, "")
      .trim();
    let candidate = cleaned;
    if (candidate.startsWith("+98")) candidate = `0${candidate.slice(3)}`;
    else if (candidate.startsWith("0098")) candidate = `0${candidate.slice(4)}`;
    else if (candidate.startsWith("98") && candidate.length === 12) candidate = `0${candidate.slice(2)}`;
    else if (/^9\d{9}$/.test(candidate)) candidate = `0${candidate}`;
    return /^09\d{9}$/.test(candidate) ? candidate : null;
  };

  const seenNormalized = new Map<string, number>();
  let hasDuplicatePhones = false;
  for (const row of existingCusts) {
    const norm = row.phone_normalized || normAscii(row.phone);
    if (!norm) continue;
    if (seenNormalized.has(norm)) {
      hasDuplicatePhones = true;
    } else {
      seenNormalized.set(norm, row.id);
    }
  }

  if (!hasDuplicatePhones) {
    const updateNorm = db.prepare(
      `UPDATE customers SET phone_normalized = ? WHERE id = ? AND (phone_normalized IS NULL OR phone_normalized = '')`
    );
    for (const row of existingCusts) {
      if (!row.phone_normalized) {
        const norm = normAscii(row.phone);
        if (norm) updateNorm.run(norm, row.id);
      }
    }
    db.exec(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_phone_normalized
       ON customers(phone_normalized)
       WHERE phone_normalized IS NOT NULL AND phone_normalized != '';`
    );
  } else {
    console.warn("Duplicate normalized customer phone numbers detected; skipped unique index creation.");
  }

  const now = new Date().toISOString();
  const defaults: [string, string][] = [
    ["all_out_of_stock", "0"],
    ["store_name", "سپهر بدنه"],
    ["store_tagline", "مرجع تخصصی قطعات بدنه و ظاهری خودروهای ایرانی"],
    ["announcement_text", "نسخه نمایشی کاتالوگ قطعات بدنه · قیمت‌ها و موجودی‌ها صرفاً آزمایشی هستند"],
    ["contact_phone", "021-33990000"],
    ["contact_address", "تهران، بازار لوازم یدکی (آدرس نمایشی)"],
    ["contact_hours", "شنبه تا پنج‌شنبه · ۹ تا ۱۹"],
    ["card_number_demo", "6037-9970-0000-0000"],
    ["card_holder_demo", "فروشگاه نمایشی سپهر بدنه"],
    ["shipping_note", "ارسال قطعات بدنه با بسته‌بندی حباب‌دار و باربری تخصصی یا تیپاکس انجام می‌شود."],
  ];

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO store_settings (key, value, updated_at) VALUES (?, ?, ?)`
  );
  for (const [k, v] of defaults) {
    insertSetting.run(k, v, now);
  }
}

export function getDb(): DatabaseSync {
  if (globalThis.__sepehrDb) return globalThis.__sepehrDb;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  initSchema(db);
  globalThis.__sepehrDb = db;
  return db;
}

export function getUploadsDir(): string {
  const dir = path.join(DATA_DIR, "uploads");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getReceiptsDir(): string {
  const dir = path.join(DATA_DIR, "receipts");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
