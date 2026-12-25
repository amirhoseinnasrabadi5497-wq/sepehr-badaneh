# راهنمای استقرار کم‌هزینه / رایگان (Zero-Cost / Pre-Launch Deployment Guide)
## پروژه: SEPEHR BADANEH | سپهر بدنه

> **هشدار:** این راهنما فقط برای آماده‌سازی استقرار روی سرور متعلق به مالک (Single-Node) است. **در این فاز هیچ سرویسی روی اینترنت عمومی منتشر نشده است.** پیش از پذیرش مشتری و پرداخت واقعی، موارد `PHASE_4_REMAINING_RISKS.md` (به‌ویژه درگاه بانکی مجاز، پیامک واقعی، مجوز تصاویر و قوانین/اینماد) باید تکمیل شوند.

---

## ۱. پیش‌نیازهای سرور (تک‌نود)
- **Node.js:** `v22+` (تست‌شده با `v26.13.0` دارای `node:sqlite` داخلی)
- **دیسک:** حداقل ۲ گیگابایت برای اپلیکیشن، دیتابیس SQLite، آپلودهای بهینه‌شده و بکاپ‌ها
- **HTTPS و Reverse Proxy:** یکی از ابزارهای رایگان و متن‌باز **Caddy** (گواهی TLS خودکار رایگان Let's Encrypt) یا **Nginx + Certbot**
- **فایروال:** فقط پورت‌های `80` و `443` باز باشند؛ پورت اپلیکیشن (`3044`) فقط روی `127.0.0.1` گوش دهد.

---

## ۲. متغیرهای محیطی الزامی (`.env.local` یا Secret Manager)

```env
NODE_ENV=production

# دو کلید مستقل ۶۴ کاراکتری هگز (هرگز یکسان نباشند):
# تولید با: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
SESSION_SECRET=<کلید-۶۴-کاراکتری-مستقل>
OTP_SECRET=<کلید-۶۴-کاراکتری-کاملا-متفاوت>

# فقط وقتی اپ پشت Reverse Proxy معتبر (Caddy/Nginx) اجرا می‌شود:
TRUST_PROXY=1

# وضعیت پیش‌فرض ایمن تا زمان انتخاب و خرید پنل پیامکی:
SMS_PROVIDER=unconfigured
```

> **نکته:** `GET /api/health` فقط وضعیت سلامت دیتابیس، متمایز بودن کلیدها و وضعیت پیکربندی پیامک را برمی‌گرداند و هیچ کلید یا مسیر فایلی را افشا نمی‌کند.

---

## ۳. ساخت و اجرای نسخه Production

```bash
npm ci --omit=dev=false
npm run typecheck
npm run lint
npm run build
# اجرا فقط روی loopback (پشت Reverse Proxy)
npx next start -p 3044 -H 127.0.0.1
```

برای اجرای پایدار روی لینوکس از `systemd` یا `pm2` استفاده کنید تا پس از ریبوت دوباره بالا بیاید.

---

## ۴. نمونه تنظیمات Reverse Proxy (Caddy — رایگان با TLS خودکار)

```caddyfile
shop.example.ir {
    encode zstd gzip
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
    }
    reverse_proxy 127.0.0.1:3044 {
        header_up X-Forwarded-For {remote_host}
        header_up X-Forwarded-Proto {scheme}
    }
}
```

- با این تنظیم، هدرهای ارسالی جعلی کلاینت پاک‌سازی/بازنویسی می‌شوند و `TRUST_PROXY=1` فقط مقدار واقعی پروکسی را می‌پذیرد.
- کوکی‌های `sb_session` و `sb_cust_session` روی HTTPS به‌صورت خودکار پرچم `Secure` می‌گیرند.

---

## ۵. بکاپ‌گیری و بازیابی دیتابیس SQLite

### گرفتن بکاپ سازگار با WAL (`VACUUM INTO`)
```bash
node scripts/backup_db.mjs
```
به‌طور پیش‌فرض در `D:\anitgraviti\file_anti\reports_and_guides\backups\` (یا مسیر `BACKUP_DIR` روی لینوکس) ذخیره شده و با `PRAGMA integrity_check` تأیید می‌شود.

### بازیابی (همیشه ابتدا روی فایل موقت تست کنید)
1. اپلیکیشن را متوقف کنید.
2. از فایل فعلی `data/sepehr.db` (و `-wal`/`-shm` در صورت وجود) یک کپی پشتیبان جداگانه بگیرید.
3. فایل بکاپ تأییدشده را جایگزین `data/sepehr.db` کرده و فایل‌های قدیمی `-wal`/`-shm` را حذف کنید.
4. `PRAGMA integrity_check;` و `PRAGMA foreign_key_check;` را اجرا کنید.
5. اپلیکیشن را بالا بیاورید و `/api/health` را چک کنید.

### نگهداری منظم
- اجرای روزانه `scripts/backup_db.mjs` با `cron` یا `Task Scheduler`
- کپی رمزگذاری‌شده (مثلاً با `gpg`/`age` رایگان) روی یک مقصد خارج از سرور
- تست دوره‌ای بازیابی (ماهانه)

---

## ۶. محدودیت‌های مهم در مقیاس‌پذیری و نرخ‌سنجی
- `customer_sessions`, `otp_challenges`, `otp_rate_events` و `login_attempts` در **SQLite تک‌نود** ذخیره می‌شوند.
- محدودیت نرخ آپلود رسید (`10` فایل در `10` دقیقه) در حافظه همان پروسه Node نگهداری می‌شود.
- برای اجرای چندنود (Horizontal Scaling / Serverless) مهاجرت به **PostgreSQL + Redis** ضروری است.

---

## ۷. چک‌لیست نهایی مالک پیش از انتشار عمومی
- [ ] مقداردهی Git با حفظ `.gitignore` (حذف `data/`, `.env.local`, بکاپ‌ها از Git)
- [ ] ورود به `/admin` و فعال‌سازی TOTP + ذخیره آفلاین ۸ کد بازیابی
- [ ] جایگزینی/تأیید مجوز تجاری تمام تصاویر در `public/images/` و درج Attribution برای فایل‌های CC
- [ ] اتصال سرویس پیامکی مجاز و تست تحویل واقعی روی شماره مالک
- [ ] اتصال درگاه پرداخت مجاز (شاپرک) و حذف حالت شبیه‌سازی
- [ ] درج قوانین، حریم خصوصی، شرایط مرجوعی، اطلاعات واقعی تماس و اینماد
