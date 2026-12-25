# PHASE 3 — Real SMS Provider Integration Report
## Project: SEPEHR BADANEH | سپهر بدنه

> **Status:** Integration adapters, SSRF/retry/logging hardening, and official documentation comparison are complete and verified via mocked automated tests and live unauthenticated checks. **NO real SMS provider credentials are configured, NO real SMS was sent, handset delivery is NOT VERIFIED, and this project is NOT production-ready.**

**Date:** 2026-12-25  
**Project path:** `D:\anitgraviti\file_anti\projects\sepehr-badaneh`  
**Preview server:** `http://127.0.0.1:3044`  
**Version control note:** `sepehr-badaneh` is **not a Git repository** (`fatal: not a git repository`). No repository was initialized or altered.

---

## 1. Provider Selection, Status & Official References

- **Configured provider in `.env.local`:** None (`SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_INITIAL_PASSWORD` only). Live `GET /api/auth/customer/session` reports `smsConfigured: false`, `smsProvider: "unconfigured"`.
- **Was an irreversible provider choice forced?** **No.** Per Section 2, because the project owner has not selected a vendor or supplied credentials, default runtime remains `unconfigured` (HTTP `503`).
- **Recommended primary choice:** **SMS.ir (`v1/send/verify`)** — header-based `x-api-key` authentication (API key is never placed in URL paths), clean JSON response (`{ status: 1, data: { messageId } }`), and dedicated OTP template verification. Full 4-provider comparison is documented in [SMS_PROVIDER_COMPARISON.md](SMS_PROVIDER_COMPARISON.md).
- **Official documentation references reviewed:**
  - SMS.ir: `https://api.sms.ir/v1/send/verify` (`https://sms.ir`)
  - Kavenegar: `https://api.kavenegar.com/v1/{API-KEY}/verify/lookup.json` (`https://kavenegar.com/rest.html`)
  - Faraz SMS / IPPanel Edge API v1: `https://edge.ippanel.com/v1/api/send` (`https://docs.ippanel.com`)
  - Melipayamak: `https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber` (`https://melipayamak.com`) — compared in `SMS_PROVIDER_COMPARISON.md`; adapter intentionally omitted until owner selects Melipayamak and confirms `ApiKey`/IP-whitelist mode.

### Real Delivery Confirmation Status
- **Real SMS sent:** **NO**
- **Handset delivery confirmed:** **NOT VERIFIED**
- **API acceptance ≠ handset delivery:** Code explicitly distinguishes `accepted` (gateway API accepted/queued the request) from `rejected`, `failed`, `timed_out`, `unknown`, and `unconfigured`. Handset delivery confirmation is **not** claimed on API `2xx`.

---

## 2. Database Backup & Verification

All earlier backups were preserved untouched; a new WAL-consistent online backup was taken via `scripts/backup_db.mjs` (`VACUUM INTO`) before any Phase 3 changes:

