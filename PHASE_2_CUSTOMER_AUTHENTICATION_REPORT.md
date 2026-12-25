# PHASE 2 — Customer Authentication (SMS / OTP) Report
## Project: SEPEHR BADANEH | سپهر بدنه

> **Status:** Phase 2 implemented and verified against isolated automated security tests, Phase 1 admin regression tests, and live unauthenticated server checks. **Real SMS delivery is NOT configured or verified, and this project is NOT production-ready.** Do not accept real customer traffic or real payments until a licensed SMS gateway, real PSP, and remaining audit items are completed.

**Date:** 2026-12-25  
**Project path:** `D:\anitgraviti\file_anti\projects\sepehr-badaneh`  
**Preview server:** `http://127.0.0.1:3044`  
**Version control note:** `sepehr-badaneh` is **not a Git repository** (`fatal: not a git repository`). No repository was initialized or altered.

---

## 1. Initial Architecture Findings (Pre-Phase 2)

1. **`src/app/api/account/route.ts`:**
   - Used a stateless HMAC-signed cookie (`sb_cust_session`, format `id.exp.sig`) signed with `getMasterKey()` — no server-side revocation table, so stolen cookies remained valid until expiry even after logout or password change.
   - `attachCustomerCookie()` trusted `req.headers.get("x-forwarded-proto")` unconditionally (bypassing Phase 1 `isHttpsRequest()`).
   - Logout cookie clear did not mirror `Secure`.
   - No CSRF token on mutations; no `Cache-Control: no-store`.
   - Password-based login/register lacked rate limiting, SMS verification, and full Iranian mobile normalization (`+98`, `0098`, `98`, `9xxxxxxxxx`, separators).
   - `publicCustomer()` scanned `listOrders(200)` in memory instead of scoped SQL.
2. **`src/app/api/orders/route.ts` & `src/app/api/orders/upload-receipt/route.ts`:**
   - Both accepted unauthenticated requests (anonymous orders claiming any phone number; anonymous receipt uploads up to 4 MB per request).
   - `orders` table lacked a `customer_id` foreign-key column.
3. **Environment & SMS Credentials:**
   - `.env.local` contains only `SESSION_SECRET`, `ADMIN_USERNAME`, and `ADMIN_INITIAL_PASSWORD`. No `OTP_SECRET` and no SMS provider credentials exist.
4. **Existing Database Baseline (masked, zero PII logged):**
   - `customers`: `1` row (`0912***01`, valid canonical format, `status: active`, zero duplicates).
   - `orders`: `5` rows (all valid canonical `09...` format; order `id: 3` matches customer `id: 1`, four other rows are historical/demo orders without linked accounts).
   - `admin_users`: `id: 1`, `totp_enabled: 0`, `last_totp_step: -1` (unchanged from Phase 1).

---

## 2. Database Backup & Verification

Previous backups were preserved intact. A new WAL-consistent online backup was created before edits via `scripts/backup_db.mjs` (`VACUUM INTO`):

