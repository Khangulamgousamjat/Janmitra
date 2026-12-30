# JANMITRA AI — Mobile Technical Requirements Document (`01_Mobile_TRD.md`)

**Platform:** React Native (`0.74.5`) + Expo (`~51.0.28`) + TypeScript (`~5.3.3`) + `@janmitra/shared`  
**Backend:** Single shared FastAPI (`/api/v1/*`) + PostgreSQL (`+ pgvector`) + LangGraph (8 nodes) — **NO Firebase/Firestore client writes**  
**Companion Docs:** [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Root TRD](../JanMitra_AI_TRD_v1.0.md) · [Master PRD](../JanMitra_AI_Complete_Consolidated_PRD.md)  
**Updated:** 19 December 2026

---

## 1. Architecture Boundaries & Single Backend Authority
- **Canonical `4` Login Roles (Locked 20 Dec 2026):** `citizen`, `district_municipal_admin` *(merges Officer + Dept Head + City/Taluka/District Admin)*, `state_admin`, `developer_main_admin` *(merges Super Admin + Developer Admin)* — **plus non-login Guest path**. Zero public registration for the 3 administrative roles; mandatory Email OTP MFA on every admin login.
- **Mobile is a thin, resilient client.** FastAPI owns identity, authentication, Email OTP MFA, RBAC, department/jurisdiction scope, Grievance ID generation, official SLA calculation, LangGraph execution, malware scanning, object storage signing, and audit logs.
- **No direct DB / Vector / LLM calls from the phone.** Zero LLM API keys, SMTP secrets, DB URLs, or storage credentials bundled into the APK/IPA (`app.config.js` loads only public `EXPO_PUBLIC_*` variables).
- **Strict Monorepo Boundary:** `frontend/shared` (`@janmitra/shared`) contains **zero** `react-native` or DOM imports so both `frontend/web-app` (Next.js) and `frontend/mobile-app` (Expo) compile cleanly against identical TypeScript contracts.
- **HackFusion 4 Demo Profile vs Production Baseline:** Controlled via `EXPO_PUBLIC_APP_PROFILE` (`production` | `hackfusion_demo`), reflected and authoritatively enforced server-side. Demo Profile enables citizen `dispute/reopen` and local `notification_outbox` mock webhook inspection; Production enforces `v5.4` read-only tracking + Email-only notifications.

## 2. Core Runtime Stack & Native Modules
*(Expo SDK 51 / React Native `0.74.5` baseline)*
- **Core:** `react` `18.2.0`, `react-native` `0.74.5`, `expo` `~51.0.28`, `typescript` `~5.3.3`.
- **Safe Area & Navigation:** `react-native-safe-area-context` (`4.10.5`), `react-native-screens` (`~3.31.1`), persistent tab mounting (`mountedTabs`) + 5-tier Android `BackHandler`.
- **Fonts & Icons:** `expo-font` (`12.0.10`) bundling `Manrope` (`300–800`) + `Lato` (`300, 400, 700, 900` + italic) offline `.ttf` assets + OS Devanagari fallback; `@expo/vector-icons` (`Feather`) — zero emojis in chrome.
- **Secure Storage (Mandatory Security Standard):** **`expo-secure-store`** (Android Keystore / iOS Keychain) for access/refresh/session tokens. `AsyncStorage` (`1.23.1`) stores **ONLY** non-sensitive UI preferences (locale, single-time tutorial flag, biometric lock toggle) and non-sensitive incomplete citizen draft metadata.
- **Network & Resilience:** `@react-native-community/netinfo` (`11.3.1`) wrapped in `NetworkService` (`isOnline()`, `probeNetwork()`, `requireOnline()`, global listener).
- **Media, Audio & PDF:** `expo-image-picker` (`~15.0.7`), `expo-document-picker` (PDFs), `expo-file-system` (`~17.0.1`), `expo-av` (Marathi/Hindi/English audio capture for backend Whisper STT), `expo-print` (`~13.0.1`), `expo-sharing` (`~12.0.1`).
- **Biometrics & Push:** `expo-local-authentication` (`~14.0.1`) for optional local unlock (never replaces server auth/MFA); `expo-notifications` (`~0.28.19`) for **Staff operational push alerts only** (routed through FastAPI `POST /api/v1/staff/devices`).
- **Removed from JanMitra UX:** `firebase` SDK removed completely.