| Backup File | Size | Integrity Check | Foreign Keys | Role |
|---|---:|---|---|---|
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T08-35-59-392Z.db` | 139,264 bytes | `ok` | — | Pre-audit (preserved) |
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T13-42-02-767Z.db` | 139,264 bytes | `ok` | — | Pre-Phase-1 (preserved) |
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T15-40-57-227Z.db` | 139,264 bytes | `ok` | `0` | Pre-Phase-2 (preserved) |
| `D:\anitgraviti\file_anti\reports_and_guides\backups\sepehr-backup-2026-12-25T16-03-02-404Z.db` | 196,608 bytes | `ok` | `0` | **Pre-Phase-3 baseline** |

---

## 3. Files Inspected, Modified, and Added

### Inspected
- `PHASE_1_ADMIN_SECURITY_HARDENING_REPORT.md`, `PHASE_2_CUSTOMER_AUTHENTICATION_REPORT.md`
- `.env.example`, `.env.local` (variable names only; no values printed)
- `src/lib/sms.ts`, `src/lib/customer-otp.ts`, `src/app/api/auth/customer/request-otp/route.ts`, `src/app/api/auth/customer/resend-otp/route.ts`

### Modified
- `src/lib/sms.ts` — Hardened provider architecture:
  - Structured `SmsDeliveryState` (`accepted` | `rejected` | `failed` | `timed_out` | `unknown` | `unconfigured`) and expanded `SmsFailureCode` (`SSRF_BLOCKED`, `AUTH_ERROR`, `PROVIDER_REJECTED`, `INVALID_RESPONSE`, etc.).
  - `validateSmsEndpointUrl()` enforcing HTTPS-only + no embedded URL credentials in production, blocking loopback/private/link-local/metadata/CGNAT/IPv6-reserved/internal hostnames (SSRF protection), and `redirect: "error"` on every `fetch`.
  - Safe non-idempotent retry policy: default `SMS_MAX_RETRIES=0` (clamped `[0, 1]`), retrying at most once **only** on explicit HTTP `429`/`503` (never on timeout, network error, `4xx` rejection, or invalid JSON).
  - Doc-verified optional adapters (`buildSmsIrProvider`, `buildKavenegarProvider`, `buildFarazEdgeProvider`) alongside hardened `buildGenericHttpProvider`, preserving `unconfigured`, `disabled`, and test-only `setSmsProviderForTesting()` (forbidden in production).
  - Structured metadata-only `logSmsAttempt()` emitting `event`, `timestamp`, `provider`, `challengeId`, `deliveryState`, `responseCategory`, `durationMs`, `errorCode` — never OTP plaintext, API keys, authorization headers, phone numbers, URLs, or payloads.
  - Exported reference Persian OTP message template `formatOtpSmsMessage()`.
- `src/lib/customer-otp.ts` — Passes `challengeId` to `provider.sendOtp()`, calls `logSmsAttempt()` on unconfigured and dispatched attempts, checks `sendRes.ok && sendRes.deliveryState === "accepted"` before returning success, invalidates challenge on any non-accepted outcome, maps `SSRF_BLOCKED` to `503`, and returns `deliveryState: "accepted"` cleanly.
- `src/app/api/auth/customer/request-otp/route.ts` & `src/app/api/auth/customer/resend-otp/route.ts` — Return `deliveryState` and accurate wording stating the provider API accepted the request (not claiming handset delivery).
- `.env.example` — Added placeholder-only entries for `OTP_SECRET`, `TRUST_PROXY`, `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_LINE`, `SMS_TIMEOUT_MS`, `SMS_MAX_RETRIES`, vendor-specific template vars, and clamped OTP policy vars.
- `tests/customer-auth.test.ts` — Updated mock `SmsSendResult` fixtures to match the new structured delivery fields.

### Added
- `SMS_PROVIDER_COMPARISON.md` — 4-provider comparison table with official links and recommendation.
- `SMS_PROVIDER_SETUP.md` — Complete owner setup guide, Persian template, and credential security practices.
- `tests/sms-integration.test.ts` — 20 automated mocked SMS integration & security tests.
- `PHASE_3_SMS_INTEGRATION_REPORT.md` — This report.

---

## 4. Environment Variables Summary (Placeholder-Only)

Full setup details are in [SMS_PROVIDER_SETUP.md](SMS_PROVIDER_SETUP.md) and [.env.example](.env.example):
- Shared: `SESSION_SECRET`, `OTP_SECRET` (independent, min 32 chars), `TRUST_PROXY` (`1` only behind trusted proxy), `SMS_PROVIDER` (`unconfigured` | `disabled` | `sms_ir` | `kavenegar` | `faraz_edge` | `generic_http`), `SMS_API_KEY`, `SMS_SENDER_LINE`, `SMS_TIMEOUT_MS` (default `5000`), `SMS_MAX_RETRIES` (default `0`, max `1`).
- Vendor-specific: `SMS_IR_TEMPLATE_ID` / `SMS_IR_PARAM_NAME`, `KAVENEGAR_TEMPLATE`, `FARAZ_PATTERN_CODE` / `FARAZ_PARAM_NAME`, `SMS_PROVIDER_URL` / `SMS_AUTH_HEADER` / `SMS_AUTH_SCHEME`.
- OTP policy: `OTP_TTL_SECONDS` (`120`), `OTP_RESEND_COOLDOWN_SECONDS` (`30`), `OTP_MAX_ATTEMPTS` (`5`), `OTP_MAX_SENDS_PER_PHONE_15M` (`3`), `OTP_MAX_SENDS_PER_IP_15M` (`5`), `OTP_MAX_VERIFY_FAILS_PER_IP_15M` (`15`).

---

## 5. Verification & Test Results

### Automated Security Test Suites (Isolated Temp DBs on `D:`, Synthetic Phones Only)
| Test Suite | Result | Duration |
|---|---|---:|
| `tests/sms-integration.test.ts` (Phase 3 — 20 cases) | **`20 pass / 0 fail`** | `0.43s` |
| `tests/customer-auth.test.ts` (Phase 2 — 30 cases) | **`30 pass / 0 fail`** | `1.79s` |
| `tests/admin-security.test.ts` (Phase 1 — 17 cases) | **`17 pass / 0 fail`** | `2.59s` |
| **Total automated security tests** | **`67 pass / 0 fail`** | **`4.81s`** |

Phase 3 test coverage verified:
1. Valid configuration gating (`sms_ir`, `kavenegar`, `faraz_edge`, `generic_http`)
2. Missing/invalid credentials fail closed (`INVALID_CONFIG`)
3. HTTP `401`/`403` mapped to `rejected` / `AUTH_ERROR`
4. Official JSON/form request & success payload handling for `sms_ir`, `kavenegar`, and `faraz_edge` (incl. `redirect: "error"`)
5. Provider API rejection bodies (`status: 0`, `return.status: 424`, `meta.status: false`)
6. Timeout handling (`timed_out` / `TIMEOUT`)
7. Network failure handling (`failed` / `NETWORK_ERROR`)
8. Malformed JSON / empty `2xx` mapped to `unknown` / `INVALID_RESPONSE` (never `accepted`)
9. HTTP `400` (`rejected`) vs. HTTP `500` (`failed`)
10. Production HTTPS enforcement & embedded-credential rejection
11. SSRF blocking (`127.0.0.1`, `localhost`, `169.254.169.254`, `10.x`, `172.16.x`, `192.168.x`, `0.0.0.0`, `[::1]`, `[::ffff:127.0.0.1]`, `.internal`, `.local`)
12. Strict retry bounds (`default 0`; retries once only on `429`/`503`, never on timeout)
13. Concurrent duplicate-send prevention (5 parallel `request-otp` calls → exactly `1` send, `4` × `429`)
14. OTP plaintext & phone number absent from structured logs
15. API keys absent from structured logs (including Kavenegar URL-embedded key)
16. Phone & purpose binding preserved
17. Replay protection preserved
18. Per-phone (`3/15m`) and per-IP (`5/15m`) rate limits preserved
19. Admin isolation & real `admin` password hash unchanged vs. pre-Phase-3 backup
20. `unconfigured` and `disabled` return honest HTTP `503`

### Static Analysis, Build & Live Server Verification
- `npm run typecheck`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors; 18 pre-existing `<img>` warnings)
- `npm run build` (`next build`): **PASS** (compiled in `661ms`; 1 pre-existing Turbopack warning in `src/app/api/admin/upload/route.ts:56`)
- Live server (`http://127.0.0.1:3044`): **`6/6` verification groups PASS** (public routes `200`, `session` returns `smsConfigured: false` / `unconfigured`, `request-otp` returns `503` `PROVIDER_UNCONFIGURED`, `/api/admin/me` returns `401`, `/api/orders` returns `401`, SQLite check passed).