| Backup File | Size | Integrity Check | Foreign Keys | Notes |
|---|---:|---|---|---|
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T08-35-59-392Z.db` | 139,264 bytes | `ok` | — | Pre-audit backup (preserved) |
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T13-42-02-767Z.db` | 139,264 bytes | `ok` | — | Pre-Phase-1 backup (preserved) |
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T15-40-57-227Z.db` | 139,264 bytes | `ok` | `0` errors | **Pre-Phase-2 baseline** |

---

## 3. Database Migrations (Additive Only)

Zero destructive migrations were executed. Existing records, orders, customers, and admin credentials were preserved untouched.

### Added Columns
- `customers.phone_normalized TEXT` (backfilled safely from `customers.phone` only when no duplicates exist; partial unique index `idx_customers_phone_normalized` created only after duplicate check passes).
- `customers.phone_verified_at TEXT` (defaults to `NULL` — existing customer `id: 1` was **not** silently marked verified).
- `customers.session_version INTEGER NOT NULL DEFAULT 1` (enables instant global revocation via `logout_all`).
- `orders.customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL` (defaults to `NULL` on historical orders; indexed via `idx_orders_customer_id`).

### New Tables
- `customer_sessions`: Server-side opaque session store (`token_hash` SHA-256 unique, `customer_id` FK `ON DELETE CASCADE`, `session_version`, `csrf_token`, `ip_address`, `user_agent`, `created_at`, `expires_at`, `last_seen_at`).
- `otp_challenges`: (`id` CSPRNG 144-bit base64url PK, `phone_normalized`, `purpose`, `code_hash` HMAC-SHA256, `full_name_pending`, `email_pending`, `attempt_count`, `max_attempts`, `resend_count`, `ip_address`, `created_at`, `last_sent_at`, `expires_at`, `consumed_at`, `invalidated_at`). Pending fields are wiped on consume/invalidation.
- `otp_rate_events`: Minimal abuse-prevention log (`event_type` ∈ `send|resend|verify_fail`, HMAC-hashed `phone_hash` — **no plaintext phone**, `ip_address`, `challenge_id`, `created_at`). Expired challenges and rate events older than 24 hours are automatically pruned.

---

## 4. Mobile Number Validation & Normalization Rules (`src/lib/phone.ts`)

Pure client- and server-safe module (zero Node imports). Converts Persian (`۰-۹`) and Arabic-Indic (`٠-٩`) digits to ASCII and strips spaces, hyphens, dots, parentheses, and invisible directional marks (`\u200b-\u200f`, `\ufeff`).

Accepted formats normalized to canonical 11-digit `09XXXXXXXXX`:
- `09XXXXXXXXX` (11 digits)
- `+989XXXXXXXXX` (E.164)
- `00989XXXXXXXXX` (`00` international prefix)
- `989XXXXXXXXX` (12 digits, country code without `+`)
- `9XXXXXXXXX` (10 digits without leading zero)

Strictly enforces `/^09\d{9}$/`. Rejects landlines (`021...`), foreign numbers (`+1...`), wrong lengths, and non-numeric strings on the server regardless of client validation.

---

## 5. OTP Cryptographic Design (`src/lib/customer-otp.ts`)

- **Generation:** `crypto.randomInt(0, 1_000_000).toString().padStart(6, "0")` (uniform CSPRNG, 6 digits).
- **Dedicated Key Separation:** Uses `OTP_SECRET` (`>= 32` chars) when supplied via env; **explicitly throws** if `OTP_SECRET === SESSION_SECRET` or equals `getMasterKey()`. Falls back to an independent `data/.otp.secret.key` (32 CSPRNG bytes, mode `0o600`, added to `.gitignore`) — never reuses `SESSION_SECRET` or `data/.secret.key`.
- **Context-Bound Digest:** Stores only `hmac-sha256$<hex>` computed over `otp:v1:<challengeId>:<purpose>:<phoneNormalized>:<code>`. Plaintext OTPs are never written to SQLite, API responses, HTML, browser storage, or logs.
- **Expiration:** Default `120` seconds (configurable via `OTP_TTL_SECONDS`, clamped `[60, 300]`).
- **Challenge Identifier:** 18 CSPRNG bytes (`base64url`, 144 bits entropy).
- **Purpose & Phone Binding:** Verified inside `BEGIN IMMEDIATE` using `timingSafeEqualString`. Mismatched purpose or phone rejects generically (`401`).
- **Invalidation & Replay Prevention:** Issuing a new challenge (or resending) invalidates all prior active challenges for `(phone_normalized, purpose)`. Successful verification uses an atomic conditional `UPDATE ... WHERE id = ? AND consumed_at IS NULL AND invalidated_at IS NULL AND attempt_count < max_attempts` inside `BEGIN IMMEDIATE`.

---

## 6. Rate Limiting & Abuse Prevention

All checks run inside `BEGIN IMMEDIATE` SQLite transactions (resistant to concurrent bypass and new-challenge evasion) and use `getClientIp(req)` from Phase 1 (`X-Forwarded-For` / `X-Real-IP` / `X-Forwarded-Proto` ignored unless `TRUST_PROXY=1`):

| Limit | Default | Configurable Env Var | Clamped Bounds | HTTP Status |
|---|---:|---|---|---|
| Resend cooldown (per phone) | `30s` | `OTP_RESEND_COOLDOWN_SECONDS` | `15–300s` | `429` + `Retry-After` |
| Max sends/resends per phone (15m) | `3` | `OTP_MAX_SENDS_PER_PHONE_15M` | `1–10` | `429` + `Retry-After` |
| Max sends/resends per IP (15m) | `5` | `OTP_MAX_SENDS_PER_IP_15M` | `2–30` | `429` + `Retry-After` |
| Max wrong attempts per challenge | `5` | `OTP_MAX_ATTEMPTS` | `3–10` | `429` (invalidates challenge) |
| Max verify failures per IP (15m) | `15` | `OTP_MAX_VERIFY_FAILS_PER_IP_15M` | `5–50` | `429` + `Retry-After` |
| Max orders per customer (10m) | `5` | Fixed server constant | — | `429` |

**Multi-instance limitation:** Rate-limit and OTP challenge state live in single-node SQLite (`WAL`). Before scaling across multiple containers/instances, move both to PostgreSQL and/or Redis.

**Account enumeration protection:** `POST /api/auth/customer/request-otp` returns the same generic `200` shape for existing and non-existing numbers when a provider is configured (and `503` when unconfigured). Registration vs. existing-account login separation is enforced strictly *after* OTP ownership is proven on `verify-otp` (`409` if registering an existing number; `401` if logging into a nonexistent number).

---

## 7. SMS Provider Architecture & Configuration Status (`src/lib/sms.ts`)

- **Current live configuration:** `unconfigured` (`smsConfigured: false`). Production OTP sending is **disabled** and returns HTTP `503` cleanly — no fake success responses and no OTP-exposing dev endpoint exist.
- **Provider abstraction:** `SmsProvider` interface separates OTP domain logic from gateway transport.
- **Built-in adapters:**
  - `unconfigured` (default): returns `{ ok: false, errorCode: "PROVIDER_UNCONFIGURED" }`.
  - `disabled` (`SMS_PROVIDER=disabled`): returns `{ ok: false, errorCode: "PROVIDER_DISABLED" }`.
  - `generic_http` (`SMS_PROVIDER=generic_http`): owner-configured HTTPS gateway (`https://` enforced when `NODE_ENV === "production"`), `AbortController` timeout (`SMS_TIMEOUT_MS`, default `5000ms`), bounded retries (`SMS_MAX_RETRIES`, default `1`, skips `4xx` client errors), zero vendor endpoints invented, zero OTP/API-key logging.
  - `setSmsProviderForTesting()`: strictly throws if `NODE_ENV === "production"`; used only in isolated automated tests.
