# راهنمای پیکربندی سرویس‌دهنده پیامک (SMS OTP)
## پروژه: SEPEHR BADANEH | سپهر بدنه

> **هشدار امنیتی:** تا زمان تنظیم کلیدهای واقعی و معتبر در `.env.local` (یا Secret Manager محیط میزبانی)، سرویس پیامک در وضعیت **`unconfigured`** قرار دارد و درخواست‌های OTP با کد HTTP `503` (بدون ارسال جعلی) رد می‌شوند.

---

## ۱. پیش‌نیازهای امنیتی مشترک

پیش از فعال‌سازی هر سرویس‌دهنده، مقادیر زیر را در `.env.local` تنظیم کنید (فایل نمونه در `.env.example` موجود است و `.env.local` نباید وارد Git شود):

```env
# دو کلید ۶۴ کاراکتری هگز کاملاً مستقل بسازید:
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
SESSION_SECRET=<کلید-مستقل-نشست-و-TOTP>
OTP_SECRET=<کلید-مستقل-هش-OTP-متفاوت-از-SESSION_SECRET>

# در محیط عملیاتی پشت Reverse Proxy معتبر (مثل Nginx/Caddy) که هدرها را پاک‌سازی می‌کند:
# TRUST_PROXY=1

SMS_TIMEOUT_MS=5000
# به‌دلیل غیرایدمپوتنت بودن ارسال پیامک، مقدار پیش‌فرض 0 است (حداکثر 1 فقط روی HTTP 429/503)
SMS_MAX_RETRIES=0
```

> **مهم:** مقدار `OTP_SECRET` به هیچ عنوان نباید با `SESSION_SECRET` یکسان باشد؛ سرور در صورت یکسان بودن این دو کلید از اجرای عملیات OTP جلوگیری می‌کند.

---

## ۲. متن قالب فارسی پیشنهادی برای ثبت در پنل پیامکی

```text
کد ورود شما به سپهر بدنه: {OTP}
این کد تا ۲ دقیقه معتبر است.
این کد را در اختیار دیگران قرار ندهید.
```

*(در سرویس‌دهنده‌های مبتنی بر پترن/Verify مانند SMS.ir، Kavenegar و Faraz/IPPanel، این متن در پنل سرویس‌دهنده ثبت و تأیید می‌شود و برنامه فقط مقدار پارامتر کد را ارسال می‌کند.)*

---

## ۳. تنظیمات هر سرویس‌دهنده

### الف) SMS.ir (گزینه پیشنهادی)
1. در پنل [sms.ir](https://sms.ir) حساب را احراز هویت و شارژ کنید.
2. یک قالب ارسال سریع (Verify Template) با پارامتر `Code` ثبت و تأیید کنید.
3. یک `API Key` اختصاصی بسازید و در `.env.local` قرار دهید:
```env
SMS_PROVIDER=sms_ir
SMS_API_KEY=<کلید-SMS-IR>
SMS_IR_TEMPLATE_ID=<شناسه-عددی-قالب-تأییدشده>
SMS_IR_PARAM_NAME=Code
```
- اندپوینت رسمی استفاده‌شده: `POST https://api.sms.ir/v1/send/verify`
- کلید API از طریق هدر `x-api-key` ارسال می‌شود (در URL قرار نمی‌گیرد).

### ب) Faraz SMS / IPPanel Edge API v1
1. از بخش *Developers > Access Keys* در پنل کلید دسترسی بگیرید.
2. یک خط ارسال‌کننده مجاز و یک الگوی (`pattern`) تأییدشده با متغیر `code` داشته باشید.
```env
SMS_PROVIDER=faraz_edge
SMS_API_KEY=<کلید-دسترسی-IPPanel>
SMS_SENDER_LINE=+983000505
FARAZ_PATTERN_CODE=<کد-الگوی-تأییدشده>
FARAZ_PARAM_NAME=code
```
- اندپوینت رسمی استفاده‌شده: `POST https://edge.ippanel.com/v1/api/send`
- کلید API از طریق هدر `Authorization` ارسال می‌شود.

### پ) Kavenegar (`verify/lookup.json`)
> **هشدار:** وب‌سرویس کاوه‌نگار API Key را در **مسیر URL** می‌پذیرد. اگرچه لاگر برنامه هیچ URL یا کلیدی را ثبت نمی‌کند، در لایه پروکسی/فایروال از ثبت کامل مسیر `/v1/...` خودداری کنید.
```env
SMS_PROVIDER=kavenegar
SMS_API_KEY=<کلید-کاوه‌نگار>
KAVENEGAR_TEMPLATE=<نام-قالب-تأییدشده>
```
- اندپوینت رسمی استفاده‌شده: `POST https://api.kavenegar.com/v1/{API-KEY}/verify/lookup.json`

### ت) درگاه اختصاصی HTTPS (`generic_http`)
فقط اگر مالک سرور/رله اختصاصی HTTPS خود را دارد:
```env
SMS_PROVIDER=generic_http
SMS_PROVIDER_URL=https://your-gateway.example.com/sms/send
SMS_API_KEY=<کلید-اختصاصی>
SMS_SENDER_LINE=<شماره-خط>
SMS_AUTH_HEADER=Authorization
SMS_AUTH_SCHEME=Bearer
```
- در محیط `production` پروتکل `http://`، آدرس‌های دارای `username:password@`، ریدایرکت‌های `30x`، و آدرس‌های داخلی/خصوصی (`127.0.0.1`، `localhost`، `10.x`، `172.16-31.x`، `192.168.x`، `169.254.x`، `::1`، `fc00::/7`) به‌صورت خودکار مسدود می‌شوند (ضد SSRF).

### ث) غیرفعال‌سازی موقت / پیش‌فرض
```env
SMS_PROVIDER=unconfigured
# یا:
SMS_PROVIDER=disabled
```

---

## ۴. اصول نگهداری امن کلیدها
1. کلیدها را هرگز در چت، ایمیل، کد کلاینت (`NEXT_PUBLIC_*`) یا مخزن Git قرار ندهید.
2. در صورت احتمال افشای API Key، فوراً آن را از پنل سرویس‌دهنده باطل و کلید جدید جایگزین کنید.
3. در محیط عملیاتی از Secret Manager پلتفرم میزبانی و در صورت پشتیبانی سرویس‌دهنده از IP Whitelist سرور استفاده کنید.
4. هنگام بررسی لاگ‌ها توجه کنید که لاگر ساختاریافته برنامه (`sms_otp_attempt`) فقط متادیتا (`provider`, `challengeId`, `deliveryState`, `responseCategory`, `durationMs`, `errorCode`) را ثبت می‌کند و هیچ‌گاه کد OTP، کلید API، هدر Authorization، یا شماره موبایل خام را لاگ نمی‌کند.

---

## ۵. مراحل تست تحویل واقعی پس از تنظیم کلیدها (فقط با شماره مالک)
1. تنظیم کلیدها در `.env.local` و بازسازی/راه‌اندازی مجدد سرور (`npm run build && npm start`).
2. بررسی `GET /api/auth/customer/session` و اطمینان از `smsConfigured: true` و نام صحیح `smsProvider`.
3. ارسال یک کد OTP **فقط به شماره موبایل متعلق به مالک** (هرگز به مشتریان واقعی).
4. تأیید رسیدن پیامک روی گوشی (تمایز بین `accepted` از سمت API و تحویل واقعی به گوشی).
5. تکمیل ورود، بررسی رد شدن Replay و انقضا پس از ۲ دقیقه، و بررسی محدودیت ارسال مجدد (۳۰ ثانیه).
