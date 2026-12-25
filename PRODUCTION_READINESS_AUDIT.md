# SEPEHR BADANEH — Production Readiness Audit

**Audit Date:** 2026-12-25  
**Project Directory:** `D:\anitgraviti\file_anti\projects\sepehr-badaneh`  
**Preview Server:** `http://127.0.0.1:3044`  
**Verdict:** **NOT READY FOR PRODUCTION (Prototype / Pre-Launch Stage)**  
The project compiles, passes typecheck/lint/build, and enforces solid baseline controls for a local prototype, but accepting real customers and real payments requires closing the remaining High/Critical architectural, payment, hosting, and legal items listed below.

---

## Pre-Audit Safety & Backup Verification

No destructive migration was executed. Administrator credentials, products, customers, orders, settings, and image assets were preserved intact.

- **Read-only backup created before safe code edits:**  
  `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T08-35-59-392Z.db` (`139,264` bytes, `PRAGMA integrity_check = ok`).
- **New reusable backup script:** `scripts/backup_db.mjs` (uses WAL-safe `VACUUM INTO`).
- **Database counts before and after fixes (identical):** `cars: 12`, `parts: 60`, `orders: 5`, `customers: 1`, `discounts: 2`, `admin_users: 1`, `PRAGMA integrity_check = ok`, `PRAGMA foreign_key_check = []`.

---

## Executive Summary by Classification

| # | Audit Area | Findings Summary | Highest Severity | Status After Safe Fixes |
| --- | --- | --- | --- | --- |
| 1 | Admin auth & session security | `scrypt` + opaque hashed tokens + server-side `sessions` table; TOTP 2FA UI missing from rebuilt dashboard; `totp_enabled = 0` on `admin` | **High** | Partially mitigated |
| 2 | Password hashing & change | Strong `scrypt` (N=16384, r=8, p=1, random 16B salt, `timingSafeEqual`); revokes other sessions; does not rotate current session token; no rate limit on wrong current password | **Medium** | Mitigated timing in login |
| 3 | Cookies, CSRF & rate limiting | `HttpOnly`, `SameSite=Strict`, CSRF header + Origin check; `X-Forwarded-For` / `X-Forwarded-Proto` trusted blindly; username lockout DoS possible; `clearSessionCookie` lacks `secure` mirror | **High** | Open (deployment-dependent) |
| 4 | API authorization & validation | All `/api/admin/*` routes enforce `requireAdmin`; Zod validation on inputs; fixed unauthenticated `/api/account` IDOR/PII leak; fixed discount PATCH cap bypass; fixed `carId` validation on part PATCH | **Critical** (Fixed) | Fixed in safe patch |
| 5 | Product image upload security | Magic-byte checks + UUID filenames + traversal guards; isolated receipts from public gallery; missing image re-encoding, pixel-flood limits, EXIF stripping, and upload rate limiting | **Critical** (Fixed) / **High** (Open) | Isolation fixed; re-encode open |
| 6 | SQLite transaction safety & backup | `WAL` + `busy_timeout = 5000` + `BEGIN IMMEDIATE` on orders & status changes; single-node file lock limits horizontal scaling; added `scripts/backup_db.mjs`; no automated off-site backup/restore drill | **High** | Backup script added |
| 7 | Payment flow integrity | Client-controlled `simulatePaid: true` flag; no real PSP (Shaparak/Zarinpal/Saman/etc.) webhook/verify API; card-to-card receipt verification is manual | **Critical** (Prod Blocker) | Simulated only |
| 8 | Customer data protection | Fixed unauthenticated `GET /api/account?phone=...` PII exposure & IDOR; missing customer login rate limit, OTP/SMS verification, password reset flow, and privacy policy/encryption at rest for PII | **Critical** (Fixed) / **High** (Open) | Session cookie fixed |
| 9 | Inventory consistency & concurrency | Atomic conditional `UPDATE ... WHERE stock_count >= ? AND is_available = 1`; fixed stock drift on order cancellation; no unauthenticated order spam rate limit or cart reservation expiry | **High** | Cancel restore fixed |
| 10 | Discount calculation & expiration | Single best discount (no unintended stacking); floor prevents `<= 0` price; fixed PATCH bypass when `type` omitted; fixed end-of-day Tehran expiry (`+03:30`) | **High** (Fixed) | Fixed in safe patch |
| 11 | Error handling & logging | Audit log table tracks admin mutations; server errors logged via `console.error`; no structured JSON logs, centralized error monitoring (e.g. Sentry), log retention/rotation, or alerting | **Medium** | Open |
| 12 | Performance & image optimization | Total `public/images/` is `3.18 MB` (cars ~2 MB, parts ~1.18 MB); `images.unoptimized: true` disables responsive `srcset`/AVIF; `<img>` lint warnings remain; no CDN/caching layer for dynamic routes | **Medium** | Open |
| 13 | Accessibility & responsive design | `dir="rtl" lang="fa"`, Vazirmatn font, `prefers-reduced-motion`, verified `390×844` and `1440×920` zero overflow; `ProductFormPanel` empty alt fixed; admin modals still lack focus traps & Escape handlers | **Low** | Minor fix applied |
| 14 | Legal & commercial image licensing | 4 new car images are Wikimedia Commons CC-licensed (attribution required); 15+ store-catalog part photos & 8 legacy car photos lack written commercial license/permission | **High** (Legal Blocker) | Documented only |

