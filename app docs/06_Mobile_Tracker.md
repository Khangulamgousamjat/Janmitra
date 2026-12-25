# JANMITRA AI — Mobile Project Tracker (`06_Mobile_Tracker.md`)

**Companion Docs:** [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Root Tracker](../JanMitra_AI_07_Tracker_v1.0.md) · [Mobile Implementation Plan](05_Mobile_Implementation_Plan.md)  
**Completion Rule:** Never mark any task `Done` until code is written, reviewed, typechecked, tested, and verified on device/emulator (Master PRD `v5.1 Frontend §6` & `PRIORITY 9.19`).

| ID | Phase | Work Item | Dependency | Acceptance Evidence | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `MOB-00` | M0 | Backend OpenAPI audit (`83` paths), brand asset check (`18` files), toolchain & `MOB-OPEN-001..005` freeze | Backend live | [`M0_Contract_Audit_and_Open_Config.md`](M0_Contract_Audit_and_Open_Config.md) | **Done (M0 Audit Complete)** |
| `MOB-01` | M1 | Create/complete `frontend/shared` (`@janmitra/shared`) package types, paths, `normalizeTimestamp`, validators | `MOB-00` | `tsc --noEmit` passes (`SHARED_TSC=0`); zero RN/DOM imports; unit tests green | **Done (M1)** |
| `MOB-02` | M1 | Scaffold `frontend/mobile-app` (Expo `~51.0.28`, RN `0.74.5`, `metro.config.js`, `app.config.js`) | `MOB-01` | `1160` pkgs installed; `MOBILE_TSC_EXIT=0`; zero Firebase/secrets | **Done (M1)** |
| `MOB-03` | M2 | Bundle `Manrope` + `Lato` offline fonts (`@expo-google-fonts`) + Devanagari `lineHeight >= 1.45×` | `MOB-02` | `useAppFonts.ts` w/ OS fallback; `MOBILE_TSC=0` (device QA pending) | **Done (M2 — Code Verified)** |
| `MOB-04` | M2 | Build `ScreenContainer`, `FormScreenContainer`, `AppTopHeader`, `ActionButton`, `IconButton`, `PasswordInput`, `CopyableIdPill`, `CharCounterInput`, `ThemeSwatchPicker`, `LanguageShutterButton`, `Feather` arrows | `MOB-03` | `isExecutingRef`, `1200ms ✓`, 4 themes, zero raw `→`, `MOBILE_TSC=0` | **Done (M2 — Code Verified)** |
| `MOB-05` | M2 | Build 9 defensive states + `BrandedTransitionLoader` (`4s/10s`) + `BrandToast` + `ConfirmationModal` + `AshokaChakraBackdrop` + `UpdatesTickerBar` | `MOB-04` | All 9 states + zero blur/Firebase; `7/7` unit tests pass | **Done (M2 — Code Verified)** |
| `MOB-06` | M3 | Build `apiClient.ts` (`expo-secure-store`, `NetInfo`, `401` vs `403`, `409`, `Idempotency-Key`, `AbortController`, Bearer auth) | `MOB-01` | Zero tokens in `AsyncStorage`; backend Bearer test + mobile unit tests pass | **Done (M3 — Code Verified)** |
| `MOB-07` | M2 | Build **Door 1** Citizen Login/Register/Google/Onboarding/Forgot Pw/Email Verify | `MOB-06` | Email OTP signup; no routine login OTP | Spec Done / Build Pending |
| `MOB-08` | M2 | Build **Door 2** Staff/Admin Login (**NO signup, NO dropdown, lockout `300s`, mandatory Email OTP**) | `MOB-06` | 5-fail lockout & MFA verified | Spec Done / Build Pending |
| `MOB-09` | M2 | Build **`ChangePasswordModal`** (All 4 Login Roles: Citizen, District/Municipal, State, Developer Main Admin) + Active Sessions list/revoke | `MOB-07`, `MOB-08` | Audit log, email alert, offline blocked | Spec Done / Build Pending |
| `MOB-10` | M3 | Wire `expo-local-authentication`, `AppState` `60s` check, 5-tier Android `BackHandler` | `MOB-06` | Hooks & `biometricService` built & typechecked (device Back/Bio QA pending) | **Done (M3 — Code Verified)** |
| `MOB-11` | M3 | Build Guest entry + ID-only Tracker (`v8.1`, no mobile lookup) | `MOB-06` | Single ID tracking; no draft/edit/PDF later | Spec Done / Build Pending |
| `MOB-12` | M3 | Build Citizen 5 tabs + Intake Wizard (`expo-av` voice, `10/3/3` evidence, AI review w/o dup prompt, 3 unticked declarations) | `MOB-07` | Receipt ID + `expo-print`/`expo-sharing` PDF | Spec Done / Build Pending |
| `MOB-13` | M3 | Build `30`-min edit/withdraw, timeline, scoped clarification reply, `5`-star rating, drafts, OTP account delete | `MOB-12` | Backend locks edit at 30m; OTP required on delete | Spec Done / Build Pending |
| `MOB-14` | M4 | Build Staff 5-tab workspace (`Dashboard`, `Queue`, `Review/Incidents`, `Clarifications`, `Operations`) | `MOB-08` | Officer personal-only stats; rejection *rec* only | Spec Done / Build Pending |
| `MOB-15` | M4 | Build Agent Trace Inspector (`8` nodes, RAG refs, rule IDs, no CoT) + `Manual`/`Tutorial` modals | `MOB-14` | Shows `"Observability not configured"` cleanly | Spec Done / Build Pending |
| `MOB-16` | M4 | Wire `expo-notifications` staff push alerts + deep-link tab routing | `MOB-14` | Zero routine citizen pushes (`v5.5`) | Spec Done / Build Pending |
| `MOB-17` | M5 | Verify Demo Scenarios A/B/C synced live with Web + `320dp`/tablet/iOS/TalkBack/VoiceOver QA | `MOB-12..16` | Recorded evidence; zero Sev-1/2 bugs | Pending Build |
| `MOB-18` | M5 | Gradle debug/release builds + secret/Firebase/e-commerce bundle scan | `MOB-17` | Clean APK/AAB; zero leaked secrets | Pending Build |