- **Failure safety:** On any provider failure (`502`) or timeout (`504`), the newly inserted challenge is immediately invalidated so an undelivered OTP can never be guessed.

---

## 8. Customer Session Security & Existing Customer Migration

- **Separate from Admin Auth:** Customer auth uses `sb_cust_session`, `customer_sessions`, `customers`, and `/api/auth/customer/*`. Admin auth (`sb_session`, `sessions`, `admin_users`, `/api/admin/*`) is untouched and rejects customer cookies (`401`).
- **Session Hardening (`src/lib/customer-auth.ts`):**
  - 32-byte opaque token (SHA-256 hashed in DB); old stateless `id.exp.sig` cookies are automatically rejected.
  - `HttpOnly`, `SameSite=Strict`, `Path=/`, HTTPS-aware `Secure` flag (via `isHttpsRequest(req)`) mirrored on cookie clear.
  - 12-hour expiration, `session_version` check, `status === 'active'`, and `phone_verified_at IS NOT NULL`.
  - Per-session `csrf_token` + `isSameOrigin(req)` enforced on all mutations (`account`, `orders`, `upload-receipt`, `logout`).
  - Session rotation on OTP verification; global revocation via `POST /api/account { mode: "logout_all" }`.
  - `Cache-Control: no-store, max-age=0` on `/api/auth/*` and `/api/account/*` in `next.config.ts` and route handlers.
- **Existing Customer Migration:**
  - Customer `id: 1` remains preserved with `phone_verified_at = NULL` until completing OTP verification.
  - On verified OTP login, matching checks both `phone_normalized` and legacy `phone`; if multiple rows ever matched, automatic linking aborts with `409`.
  - Once verified, `listOrdersForCustomer(id, canonicalPhone)` shows orders linked by `customer_id = id` **plus** unowned historical orders (`customer_id IS NULL AND customer_phone = canonicalPhone`).
  - New orders always record `orders.customer_id = session.customer.id` and `orders.customer_phone = session.customer.phone`, ignoring any spoofed `customerId`/`customerPhone` from the browser.

---

## 9. Files Added & Modified