---

## Detailed Findings

### Critical

1. **[FIXED] Unauthenticated Customer PII Exposure & Profile/Address IDOR (`src/app/api/account/route.ts`)**
   - **Evidence:** Before fixing, live test `GET http://127.0.0.1:3044/api/account?phone=09120001101` returned HTTP `200` with `id`, `fullName`, `phone`, `email`, `status`, `addresses`, and complete `orders` history without authentication. `POST` actions `update_profile` and `update_addresses` trusted the client-supplied `phone` field.
   - **Fix Applied:** Replaced query/body phone trust with an HMAC-SHA256 signed `HttpOnly`, `SameSite=Strict` cookie (`sb_cust_session`), scoped all mutations to the verified `customerId`, ignored `?phone=`, and added `mode: "logout"`. Verified live (`401` on unauthenticated mutations, `null` on unauthenticated `GET`).
   - **Note:** Still a single-table demo auth layer without SMS/OTP verification or multi-device session revocation table.

2. **[FIXED] Unauthenticated Exposure of Customer Payment Receipts (`src/app/api/orders/upload-receipt/route.ts` & `src/app/api/uploads/[filename]/route.ts`)**
   - **Evidence:** Payment receipts uploaded by customers were written into `data/uploads/` (the same directory served publicly with `Cache-Control: public, max-age=31536000, immutable` and enumerated in `/api/admin/gallery`). Also `POST /api/orders` accepted arbitrary `/images/...` URLs as `receiptImageUrl`.
   - **Fix Applied:** Created `getReceiptsDir()` (`data/receipts/`, added to `.gitignore`), routed uploads there, added admin-only `GET /api/admin/receipts/[filename]` (`requireAdmin`, UUID regex, path-traversal guard, `Cache-Control: no-store`), and restricted `receiptImageUrl` in `orderCreateSchema` to `/api/admin/receipts/<uuid>.(jpg|png|webp)`. Verified live (`401` unauthenticated receipt fetch; `400` on fake `/images/cars/tara.jpg` receipt path).

3. **[OPEN — Production Blocker] Simulated Online Payment Accepts Client-Controlled `simulatePaid` (`src/app/api/orders/route.ts`)**
   - **Impact:** Any client can submit `simulatePaid: true` to mark an order as `reviewing` / `simulated_paid` without any financial settlement.
   - **Required Fix:** Replace with a licensed Iranian PSP integration (e.g., Shaparak-connected gateway) using server-side authority token creation, callback verification, idempotent transaction reconciliation, and persisted PSP reference/RRN.

### High