## 3. HTTP Client & Session Engineering (`src/services/apiClient.ts`)
- Single centralized client reading base URL from `src/config/env.ts` and paths from `@janmitra/shared` (`JANMITRA_API_PATHS`).
- Injects headers automatically on every request:
  - `Authorization: Bearer <token>` (read in-memory / hydrated from `expo-secure-store`)
  - `Accept-Language: en | hi | mr`
  - `X-Correlation-ID: <uuid>`
  - `Idempotency-Key: <uuid>` on all non-idempotent `POST`/`PATCH` mutations (`Submit`, `Change Password`, `Assign`, `Action`, `Escalate`, `Dispute/Reopen`).
- **Response Normalization:** Maps FastAPI `{ status, message, data, error_code, metadata }` via `normalizeApiError()`.
- **`401` vs `403` Separation:**
  - `401` -> clears session from `expo-secure-store`, wipes sensitive in-memory cache, preserves safe non-sensitive citizen local draft, opens `SessionExpiredDialog` (no redirect loops).
  - `403` -> displays `PermissionDeniedState` inside current screen; **never logs the user out**.
- **Abort & Timeouts:** `AbortController` cancels obsolete queue searches/filter requests; bounded timeouts surface `SlowNetworkNotice` at **`4000ms`** and recovery UI at **`10000ms`** (for initial boot/data calls).
- **Retry Policy:** Transient `GET` / idempotent reads only with bounded exponential backoff + jitter (mirroring backend `retry_with_backoff`); **never** auto-retry non-idempotent mutations without identical `Idempotency-Key`.

## 4. Background & AppState Lifecycle
- **Font + Session Hydration:** `useAppFonts()` loads `FONT_ASSETS` with graceful system fallback (never blank screen). `AuthService.validateSession()` checks `expo-secure-store` before switching from splash to login/workspace.
- **`AppState` Foreground Check (`60s` Cooldown):** When app returns to `active` state and `now - lastCheck > 60000ms`, call backend session check silently. On revoked/disabled account -> wipe state & display `SessionExpiredDialog`.
- **Optional Biometric Re-Lock:** If `biometricLockEnabled === true` and background duration >= configured `autoLockMinutes`, prompt OS biometric gate before showing cached operational screens.

## 5. Audio, File Upload & Evidence Pipeline
- **Voice (`expo-av` -> `POST /api/v1/intake/transcribe`):** Captures `m4a`/supported audio within configured duration/size cap -> uploads multipart with byte progress -> displays editable Whisper transcript while keeping original audio reference separate. Graceful fallback to manual keyboard input if mic denied or STT unavailable.
- **Attachments (`10` images `JPG/JPEG/PNG`, `3` videos `MP4`, `3` PDFs):** Client enforces count/extension pre-checks immediately -> uploads with progress & retry state -> backend repeats MIME/signature validation + malware scan + quarantine -> UI shows pill (`Uploading` -> `Scanning` -> `Verified Clean` | `Quarantined — Reason`).

## 6. Observability & Performance Budgets
- **Zero Secrets/PII in Mobile Logs:** Redact tokens, OTPs, passwords, mobile numbers, grievance bodies, and raw audio paths from console/crash telemetry.
- **Agent Trace Inspector (Staff/Admin):** Read-only call to `GET /api/v1/agents/runs/{run_id}` displaying 8-node pipeline statuses, duration, confidence, RAG source refs, policy rule IDs, and tool results (**never hidden chain-of-thought**; renders `"Observability not configured"` when Langfuse URL is unset).
- **Performance Discipline:** `FlatList` with `keyExtractor` + pagination for queues/my-grievances; memoized cards; lazy-mounted tabs (`mountedTabs`); skeleton placeholders (`SkeletonCard`/`LoadingSkeleton`) preventing layout shift.

## 7. Non-Functional & Release Readiness
- **Target Platforms:** Android (`minSdk` per Expo SDK 51, edge-to-edge safe areas, Gradle debug/release builds) & iOS (Dynamic Island / Home Indicator safe areas, iOS `KeyboardAvoidingView` `'padding'`).
- **Accessibility:** `>= 44×44dp` tap targets, TalkBack & VoiceOver labels, Devanagari font verification (`mr`/`hi`), colour + icon/text dual encoding, OS font scaling.
- **Verification Commands:** `cd frontend/shared && npm run typecheck` · `cd frontend/mobile-app && npm run typecheck && npm test` · `npm run build:debug` / `npm run build:release`.