### Added
- `src/lib/phone.ts` — Pure client/server Iranian mobile normalization & masking.
- `src/lib/sms.ts` — Provider-independent SMS abstraction (`unconfigured`, `disabled`, `generic_http`, test hook).
- `src/lib/customer-auth.ts` — Server-side customer session management & `requireVerifiedCustomer()`.
- `src/lib/customer-otp.ts` — Dedicated `OTP_SECRET` key, HMAC digest, atomic challenge/rate-limit/verify engine.
- `src/app/api/auth/customer/request-otp/route.ts`
- `src/app/api/auth/customer/resend-otp/route.ts`
- `src/app/api/auth/customer/verify-otp/route.ts`
- `src/app/api/auth/customer/logout/route.ts`
- `src/app/api/auth/customer/session/route.ts`
- `src/components/CustomerOtpAuthCard.tsx` — Reusable Blue Crystal Liquid Glass OTP UI.
- `tests/customer-auth.test.ts` — 30 automated isolated-DB security tests.
- `PHASE_2_CUSTOMER_AUTHENTICATION_REPORT.md` — This report.

### Modified
- `.gitignore` — Added `data/.otp.secret.key`.
- `next.config.ts` — Added `Cache-Control: no-store, max-age=0` for `/api/auth/:path*` and `/api/account/:path*`.
- `src/lib/db.ts` — Additive migrations for `customers`, `orders`, `customer_sessions`, `otp_challenges`, `otp_rate_events`, and safe duplicate-aware canonical phone backfill.
- `src/lib/types.ts` — Added optional `customerId?: number | null` on `Order`.
- `src/lib/catalog.ts` — Added `hydrateOrders()` and `listOrdersForCustomer()`.
- `src/lib/validation.ts` — Added OTP, profile, and address Zod schemas; made `orderCreateSchema.customerPhone` optional (server binds verified session phone).
- `src/app/api/account/route.ts` — Migrated to verified server-side sessions + CSRF + Zod validation + `logout_all`; disabled legacy password modes (`410 Gone`).
- `src/app/api/orders/route.ts` — Enforced `requireVerifiedCustomer(req, { csrf: true })`, per-customer order rate limit (5/10m), server-bound `customer_id`/`customer_phone`.
- `src/app/api/orders/upload-receipt/route.ts` — Enforced `requireVerifiedCustomer(req, { csrf: true })`; receipts remain isolated in `data/receipts/`.
- `src/components/AccountClient.tsx` — Replaced password demo auth with `<CustomerOtpAuthCard />`, removed hardcoded demo credentials, preserved wishlist for guests, added «امنیت حساب» tab with verified badge and `logout_all`, sent `X-CSRF-Token`.
- `src/components/CheckoutClient.tsx` — Added inline OTP verification gate before order submission, locked phone display to verified account phone, sent `X-CSRF-Token` on receipt upload and order creation, preserved `card_to_card`, `phone`, and simulated `online_demo` workflows.

---

## 10. Zod Advisory Assessment (`GHSA-mrhx-c7xc-m3w5`)

- **Installed version:** `zod@3.25.76` (also deduped by `eslint-plugin-react-hooks@7.1.1` → `zod-validation-error@4.0.2`).
- **Patched versions:** No stable `3.x` patch exists (`3.26.0` is canary-only); the fix requires upgrading to `zod@4.6.6+` (latest: `4.6.7`).
- **Compatibility findings:**
  - `eslint-plugin-react-hooks@7.1.1` already permits `"zod": "^3.25.0 || ^4.0.0"`.
  - Application-wide, **only one file** imports `zod`: `src/lib/validation.ts`.
  - Breaking-change audit items for migrating `src/lib/validation.ts` to Zod v4: `z.ZodIssueCode.custom` (use `"custom"`), `z.string().email()` (deprecated in favor of `z.email()`), `.superRefine()` / `.or(z.literal(""))` / `z.coerce.number()` edge-case behavior across all admin, discount, part, order, and OTP schemas.
- **Decision:** Per Section 15 (*"Do not perform a blind major-version upgrade"*), `zod` was **not** upgraded during Phase 2. Mitigations in place include strict `.max(...)` bounds on every array/string input schema (`items <= 30`, `addresses <= 10`, `targetPartIds <= 200`, `partIds <= 500`) and strict payload parsing. **Remaining Risk:** High dependency advisory remains open until a dedicated Zod v4 migration PR with full schema regression tests is completed.

---

## 11. Test & Verification Results