4. **[OPEN] Admin TOTP 2FA UI Missing & TOTP Not Enabled on Admin Account**
   - **Evidence:** Read-only DB inspection showed `totp_enabled: 0` for `admin`. While `/api/admin/security/totp` and `/admin/login` support 2FA, the rebuilt `AdminDashboardClient.tsx` does not expose setup/enable/disable controls. Additionally, `verifyTotpCode()` in `src/lib/totp.ts` accepts a ±30s window without tracking the last consumed time-step counter (allowing 6-digit code replay within ~90s).
   - **Remediation:** Restore the 2FA setup UI with QR rendering, persist `last_totp_step` to block replay, and enforce 2FA for all admin roles before launch.

5. **[OPEN] Unauthenticated Rate Limiting Gaps & Spoofable Proxy Headers**
   - **Evidence:** `getClientIp()` in `src/lib/security.ts` unconditionally trusts the first IP in `X-Forwarded-For`, allowing rate-limit bypass if exposed directly without a trusted reverse proxy stripping incoming headers. `POST /api/orders`, `POST /api/orders/upload-receipt`, and `POST /api/account` (`login`/`register`/`change_password`) have **no rate limiting** (disk-fill DoS, order/stock exhaustion, credential stuffing). Username-based lockout on `admin` allows remote denial-of-service by sending 5 invalid requests every 15 minutes.
   - **Remediation:** Enforce reverse-proxy header sanitization, configure trusted-proxy mode, add IP + route rate limiting (e.g. Redis/edge WAF + Turnstile/CAPTCHA on public forms), and distinguish IP throttling from hard account lockout.

6. **[OPEN] Upload Pipeline Lacks Full Decode, Re-encoding & EXIF Stripping**
   - **Evidence:** `detectImageExtension()` inspects only the first 4–12 magic bytes. Crafted polyglot images, decompression bombs (huge width/height), and embedded EXIF GPS/device metadata on payment receipts are not stripped.
   - **Remediation:** Decode and re-encode uploads using `sharp` with strict pixel dimension caps (`maxInputPixels`), strip metadata, and offload production media to private/public object storage (e.g., S3-compatible bucket) instead of local disk.

7. **[OPEN] Commercial Image Licensing & Attribution (`public/images/IMAGE_SOURCES.md`)**
   - **Evidence:** Four added car photos (`dena.jpg`, `tiba.jpg`, `saina.jpg`, `shahin.jpg`) carry Wikimedia Commons CC licenses requiring proper attribution (and `CC BY-SA 4.0` share-alike considerations if adapted). Legacy car photos (8 files) and catalog product cutouts (existing 43 + newly sourced 15) lack documented commercial-use licenses or supplier permissions.
   - **Remediation:** Replace third-party store photos with licensed/in-house photography or obtain written supplier authorization, and add CC attribution notices where applicable before public commercial launch.

8. **[FIXED] Inventory Drift on Order Cancellation (`src/app/api/admin/orders/[id]/route.ts`)**
   - **Evidence:** Previously, marking an order `cancelled` only updated `orders.status`, leaving `parts.stock_count` decremented and `parts.sold_count` inflated.
   - **Fix Applied:** Wrapped status updates in `BEGIN IMMEDIATE` transaction; transitioning to `cancelled` atomically restores `stock_count` and decrements `sold_count` (floored at `0`); reactivating a cancelled order re-checks and deducts stock (returning `409` if insufficient).

9. **[FIXED] Discount PATCH Cap Bypass & UTC Start-of-Day Expiration (`src/app/api/admin/discounts/[id]/route.ts`, `DiscountsPanel.tsx`)**
   - **Evidence:** `PATCH /api/admin/discounts/[id]` only checked `value > 95` when `type` was also present in the PATCH payload, allowing `{ value: 150 }` on an existing percentage campaign. Date inputs defaulted to `00:00:00Z` (03:30 Tehran time).
   - **Fix Applied:** Read existing `type`/`value`/`starts_at`/`expires_at` before validating updates; updated `DiscountsPanel.tsx` to store `startsAt` at `T00:00:00+03:30` and `expiresAt` at `T23:59:59+03:30`.

10. **[OPEN] Single-Node SQLite Scalability & Off-Site Backup Automation**
    - **Evidence:** SQLite (`node:sqlite` + WAL) runs cleanly for a single Node.js instance, with `busy_timeout = 5000`. It cannot scale horizontally across multiple containers or serverless instances. No automated daily encrypted off-site backups or tested restore schedule existed.
    - **Partial Fix:** Added `scripts/backup_db.mjs` (`VACUUM INTO`) and verified backup integrity.
    - **Remediation:** Migrate to managed PostgreSQL before scaling traffic, or configure automated scheduled backups to encrypted off-site storage with periodic restore tests.

