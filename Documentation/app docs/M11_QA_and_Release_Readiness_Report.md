# JANMITRA — Phase M11 QA, Security Hygiene & Release Readiness Report

> **Date:** 26 December 2026  
> **Scope:** `frontend/shared` (`@janmitra/shared`), `frontend/mobile-app` (Expo `~51.0.28` / RN `0.74.5`), and backend hermetic regression (`backend/`).  
> **Honesty Rule:** Automated checks, static security audits, and the production Android Hermes JS bundle export are **verified locally**. Physical Android/iOS device QA, Gradle/Xcode native binary builds, live FCM/APNs push delivery, and legal/asset sign-offs remain **explicitly pending** (no `adb`/Android SDK or Xcode on this Windows host).

---

## 1. Automated Verification Results (All Green)

| Check | Command / Scope | Result |
| :--- | :--- | :--- |
| **`@janmitra/shared` Typecheck** | `tsc --noEmit -p frontend/shared/tsconfig.json` | **`EXIT 0`** (`0` errors) |
| **Mobile App Typecheck** | `npm.cmd run typecheck` (`tsc --noEmit`) | **`EXIT 0`** (`0` errors) |
| **Mobile Unit & Contract Tests** | `vitest run` (`11` test files) | **`11/11` files, `43/43` tests passed** |
| **Backend Hermetic Pytest** | `backend/.venv/Scripts/python.exe -m pytest -q` | **`49 passed`** (`59.89s`, `3` Starlette deprecation warnings) |
| **Production Android JS Export** | `npx.cmd expo export --platform android` | **`EXIT 0`** (`964` modules → **`2.79 MB`** `.hbc`, **`53` assets**, **`11 MB`** total, `55` files) |

### Test Suite Breakdown (`43/43` Mobile Tests)
- `shared.test.ts` (`5`) — role/status/timestamp/ID/evidence/error contracts
- `theme.test.ts` (`2`) — 4-theme tokens & solid no-glass defaults
- `m3_services.test.ts` (`4`) — `401` wipe, `403` stay logged in, `409` conflict, SecureStore allowlist
- `m4_auth.test.ts` (`3`) — `skipAuth` on login, OTP, session handling
- `m5_welcome.test.ts` (`4`) — live announcements sync + offline fallback
- `m6_intake.test.ts` (`2`) — intake validation & receipt generation
- `m7_citizen.test.ts` (`3`) — public-status sanitizer, offline drafts, escaped PDF export
- `m8_staff.test.ts` (`5`) — role-scoped dashboard routing, in-flight `AbortSignal`, offline block, `409`, `PRIMARY` assign
- `m9_ops.test.ts` (`6`) — ticker URL sanitizer, offline block, `expected_version` `409`, escalation ack, unconfigured Langfuse `trace_url: null`, tutorial allowlist
- `m10_push.test.ts` (`4`) — citizen push block (`v5.5`), staff register/deregister, `404` `BACKEND_PENDING`, deep-link allowlist & PII rejection
- `m11_e2e_hygiene.test.ts` (`5`) — Scenarios A/B/C client contracts, `AsyncStorage` allowlist, XSS/open-redirect guards

---

## 2. Real Bug Caught & Fixed During Phase M11

- **`normalizeGrievanceStatus()` in [`frontend/shared/src/adapters.ts`](../frontend/shared/src/adapters.ts):**
  - Previously only accepted Title Case strings (`"Pending Officer Review"`), returning `null` for FastAPI's `UPPER_SNAKE_CASE` enum values (`"PENDING_OFFICER_REVIEW"`, `"IN_PROGRESS"`, `"UNDER_AI_ANALYSIS"`, etc.).
  - **Fix:** Added case/separator-insensitive normalization map (`STATUS_BY_NORMALIZED_KEY`) so both backend `UPPER_SNAKE_CASE` and UI Title Case normalize cleanly while unknown values still return `null`.

---

## 3. Security, Secret & Bundle Hygiene Audit

| Audit Check | Scope | Result |
| :--- | :--- | :--- |
| Firebase / Firestore / BlurView / `backdropFilter` | `frontend/mobile-app/src` | **`0` hits** |
| Hardcoded API keys, OAuth secrets, DB creds, passwords | `frontend/mobile-app/src` | **`0` hits** |
| Secrets / Firebase SDK inside exported `.hbc` bundle | Scratch Android export (`55` files) | **`0` hits** |
| Raw `console.log(` calls outside `safeLogger.ts` | `frontend/mobile-app/src` | **`0` hits** (`1` total, inside `safeLogger.ts:42`) |
| RN / DOM imports inside `@janmitra/shared` | `frontend/shared/src` | **`0` hits** |
| Raw Unicode arrows (`→`) in `.tsx` UI components | `frontend/mobile-app/src/**/*.tsx` | **`0` hits** |
| Unwanted deps (`firebase`, `redux`, `axios`, `stripe`) | `frontend/mobile-app/package.json` | **`0` hits** |
| `AsyncStorage.setItem` allowlist compliance | `frontend/mobile-app/src` (`7` call sites) | **7/7 allowlisted** (`theme`, `locale`, `tutorial_completed`, `biometric_lock_pref`, `push_device_id`, `drafts_<id>`) |
| Auth tokens stored in `AsyncStorage` | All files | **NONE** (`expo-secure-store` only) |
| Bundled brand assets | `frontend/mobile-app/assets/brand/` | **`20` files** (`red-fort-banner.jpg` = `94 kB`, PM/CM portraits, GoI/MH emblems, 12 approved 4-theme NO-`"AI"` logos) |

> **Note:** Minor post-M11 `adapters.ts` update was re-verified via `@janmitra/shared` `tsc`, mobile `tsc`, and all `11/11` Vitest suites. The Android Hermes export ran cleanly (`EXIT 0`) immediately prior to that single helper edit; re-run `expo export` or `eas build` before cutting a release binary.

---

## 4. Pending Items Before Public Store Release (Open — Not Invented)

1. **Physical Device & Emulator QA (`adb` / Xcode unavailable on this host):**
   - Small Android (`320–360dp`), standard phone (`390dp`), tablet (`>= 768dp` portrait/landscape), iOS safe areas/Dynamic Island, keyboard avoidance.
   - TalkBack (Android) & VoiceOver (iOS) traversal, Devanagari (`mr`/`hi`) matra rendering, reduced-motion check, hardware 5-tier Android Back stack, biometric app lock.
2. **Native Store Binaries (`MOB-OPEN-001`):**
   - Confirm final Android `package`, iOS `bundleIdentifier`, SHA-1 fingerprint, and EAS `projectId`, then run `eas build` / Gradle `assembleDebug` & `assembleRelease`.
3. **Live Push Delivery (`MOB-OPEN-002`):**
   - Add DB migration + FastAPI `POST/DELETE /api/v1/staff/devices` routes (intentionally deferred to keep Render/Neon auto-deploy risk-free until ready).
   - Configure FCM / APNs credentials and test live operational alerts across Scenarios A/B/C.
4. **Live Provider & Legal Readiness (`MOB-OPEN-003` / `MOB-OPEN-005`):**
   - OpenAI Whisper quota (currently `429 insufficient_quota` — manual text fallback works cleanly) and Render Free outbound SMTP port `587` (consider HTTPS email API port `443` for reliable Staff MFA OTP).
   - Obtain formal legal/asset sign-offs for GoI/MH emblems, PM/CM portraits, `mr`/`hi`/`en` Privacy/Terms, and broad officer PII visibility.