### Automated Security Suites (Isolated Temp DBs on `D:`, Synthetic Phones Only)
- **Phase 2 (`tests/customer-auth.test.ts`):** `30 pass / 0 fail / 0 skipped` (duration `1.86s`), covering all 30 required cases including:
  - Iranian mobile normalization & invalid rejection
  - Dedicated `OTP_SECRET` separation check (`OTP_SECRET === SESSION_SECRET` throws)
  - No plaintext OTP in DB, API responses, or console logs
  - Valid/invalid/expired/replayed/purpose-mismatch/phone-mismatch OTP checks
  - Concurrent OTP consumption race (`Promise.all` route race + 4-worker `worker_threads` SQLite lock test)
  - Max 5 attempts, 30s resend cooldown, 3/15m per-phone limit, 5/15m per-IP limit, challenge invalidation
  - Legacy unverified customer resolution, no duplicates, historical order preservation
  - Unauthenticated rejection (`401`/`410`), IDOR prevention, session rotation, logout & `logout_all`, Origin/CSRF (`403`)
  - Provider HTTP error (`502`), real local hanging HTTP timeout via `AbortController` (`504`), unconfigured safe failure (`503`)
  - Checkout & receipt upload auth gating + spoofed `customerId`/`customerPhone` ignored
  - Admin cookie isolation (`401`) & byte-for-byte real `admin` password hash preservation
- **Phase 1 regression (`tests/admin-security.test.ts`):** `17 pass / 0 fail / 0 skipped` (duration `2.57s`).
- **Combined automated security tests:** **`47 / 47 PASS`**.

### Static Analysis & Build
- `npm run typecheck` (`tsc --noEmit`): **PASS** (0 errors)
- `npm run lint` (`eslint`, including `src/lib/phone.ts` re-check): **PASS** (0 errors; 18 pre-existing `<img>` warnings)
- `npm run build` (`next build` Turbopack): **PASS** (compiled in `710ms`, 1 pre-existing Turbopack warning in `src/app/api/admin/upload/route.ts:56`; all 5 new `/api/auth/customer/*` routes compiled as dynamic `ƒ`)

### Live Preview Server Checks (`http://127.0.0.1:3044`)
- **Result:** `21 / 21 PASS`
  - Public routes (`/`, `/products`, `/checkout`, `/account`, `/admin/login`): all HTTP `200`
  - `GET /api/auth/customer/session`: `200`, `no-store`, `smsConfigured: false`, `smsProvider: "unconfigured"`
  - `POST /api/auth/customer/request-otp` (synthetic phone): `503` safe failure, `no-store`
  - Cross-origin `POST /api/auth/customer/request-otp`: `403`
  - `GET /api/account?phone=...`: `200`, `{ customer: null }`, `no-store`
  - `POST /api/account` legacy `login`: `410`; unauthenticated `update_profile`: `401`
  - `POST /api/orders` & `POST /api/orders/upload-receipt` unauthenticated: both `401`
  - `GET /admin` unauthenticated: `307` → `/admin/login`; 5 sampled protected admin API routes: all `401`
  - Public image assets under `public/images/`: `70 / 70` HTTP `200`

*(Bug caught and fixed during build verification: `src/lib/phone.ts` initially imported `normalizePersianDigitsToAscii` from `src/lib/security.ts`, causing Turbopack to trace `node:fs` into the client bundle. Inlined the pure 2-line digit conversion inside `src/lib/phone.ts`, rebuilt cleanly, re-linted `phone.ts`, and re-ran all 30 customer OTP tests.)*

---

## 12. SQLite Integrity & Before/After Record Counts

Read-only verification on live `data/sepehr.db` vs. pre-Phase-2 backup `sepehr-backup-2026-12-25T15-40-57-227Z.db`:

