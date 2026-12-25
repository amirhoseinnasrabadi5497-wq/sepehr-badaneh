# PHASE 1 — Admin Security Hardening Report
## Project: SEPEHR BADANEH | سپهر بدنه

> **Status:** Phase 1 completed and verified against isolated tests and live unauthenticated regression checks. **This project is NOT production-ready.** Do not accept real customer traffic, real payments, or sensitive personal data until the remaining audit phases are completed.

**Date:** 2026-12-25  
**Project path:** `D:\anitgraviti\file_anti\projects\sepehr-badaneh`  
**Preview server:** `http://127.0.0.1:3044`  
**Version control note:** `sepehr-badaneh` is **not a Git repository** (`fatal: not a git repository`). No commits or branch diffs exist.

---

## 1. Initial Security Findings (Pre-Phase 1)

| ID | Finding | Severity | Status After Phase 1 |
|---|---|---|---|
| F-01 | Missing admin-facing TOTP 2FA enrollment, QR provisioning, recovery-code regeneration, and disable UI in `AdminDashboardClient.tsx` (`totp_enabled = 0` on existing `admin` account) | High | Implemented & unit-tested (manual browser enrollment required by owner) |
| F-02 | No TOTP replay protection — `last_totp_step` column was absent from `admin_users`, allowing reuse of a valid 6-digit code within the clock-skew window | High | Fixed & tested (atomic SQL conditional update + multi-worker lock test) |
| F-03 | Weak recovery codes (32-bit entropy `XXXX-XXXX`), unsalted SHA-256 hashing, non-atomic array splice (race condition allowing double-use), and `loginSchema` regex `{6,16}` blocking longer codes | High | Fixed & tested (64-bit entropy, keyed HMAC-SHA256, `BEGIN IMMEDIATE`, legacy SHA-256 compat) |
| F-04 | Global username lockout DoS — 5 failed logins from any IP blocked the `admin` username globally | High | Fixed & tested (3-tier bounded progressive cooldown with known-good IP exemption) |
| F-05 | Blind trust of `X-Forwarded-For` (leftmost client-spoofable hop) and `X-Forwarded-Proto` headers | High | Fixed & tested (strictly gated behind `TRUST_PROXY=1`; rightmost hop preferred) |
| F-06 | Missing session rotation on login, missing current-session rotation on password change, and `clearSessionCookie()` not mirroring HTTPS `Secure` flag | Medium | Fixed & tested |
| F-07 | No rate limiting on password re-authentication endpoints (`password` change, `totp` disable, `totp` regenerate) and no `Cache-Control: no-store` headers on sensitive auth responses | Medium | Fixed & tested |
| F-08 | Existing `zod` (`^3.25.0`, installed `< 4.6.6`) triggers `GHSA-mrhx-c7xc-m3w5` (high severity memory exhaustion on oversized constrained collections; fix requires breaking upgrade to `zod@4.6.7`) | High (Dependency) | Not changed in Phase 1 (documented; breaking migration out of scope) |
| F-09 | `src/app/api/admin/upload/route.ts:56` emits a Turbopack dynamic filesystem tracing warning | Low | Pre-existing, untouched (out of Phase 1 scope) |
| F-10 | Project is not initialized as a Git repository, preventing commit-level auditability and rollback diffs | Informational | Unchanged (recommend owner initialize Git) |

---

## 2. Safety Rules & Backup Verification

- Existing administrator password hash, username, role, and business records were **never modified, reset, or deleted**.
- No secrets, TOTP seeds, recovery codes, session tokens, or password hashes are printed in logs, tests, or this report.
- Previous backups were preserved intact; a new timestamped online backup was created before edits using `VACUUM INTO`:

| Backup File | Size | Integrity Check | Notes |
|---|---:|---|---|
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T08-35-59-392Z.db` | 139,264 bytes | `ok` (pre-audit) | Preserved untouched |
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T13-42-02-767Z.db` | 139,264 bytes | `ok` (pre-Phase-1) | Baseline used for Phase 1 comparison |