---

## 6. SQLite Integrity & Before/After Record Counts

Read-only comparison between live `data/sepehr.db` and pre-Phase-3 backup `sepehr-backup-2026-12-25T16-03-02-404Z.db`:

- `PRAGMA integrity_check`: `ok`
- `PRAGMA foreign_key_check`: `0` errors
- `admin_users.password_hash` byte-for-byte identical: `true` (in-memory SHA-256 digest comparison)
- `admin_users.totp_enabled`: `0`, `last_totp_step`: `-1` (unchanged)
- Zero leftover `_test_tmp*` directories.

| Table | Before Phase 3 | After Phase 3 | Match |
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

## 7. Feature Status Matrix

- **Implemented and tested:** Provider-independent `SmsProvider` interface; `unconfigured` & `disabled` safe `503` behavior; `sms_ir`, `kavenegar`, `faraz_edge`, and `generic_http` adapters (mock-tested against official docs); SSRF protection & `redirect: "error"`; production HTTPS enforcement; bounded non-idempotent retry policy (`default 0`); concurrent duplicate-send prevention; structured metadata-only `logSmsAttempt()`; Persian template reference; `.env.example` placeholders; all existing OTP, customer session, and admin security controls.
- **Implemented but not live-tested:** `sms_ir`, `kavenegar`, `faraz_edge`, and `generic_http` against live external Iranian SMS gateways (awaiting owner vendor selection, approved template/pattern, API key, and authorized test number).
- **Configured:** Safe `unconfigured` fallback only.
- **Simulated:** Online payment gateway (`online_demo`) and card-to-card instructions.
- **Not configured:** `OTP_SECRET` in `.env.local` (currently uses auto-generated `data/.otp.secret.key` if/when OTP is invoked), `SMS_PROVIDER`, `SMS_API_KEY`, vendor template IDs, `TRUST_PROXY=1`.
- **Not implemented:** Melipayamak adapter (documented in comparison only), delivery-report callback webhooks (intentionally deferred until vendor choice & official webhook signature verification can be confirmed), DNS-resolution-level SSRF pinning (current validation checks URL scheme, credentials, hostnames, and IP literals; vendor adapters lock exact HTTPS hostnames), real PSP payments, PostgreSQL/Redis migration, Zod v4 upgrade (`GHSA-mrhx-c7xc-m3w5`).

---

## 8. Remaining Risks & Required Manual Owner Steps

1. Choose one authorized Iranian SMS provider (recommended: **SMS.ir**) and complete account KYC + OTP template approval in their panel.
2. Add independent `OTP_SECRET` and vendor credentials (`SMS_PROVIDER`, `SMS_API_KEY`, template/pattern ID, sender line if required) to `.env.local` (or hosting Secret Manager).
3. Perform **authorized live delivery verification** using only an owner-controlled test phone number: confirm API `accepted`, handset arrival, OTP login, expiration (120s), replay rejection, and 30s resend cooldown.
4. For `generic_http`, consider adding DNS-resolution IP pinning if untrusted/dynamic DNS endpoints are ever permitted.
5. Complete remaining production blockers before accepting real customers/payments (`PRODUCTION_READINESS_AUDIT.md`): real Iranian PSP, Zod v4 migration, `sharp` upload re-encoding, commercial image licensing, HTTPS + `TRUST_PROXY=1`, PostgreSQL/Redis, and Git repository setup.