- `PRAGMA integrity_check`: `ok`
- `PRAGMA foreign_key_check`: `0` errors
- `admin_users.password_hash` byte-for-byte identical: `true` (in-memory SHA-256 digest check)
- `admin_users.totp_enabled`: `0`, `last_totp_step`: `-1` (unchanged)
- Existing customer `id: 1` silently verified: `false` (`phone_verified_at: NULL`, `phone_normalized` backfilled)
- Zero leftover `_test_tmp*` directories under `D:\anitgraviti\file_anti\reports_and_guides\`.

| Table | Before Phase 2 | After Phase 2 | Match |
|---|---:|---:|---|
| `admin_users` | 1 | 1 | Exact |
| `audit_logs` | 21 | 21 | Exact |
| `cars` | 12 | 12 | Exact |
| `customers` | 1 | 1 | Exact |
| `discounts` | 2 | 2 | Exact |
| `login_attempts` | 12 | 12 | Exact |
| `order_items` | 5 | 5 | Exact |
| `orders` | 5 | 5 | Exact |
| `parts` | 60 | 60 | Exact |
| `sessions` | 1 | 1 | Exact |
| `store_settings` | 10 | 10 | Exact |
| `customer_sessions` (new) | 0 | 0 | Additive |
| `otp_challenges` (new) | 0 | 0 | Additive |
| `otp_rate_events` (new) | 0 | 0 | Additive |

---

## 13. Feature Status Matrix

- **Implemented & Tested:** Canonical Iranian mobile normalization; dedicated `OTP_SECRET` HMAC digesting; `otp_challenges`/`otp_rate_events`/`customer_sessions` schema & additive migration; atomic single-use OTP consumption (incl. `worker_threads` lock race); resend cooldown, per-phone, per-IP, max-attempt, and per-customer order limits; server-side customer session cookie (`HttpOnly`, `SameSite=Strict`, HTTPS-aware `Secure`, CSRF, `session_version`, `logout_all`); legacy customer resolution & historical order preservation without silent verification; IDOR protections on account, addresses, orders, and receipts; checkout/receipt auth gating; honest `503` unconfigured provider handling; `generic_http` timeout handling (`504`); admin auth isolation.
- **Simulated (Prototype Only):** Online payment modal (`online_demo` / `simulatePaid`) and demo card-to-card instructions.
- **Unavailable Until Configured:** **Real SMS OTP delivery** (no SMS gateway credentials exist in `.env.local`). Because SMS is unconfigured, end-to-end live browser login/checkout through `/account` and `/checkout` cannot receive real SMS codes yet.
- **Out of Phase 2 Scope / Remaining Open:** Real Iranian PSP integration; Zod v4 upgrade (`GHSA-mrhx-c7xc-m3w5`); PostgreSQL/Redis migration for horizontal scaling & distributed rate limiting; `sharp` image re-encoding & EXIF stripping on uploads; commercial image licensing review; Git repository initialization; live authenticated browser walkthrough of OTP UI once a provider is configured.

---

## 14. Manual Setup Instructions for Real SMS Provider

To connect an authorized SMS gateway later (without modifying OTP business logic):

1. Obtain an authorized SMS panel line/API key approved for transactional OTP pattern sending in Iran.
2. Add the following server-side environment variables to `.env.local` (or hosting secret manager; never expose with `NEXT_PUBLIC_`):
   ```env
   # Dedicated secret (min 32 chars, MUST differ from SESSION_SECRET)
   OTP_SECRET=<generate-64-char-hex-random-secret>

   # SMS Provider selection: unconfigured | disabled | generic_http
   SMS_PROVIDER=generic_http
   SMS_PROVIDER_URL=https://<your-gateway-or-relay-endpoint>
   SMS_API_KEY=<your-provider-api-key>
   SMS_SENDER_LINE=<your-approved-sender-line>
   SMS_AUTH_HEADER=Authorization
   SMS_AUTH_SCHEME=Bearer
   SMS_TIMEOUT_MS=5000
   SMS_MAX_RETRIES=1

   # Optional OTP policy overrides (clamped server-side)
   OTP_TTL_SECONDS=120
   OTP_RESEND_COOLDOWN_SECONDS=30
   OTP_MAX_ATTEMPTS=5
   OTP_MAX_SENDS_PER_PHONE_15M=3
   OTP_MAX_SENDS_PER_IP_15M=5
   OTP_MAX_VERIFY_FAILS_PER_IP_15M=15

   # Enable ONLY behind a trusted reverse proxy that sanitizes forwarding headers
   # TRUST_PROXY=1
   ```
3. If your Iranian SMS vendor uses a provider-specific REST schema (e.g., template/pattern parameters), implement a dedicated adapter implementing `SmsProvider` in `src/lib/sms.ts` and register it under its own `SMS_PROVIDER` value — do not place vendor URLs or keys in client code.
4. Test with a synthetic/owner test mobile number over HTTPS, verify delivery, expiration, resend cooldown, account login, and checkout order creation, and verify `SMS_PROVIDER_URL` uses `https://` in production.

---

**Next step reminder:** Phase 2 completes the OTP authentication architecture only. Do not launch to real customers or accept real payments until real SMS delivery, real PSP integration, Zod v4 migration, image licensing, HTTPS deployment, and remaining items in `PRODUCTION_READINESS_AUDIT.md` are resolved.