---

## 3. Files Inspected, Modified, and Added

### Inspected
- `PRODUCTION_READINESS_AUDIT.md`
- `package.json`, `src/app/admin/page.tsx`
- `src/lib/db.ts`, `src/lib/types.ts`, `src/lib/validation.ts`, `src/lib/security.ts`, `src/lib/auth.ts`, `src/lib/totp.ts`
- `src/app/api/admin/login/route.ts`, `src/app/api/admin/logout/route.ts`, `src/app/api/admin/me/route.ts`
- `src/app/api/admin/security/totp/route.ts`, `src/app/api/admin/security/password/route.ts`
- `src/components/AdminDashboardClient.tsx`, `src/app/admin/login/page.tsx`

### Modified
- `package.json` & `package-lock.json` — Added maintained libraries `otpauth` (`^9.6.0`), `qrcode` (`^1.5.4`), and `@types/qrcode` (`^1.5.6`).
- `src/lib/db.ts` — Added safe additive migration `ensureColumn(db, "admin_users", "last_totp_step", "INTEGER NOT NULL DEFAULT -1")`.
- `src/lib/types.ts` — Added optional `remainingRecoveryCodesCount?: number` to `AdminUserPublic`.
- `src/lib/validation.ts` — Expanded `loginSchema.totpCode` regex from `{6,16}` to `{6,24}` to accept 19-character `XXXX-XXXX-XXXX-XXXX` recovery codes alongside legacy 8-character codes and 6-digit TOTP codes.
- `src/lib/security.ts` — Gated forwarding header trust behind `process.env.TRUST_PROXY === "1"`, selected rightmost `X-Forwarded-For` hop, added `isHttpsRequest(req)`, tightened `isSameOrigin(req)` protocol checks under `TRUST_PROXY=1`, and guarded `verifyPassword()` against empty decoded buffers.
- `src/lib/totp.ts` — Replaced custom TOTP math with `otpauth` (RFC 6238, SHA-1, 6 digits, 30s period, `±1` step skew window) and `qrcode` PNG data URL rendering; added `verifyTotpCodeWithStep()`, atomic `consumeTotpStep()`, 64-bit recovery codes, keyed HMAC-SHA256 hashing (`hmac-sha256$<hex>`) with legacy SHA-256 verification compatibility, and `BEGIN IMMEDIATE` atomic `consumeRecoveryCode()` scanning all stored hashes without early break.
- `src/lib/auth.ts` — Replaced global username lockout with 3-tier bounded progressive throttling (`60s` → `120s` → `240s` → `480s` → capped `900s`), known-good IP exemption against external IP spray, `reauth:`-scoped rate limiting (`checkReauthRateLimit` / `recordReauthAttempt`), automatic attempt retention pruning (failed > 24h, succeeded > 30d), `remainingRecoveryCodesCount` hydration on session lookup, and HTTPS-aware `Secure` flag on both `attachSessionCookie()` and `clearSessionCookie()`.
- `src/app/api/admin/login/route.ts` — Added atomic `consumeTotpStep()` replay rejection (`LOGIN_2FA_REPLAY`), atomic `consumeRecoveryCode()` (`LOGIN_RECOVERY_CODE_USED`), safe `decryptSecret()` error handling, pre-login session rotation (deletes any existing `sb_session` row), `remainingRecoveryCodesCount` in response, and `Cache-Control: no-store`.
- `src/app/api/admin/logout/route.ts` — Passed `req` to `clearSessionCookie(res, req)` so `Secure` mirrors cookie creation attributes.
- `src/app/api/admin/me/route.ts` — Added `Cache-Control: no-store`.
- `src/app/api/admin/security/totp/route.ts` — Added authenticated `GET` status endpoint (never returns secrets/codes), `cancel_setup` action, QR code data URL on `setup`, `409` guard preventing silent replacement while enabled, atomic `enable` promoting pending secret + recording `last_totp_step` to block immediate replay of the enrollment code, password-reauthenticated + rate-limited `regenerate_recovery_codes` and `disable`, and `Cache-Control: no-store`.
- `src/app/api/admin/security/password/route.ts` — Added `checkReauthRateLimit()` throttling, rejection of reusing the current password, full invalidation of all existing sessions (`deleteAllUserSessions()`), immediate rotation into a brand-new session + CSRF token, and `Cache-Control: no-store`.
- `src/components/AdminDashboardClient.tsx` — Converted `user` and `csrfToken` into mutable React state, wired `<AdminSecurityPanel />` into the «امنیت و رمز عبور» tab, propagated rotated CSRF tokens across all admin panels, and removed unused imports.
- `src/app/admin/login/page.tsx` — Updated 2FA input placeholder to `123456 یا XXXX-XXXX-XXXX-XXXX`.

