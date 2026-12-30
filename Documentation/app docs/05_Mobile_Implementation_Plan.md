# JANMITRA AI — Mobile Implementation Plan (`05_Mobile_Implementation_Plan.md`)

**Companion Docs:** [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Root Implementation Plan](../JanMitra_AI_06_ImplementationPlan_v1.0.md) · [Master PRD `PRIORITY 9`](../JanMitra_AI_Complete_Consolidated_PRD.md)

---

## Phased Build Sequence (Aligned with HackFusion 4 & Backend Readiness)

### Phase M0 — Prerequisites & Monorepo Setup
- Confirm FastAPI `/api/v1/*` contract stability & OpenAPI export.
- Initialize `frontend/shared` (`@janmitra/shared`) with `types.ts`, `constants.ts`, `adapters.ts`, `validators.ts`, `npm run typecheck`.
- Configure `frontend/mobile-app` (`metro.config.js` watchFolders + `tsconfig.json` path alias to `@janmitra/shared`) and `app.config.js` (`EXPO_PUBLIC_*` only).
- **Exit Gate:** `shared` and `mobile-app` both pass `tsc --noEmit` with zero errors.

### Phase M1 — Design Tokens, Fonts, Layout Shell & 9 Defensive States
- Bundle `Manrope` (300–800) & `Lato` (300, 400, 700, 900 + italic) `.ttf` fonts + Devanagari fallback verification (`mr`/`hi`).
- Build `theme/{colors, typography}`, `useAppFonts`, `ScreenContainer`, `FormScreenContainer`, `ActionButton` (4-state + `isExecutingRef`), `IconButton`, `PasswordInput`, `JanMitraLogo`, `BrandedTransitionLoader` (`4s/10s`), `BrandToast`, `OfflineBanner`, `NetworkService`, `EmptyState`, `NoResultsState`, `ErrorState`, `FieldError`, `FormErrorSummary` (focus-jump), `SlowNetworkNotice`, `PermissionDeniedState`, `SessionExpiredDialog`, `SkeletonCard`, `LoadingSkeleton`, `ConfirmationModal`.
- **Exit Gate:** UI preview renders cleanly at `320dp`, `390dp`, and `768dp+` tablet with reduced motion & TalkBack/VoiceOver sanity check.

### Phase M2 — Auth, `expo-secure-store`, Biometric Lock & `ChangePasswordModal`
- Build `apiClient.ts` (`X-Correlation-ID`, `Accept-Language`, `Idempotency-Key`, `401`/`403` split, `AbortController`).
- Build **Door 1** (Citizen Login, Register w/ Email OTP, Google OAuth + onboarding gate, Forgot Password modal, Email verify cooldown) and **Door 2** (Unified Staff/Admin Login — **NO signup, NO role dropdown, NO demo passwords**, `5`-attempt/`300s` lockout countdown, mandatory Email OTP MFA Step 2).
- Build `ChangePasswordModal` (both Citizen Profile & Staff Operations), Active Sessions list/revoke, `expo-local-authentication` app lock, `AppState` `60s` foreground check, and `BackHandler` 5-tier stack.
- **Exit Gate:** Negative auth tests pass (wrong password, lockout, expired OTP, `403` does NOT log out, `401` preserves safe draft, zero tokens in `AsyncStorage`).

### Phase M3 — Citizen & Guest Complete Experience
- Build Public Welcome, Guest Submission & ID-only Tracker (`v8.1`), Citizen 5-tab layout (`Home`, `Submit`, `My Grievances`, `Track`, `Profile`).
- Build Intake Wizard (`VoiceRecorderNative` via `expo-av` + editable transcript + fallback, Location + optional GPS, `EvidencePickerNative` `10/3/3` + scan pills, Pre-submission AI Review w/ **NO duplicate prompt**, 3 unticked declarations, official receipt PDF via `expo-print`/`expo-sharing`).
- Build `30`-minute Edit/Withdraw window, Timeline, Scoped Clarification reply, `5`-star rating, Drafts offline queue, Account Deletion w/ immediate OTP, and Demo-Profile Dispute/Reopen toggle.
- **Exit Gate:** Full end-to-end Citizen & Guest submission + tracking + receipt verified against local FastAPI.

### Phase M4 — Staff & Administrator 5-Tab Workspace
- Build `AdminTopHeader` (sync pill + unread bell), `NotificationCenterModal`, `Dashboard` (personal-only Officer stats vs Admin KPIs vs Dev Admin health), `Queue` + Detail Modal (broad visibility, swipe evidence carousel, before/after photos, internal notes, clarification, assistance, reassignment, Officer rejection *recommendation* only, higher-level verification), `Review / Incidents` (HITL, `related_grievances`), `Clarifications` (scoped + non-response rule), and `Operations` (Account Mgmt per `v7.8`, Agent Trace Inspector w/ `"Observability not configured"` fallback, Exports, Manual & single-time Tutorial modals).
- Wire `expo-notifications` staff push registration (`POST /api/v1/staff/devices`) + deep-link routing.
- **Exit Gate:** All 3 administrative roles (`District / Municipal Admin`, `State Admin`, `Developer Main Admin`) see strictly permission-scoped tabs/actions; backend rejects out-of-scope requests.

### Phase M5 — QA, Demo Scenarios A/B/C & Native Build Verification
- Run unit tests (`adapters`, `validators`, `networkService`, `apiClient`), typechecks, and device QA across small Android (`320–360dp`), standard phone, tablet (`>= 768dp`), and iOS safe areas.
- Verify **HackFusion Scenarios A, B, and C** end-to-end on mobile synced live with Web.
- Run Android Gradle debug/release builds (`npm run build:debug`, `npm run build:release`) and confirm zero secrets/Firebase/e-commerce artifacts exist in bundle.