### Medium

11. **[PARTIALLY FIXED] Password Change Session Rotation & Login Timing**
    - `verifyPassword()` now runs a dummy `scrypt` check when an admin username doesn't exist, and recovery code comparison uses `timingSafeEqualString`.
    - **Remaining:** `POST /api/admin/security/password` revokes *other* sessions, not the *current* session token/CSRF pair; TOTP disable and password change endpoints do not throttle repeated wrong current-password attempts.

12. **[OPEN] Missing HSTS & Nonce-Based CSP (`next.config.ts`)**
    - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and `no-store` on `/admin` and `/api/admin` are present and verified live.
    - `Strict-Transport-Security` (HSTS) is absent (must be added on HTTPS production ingress), and CSP allows `script-src 'self' 'unsafe-inline'` (consider nonce-based CSP for hardened XSS protection).

13. **[OPEN] PII Protection, Legal Compliance & Consent**
    - Customer phone numbers, full addresses, and postal codes are stored in plaintext in SQLite (`orders`, `customers.addresses_json`). No SMS OTP phone verification, terms of service, privacy policy, eNamad trust seal, or cookie/data-deletion request flow exists.

14. **[OPEN] Error Handling, Structured Logging & Monitoring**
    - Audit log records admin actions, but lacks retention/export controls and tamper-evident external shipping. Server errors use `console.error`; there is no structured JSON logging, health check (`/api/health`), uptime monitoring, or error tracking (e.g., Sentry).

15. **[OPEN] Image Optimization & Build Warnings**
    - `public/images/` totals `3.18 MB` (largest car photo: `dena.jpg` at `347.2 KB`). `images.unoptimized: true` disables automatic AVIF/WebP resizing and responsive `srcset` (`next/image` generates 17 ESLint warnings). Turbopack notes dynamic filesystem tracing warning on `src/app/api/admin/upload/route.ts:56`.

16. **[OPEN] Customer Account Login Rate Limiting & Forgot-Password Flow**
    - `/api/account` has no throttling on failed logins or duplicate registrations, and no SMS-based password recovery flow.

### Low

17. **[FIXED] Missing Image Alt Text & Ambiguous Dashboard KPI Label**
    - Added descriptive `alt` fallback on `ProductFormPanel.tsx` previews and clarified the overview KPI card label from «درآمد خالص نمایشی» to «درآمد خالص کل (نمایشی)» to distinguish it from the monthly chart.

18. **[OPEN] Admin Modal Accessibility**
    - Product Edit and Delete modals in `AdminDashboardClient.tsx` and the confirmation dialog in `InventoryPanel.tsx` should add keyboard `Escape` dismissal, `role="dialog" aria-modal="true"` (where missing), and focus trapping.

19. **[OPEN] Unchecked Foreign Key Error Surface on `carId` PATCH (`[FIXED]`)**
    - `PATCH /api/admin/parts/[id]` now checks `cars` existence before updating, returning clean HTTP `400` instead of a SQLite `500` FK error.

20. **[OPEN] `clearSessionCookie` Missing `secure` Attribute Mirror**
    - Ensure `clearSessionCookie()` mirrors `secure` when running behind HTTPS so strict browsers always honor cookie deletion consistently.

### Informational

21. **Static Analysis Cleanliness**
    - Zero occurrences of `dangerouslySetInnerHTML`, `eval(`, `new Function`, `innerHTML`, or `document.write`.
    - All SQL queries bind user values with `?` placeholders (two template-literal interpolations are internal table-name/placeholder strings).
    - `public/images/` and `data/sepehr.db` are properly excluded from git tracking where appropriate (`.gitignore` updated to exclude `data/receipts/*`).
    - All dynamic admin endpoints properly return `401` when unauthenticated and `403` on cross-origin requests.

---

## Classification Matrix