### Added
- `src/components/admin/AdminSecurityPanel.tsx` — Blue Crystal Liquid Glass security management UI: status cards (TOTP status, remaining recovery codes count, active session protections), QR + manual key enrollment flow with confirmation and cancel, one-time recovery-code reveal with copy/download and explicit acknowledgement clearing state, password-reauthenticated recovery-code regeneration, two-step confirmed TOTP disable, password-change form with live CSRF rotation callback, and audit log viewer.
- `tests/admin-security.test.ts` — 17 isolated automated security tests covering all Phase 1 requirements.
- `PHASE_1_ADMIN_SECURITY_HARDENING_REPORT.md` — This report.

---

## 4. Database Migration Details

- **Migration:** Safe additive column on `admin_users`:
  ```sql
  ALTER TABLE admin_users ADD COLUMN last_totp_step INTEGER NOT NULL DEFAULT -1;
  ```
- **Executed via:** `ensureColumn()` in `src/lib/db.ts` on application startup.
- **Destructive changes:** None. Existing columns, indexes, foreign keys, `password_hash`, and business records were untouched.

---

## 5. TOTP, Recovery Code, Session, and Rate-Limiting Design

### TOTP (RFC 6238)
- Library: `otpauth` (`SHA1`, `6` digits, `30`s period, `window = 1` = `±30`s clock skew).
- Provisioning QR: `qrcode` rendered locally as `data:image/png;base64,...` (no external QR service; works with existing CSP `img-src 'self' data: blob:`).
- Storage at rest: AES-256-GCM (`iv:tag:ciphertext`) via `encryptSecret()` keyed by `getMasterKey()` (`SESSION_SECRET` env var or generated `data/.secret.key`).
- Enrollment safety: Pending secret lives in `totp_pending_secret` and does **not** activate until a valid 6-digit code is confirmed. Activating records `last_totp_step = verifyRes.step` atomically, preventing immediate replay of the enrollment code at login.
- Replay protection: `UPDATE admin_users SET last_totp_step = ?, updated_at = ? WHERE id = ? AND last_totp_step < ?` rejects both identical and older steps even under concurrent requests.

### Recovery Codes
- Entropy: 64 bits per code (8 bytes CSPRNG, formatted `XXXX-XXXX-XXXX-XXXX`), 8 codes generated per batch.
- Hashing at rest: Keyed `HMAC-SHA256` prefixed `hmac-sha256$<hex>` using `getMasterKey()`. Legacy unsalted 64-hex SHA-256 hashes remain readable for safe backwards compatibility without forcing invalidation.
- Single-use atomicity: `consumeRecoveryCode()` runs inside `BEGIN IMMEDIATE`, scans every stored hash with constant-time comparison (no early exit), splices the matched entry, and commits. Concurrent attempts cannot double-consume a code.
- Display discipline: Plaintext codes are returned strictly once on `enable` or `regenerate_recovery_codes`, never persisted, never logged, and wiped from React state on acknowledgement.

