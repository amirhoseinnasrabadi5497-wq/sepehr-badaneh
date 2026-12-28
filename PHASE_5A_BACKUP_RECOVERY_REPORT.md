# PHASE 5A — گزارش پشتیبان‌گیری، بازیابی و یکپارچگی پایگاه‌داده (Backup & Recovery Report)

**تاریخ تهیه:** ۱۴۰۵/۱۰/۰۴ (2026-12-25)  
**پایگاه‌داده زنده:** `D:\anitgraviti\file_anti\projects\sepehr-badaneh\data\sepehr.db`  
**مسیر پشتیبان‌ها:** `D:\anitgraviti\file_anti\reports_and_guides\backups\`

---

## ۱. موجودی نسخه‌های پشتیبان (۶ نسخه حفظ‌شده با نام‌های یکتا)

| نام فایل پشتیبان | حجم (بایت) | مرحله |
| --- | ---: | --- |
| `sepehr-backup-2026-12-25T08-35-59-392Z.db` | 139,264 | پیش از ممیزی اولیه |
| `sepehr-backup-2026-12-25T13-42-02-767Z.db` | 139,264 | پیش از Phase 1 |
| `sepehr-backup-2026-12-25T15-40-57-227Z.db` | 139,264 | پیش از Phase 2 |
| `sepehr-backup-2026-12-25T16-03-02-404Z.db` | 196,608 | پیش از Phase 3 |
| `sepehr-backup-2026-12-25T16-25-55-090Z.db` | 196,608 | پیش از Phase 4 |
| `sepehr-backup-2026-12-25T16-42-51-193Z.db` | 196,608 | **پیش از Phase 5A (مبنای این گزارش)** |

- **یکتایی برچسب زمانی:** تأیید شد (`uniqueNames: true` — اسکریپت `scripts/backup_db.mjs` از `new Date().toISOString().replace(/[:.]/g, "-")` تا میلی‌ثانیه استفاده می‌کند و هرگز فایل قبلی را overwrite نمی‌کند).
- **روش تهیه پشتیبان:** snapshot سازگار با WAL به‌صورت `readOnly` از طریق SQLite `VACUUM INTO`، همراه با `PRAGMA integrity_check` بلافاصله پس از ایجاد.
- **حذف از Git:** پوشه‌های `data/` و `backups/` و پسوندهای `*.db`, `*.sqlite*` در `.gitignore` مسدود هستند و در `git ls-files` وجود ندارند.

## ۲. نتیجه تمرین بازیابی ایزوله (Isolated Restore Drill)

بکاپ `sepehr-backup-2026-12-25T16-42-51-193Z.db` به یک فایل موقت ایزوله کپی و در حالت `readOnly` با `data/sepehr.db` مقایسه شد (سپس فایل موقت بلافاصله حذف گردید و **هیچ بازنویسی روی پایگاه‌داده زنده انجام نشد**):

- `PRAGMA integrity_check` روی نسخه بازیابی‌شده: **`ok`**
- `PRAGMA foreign_key_check` روی نسخه بازیابی‌شده: **`0` خطا**
- `PRAGMA integrity_check` روی `data/sepehr.db` زنده: **`ok`**
- `PRAGMA foreign_key_check` روی `data/sepehr.db` زنده: **`0` خطا**
- تطابق SHA-256 هش رمز ادمین (`admin_users.id = 1`) با بکاپ پایه: **`true`** (مقدار هش هرگز چاپ نشد).
- تطابق تعداد رکوردهای تمام **۱۴ جدول**: **`true` (`liveVsBackupMatch: true`)**.

| جدول | تعداد در بکاپ پایه | تعداد در DB زنده | تطابق |
| --- | ---: | ---: | :---: |
| `admin_users` | 1 | 1 | بله |
| `audit_logs` | 21 | 21 | بله |
| `cars` | 12 | 12 | بله |
| `customer_sessions` | 0 | 0 | بله |
| `customers` | 1 (`phone_verified_at IS NULL`) | 1 (`phone_verified_at IS NULL`) | بله |
| `discounts` | 2 | 2 | بله |
| `login_attempts` | 12 | 12 | بله |
| `order_items` | 5 | 5 | بله |
| `orders` | 5 | 5 | بله |
| `otp_challenges` | 0 | 0 | بله |
| `otp_rate_events` | 0 | 0 | بله |
| `parts` | 60 | 60 | بله |
| `sessions` | 1 | 1 | بله |
| `store_settings` | 10 | 10 | بله |

## ۳. بررسی مجوزهای فایل‌سیستم (Windows ACL Finding)

اسکن `Get-Acl` روی `data\sepehr.db` و پوشه `backups\` نشان داد هر دو دارای دسترسی ارث‌بری‌شده پیش‌فرض درایو `D:` هستند:
- `BUILTIN\Administrators`: FullControl
- `NT AUTHORITY\SYSTEM`: FullControl
- `NT AUTHORITY\Authenticated Users`: **Modify, Synchronize**
- `BUILTIN\Users`: **ReadAndExecute, Synchronize**

**ارزیابی:** روی رایانه تک‌کاربره توسعه پذیرفتنی است، اما در سرور اشتراکی یا محیط تولیدی ویندوز یک ریسک `Medium` برای افشا/تغییر داده‌ها محسوب می‌شود (توصیه: در زمان استقرار، محدودسازی ACL با `icacls` به حساب سرویس برنامه و Administrators؛ در Phase 5A تغییری در ACL محلی داده نشد تا خطر قفل‌شدن دسترسی ایجاد نشود).

## ۴. رویه رایگان پشتیبان‌گیری و بازیابی محلی (Zero-Cost Procedure)

1. **تهیه پشتیبان آنلاین:** اجرای `node scripts/backup_db.mjs` از ریشه پروژه (قبل از هر ارتقا، مهاجرت، یا به‌صورت روزانه با Windows Task Scheduler).
2. **سیاست نگهداری پیشنهادی (بدون هزینه):** حفظ ۷ نسخه روزانه + ۴ نسخه هفتگی + ۳ نسخه ماهانه در `D:\anitgraviti\file_anti\reports_and_guides\backups\` (بدون حذف خودکار نسخه‌های پایه دستی).
3. **پشتیبان‌گیری از رسیدها و تصاویر:** کپی دوره‌ای `data/uploads/`, `data/receipts/`, `data/.secret.key`, `data/.otp.secret.key` و `.env.local` (به‌صورت رمزنگاری‌شده با 7-Zip/BitLocker روی فلش یا دیسک جداگانه؛ بدون کلید `.secret.key` کلید TOTP رمزنگاری‌شده قابل بازیابی نیست).
4. **بازیابی کنترل‌شده روی محیط واقعی (فقط در شرایط اضطراری):**
   1. توقف کامل سرور Next.js.
   2. جابه‌جایی فایل‌های فعلی `data/sepehr.db`, `-wal`, `-shm` به یک پوشه قرنطینه (بدون حذف).
   3. کپی بکاپ تأییدشده به `data/sepehr.db` و اجرای `PRAGMA integrity_check` و `PRAGMA foreign_key_check`.
   4. راه‌اندازی مجدد سرور و بررسی `/api/health`.

> **هشدار حیاتی درباره محدودیت بکاپ محلی:** پشتیبان‌های ذخیره‌شده روی همان رایانه یا همان درایو فیزیکی (`D:`)، **هیچ حفاظتی در برابر خرابی سخت‌افزار دیسک، سرقت، آتش‌سوزی یا باج‌افزار (Ransomware) ایجاد نمی‌کنند.** مالک باید به‌صورت منظم یک کپی رمزنگاری‌شده آفلاین (خارج از سیستم، مثلاً حافظه USB جداشده از رایانه) تهیه کند.
