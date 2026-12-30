# JANMITRA AI — Phase M0: Backend Contract Audit, Asset Readiness & Open Config Freeze

> **Phase:** `M0` ONLY (Prerequisites, Backend Contract Audit, Open Config Freeze & Asset Prep)  
> **Scope:** Docs/audit freeze only — **zero `frontend/mobile-app` scaffolding created in M0** (scaffolding begins in **Phase M1**).  
> **Audit Date:** 25 December 2026  
> **Companion Specs:** [`JanMitra_MobileApp_StepByStep_Build_Plan.md`](JanMitra_MobileApp_StepByStep_Build_Plan.md) · [`04_Mobile_Shared_Schema_and_API.md`](04_Mobile_Shared_Schema_and_API.md) · [`09_Mobile_Decisions.md`](09_Mobile_Decisions.md) · [`06_Mobile_Tracker.md`](06_Mobile_Tracker.md)

---

## 1. Live FastAPI OpenAPI Audit (`83` Paths Verified)

Inspected directly from `app.main.app.openapi()` (`JanMitra AI API` v`0.1.0`).

### 1.1 Matching & Ready Routes (`READY`)

| Mobile Feature Area | Method(s) & Live Endpoint | Notes |
| :--- | :--- | :--- |
| Health & Sync Probe | `GET /api/v1/health` | Public minimal status (zero secrets leaked). |
| Citizen Signup & Email OTP | `POST /api/v1/auth/register`, `POST /api/v1/auth/verify-otp`, `POST /api/v1/auth/resend-otp` | `SIGNUP` purpose, 6-digit email OTP. |
| Login (Citizen & Staff Door 2) | `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | Returns `202` MFA challenge for all 3 admin roles; **see Bearer gap §2.1**. |
| Google Sign-In & Onboarding | `POST /api/v1/auth/google`, `POST /api/v1/auth/google/onboarding` | Server verifies Google ID token via `tokeninfo` HTTPS against `GOOGLE_CLIENT_ID`. |
| Password Reset & Change | `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/change-password` | All 4 roles supported; current password verified. |
| Active Sessions (Multi-Device) | `GET /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/others`, `DELETE /api/v1/auth/sessions/{session_id}` | Ready for `ActiveSessionsModal`. |
| Citizen Account Delete | `POST /api/v1/account/delete/request-otp`, `DELETE /api/v1/account` | Mandatory immediate Email OTP; anonymises citizen identity. |
| Voice Transcription | `POST /api/v1/intake/transcribe` | OpenAI Whisper adapter (`15 MB` cap), honest `503` fallback when unconfigured/quota exhausted. |
| Drafts & Pre-Submit AI | `GET/POST /api/v1/grievances/drafts`, `GET/PATCH/DELETE /api/v1/grievances/drafts/{draft_id}`, `POST /api/v1/grievances/drafts/{draft_id}/analyse` | Guest uses `X-Guest-Draft-Token`. Gemini-powered advisory w/ keyword fallback. |
| Evidence Uploads (`10/3/3`) | `GET/POST /api/v1/grievances/drafts/{draft_id}/uploads`, `DELETE /api/v1/grievances/drafts/{draft_id}/uploads/{file_id}` | Identical for Guest & Citizen (`APR-047`); magic-byte MIME & malware scan. |
| Submit & Citizen Tracking | `POST /api/v1/grievances` (`Idempotency-Key`), `GET/PATCH /api/v1/grievances/{public_ref}`, `GET /api/v1/grievances/{public_ref}/public-status`, `POST /api/v1/grievances/{public_ref}/withdraw`, `POST /api/v1/grievances/{public_ref}/feedback`, `POST /api/v1/grievances/{public_ref}/disputes`, `POST /api/v1/grievances/exports`, `POST /api/v1/grievances/link-guest` | Auto-runs 8-node AI pipeline (Gemini) post-commit safely. |
| Citizen Profile & History | `GET/PATCH /api/v1/me`, `GET /api/v1/me/grievances` | Ready for Citizen `Home`, `My Grievances`, `Profile`. |
| Clarifications | `POST /api/v1/grievances/{public_ref}/clarifications`, `POST /api/v1/clarifications/{request_id}/response` | Officer-initiated scoped thread (no free chat). |
| Staff Queue & Actions | `GET /api/v1/officer/dashboard`, `GET /api/v1/officer/queue`, `GET /api/v1/officer/grievances/{public_ref}`, `GET /api/v1/officer/duplicate-candidates`, `GET /api/v1/officer/map-summary`, `POST /api/v1/grievances/{public_ref}/assign`, `POST /api/v1/grievances/{public_ref}/actions`, `POST /api/v1/grievances/{public_ref}/notes` | Permission-flag scoped (worker personal-only vs lead). |
| AI Agent Observability | `GET /api/v1/agents/status`, `GET /api/v1/agents/runs`, `GET /api/v1/agents/runs/{run_id}`, `POST /api/v1/agents/grievances/{public_ref}/run` | Live Gemini `gemini-4-hydrogen`, deterministic Policy Gate, zero hidden CoT. |
| Public Live Config (`APR-052`) | `GET /api/v1/public/announcements`, `GET /api/v1/public/categories`, `GET /api/v1/public/departments`, `GET /api/v1/public/jurisdictions`, `GET /api/v1/public/portal-config` | Zero-app-update live sync for ticker, leadership, emblems, categories & SLAs. |
| Admin Governance & Ops | `/api/v1/admin/announcements*`, `/api/v1/admin/state/*`, `/api/v1/admin/main/*`, `/api/v1/admin/local/staff-list`, `/api/v1/admin/audit-events`, `/api/v1/admin/sla/run-escalations`, `/api/v1/admin/notifications/outbox` | Role-enforced server-side (`403` for unauthorised roles). |

---

## 2. Critical Backend Gaps Caught in Phase M0 (Must Resolve Before Relevant Mobile Phase)

### 2.1 Auth Transport Gap — Cookie vs Mobile `Authorization: Bearer` (Blocker for **Phase M3/M4**)
- Current `backend/app/api/deps.py` (`get_optional_auth`) reads **ONLY** `request.cookies.get("jm_session")` and enforces `X-CSRF-Token` on all non-safe methods.
- Current `backend/app/api/v1/auth.py` sets `HttpOnly` cookies on `/login`, `/verify-otp`, `/google` and does **NOT** return the raw session token in the JSON body.
- **Required Fix (before M3/M4):**
  1. Support `Authorization: Bearer <token>` header in `get_optional_auth()` (checking identical `hmac_sha256_hex("sess:<token>")` DB hash; exempting CSRF strictly when authenticated via explicit `Bearer` header, keeping CSRF mandatory for cookie auth!).
  2. When client requests native mobile mode (e.g., `client_type: "MOBILE_BEARER"` header/field), return the opaque session token in JSON so `expo-secure-store` stores it hardware-backed (never in `AsyncStorage`!).

### 2.2 Missing Endpoints Referenced in `04_Mobile_Shared_Schema_and_API.md`

| Spec Endpoint | Status | Target Phase | Notes / Mitigation |
| :--- | :--- | :--- | :--- |
| `POST / DELETE /api/v1/staff/devices` | **MISSING** | **M10** | Add table/router for staff Expo push tokens before Phase M10. |
| `GET /api/v1/grievances/{public_ref}/timeline` | **MISSING** | **M7** | Timeline is currently embedded in `GET /grievances/{public_ref}` and `/public-status`; add dedicated alias or read embedded timeline. |
| `POST /api/v1/grievances/{public_ref}/reopen` | **MISSING** | **M7** | Demo-profile (`hackfusion_demo`) feature only; add before M7 Demo QA if needed. |
| `POST /api/v1/grievances/{public_ref}/escalate` | **MISSING** | **M8/M9** | Currently batch-only (`POST /api/v1/admin/sla/run-escalations`); add single-case manual escalate route before M9. |
| `POST /api/v1/intake/messages` | **MISSING** | **M6** | Intake Wizard uses `drafts` + `/analyse` directly; conversational Q&A endpoint is optional. |
| `GET /api/v1/admin/analytics` | **MISSING** | **M8** | Split cleanly across `/officer/dashboard`, `/admin/state/overview`, and `/admin/main/overview`; add unified alias or map by role in mobile client. |

### 2.3 Email OTP Delivery on Render Free (Operational Note for **Phase M4**)
- Gmail SMTP (`smtp.gmail.com:587`) works locally (`SMTP_LOGIN: OK`), **but Render Free often blocks/times out outbound SMTP port `587`**.
- Before live mobile Staff MFA testing against Render, verify port `587` delivery or wire an HTTPS email API provider (port `443`, e.g., Brevo/Resend).

---

## 3. `@janmitra/shared` Audit (`frontend/shared/`)

- **Already exists** with `package.json`, `tsconfig.json`, and 5 zero-DOM/zero-RN source files:
  - `src/index.ts`, `src/constants.ts`, `src/types.ts`, `src/adapters.ts`, `src/validators.ts`.
- **Verified:** `tsc --noEmit` passes (`exit 0`) via `frontend/web-app/node_modules/.bin/tsc.cmd` (note: `frontend/shared` has no standalone `node_modules` yet).
- **Upgrades needed in Phase M1:**
  - `src/types.ts` currently exports `ApiEnvelope`, `HealthPayload`, `PaginationContract` — add canonical mobile/shared interfaces (`AuthUser`, `ActiveSession`, `GrievanceSummary`, `GrievanceDetail`, `EvidenceItem`, `AgentRunTrace`, `OfflineDraft`).
  - `src/constants.ts` — sync `JANMITRA_API_PATHS` with actual OpenAPI paths above (incl. `/api/v1/public/portal-config`, `/api/v1/auth/reset-password`, `/api/v1/officer/dashboard`, `/api/v1/admin/state/overview`, `/api/v1/admin/main/overview`).
  - `devDependencies.typescript` is `^5.8.3` (web workspace) while Expo SDK 51 targets `~5.3.3` — verify compatibility cleanly during M1 `metro.config.js` setup.

---

## 4. Brand & Official Portrait Assets Audit (`assets/brand/`)

All **18** required brand & portrait assets already exist in `frontend/web-app/public/assets/brand/` (ready to copy into `frontend/mobile-app/assets/brand/` in Phase M1/M2; **zero `"AI"` text inside logo PNGs**):

| Asset | Size | Status |
| :--- | :--- | :--- |
| `india-emblem.png` | `133.0 KB` | Present (authorisation required for prod — `MOB-OPEN-005`) |
| `maharashtra-seal.png` | `375.0 KB` | Present (authorisation required for prod — `MOB-OPEN-005`) |
| `red-fort-banner.jpg` | `1,007.3 KB` | Present (**recommend compressing to ~250–350 KB for mobile APK size in M1/M2**) |
| `leader-pm-india.jpg` | `41.2 KB` | Present (Tiranga backdrop matched; `MOB-OPEN-005`) |
| `leader-cm-maharashtra.jpg` | `64.0 KB` | Present (Tiranga backdrop matched; `MOB-OPEN-005`) |
| `logo/{crest,header,seal}-{peacock,maroon,black,navy}.png` | `135–341 KB` each (`12` files) | Present (4-theme transparent PNGs) |
| `logo/favicon-seal.png` | `37.2 KB` | Present (usable base for app icon/splash) |

---

## 5. Server-Enforced Limits vs Open Config Freeze (`MOB-OPEN-001`..`005`)

### 5.1 Already Enforced by FastAPI (`storage_service.py` / `intake.py` / `config.py`)
- **Evidence Counts (`APR-047`, Guest = Citizen):** `10` images (`JPG/JPEG/PNG`), `3` videos (`MP4`), `3` PDFs (`PDF`).
- **Current Per-File Server Byte Caps (reference/demo):** Images `10 MB`, Videos `50 MB`, PDFs `10 MB`, Audio (`whisper-1`) `15 MB`.
- **Auth Policy Defaults (`config.py`):** Lockout `5` failed attempts / `300s`, OTP expiry `600s`, OTP resend cooldown `60s`, Citizen edit window `30 min`.

### 5.2 Open Items — **Do Not Invent Values** (Owner Confirmation Needed)

| ID | Item | Current State | Needed Before |
| :--- | :--- | :--- | :--- |
| `MOB-OPEN-001` | iOS `bundleIdentifier`, Android `package`, EAS `projectId`, deep-link scheme | Draft `in.janmitra.app` seen in Google Cloud Android OAuth; **unconfirmed**, **SHA-1 fingerprint pending**, **EAS ID unset** | Store / EAS Build (`M11`) |
| `MOB-OPEN-002` | Push Provider Keys (FCM / APNs) & verified deep-link domain | Unset | Live Push QA (`M10`) |
| `MOB-OPEN-003` | Final Production Limits (max audio seconds, prod byte caps, PDF page limits, biometric `autoLockMinutes`, draft retention days) | Dev/demo defaults only (`§5.1`) | Production Release |
| `MOB-OPEN-004` | Visual Brand Palette | **LOCKED** (`APR-051`): 4 themes (`#14475A` Peacock default, `#6E1F2E` Maroon, `#1A1A1A` Black, `#14233F` Navy) + Warm Cream `#FCF8F3` / Ginger Cream `#F4E9DC` | Locked |
| `MOB-OPEN-005` | Legal & Asset Sign-Offs (PM/CM portrait usage, GoI/MH emblems, broad officer visibility, `mr`/`hi`/`en` Privacy/Terms, CERT-In owner) | Open / Demo Preview | Public Store Launch |

---

## 6. `.env.example` Placeholder Contract (Zero Secrets!)

Copy into `frontend/mobile-app/.env` during Phase M1 (**ONLY `EXPO_PUBLIC_*` non-secret values allowed!**):

```dotenv
# Public API base URL (never put trailing slash)
# - Android Emulator: http://10.0.2.2:8000
# - Physical Phone (LAN): http://<YOUR_PC_LAN_IP>:8000
# - Live Cloud (Render): https://janmitra-gzz8.onrender.com
EXPO_PUBLIC_API_BASE_URL=https://janmitra-gzz8.onrender.com

# App profile: "production" (strict v5.4 read-only) or "hackfusion_demo" (dispute/reopen enabled)
EXPO_PUBLIC_APP_PROFILE=hackfusion_demo

# Public Google OAuth Web Client ID (optional — never put Client Secret in mobile app!)
EXPO_PUBLIC_GOOGLE_CLIENT_ID=

# Optional public Sentry DSN (leave blank if unused)
EXPO_PUBLIC_SENTRY_DSN=
```

---

## 7. Local Developer Toolchain Check (Windows Host)

| Tool | Status | Note |
| :--- | :--- | :--- |
| `node` | `v24.21.0` | Installed (note: test Expo SDK 51 peer compatibility in M1; Node 20/22 LTS recommended if Metro warns). |
| `npm` | Installed | Use `npm.cmd` / `npx.cmd` in PowerShell 5.1. |
| `git` | Installed | Branch `main` synced with `origin`. |
| `java` | Microsoft JDK `17.0.20` | Ready for Android Gradle builds. |
| `adb` / Android SDK | **MISSING** | Install Android Studio (for emulator) OR test directly via **Expo Go** on physical Android phone. |
| Xcode / iOS Simulator | N/A (Windows) | Use **EAS Build** cloud builds for iOS `.ipa`. |

---

## 8. Phase M0 Exit Gate Status

- [x] Backend OpenAPI (`83` paths) audited against [`04_Mobile_Shared_Schema_and_API.md`](04_Mobile_Shared_Schema_and_API.md) — **all gaps logged honestly in §2**.
- [x] Zero hardcoded secrets planned inside `app.config.js` (`EXPO_PUBLIC_*` template frozen in §6).
- [x] Open values (`MOB-OPEN-001`..`005`) documented without inventing unconfirmed values.
- [x] Brand & official portrait assets (`18` files) verified on disk in `frontend/web-app/public/assets/brand/`.
- [x] **Ready to proceed to Phase M1** (`frontend/mobile-app` Expo skeleton + `@janmitra/shared` contract completion) when approved!