### Verified Functionality (Tested Live / Automated)
- SSR HTTP `200` on `/`, `/products`, `/products/2`, `/checkout`, `/account`, `/admin/login`, `/cars/peugeot-206`.
- All 70 car and part images return HTTP `200` from `public/images/`.
- Explicit vehicle compatibility filtering (`/api/parts?car=shahin` returns only Shahin parts).
- Discount calculation prevents final price `< 1,000` Toman or `>=` original price; 50 parts have active discounts.
- Unauthenticated `/api/admin/*` routes (all 11 checked including `/api/admin/receipts/[filename]`) return `401`.
- Cross-origin `POST /api/admin/login` and `POST /api/orders` return `403`.
- Path traversal `/api/uploads/..%2Fsepehr.db` returns `404`.
- Unauthenticated `GET /api/account?phone=...` returns `{ customer: null }`; unauthenticated mutations return `401`.
- Customer login sets `HttpOnly; SameSite=Strict` cookie (`sb_cust_session`), reads profile, and logs out cleanly.
- `POST /api/orders` rejects fake receipt path `/images/cars/tara.jpg` with `400`.
- Global availability control (`unavailable_all`, `restore_all`, `unavailable_selected`) preserves `stock_count` and never deletes products; `QIK-BMP-R06` retains `stockCount = 7` with `isAvailable = false`.
- Financial report arithmetic verified (`gross - discount = net`).
- Desktop (`1440×920`) and true mobile (`390×844`) visually verified with zero horizontal overflow.

### Simulated Functionality (Prototype Only)
- Online payment gateway modal (`online_demo` / `simulatePaid`).
- Card-to-card demo bank card details & manual receipt review workflow.
- Customer authentication flow in `/account` (single-table demo account, no SMS/OTP).
- Sample orders (`SB-DEMO-1001..1004`), prices, inventory counts, contact info, and sample user reviews.

### Unverified Functionality
- Authenticated live browser walkthrough of all 11 admin UI tabs (existing admin password was previously changed in `data/sepehr.db` and was intentionally not reset or modified).
- Full end-to-end order cancellation & stock restoration via live admin cookie (code reviewed, TypeScript/build verified; awaiting admin credential session test in staging).
- Real HTTPS reverse proxy behavior (`X-Forwarded-For`, `X-Forwarded-Proto`, HSTS, `Secure` cookies).
- Multi-user concurrency under real load (load testing not yet executed).
- Screen-reader audit (NVDA/VoiceOver) and full keyboard-only traversal audit.

### Security Vulnerabilities Remaining Open
- Spoofable proxy headers (`X-Forwarded-For` / `X-Forwarded-Proto`) unless stripped by reverse proxy.
- Missing rate limiting on `/api/orders`, `/api/orders/upload-receipt`, and `/api/account`.
- Missing admin username DoS protection (5 bad attempts lock out `admin` username).
- Missing TOTP 2FA admin UI + TOTP replay prevention (`last_totp_step`) + `totp_enabled = 0`.
- No server-side image decode/re-encode/EXIF stripping via `sharp`.
- No session-token rotation after admin password change.
- Nonce-based CSP and HSTS not yet configured for HTTPS production.

### Required Production Integrations
1. Licensed Iranian Payment Gateway (PSP) with server-side verification & webhook idempotency.
2. SMS Gateway (OTP verification for customer login, registration, phone confirmation, and order status SMS).
3. Managed PostgreSQL database (or hardened automated off-site backup/restore pipeline if staying single-node SQLite initially).
4. S3-compatible object storage + CDN for product images (public) and payment receipts (private signed URLs).
5. HTTPS reverse proxy (Nginx / Caddy / Cloudflare) with trusted proxy IP config, HSTS, WAF, and rate limiting.
6. Structured logging + error tracking (Sentry/Grafana) + uptime/backup alerting + `/api/health`.
7. Real shipping rate/tracking integration (Tipax/Post/Barbari) and official invoicing/tax compliance.
8. Legal compliance: eNamad, Terms & Privacy Policy, return/refund policy, and licensed photography.

---

## Safe Fixes Applied & Post-Fix Regression Results

