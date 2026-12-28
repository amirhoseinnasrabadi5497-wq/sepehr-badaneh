# PHASE 5A — نتایج آزمایش‌های رگرسیون و کنترل کیفیت (Regression Test Results)

**تاریخ اجرا:** ۱۴۰۵/۱۰/۰۴ (2026-12-25)  
**محیط:** Node `v26.13.0` (`node:sqlite`, `node:test`), Next.js `16.5.3` (Turbopack), سرور پیش‌نمایش محلی `http://127.0.0.1:3044`  
**ایزوله‌سازی داده:** تمام تست‌های خودکار روی پایگاه‌داده‌های موقت ایزوله و شماره‌های مصنوعی اجرا شدند؛ هیچ سفارش یا مشتری آزمایشی در `data/sepehr.db` ایجاد نشد.

---

## ۱. گیت‌های کیفیت (Quality Gates)

| دستور | نتیجه | جزئیات |
| --- | :---: | --- |
| `npm run typecheck` | **PASS** | `0` خطا (پس از اختیاری‌کردن `paragraphs?` در `LegalPageShell.tsx` و حذف import استفاده‌نشده در `contact/page.tsx`). |
| `npm run lint` | **PASS** | `0` خطا، `18` هشدار از پیش موجود (`@next/next/no-img-element`). |
| `npm run build` | **PASS** | کامپایل موفق Turbopack، خروجی ۴۹ مسیر شامل ۸ صفحه حقوقی جدید. |
| `npm audit` | **PASS** | `found 0 vulnerabilities` (تلاش اول دچار خطای موقت TLS شد؛ تلاش دوم با کد خروج `0` موفق بود). |

## ۲. نتایج مجموعه‌تست‌های خودکار (۷۶/۷۶ موفق)

| مجموعه تست | تعداد | موفق | ناموفق | زمان اجرا | پوشش اصلی |
| --- | ---: | ---: | ---: | ---: | --- |
| `tests/admin-security.test.ts` | 17 | 17 | 0 | 2,818 ms | TOTP RFC 6238، پنجره ±1 گام، جلوگیری از replay و race هم‌زمان با multi-worker SQLite lock، کدهای بازیابی ۶۴ بیتی، محدودیت نرخ ورود و مقاومت در برابر IP-spray، چرخش نشست، ابطال نشست‌ها در تغییر رمز، CSRF/Origin، حفظ بایتی هش رمز واقعی ادمین. |
| `tests/customer-auth.test.ts` | 30 | 30 | 0 | 1,968 ms | نرمال‌سازی شماره موبایل ایران، جداسازی `OTP_SECRET` از `SESSION_SECRET`، عدم ذخیره متن ساده OTP، انقضا و replay، race هم‌زمان، تطابق purpose/phone، سقف ۵ تلاش، cooldown سی‌ثانیه‌ای، سقف ۳/۱۵m شماره و ۵/۱۵m IP، رفع تکراری، حفظ سوابق سفارش، جلوگیری از IDOR، خروج یک/همه دستگاه‌ها، الزام OTP برای checkout و رسید، پاسخ `503` حالت پیکربندی‌نشده. |
| `tests/sms-integration.test.ts` | 20 | 20 | 0 | 482 ms | پیکربندی آداپتورهای `sms_ir`، `kavenegar`، `faraz_edge`، نگاشت خطاهای HTTP 400/401/403/500، timeout و خطای شبکه، پاسخ نامعتبر JSON، اجبار HTTPS در production، مسدودسازی SSRF، سقف retry، جلوگیری از ارسال تکراری هم‌زمان، عدم لاگ OTP یا API Key. |
| `tests/phase4-security-integrity.test.ts` | 9 | 9 | 0 | 583 ms | اعتبارسنجی Zod v4.6.7، بازکدگذاری WebP و حذف EXIF/متادیتا با `sharp`، رد فایل مخرب و ابعاد >4096px، جلوگیری از path traversal، پاک‌سازی query روی `/api/parts`، رد تخفیف ثابت بزرگ‌تر/مساوی ارزان‌ترین کالا، عملیات اتمیک سفارش/لغو/بازگشت موجودی، `/api/health` امن و drill بازیابی بکاپ. |
| **مجموع** | **76** | **76** | **0** | **~5.8 s** | **100% پاس — 0 ناموفق / 0 لغوشده / 0 ردشده** |