### Session Security & CSRF
- Cookies: `HttpOnly`, `SameSite=Strict`, `Path=/`, `Secure` enabled automatically when `NODE_ENV === "production"` and `isHttpsRequest(req)` is true (direct TLS or `TRUST_PROXY=1` + `X-Forwarded-Proto: https`). `clearSessionCookie()` mirrors these attributes.
- Rotation & invalidation: Login deletes any pre-existing `sb_session` cookie token before creating a new session. Password change deletes **all** sessions for the user and issues a fresh session + CSRF token.
- CSRF / Origin: State-changing admin routes require matching `Origin`/`Referer` host (and protocol when `TRUST_PROXY=1`) plus timing-safe `X-CSRF-Token` verification.
- Caching: `Cache-Control: no-store` applied to `/api/admin/login`, `/api/admin/me`, `/api/admin/security/totp`, and `/api/admin/security/password` (Next.js serves `no-store, max-age=0`).
- Client storage: Zero session tokens, secrets, or recovery codes stored in `localStorage`/`sessionStorage`.

### DoS-Resistant Rate Limiting & Proxy Handling
- Proxy headers (`X-Forwarded-For`, `X-Real-IP`, `X-Forwarded-Proto`) are **ignored** unless `TRUST_PROXY=1` is explicitly set. When enabled, the rightmost hop of `X-Forwarded-For` is used to resist client-injected leftmost spoofing.
- Tier 1: Per `(ip, username)` in 15-minute window — after 5 failures, progressive cooldown `60s`, `120s`, `240s`, `480s`, capped at `900s` (never permanent lockout).
- Tier 2: Per `ip` across all usernames — after 15 failures in 15 minutes, bounded progressive cooldown up to `900s`.
- Tier 3: Account-wide spray throttle (when `TRUST_PROXY=1` and `ip !== "direct"`) — after 12 failures in 15 minutes, throttles **unknown** IPs while exempting IPs that have a recorded prior successful login (`succeeded = 1`) for that username.
- Re-authentication throttle: `reauth:<username>` scope protects `password` change, `totp` disable, and `totp` regenerate endpoints without locking out the login screen.
- Error messages remain generic on failed username/password to prevent account enumeration.

---

## 6. Verification & Test Results

### Automated Security Test Suite (`tests/admin-security.test.ts`)
Executed against an **isolated temporary SQLite database** under `D:\anitgraviti\file_anti\reports_and_guides\_test_tmp_phase1_*` (cleaned up automatically in `after()`). Test 17 opened both live and backup databases in `{ readOnly: true }` mode and compared SHA-256 digests of `password_hash` in memory without outputting either value.

- **Result:** `17 pass / 0 fail / 0 skipped` (duration: `2.58s`)
- Covered cases:
  1. Valid RFC 6238 TOTP acceptance
  2. Invalid TOTP rejection
  3. Expired TOTP rejection outside `±1` step skew window
  4. Replayed and older TOTP step rejection on login
  5. Concurrent TOTP replay rejection (`Promise.all` route race + 4-worker `worker_threads` SQLite lock race + direct `consumeTotpStep` check)
  6. TOTP enrollment confirmation, encrypted-at-rest pending secret, immediate replay block, `409` guard, and non-leaking `GET` status
  7. Unauthorized (`401`) and missing-CSRF (`403`) TOTP setup rejection
  8. Single-use 64-bit recovery codes and legacy SHA-256 compatibility
  9. Concurrent and sequential recovery-code replay rejection
  10. Unauthorized (`401`), wrong-password (`401`), and missing-CSRF (`403`) recovery-code regeneration & TOTP disable
  11. Bounded progressive rate limiting (`429`, `0 < Retry-After <= 900`)
  12. Legitimate admin recovery after cooldown expiry & IP-spray resistance under `TRUST_PROXY=1`
  13. Session rotation on subsequent login (old token returns `401`)
  14. Full session invalidation & rotated session/CSRF on password change
  15. Logout DB deletion and cookie clearing (`Max-Age=0`, `HttpOnly`, `SameSite=strict`)
  16. CSRF/Origin enforcement (`403`) and proxy header spoofing ignored when `TRUST_PROXY` unset
  17. Existing real `admin` password hash preserved byte-for-byte vs. pre-Phase-1 backup

