# JANMITRA AI — Mobile Project Tracker (`06_Mobile_Tracker.md`)

**Companion Docs:** [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Root Tracker](../JanMitra_AI_07_Tracker_v1.0.md) · [Mobile Implementation Plan](05_Mobile_Implementation_Plan.md)  
**Completion Rule:** Never mark any task `Done` until code is written, reviewed, typechecked, tested, and verified on device/emulator (Master PRD `v5.1 Frontend §6` & `PRIORITY 9.19`).

| ID | Phase | Work Item | Dependency | Acceptance Evidence | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `MOB-01` | M0 | Create `frontend/shared` (`@janmitra/shared`) package | Backend OpenAPI | `tsc --noEmit` passes; zero RN/DOM imports | Spec Done / Build Pending |
| `MOB-02` | M0 | Scaffold `frontend/mobile-app` (Expo `~51`, `metro.config.js`, `app.config.js`) | `MOB-01` | Clean install & `EXPO_PUBLIC_*` only | Spec Done / Build Pending |
| `MOB-03` | M1 | Bundle `Manrope` + `Lato` `.ttf` fonts + Devanagari test (`mr`/`hi`) | `MOB-02` | Zero blank/clipped text on Android & iOS | Spec Done / Build Pending |
| `MOB-04` | M1 | Build `ScreenContainer`, `FormScreenContainer`, `ActionButton`, `IconButton`, `PasswordInput`, `Feather` arrows | `MOB-03` | `>= 44dp`, `isExecutingRef`, `1200ms ✓` | Spec Done / Build Pending |
| `MOB-05` | M1 | Build 9 defensive states + `BrandedTransitionLoader` (`4s/10s`) + `BrandToast` + `NetworkService` | `MOB-04` | All states verified offline & on slow links | Spec Done / Build Pending |
| `MOB-06` | M2 | Build `apiClient.ts` (`expo-secure-store`, `401` vs `403`, `Idempotency-Key`, `AbortController`) | `MOB-01` | Zero tokens in `AsyncStorage` | Spec Done / Build Pending |
| `MOB-07` | M2 | Build **Door 1** Citizen Login/Register/Google/Onboarding/Forgot Pw/Email Verify | `MOB-06` | Email OTP signup; no routine login OTP | Spec Done / Build Pending |
| `MOB-08` | M2 | Build **Door 2** Staff/Admin Login (**NO signup, NO dropdown, lockout `300s`, mandatory Email OTP**) | `MOB-06` | 5-fail lockout & MFA verified | Spec Done / Build Pending |
| `MOB-09` | M2 | Build **`ChangePasswordModal`** (All 4 Login Roles: Citizen, District/Municipal, State, Developer Main Admin) + Active Sessions list/revoke | `MOB-07`, `MOB-08` | Audit log, email alert, offline blocked | Spec Done / Build Pending |
| `MOB-10` | M2 | Wire `expo-local-authentication`, `AppState` `60s` check, 5-tier Android `BackHandler` | `MOB-08` | Double-back exit `2000ms`; session revoke tested | Spec Done / Build Pending |
| `MOB-11` | M3 | Build Guest entry + ID-only Tracker (`v8.1`, no mobile lookup) | `MOB-06` | Single ID tracking; no draft/edit/PDF later | Spec Done / Build Pending |
| `MOB-12` | M3 | Build Citizen 5 tabs + Intake Wizard (`expo-av` voice, `10/3/3` evidence, AI review w/o dup prompt, 3 unticked declarations) | `MOB-07` | Receipt ID + `expo-print`/`expo-sharing` PDF | Spec Done / Build Pending |
| `MOB-13` | M3 | Build `30`-min edit/withdraw, timeline, scoped clarification reply, `5`-star rating, drafts, OTP account delete | `MOB-12` | Backend locks edit at 30m; OTP required on delete | Spec Done / Build Pending |
| `MOB-14` | M4 | Build Staff 5-tab workspace (`Dashboard`, `Queue`, `Review/Incidents`, `Clarifications`, `Operations`) | `MOB-08` | Officer personal-only stats; rejection *rec* only | Spec Done / Build Pending |
| `MOB-15` | M4 | Build Agent Trace Inspector (`8` nodes, RAG refs, rule IDs, no CoT) + `Manual`/`Tutorial` modals | `MOB-14` | Shows `"Observability not configured"` cleanly | Spec Done / Build Pending |
| `MOB-16` | M4 | Wire `expo-notifications` staff push alerts + deep-link tab routing | `MOB-14` | Zero routine citizen pushes (`v5.5`) | Spec Done / Build Pending |
| `MOB-17` | M5 | Verify Demo Scenarios A/B/C synced live with Web + `320dp`/tablet/iOS/TalkBack/VoiceOver QA | `MOB-12..16` | Recorded evidence; zero Sev-1/2 bugs | Pending Build |
| `MOB-18` | M5 | Gradle debug/release builds + secret/Firebase/e-commerce bundle scan | `MOB-17` | Clean APK/AAB; zero leaked secrets | Pending Build |
