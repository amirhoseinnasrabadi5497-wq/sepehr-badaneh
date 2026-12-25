# PHASE 4 — Remaining Risks & Open Items
## Project: SEPEHR BADANEH | سپهر بدنه

> Passing Phase 4 does **not** make SEPEHR BADANEH production-ready. The items below remain open and are grouped by severity and whether they require paid external services or owner actions.

---

## Critical (Production Blockers — Do Not Accept Real Money/Customers Until Closed)

1. **Simulated Payment Flow (`online_demo` / `simulatePaid`)**
   - **Status:** Simulated only (no real money handled).
   - **Type:** Requires external paid/merchant service (licensed Iranian PSP contract, server-side payment token creation, callback verification, idempotent transaction reconciliation).
2. **No Real Transactional SMS Delivery Configured**
   - **Status:** Not configured (`SMS_PROVIDER=unconfigured`, HTTP `503`). Mock-tested only.
   - **Type:** Requires external paid service (SMS.ir / Faraz / Kavenegar account, KYC, approved OTP template, API key in `.env.local`).

## High

3. **Commercial Image Licensing & CC Attribution (`public/images/IMAGE_SOURCES.md`)**
   - **Status:** Documented only. 4 car photos carry Wikimedia Commons CC licenses requiring attribution; legacy car & third-party catalog product photos lack written commercial permissions.
   - **Type:** Requires owner/legal action before commercial launch.
4. **Admin TOTP 2FA Not Yet Enrolled on Live Account**
   - **Status:** Feature implemented and tested (Phase 1); live `admin_users.totp_enabled` remains `0` because the owner's password was preserved untouched.
   - **Type:** Requires owner action (log in to `/admin` → «امنیت و رمز عبور» → scan QR & save 8 recovery codes offline).
5. **Single-Node SQLite & In-Memory Receipt Upload Rate Limit**
   - **Status:** Safe for single-instance deployment (`WAL` + `busy_timeout = 5000`); cannot scale horizontally across multiple containers or serverless instances.
   - **Type:** Requires external infrastructure/service (PostgreSQL + Redis) when scaling beyond one VPS/container.
6. **No Public HTTPS Deployment / HSTS Yet**
   - **Status:** Preview server runs on local HTTP `127.0.0.1:3044` (cookies intentionally omit `Secure` on local HTTP).
   - **Type:** Requires hosting/domain/TLS termination + reverse proxy (`TRUST_PROXY=1`, HSTS header).

## Medium

7. **No Automated Off-Site Encrypted Backups**
   - **Status:** Manual/scriptable `scripts/backup_db.mjs` exists and restore drill passed; no cron/off-site encrypted storage configured.
   - **Type:** Requires owner cron/off-site backup target (e.g., S3-compatible bucket or encrypted remote server).
8. **CSP Uses `'unsafe-inline'` for Scripts & Styles**
   - **Status:** Partial mitigation (zero `dangerouslySetInnerHTML`/`eval`, strict `frame-ancestors 'none'`, `object-src 'none'`). Nonce-based CSP not yet implemented.
9. **No Delivery-Report Webhook Callbacks for SMS**
   - **Status:** Not implemented (intentionally deferred until vendor is chosen and official callback signature verification is verified).
10. **PII Encryption at Rest & Legal Compliance Pages**
    - **Status:** Customer names, phone numbers, addresses, and postal codes are stored in plaintext in SQLite; Terms, Privacy Policy, Return Policy, and eNamad trust seal are pending.
11. **`generic_http` SSRF Protection Does Not Pin DNS Resolution**
    - **Status:** Partially mitigated (`https://`, no URL creds, blocks IP literals & private/internal hostnames, `redirect: "error"`; built-in vendor adapters lock exact official HTTPS hostnames). DNS-rebinding defense would be needed only if dynamic user-supplied URLs were ever allowed.

## Low / Informational

12. **Not a Git Repository**
    - **Status:** Requires owner authorization/action to initialize Git (keeping `data/`, `.env.local`, and backups excluded via `.gitignore`).
13. **`next/image` Unoptimized (`18` ESLint `<img>` Warnings)**
    - **Status:** New uploads are now resized/encoded to WebP via `sharp`; existing static images (`public/images/`, `3.18 MB`) still render via `<img>` (`images.unoptimized: true`).
14. **Authenticated Live Browser Walkthrough & Screen-Reader Audit**
    - **Status:** Not executed for `/admin` (password unknown) or OTP-authenticated `/account` and `/checkout` (SMS unconfigured). Modal ARIA & `Escape` handlers were added in Phase 4.
15. **Demo/Sample Commercial Content**
    - **Status:** Sample prices, stock quantities, card-to-card instructions, contact details, and sample reviews remain placeholder data until replaced by owner.
16. **Centralized Logging / Error Monitoring**
    - **Status:** Metadata-only structured SMS logs and `audit_logs` exist; no external error tracker (e.g., self-hosted GlitchTip/Sentry) configured.