## ۳. بررسی‌های زنده HTTP روی سرور پیش‌نمایش (`http://127.0.0.1:3044`)

### صفحات حقوقی جدید (۸/۸ موفق)
- `/terms`, `/privacy`, `/order-payment-policy`, `/shipping-policy`, `/returns-policy`, `/warranty-policy`, `/about`, `/contact`: همگی HTTP **`200`**، دارای `dir="rtl"`، عنوان فارسی صحیح و بنر هشدار پیش‌نویس.

### صفحات اصلی فروشگاه و تصاویر
- `/`, `/products`, `/products/2`, `/cars/peugeot-206`, `/checkout`, `/account`, `/admin/login`: همگی HTTP **`200`**.
- تمام **70/70** تصویر در `public/images/` با درخواست `HEAD` پاسخ HTTP **`200`** دادند (`imagesFailed: []`).

### هدرهای امنیتی (بررسی روی `/`)
- `content-security-policy`: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`
- `x-frame-options`: `DENY`
- `x-content-type-options`: `nosniff`
- `referrer-policy`: `strict-origin-when-cross-origin`
- `permissions-policy`: `camera=(), microphone=(), geolocation=(), payment=()`
- `cross-origin-opener-policy`: `same-origin`

### بررسی APIها و کنترل دسترسی
- `GET /api/health` → `200` (`ok: true`, `db: "ok"`, `smsConfigured: false`, `smsProvider: "unconfigured"`, `envSecretsDistinct: true`).
- `GET /api/cars` → `200` (`12` خودرو).
- `GET /api/parts?car=shahin` → `200` (`2` قطعه).
- `GET /api/parts?minPrice=abc&page=-5&limit=9999` → `200` (بدون crash / پاک‌سازی‌شده).
- `GET /api/auth/customer/session` → `200` (`customer: null`, `smsConfigured: false`).
- `POST /api/auth/customer/request-otp` → **`503`** (`PROVIDER_UNCONFIGURED` — بدون موفقیت جعلی).
- `GET /admin` (بدون کوکی) → `307` (ریدایرکت به ورود).
- `GET /api/admin/{me,orders,customers,audit,reports,security/totp,receipts/test.webp}` → همگی **`401`**.
- `GET /api/account` (بدون نشست) → `200` (فقط `{ customer: null, csrfToken: null, smsConfigured: false }` — بررسی مستقیم در `src/app/api/account/route.ts` تأیید کرد هیچ داده مشتری یا سفارشی افشا نمی‌شود و `?phone=`/`?customerId=` نادیده گرفته می‌شوند؛ حالت‌های رمز عبور قدیمی در `POST` با `410` مسدود هستند).
- `POST /api/orders` و `POST /api/orders/upload-receipt` (بدون نشست) → **`401`**.
- `GET /api/uploads/..%2Fsepehr.db` → **`404`** (مسدودسازی path traversal).

## ۴. موارد تست‌نشده (صراحتاً مستندشده)

- **ارسال واقعی پیامک به گوشی (Handset Delivery):** آزمایش نشده (`SMS_PROVIDER=unconfigured` و نبود اعتبارنامه واقعی).
- **درگاه پرداخت واقعی شاپرک:** وجود ندارد (فقط جریان شبیه‌سازی‌شده).
- **نشست مرورگر واقعی ادمین:** برای حفظ رمز عبور و نشست واقعی ادمین، ورود تعاملی با نشست ادمین واقعی انجام نشد.
- **اسکرین‌شات تعاملی دسکتاپ/موبایل برای ۸ صفحه حقوقی جدید:** فقط خروجی SSR و کلاس‌های واکنش‌گرا بررسی شدند؛ بازبینی بصری با مرورگر واقعی بر عهده فاز بعد/مالک است.