### Files Modified / Added
- `scripts/backup_db.mjs` — Added WAL-consistent SQLite backup script.
- `.gitignore` — Added `data/receipts/*`.
- `src/lib/db.ts` — Added `getReceiptsDir()`.
- `src/lib/validation.ts` — Restricted `receiptImageUrl` to `/api/admin/receipts/<uuid>.(jpg|png|webp)`.
- `src/app/api/orders/upload-receipt/route.ts` — Isolated payment receipts in `data/receipts/`.
- `src/app/api/admin/receipts/[filename]/route.ts` — Added admin-only receipt endpoint with `no-store`.
- `src/app/api/account/route.ts` & `src/components/AccountClient.tsx` — Replaced phone-based PII exposure & IDOR with signed `HttpOnly; SameSite=Strict` cookie session.
- `src/app/api/admin/discounts/[id]/route.ts` — Fixed PATCH percent-cap and date-range bypass against existing DB row.
- `src/components/admin/DiscountsPanel.tsx` — Set campaign expiry to Tehran end-of-day (`+03:30`).
- `src/app/api/admin/orders/[id]/route.ts` — Wrapped status changes in `BEGIN IMMEDIATE` transaction restoring `stock_count` & `sold_count` on cancellation.
- `src/app/api/admin/login/route.ts` — Equalized missing-user timing with dummy `scrypt`; switched recovery-code match to `timingSafeEqualString`.
- `src/app/api/admin/parts/[id]/route.ts` — Validated `carId` exists before UPDATE.
- `src/components/admin/ProductFormPanel.tsx` — Fixed empty image `alt` attribute.
- `src/components/AdminDashboardClient.tsx` — Clarified all-time net revenue KPI label.

### Post-Fix Verification Commands
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, 17 pre-existing `<img>` warnings)
- `npm run build`: **PASS** (Next.js 16.5.3 Turbopack compiled cleanly; `/api/admin/receipts/[filename]` added)
- Live security regression suite against `http://127.0.0.1:3044`: **21 / 21 PASS**
- SQLite `PRAGMA integrity_check`: **ok** (all table counts preserved identically)

---

## Prioritized Pre-Launch Roadmap (Before Accepting Real Customers & Payments)

### P0 — Mandatory Blockers (Do Not Launch Without These)
1. Integrate a real Iranian PSP (server-side token request, callback verification, idempotent transaction records) and remove `simulatePaid`.
2. Restore the admin TOTP 2FA UI in `/admin`, add TOTP replay protection (`last_totp_step`), and enforce 2FA on all admin accounts.
3. Add real SMS OTP authentication/verification for customer accounts and checkout phone confirmation.
4. Put the app behind HTTPS with a reverse proxy enforcing HSTS, trusted-proxy IP sanitization, and rate limiting across `/api/orders`, `/api/orders/upload-receipt`, `/api/account`, and `/api/admin/login`.
5. Replace all unlicensed store-catalog product images and legacy car photos with licensed/in-house photography and publish required CC attributions for Wikimedia Commons images.
6. Replace sample prices, stock quantities, contact details, bank card instructions, and demo reviews with verified commercial data + legal pages (Terms, Privacy Policy, Return Policy, eNamad).

### P1 — High Priority (Launch Hardening)
7. Decode, resize, strip EXIF, and re-encode uploads using `sharp`; move receipts & product images to object storage (private bucket for receipts).
8. Migrate from single-node SQLite to managed PostgreSQL (with automated daily backups and a tested restore drill).
9. Fix admin login account-lockout DoS (scope throttling carefully so attackers cannot lock out `admin` globally) and rotate admin session token + CSRF token on password change.
10. Add structured logging, `/api/health`, centralized error monitoring (e.g., Sentry), and automated tests covering authenticated admin flows (including order cancellation stock restore and discount CRUD).

### P2 — Polish & Scale
11. Enable responsive image optimization (`next/image` or CDN image transforms) and replace remaining `<img>` tags to improve LCP/bandwidth.
12. Add nonce-based CSP, `clearSessionCookie` `secure` mirror, and full modal focus trapping / keyboard navigation audit + screen-reader verification.
13. Add automated cart reservation expiry / abandoned-order cleanup and financial reconciliation CSV/PDF exports.
