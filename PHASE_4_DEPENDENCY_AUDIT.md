# PHASE 4 — Dependency Security Audit
## Project: SEPEHR BADANEH | سپهر بدنه

**Date:** 2026-12-25  
**Tooling:** `npm audit` (free built-in scanner; zero paid scanners used).  
**Total audited packages:** `514` (`prod: 59`, `dev: 410`, `optional: 123`).

---

## 1. Before vs. After Audit Summary

| Severity | Pre-Phase-4 | Post-Phase-4 |
|---|---:|---:|
| Critical | 0 | **0** |
| High | 1 (`zod < 4.6.6`, `GHSA-mrhx-c7xc-m3w5`) | **0** |
| Moderate | 0 | **0** |
| Low | 0 | **0** |
| Info | 0 | **0** |
| **Total** | **1** | **0** |

---

## 2. Controlled Dependency Changes Executed

| Package | Before | After | Reason |
|---|---|---|---|
| `zod` | `3.25.76` | **`4.6.7`** (exact) | Fixes `GHSA-mrhx-c7xc-m3w5` (CVSS `7.5`, CWE-770 memory exhaustion on oversized constrained collections). No patched stable `3.x` existed. Verified compatibility: only `src/lib/validation.ts` imports `zod`, and `eslint-plugin-react-hooks@7.1.1` supports `^3.25.0 \|\| ^4.0.0`. Updated `z.ZodIssueCode.custom` → `"custom"`. All 76 automated tests + `typecheck` + `lint` + `build` passed. |
| `sharp` | transitive (`0.35.6` via `next@16.5.3`) | **`0.35.6`** (direct exact) | Free open-source image decoder/re-encoder used by `src/lib/image-sanitize.ts` to block polyglots/pixel bombs and strip EXIF/GPS metadata from uploads and receipts. |

---

## 3. Informational Notes (Not Vulnerabilities)

- `npm` prints `allowScripts` notice for `esbuild@0.28.2` (dev-time bundler script under `tsx`, pre-existing). Review via `npm install-scripts ls` before CI hardening if desired.
- No paid dependencies, commercial SDKs, or external SaaS packages were added.
- Re-run `npm audit` periodically before any future deployment and update lockfile dependencies deliberately after running all tests.