### Static Analysis & Production Build
| Check | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | Passed (0 errors) |
| `npm run lint` (`eslint`) | Passed (0 errors; 18 pre-existing/QR `<img>` warnings) |
| `npx eslint tests/admin-security.test.ts` | Passed (0 errors, 0 warnings) |
| `npm run build` (`next build`) | Passed (1 pre-existing Turbopack warning in `upload/route.ts:56`) |
| `npm audit --omit=dev` | 1 high advisory: `zod < 4.6.6` (`GHSA-mrhx-c7xc-m3w5`) — breaking upgrade deferred |

### Live Preview Server Verification (`http://127.0.0.1:3044`)
- **Result:** `24/24` checks passed.
  - Public routes (`/`, `/products`, `/checkout`, `/account`, `/admin/login`): all HTTP `200`
  - `GET /admin` unauthenticated: HTTP `307` redirect to `/admin/login`
  - 10 protected admin `GET` endpoints (including `/api/admin/security/totp`, `/api/admin/me`, `/api/admin/receipts/...`): all HTTP `401`
  - 4 protected admin `POST` endpoints (`/api/admin/security/totp`, `/api/admin/security/password`, `/api/admin/availability`, `/api/admin/logout`): all HTTP `401`
  - Cross-origin `POST /api/admin/login`: HTTP `403` with `Cache-Control: no-store, max-age=0`
  - `GET /admin/login`: CSP contains `img-src 'self' data: blob:`
  - Public image assets under `public/images/`: `70/70` HTTP `200`

---

## 7. SQLite Integrity & Record-Count Comparison

Read-only comparison between live `data/sepehr.db` (post-migration) and pre-Phase-1 backup `sepehr-backup-2026-12-25T13-42-02-767Z.db`:

- `PRAGMA integrity_check`: `ok`
- `PRAGMA foreign_key_check`: `0` violations
- `admin_users.last_totp_step` column present: `true` (default `-1`)
- `admin_users.password_hash` byte-for-byte identical: `true` (compared via SHA-256 digest in memory; never printed)
- `admin_users.totp_enabled`: `0` (unchanged; awaits owner enrollment)
- `admin_users.updated_at`: unchanged

| Table | Pre-Phase-1 Backup | Live Post-Phase-1 | Match |
|---|---:|---:|---|
| `cars` | 12 | 12 | Exact |
| `parts` | 60 | 60 | Exact |
| `orders` | 5 | 5 | Exact |
| `order_items` | 5 | 5 | Exact |
| `customers` | 1 | 1 | Exact |
| `discounts` | 2 | 2 | Exact |
| `admin_users` | 1 | 1 | Exact |
| `sessions` | 1 | 1 | Exact |
| `audit_logs` | 21 | 21 | Exact |
| `store_settings` | 10 | 10 | Exact |

---

## 8. Implementation Status Matrix

### Implemented and Tested
- RFC 6238 TOTP core (`otpauth`), QR generation (`qrcode`), AES-256-GCM secret encryption
- Atomic `last_totp_step` replay protection (single-process & multi-worker SQLite lock)
- 64-bit recovery codes, HMAC-SHA256 keyed hashing, legacy SHA-256 compatibility, `BEGIN IMMEDIATE` atomic consumption
- 3-tier bounded progressive login throttling + known-good IP exemption + `reauth:` throttling
- `TRUST_PROXY=1` opt-in handling for `X-Forwarded-For` / `X-Real-IP` / `X-Forwarded-Proto`
- Session rotation on login, full session invalidation + rotation on password change, HTTPS-aware cookie clearing
- CSRF/Origin checks & `Cache-Control: no-store` on admin auth endpoints
- Unauthenticated `401`/`307` gating across all tested admin endpoints and receipts
- Existing admin password and all database tables preserved intact

### Implemented but Not Fully Tested
- Interactive live browser walkthrough of `AdminSecurityPanel.tsx` inside an authenticated `/admin` session (not executed because the owner's live `admin` password is unknown and was deliberately not reset; logic verified via direct route-handler tests, TypeScript, ESLint, and production build)
- Live TLS termination + reverse-proxy verification with `TRUST_PROXY=1` (tested programmatically via `NextRequest` headers only)
- Multi-request HTTP concurrency test against a running server instance (tested via `Promise.all` route calls and `worker_threads` SQLite locks)

### Not Implemented (Out of Phase 1 Scope)
- Real payment gateway integration & webhook signature verification
- Customer SMS OTP authentication & password-reset flows
- Migration from SQLite to PostgreSQL / external session store
- Breaking upgrade from `zod` v3 to `zod` v4 (`GHSA-mrhx-c7xc-m3w5`)
- Unrelated storefront/admin UI redesign or commercial image licensing remediation
- Fix for pre-existing Turbopack dynamic path tracing warning in `src/app/api/admin/upload/route.ts:56`
- Re-authentication rate-limit automated test directly hitting HTTP `429` on `/api/admin/security/password` (uses shared `checkReauthRateLimit` helper backed by the same cooldown function tested in Test 11)

### Requires Manual Administrator Action
1. Sign in to `http://127.0.0.1:3044/admin` with your existing password, open **«امنیت و رمز عبور»**, visually inspect the Blue Crystal Liquid Glass panel, and enroll an authenticator app (Google Authenticator, Aegis, Bitwarden, etc.).
2. Save the 8 one-time recovery codes offline in a secure password manager before closing the reveal card.
3. Before any public deployment: serve exclusively over HTTPS, set a strong persistent `SESSION_SECRET` environment variable (do not rely on `data/.secret.key` alone across ephemeral hosts), and enable `TRUST_PROXY=1` **only** behind a trusted reverse proxy that strips/sets forwarding headers.
4. Initialize a Git repository in `sepehr-badaneh` (excluding `data/`, `.env.local`, and backups) to track future security phases.
5. Schedule a dedicated dependency maintenance step to migrate `zod` to `>= 4.6.6` (with full schema regression testing) to resolve `GHSA-mrhx-c7xc-m3w5`.

---

## 9. Remaining Risks & Limitations

- **High (Dependency):** `zod < 4.6.6` (`GHSA-mrhx-c7xc-m3w5`) remains installed pending a breaking v4 upgrade.
- **High (Pre-existing, non-Phase-1):** Payment flows are simulated, customer auth has no SMS OTP or rate limiting parity, SQLite runs in single-node WAL mode (not horizontal HA), and `public/images/` commercial licensing must still be verified before public launch (see `PRODUCTION_READINESS_AUDIT.md`).
- **Medium (Operational):** While `TRUST_PROXY` is unset, all HTTP clients share the `"direct"` rate-limit bucket — safe against header spoofing, but an attacker sharing the same unproxied host/port could trigger temporary 60s–900s cooldowns (never permanent lockout). Enabling a trusted reverse proxy with `TRUST_PROXY=1` resolves per-client separation.
- **Low (Operational):** Without HTTPS, `Secure` is intentionally false on local `http://127.0.0.1:3044` so cookies work locally; production MUST run over HTTPS.
- **Informational:** No automated browser screenshot was taken of the authenticated admin security tab because the existing admin credentials were preserved untouched.

---

**Next step reminder:** This concludes Phase 1 only. Do not proceed to live customers or real payments without completing the remaining phases documented in `PRODUCTION_READINESS_AUDIT.md`.
