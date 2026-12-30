# JANMITRA AI — Mobile App Step-by-Step Deep Build Plan (iOS & Android Only)

> **Scope:** **MOBILE APP ONLY** (`frontend/shared` `@janmitra/shared` + `frontend/mobile-app` **Expo `~51.0.28` / React Native `0.74.5` / TypeScript `~5.3.3`**).  
> **Website & Backend Dependency:** Backend FastAPI (`/api/v1/*`) + PostgreSQL (`+ pgvector`) + LangGraph (8 nodes) is shared with the Website — build/verify the website backend plan in [`../web docs/JanMitra_Web_StepByStep_Build_Plan.md`](../web%20docs/JanMitra_Web_StepByStep_Build_Plan.md) first (or run against the stable OpenAPI contract). **Zero Firebase/Firestore client writes.**  
> **Status:** Planning document only — **no code or project scaffolding is created by this file.**  
> **Canonical Auth Model (`APR-045` / `MOB-APR-005`):** **4 Login Roles** (`citizen`, `district_municipal_admin`, `state_admin`, `developer_main_admin`) + **1 Non-Login Guest Path** across **2 Physical Login Doors**.  
> **Locked Amendments Included:** `APR-044` / `MOB-APR-007` (Rich Maroon `#6E1F2E`, Warm Cream `#FCF8F3`, Ginger Cream `#F4E9DC`, **no glassmorphism**), `APR-045` (4-Login Model), `APR-046` (Micro-UX & Input Hygiene), `APR-047` / `MOB-APR-011` (**Guest media evidence upload — zero login blockage**), `APR-048` / `MOB-APR-012` (**Welcome screen w/ GoI Emblem, MH Seal, compact Red Fort hero bar, PM & CM leadership strip, Entry Hub**).

---

## Golden Working Rule — Build One Slice at a Time

**NEVER build the entire app at once.** For every phase below, follow this strict 4-step loop:

```mermaid
flowchart LR
    A["1. Analyze App Docs\n(Re-read exact core specs\nbefore writing code)"] --> B["2. Build ONLY This Slice\n(Screens + Services + Native\nGuards for this phase)"]
    B --> C["3. Verify on Device/Emulator\n(Typecheck, tests, Android &\niOS safe-area + offline QA)"]
    C --> D{"Gate Passed?"}
    D -->|"No"| B
    D -->|"Yes"| E["4. Move to Next Phase\n(Update 06_Mobile_Tracker.md)"]
```

1. **Analyze First:** Re-read the exact files listed under **"Files to Analyze Before Building"** at the start of every phase so zero enums, API paths, tokens, or rules are guessed.
2. **Build One Cohesive Slice:** Complete UI + service + validation + error handling for that phase (never fake backend success).
3. **Pass the Exit Gate:** Run `tsc --noEmit`, unit tests, and small-phone (`320dp`) / standard / tablet (`>= 768dp`) / offline checks before moving on.
4. **Never Invent Open Values:** Keep `bundleIdentifier`/`package`, EAS project ID, FCM/APNs keys, production API URL, TTLs, and file-byte caps as open config items (`MOB-OPEN-001`..`005`).

---

## Master Mobile Roadmap (Phases M0 → M11)

```mermaid
flowchart TD
    M0["M0: Backend Contract Check,\nOpen Values & Asset Prep"] --> M1["M1: Monorepo @janmitra/shared\n& Expo App Skeleton"]
    M1 --> M2["M2: Theme, Bundled Fonts,\nShell, ActionButton & 9 States"]
    M2 --> M3["M3: apiClient, expo-secure-store,\nNetInfo, Biometrics & BackHandler"]
    M3 --> M4["M4: Auth Doors (4 Logins),\nMFA OTP, Change PW & Sessions"]
    M4 --> M5["M5: Welcome Screen (Emblems,\nRed Fort, PM/CM, Entry Hub)"]
    M5 --> M6["M6: Guest & Citizen Intake Wizard\nVoice + Media Evidence (10/3/3)"]
    M6 --> M7["M7: Citizen 5 Tabs, Tracking,\n30-Min Edit, Drafts & PDF Exports"]
    M7 --> M8["M8: Staff 5-Tab Shell, Dashboard,\nQueue & Case Detail (3 Admin Roles)"]
    M8 --> M9["M9: HITL Review/Incidents,\nClarifications & Operations Tab"]
    M9 --> M10["M10: Staff Push Notifications\n& Deep-Link Routing"]
    M10 --> M11["M11: Scenarios A/B/C, TalkBack/VO,\nGradle Builds & Secret Scan"]
```

---

## Phase M0 — Prerequisites, Backend Contract Audit & Open Config Freeze

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§1–§2, §12 Open Configuration Items)
- [`01_Mobile_TRD.md`](01_Mobile_TRD.md) (§1–§2)
- [`09_Mobile_Decisions.md`](09_Mobile_Decisions.md) (`MOB-APR-001`..`012`, `MOB-OPEN-001`..`005`)
- [`06_Mobile_Tracker.md`](06_Mobile_Tracker.md)

### Deep Tasks
1. **Verify Backend Readiness:** Confirm FastAPI OpenAPI schema exposes all required `/api/v1/*` endpoints (auth, intake, drafts, uploads, grievances, officer queue, actions, assign, escalate, agent traces, analytics, health, staff devices) and `Idempotency-Key` support.
2. **Confirm `EXPO_PUBLIC_APP_PROFILE`:** `production` (strict `v5.4` read-only tracking + zero routine citizen pushes) vs. `hackfusion_demo` (feature-flagged dispute/reopen).
3. **List Open Config Placeholders (Do Not Invent):**
   - `bundleIdentifier` (iOS) / `package` (Android) / EAS project ID
   - `EXPO_PUBLIC_API_BASE_URL` (local LAN IP/emulator loopback for dev; HTTPS for prod)
   - Push credentials (FCM / APNs) & deep-link scheme
   - Biometric `autoLockMinutes`, OTP expiry/resend cooldown (`45s–60s` ref), lockout (`5` fails / `300s` ref), max audio duration, byte caps per file
4. **Confirm Brand & Official Portrait Asset Slots (`assets/brand/`):**
   - `janmitra-emblem.png` / adaptive icon / splash graphic
   - `india-emblem.png` (GoI Emblem)
   - `maharashtra-seal.png` (Government of Maharashtra Seal)
   - `red-fort-banner.jpg` (Red Fort / Lal Qila hero backdrop)
   - `leader-pm-india.jpg` (`Shri Narendra Modi`) & `leader-cm-maharashtra.jpg` (`Shri Devendra Fadnavis`)
   - *Compliance:* Authorised govt. assets only for live release; labelled placeholder slots during demo/preview.

### Exit Gate M0
- [ ] Backend OpenAPI endpoint list verified against [`04_Mobile_Shared_Schema_and_API.md`](04_Mobile_Shared_Schema_and_API.md).
- [ ] Zero hardcoded secrets planned inside `app.config.js` (`EXPO_PUBLIC_*` only).
- [ ] Open values documented in `.env.example` placeholders.

---

## Phase M1 — Monorepo `@janmitra/shared` & Expo Mobile Skeleton

### Files to Analyze Before Building
- [`04_Mobile_Shared_Schema_and_API.md`](04_Mobile_Shared_Schema_and_API.md) (entire doc)
- [`01_Mobile_TRD.md`](01_Mobile_TRD.md) (§1–§2)
- [`05_Mobile_Implementation_Plan.md`](05_Mobile_Implementation_Plan.md) (Phase M0)

### Deep Tasks
1. **Create `frontend/shared/` (`@janmitra/shared` — ZERO React Native or DOM imports!):**
   - `package.json`: `"name": "@janmitra/shared"`, `"scripts": { "typecheck": "tsc --noEmit" }`.
   - `src/constants.ts`:
     - `JANMITRA_API_PATHS` (all 15 HackFusion + auth/session/account/push endpoints)
     - `OFFICIAL_GRIEVANCE_STATUSES` (exact 8) + `DEMO_ONLY_STATUSES` (`RESOLVED_PENDING_CITIZEN_CONFIRMATION`, `REOPENED`)
     - `PRIORITY_LEVELS` (`Low`, `Medium`, `High`, `Critical`)
     - `OPERATIONAL_ROLES` (`citizen`, `district_municipal_admin`, `state_admin`, `developer_main_admin`)
     - `EVIDENCE_LIMITS` (`maxImages: 10`, `maxVideos: 3`, `maxPdfs: 3`, allowed extensions)
     - `SUPPORTED_LOCALES` (`en`/`en-IN`, `hi`/`hi-IN`, `mr`/`mr-IN`)
     - `CITIZEN_EDIT_WINDOW_MINUTES = 30`, `LOCKOUT_DEFAULTS = { maxAttempts: 5, cooldownSeconds: 300 }`
   - `src/types.ts`: `ApiEnvelope<T>`, `AuthUser`, `ActiveSession`, `GrievanceSummary`, `GrievanceDetail`, `EvidenceItem`, `AgentRunTrace`, `OfflineDraft`, `PAGINATION_CONTRACT`.
   - `src/adapters.ts`: `normalizeGrievanceStatus`, `normalizeRole` *(unknown defaults to least-privileged `'citizen'`, never admin!)*, `normalizeTimestamp`, `normalizeApiError` (16-row error dictionary), `sanitizeGrievanceId`.
   - `src/validators.ts`: email, Indian 10-digit mobile, Grievance ID, password policy, `10/3/3` file limits, internal-only deep-link sanitizer.
   - `src/index.ts`: clean barrel export.
2. **Scaffold `frontend/mobile-app/` (Expo `~51.0.28`, RN `0.74.5`, React `18.2.0`, TS `~5.3.3`):**
   - Configure `metro.config.js` (`watchFolders` & `nodeModulesPaths` pointing to `@janmitra/shared`).
   - Configure `tsconfig.json` path aliases to `@janmitra/shared`.
   - Configure `app.config.js` loading **ONLY** `EXPO_PUBLIC_*` public vars (no secrets!).
   - Configure `app.json` (name, slug, splash, adaptive icon, safe permissions copy, deep-link scheme placeholder).
   - Install **only** pinned baseline packages: `react-native-safe-area-context`, `react-native-screens`, `@react-native-community/netinfo`, `expo-font`, `@expo/vector-icons` (`Feather`), `expo-secure-store`, `@react-native-async-storage/async-storage`, `expo-image-picker`, `expo-document-picker`, `expo-file-system`, `expo-av`, `expo-local-authentication`, `expo-notifications`, `expo-print`, `expo-sharing`, `expo-clipboard`.
   - **Explicitly exclude:** `firebase` SDK, e-commerce libraries, unnecessary heavy packages.
3. **Create Clean Folder Structure:**
   - `src/{config, hooks, services, theme, screens/{auth, citizen, staff}, components/{brand, layout, notification, state, modals, inputs}, __tests__}`.

### Exit Gate M1
- [ ] `cd frontend/shared && npm run typecheck` passes with zero errors (zero RN/DOM imports).
- [ ] `cd frontend/mobile-app && npm run typecheck` passes cleanly.
- [ ] `app.config.js` contains zero server secrets or Firebase keys.
- [ ] Unit tests written & passing for `adapters.ts` and `validators.ts`.

---

## Phase M2 — Theme Tokens, Bundled Offline Fonts, Shell & 9 Defensive States

### Files to Analyze Before Building
- [`03_Mobile_Design_System.md`](03_Mobile_Design_System.md) (entire doc)
- [`08_Mobile_Component_Library.md`](08_Mobile_Component_Library.md) (§1–§3)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-B13`..`B15`)

### Deep Tasks
1. **Bundle Offline Fonts (`assets/fonts/` + `src/theme/typography.ts` + `useAppFonts.ts`):**
   - `Manrope` (`300Light`, `400Regular`, `500Medium`, `600SemiBold`, `700Bold`, `800ExtraBold`).
   - `Lato` (`300Light`, `400Regular`, `400Regular_Italic`, `700Bold`, `700Bold_Italic`, `900Black`).
   - Devanagari fallback tested on real Marathi (`mr`) & Hindi (`hi`) conjuncts (`lineHeight >= 1.45 × fontSize` so matras never clip!).
   - Graceful catch fallback to OS `sans-serif` — **never blank/invisible text**.
2. **Locked Solid No-Glass Palette (`src/theme/colors.ts`):**
   - `#FCF8F3` (`bgCream`), `#F4E9DC` (`bgGingerCream`), `#EFE1D1` (`bgAlmond`), `#FFFFFF` (`surface`), `#E5D4C1` (`borderSubtle`), `#C9B199` (`borderStrong`), `#6E1F2E` (`primary`), `#571723` (`primaryHover`), `#45111B` (`primaryActive`), `#2B181B` (`textPrimary`), `#1F6B4E` (`statusSuccess`), `#9E5E12` (`statusWarning`), `#9A2228` (`statusDanger`), `#4A3F55` (`statusInfo`).
   - Solid elevation scale (`none`, `xs`, `sm`, `md`, `lg` with `shadowColor: '#4A121C'`) — **zero blur/glassmorphism/neon**.
3. **Layout & Brand Components:**
   - `ScreenContainer` (`SafeAreaView`, `StatusBar`, iOS `KeyboardAvoidingView`, phone `16dp` / tablet `>= 768dp` `maxWidth: 900` centered).
   - `FormScreenContainer` (scrollable body `keyboardShouldPersistTaps="handled"` + **pinned bottom action bar**).
   - `AppTopHeader` (`JanMitraLogo` compact `32dp` + wordmark split, active tab title, live **`Sync Active` / `Offline` pill**, Staff-only **Notification Bell + badge**).
   - `JanMitraLogo` (`compact` | `horizontal` | `icon`), **`AshokaChakraBackdrop` (`APR-049` — faint 24-spoke SVG wheel watermark, background only!)**, **`UpdatesTickerBar` (`APR-050` — scrolling strip w/ Pause/Play & reduced-motion fallback)**.
4. **Inputs, Buttons & Arrows (`Feather` — zero raw Unicode `→`):**
   - `ActionButton` — 5 variants, `36/44/50dp`, **`isExecutingRef` synchronous double-tap guard**, 4-state (`Idle → Loading → 1200ms ✓ [2xx only] → Idle`), `<Feather name="arrow-right" />`.
   - `IconButton` (`>= 44×44dp` hit target via `hitSlop`, required `accessibilityLabel`).
   - `PasswordInput` (`autoCapitalize="none"`, `autoCorrect={false}`, **never trims password!**, `eye`/`eye-off` toggle preserving cursor/text).
   - `CopyableIdPill` (`.tabular-nums`, one-tap copy → `check` + `"Copied!"` for `1500ms`, selectable text).
   - `CharCounterInput` (live `tabular-nums`, `#9E5E12` warning at `90%`).
   - `LanguagePill` (`en` / `hi` / `mr` — preserves unsaved form drafts!).
5. **Loaders, Toasts & All 9 Defensive State Components:**
   - `BrandedTransitionLoader` (`86dp` splash / `64dp` transition, `4000ms` slow notice, `10000ms` timeout `Retry`).
   - `BrandToast` / `BrandToastHost` (`success`, `error`, `warning`, `offline`, `info`; `3500ms`/`4500ms` hold; zero emojis).
   - `EmptyState`, `NoResultsState`, `ErrorState` (`Ref: <correlation_id>`), `FieldError`, `FormErrorSummary` (tap-to-scroll/focus jump!), `OfflineBanner` (w/ `Retry` probe), `SlowNetworkNotice`, `PermissionDeniedState` (`403` — never logs out!), `SessionExpiredDialog` (`401` — preserves safe draft!), `SkeletonCard`, `LoadingSkeleton`, `ConfirmationModal`.
   - Honour `AccessibilityInfo.isReduceMotionEnabled()`.

### Exit Gate M2
- [ ] Preview renders cleanly at `320dp` small Android, `390dp` standard phone, and `768dp+` tablet.
- [ ] Marathi & Hindi conjuncts render without clipped matras; `Manrope`/`Lato` fallback works if font load fails.
- [ ] Double-tapping `ActionButton` triggers exactly 1 call.
- [ ] All 9 defensive states and `ConfirmationModal` verified visually and with accessibility labels.

---

## Phase M3 — `apiClient`, `expo-secure-store`, `NetInfo`, Biometrics & `BackHandler`

### Files to Analyze Before Building
- [`01_Mobile_TRD.md`](01_Mobile_TRD.md) (§3–§4)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-S01`..`S07`)
- [`02_Mobile_App_Flow.md`](02_Mobile_App_Flow.md) (§3 BackHandler stack)

### Deep Tasks
1. **`src/services/networkService.ts` (`@react-native-community/netinfo`):**
   - Global subscription tracking `isConnected && isInternetReachable`.
   - `isOnline()`, `probeNetwork()` (active refresh on header pill / offline `Retry`), `requireOnline()` hard guard blocking offline consequential mutations (`Submit`, `Change Password`, `OTP`, `Assign`, `Escalate`).
   - Fires `"Back Online"` toast on recovery.
2. **`src/services/secureTokenService.ts` (`expo-secure-store` ONLY):**
   - Hardware-backed Android Keystore / iOS Keychain storage for access/refresh tokens.
   - **Strict allowlist check:** `AsyncStorage` stores ONLY `janmitra_locale_v1`, `janmitra_tutorial_completed_v1`, `janmitra_biometric_lock_pref_v1`, `janmitra_drafts_<citizenId>_v1`, `janmitra_push_device_id_v1`. **Zero tokens/OTPs/passwords/staff notes in `AsyncStorage`!**
3. **`src/services/apiClient.ts`:**
   - Auto-injects `Authorization: Bearer <token>`, `Accept-Language`, `X-Correlation-ID`, and `Idempotency-Key` on non-idempotent mutations.
   - `AbortController` search cancellation + `4000ms` slow notice + bounded retry with backoff + jitter (**GET/idempotent reads only!**).
   - **`401` handler:** wipes `expo-secure-store` + sensitive memory, resets `mountedTabs` to `{ 0: true }`, cancels pending requests, **preserves safe non-sensitive citizen local draft**, opens `SessionExpiredDialog`.
   - **`403` handler:** renders `PermissionDeniedState` inside screen — **never logs out!**
   - **`409` handler:** passes conflict state keeping unsaved note text copyable + `Reload Latest`.
   - Privacy-safe logger redacting tokens, OTPs, passwords, PII, and audio paths.
4. **`src/services/biometricService.ts` (`expo-local-authentication`):**
   - Optional Face ID / Fingerprint **App Lock ONLY** for an *already authenticated* session (`autoLockMinutes` configurable).
   - **NEVER replaces** server Password + Email OTP MFA on new login or token expiry.
5. **App Lifecycle (`App.tsx`):**
   - Boot sequence: `useAppFonts` → hydrate `expo-secure-store` → `BrandedTransitionLoader` (`86dp`) → resolve Welcome vs Citizen vs Staff tabs.
   - `AppState -> 'active'` revalidation with **`60000ms` cooldown**.
   - **5-Tier Android `BackHandler` stack:**
     1. Close `NotificationCenterModal` / sheet
     2. Close `Manual` / `Tutorial` / `ChangePasswordModal` / `ConfirmationModal` / Detail modal
     3. Close dirty Intake Wizard (`"Discard unsaved changes?"` confirm!)
     4. Return secondary tab → root tab `0`
     5. Double-press within **`2000ms`** (`ToastAndroid: "Press back again to exit JanMitra AI"`) to exit.

### Exit Gate M3
- [ ] Unit tests confirm `401` wipes session & preserves draft, `403` keeps user logged in, `requireOnline()` blocks offline writes, and zero auth keys enter `AsyncStorage`.
- [ ] Android 5-tier back stack & double-back `2000ms` exit verified.
- [ ] Returning from background after `> 60s` triggers silent session validation.

---

## Phase M4 — Auth Doors (4-Login Model), MFA OTP, `ChangePasswordModal` & Sessions

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§3.1–§3.4)
- [`02_Mobile_App_Flow.md`](02_Mobile_App_Flow.md) (§1, §2, §7)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-R01`..`R07`)

### Deep Tasks
1. **Door 1 — Citizen Auth (`src/screens/auth/`):**
   - `CitizenLoginScreen`: Email+Password, Mobile+Password, Google Sign-In, `"Forgot Password?"` modal trigger (**no routine login OTP**).
   - `CitizenRegisterScreen`: Full Name, 10-digit Mobile, Email, Password, Confirm → 6-digit Email OTP verification (`number-pad`, `oneTimeCode`, `45s–60s` resend cooldown, masked email; **no SMS OTP**).
   - `GoogleOnboardingModal`: collects missing full name / mobile / consent on first Google sign-in.
   - `ForgotPasswordModal`: Email → single-use Email OTP → new + confirm password → notice.
   - `EmailVerifyRecoveryScreen`: `"I've Verified My Email"` + resend cooldown.
2. **Door 2 — Unified Staff & Admin Login (`StaffLoginScreen`):**
   - Shared for **all 3 admin roles** (`district_municipal_admin`, `state_admin`, `developer_main_admin`).
   - **ZERO public signup link, ZERO role-selector dropdown, ZERO demo passwords (`SEC-16`).**
   - Step 1: Official Email + Password → live `tabular-nums` **`mm:ss` lockout countdown banner** (`5` fails / `300s` default ref).
   - Step 2: In-place transition (`arrow-left` Back to Credentials) to mandatory 6-digit single-use Email OTP MFA.
   - Backend resolves role & permissions → routes to scoped 5-tab Staff workspace.
3. **`ChangePasswordModal` (ALL 4 Login Roles Anytime!):**
   - Header showing full name + email; 3 masked `PasswordInput` fields (`Current`, `New`, `Confirm`).
   - `NetworkService.requireOnline()` guard → `POST /api/v1/auth/change-password` + `Idempotency-Key`.
   - Clears all 3 password states immediately on close/success; shows `BrandToast` success; offers `"Sign out other devices"`.
4. **`ActiveSessionsModal` (Staff Multi-Device — `v7.7 §7`):**
   - Lists devices (`deviceLabel`, `lastActiveAt`, `Current` badge), individual revoke, and `"Sign out other devices"`.
5. **Citizen Account Deletion (`v5.7`):**
   - Inside Citizen `Profile → Delete Account` → **mandatory immediate Email OTP** + clear notice that official grievance/audit history is retained per policy.

### Exit Gate M4
- [ ] Citizen signup → Email OTP → login → logout → forgot password → Google onboarding → change password → OTP delete works against live local FastAPI.
- [ ] Staff login enforces mandatory Email OTP on every login, shows live lockout countdown on 5 failed tries, and has zero signup/role-dropdown UI.
- [ ] `ChangePasswordModal` works for all 4 roles and refuses offline submission.

---

## Phase M5 — Mobile Welcome & Entry Screen (`APR-047` & `APR-048`)

### Files to Analyze Before Building
- [`03_Mobile_Design_System.md`](03_Mobile_Design_System.md) (§7)
- [`02_Mobile_App_Flow.md`](02_Mobile_App_Flow.md) (§1)
- [`09_Mobile_Decisions.md`](09_Mobile_Decisions.md) (`MOB-APR-011`, `MOB-APR-012`)

### Deep Tasks
1. **Clean Sticky Header (NO visible `Skip` / `A-/A/A+` bar!):** Compact **GoI Emblem** (`india-emblem.png`) + **Government of Maharashtra Seal** (`maharashtra-seal.png`) + **JanMitra** logo mark (`32dp`) + **4 big color-only theme circles (`ThemeSwatchPicker`, `APR-051` — zero names: `#14475A` DEFAULT, `#6E1F2E`, `#1A1A1A`, `#14233F`; `32dp` w/ `44dp` tap target, persisted `janmitra_theme_v1` in `AsyncStorage`)** + **Language Shutter dropdown (`[🌐 EN ▾]` → `English`/`हिंदी`/`मराठी`)**.
2. **Scrolling Updates Ticker Strip (`UpdatesTickerBar`, `APR-050`):** Fixed left badge (`Latest Updates` / `ताज़ा अपडेट` / `ताज्या घडामोडी`), smoothly scrolling live announcements from `GET /api/v1/public/announcements`, Pause/Play toggle, `isReduceMotionEnabled` static fallback (**editable ONLY by `state_admin` & `developer_main_admin`**).
3. **Compact Red Fort (Lal Qila) Hero Card (`red-fort-banner.jpg`):** Light warm cream gradient wash + solid `#FFFFFF` pill bar (`2px #6E1F2E`, **zero blur**): quick **Track Grievance ID** or **Describe Issue**. *(Entire screen sits over the faint **24-spoke Ashoka Chakra wheel watermark** — `APR-049`, background motif only.)*
4. **Compact 2-Column Leadership Strip:** **Hon'ble PM of India (`Shri Narendra Modi`)** & **Hon'ble CM of Maharashtra (`Shri Devendra Fadnavis`)** (configurable, `object-cover` portrait slot).
5. **Entry Options Hub (Above Fold Where Possible, Clean Scroll on `320dp`):**
   - **`Citizen Login / Register`** → Door 1
   - **`Submit Without Login (Guest)`** — badged **`Photos, Videos & PDFs Allowed · No Login Blockage`** (`10` images · `3` videos · `3` PDFs; `APR-047`) → Guest Intake Wizard
   - **`Track by Grievance ID`** → Guest ID-only Tracker
   - Subtle **`Staff / Admin Login`** link → Door 2
6. **Compact Help / Privacy / RTI / Terms Links + Prototype Notice** (when demo/unauthorised).

### Exit Gate M5
- [ ] Renders cleanly with zero clipping or horizontal scroll on `320dp`, `390dp`, and `768dp+` tablet.
- [ ] Language pill updates all Welcome text across `en` / `hi` / `mr`.
- [ ] Guest button opens intake directly with **zero login prompt**.
- [ ] **Zero-app-update live sync (`APR-052`):** Updating ticker notices or leadership/brand assets from Web Admin reflects live on Welcome pull-to-refresh/foreground **without rebuilding or updating the app**.

---

## Phase M6 — Guest & Citizen Grievance Intake Wizard (Voice + Full Media Upload)

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§5, §8, §9)
- [`02_Mobile_App_Flow.md`](02_Mobile_App_Flow.md) (§4)
- [`08_Mobile_Component_Library.md`](08_Mobile_Component_Library.md) (`VoiceRecorderNative`, `EvidencePickerNative`)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-B01`, `B02`, `B04`, `B09`..`B11`)

### Deep Tasks (`FormScreenContainer` — 5 Steps!)
1. **Step 0 (Guest Only):** Mobile + Email + Privacy notice (**no SMS OTP**, explicit badge: *"Full media evidence upload enabled — no login blockage"*).
2. **Step 1 — Language, Issue & Voice (`VoiceRecorderNative`):**
   - Language selector (`mr-IN` / `hi-IN` / `en-IN`), Title + Description (`CharCounterInput` `90%` warning).
   - On-demand **Microphone** permission (`expo-av` recording pulse, live timer, upload to `POST /api/v1/intake/transcribe` → Whisper transcript).
   - Audio player beside editable transcript box + instant manual-typing fallback if mic denied or STT unavailable.
3. **Step 2 — Location & Full Media Evidence (`EvidencePickerNative` — `APR-047`!):**
   - Structured selectors: State → District → Taluka → Village/City → Ward + Address/Landmark.
   - Optional **GPS** button (on-demand OS permission; kept distinct from issue address; graceful fallback if denied).
   - **Camera / Gallery / Document Picker (`expo-image-picker` + `expo-document-picker`):**
     - **Guests & Citizens IDENTICAL — ZERO login blockage!**
     - Live counters: **`10` images (`JPG/JPEG/PNG`), `3` videos (`MP4`), `3` `PDF`s**.
     - Upload progress + server scan status pills (`Uploading → Scanning → Verified Clean | Quarantined — Reason`).
     - Horizontal preview + remove before submit.
4. **Step 3 — Pre-Submission AI Review:**
   - Editable AI Summary, clearly labelled **`"AI Recommended Category"`**, follow-up Q&A chips for missing info.
   - **HARD RULE (`PRD v6.0`):** **NEVER ask the citizen if it's a duplicate, NEVER show duplicate warnings, NEVER block submission!**
   - Explicit note: *"No Grievance ID or SLA starts until you submit."*
5. **Step 4 — 3 Mandatory Unticked Declarations & Final Submit:**
   - Unticked by default; Submit disabled until all 3 ticked.
   - `NetworkService.requireOnline()` + `ActionButton` (`isExecutingRef`) + `Idempotency-Key` → `POST /api/v1/grievances`.
   - On network drop: preserve draft & check by `Idempotency-Key` before retrying!
6. **Step 5 — Official Receipt (`expo-print` + `expo-sharing`):**
   - `CopyableIdPill` with Grievance ID, department/SLA info, **Print / Share PDF Receipt** (excludes evidence files & officer identity).
   - **Guest warning:** *"Save/share this receipt now — later tracking shows status only (no receipt re-download)."*

### Exit Gate M6
- [ ] **Guest (no login)** records voice (or types), uploads images + MP4 video + PDF with zero login blockage, reviews AI summary, ticks 3 declarations, submits, and prints/shares PDF receipt.
- [ ] Denying Mic/Camera/GPS permissions degrades gracefully without crashing.
- [ ] Submitting twice or dropping connection mid-submit never creates duplicate Grievance IDs.

---

## Phase M7 — Citizen 5-Tab Workspace, Guest Tracker, Drafts & PDF Exports

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§5)
- [`02_Mobile_App_Flow.md`](02_Mobile_App_Flow.md) (§5)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-B03`, `B04`, `B06`)

### Deep Tasks
1. **Guest ID-Only Tracker (`GuestTrackScreen`):**
   - Single Grievance ID input (`sanitizeGrievanceId`: trims, strips spaces, auto-uppercases!).
   - Shows public-safe status, chronological timeline, department name (**no officer identity, no internal notes, no mobile lookup, no receipt re-download!**).
2. **Citizen 5 Persistent Tabs (`mountedTabs`):**
   - **Tab 0 `Home`:** Summary KPI cards (`Total / Pending / In Progress / Resolved / Rejected`, `.tabular-nums`) + quick CTA to Submit.
   - **Tab 1 `Submit`:** Opens Intake Wizard (Phase M6).
   - **Tab 2 `My Grievances`:** `FlatList` + pull-to-refresh + pagination + date/status filters + multi-select PDF export (`expo-print`/`expo-sharing`). *(NO citizen login/device history log per `v8.2`!)*
   - **Tab 3 `Track`:** Lookup / open Grievance Detail + Timeline:
     - Backend-timed timeline (`department` only, **officer identity hidden**, internal notes hidden).
     - **30-Minute Edit & Withdraw Window** (`CITIZEN_EDIT_WINDOW_MINUTES = 30`, live countdown, backend-enforced; locked after 30 min; excluded for Guests!).
     - Scoped **Officer Clarification reply box** (shown ONLY when officer requested one — never free chat!).
     - **5-Star Feedback / Rating** after completion where permitted.
     - **Demo-Profile Dispute/Reopen** button ONLY when `EXPO_PUBLIC_APP_PROFILE === 'hackfusion_demo'`.
   - **Tab 4 `Profile`:** Edit profile (re-verify contact changes), **Drafts** (`draftStorageService.ts` — non-sensitive text metadata only, resume/delete, never offline IDs!), Language toggle, Biometric App Lock toggle, **`Change My Password`**, Delete Account (immediate OTP), Sign Out (full wipe!).

### Exit Gate M7
- [ ] Guest ID lookup hides all PII/officer identity and refuses mobile-number lookup.
- [ ] 30-min edit/withdraw works before expiry and locks cleanly via backend after 30 min.
- [ ] Offline drafts survive app restart (zero passwords/tokens/OTPs stored) and sync cleanly when back online.
- [ ] Single & multi-select PDF exports open and share cleanly on Android & iOS.

---

## Phase M8 — Staff 5-Tab Shell, Dashboard, Queue & Case Detail (All 3 Admin Roles)

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§4, §6)
- [`02_Mobile_App_Flow.md`](02_Mobile_App_Flow.md) (§6)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-B05`, `B07`)

### Deep Tasks (Role- & Permission-Flag-Filtered Workspace!)
1. **Persistent `AppTopHeader` + 5 Mounted Tabs (`Dashboard`, `Queue`, `Review/Incidents`, `Clarifications`, `Operations`):**
   - Header shows `JanMitraLogo` (`32dp`), tab title, live `Sync Active`/`Offline` probe pill, and **Staff-only Notification Bell** w/ unread badge.
2. **Tab 0 — `Dashboard` (2-col phone, 3–4-col tablet, `.tabular-nums`):**
   - **`district_municipal_admin` (worker flag):** **Strictly personal-only KPIs (`v8.3`)** — never department totals or peer stats!
   - **`district_municipal_admin` (lead/admin flag):** Dept/local totals, overdue, SLA-at-risk, critical, pending review, escalations (measured facts separated from AI delay forecasts!).
   - **`state_admin`:** Statewide KPIs & district comparison summaries.
   - **`developer_main_admin`:** Platform totals + live `/api/v1/health` (API, DB, LangGraph, Whisper, Vector, Storage, Email).
3. **Tab 1 — `Queue` (`FlatList` + Debounced `180ms` Search + `AbortController`):**
   - Filters: status, category, department, priority, SLA risk, sensitivity badge, date range.
   - **Case Detail Modal (`GrievanceDetailModal`):**
     - Citizen details (broad visibility safeguard w/ audit logging & legal sign-off gate!).
     - Original complaint (`mr`/`hi`/`en`), **`EvidenceSwipeCarousel`** (photos/videos/PDFs w/ scan badges), **before/after completion proof**.
     - Separate **`AI Suggestion / Advisory Only`** box (summary, confidence, `rule_ids`, RAG refs, duplicate links).
     - Role-gated actions: internal notes, request clarification, request assistance (`v8.3`), reassign w/ mandatory reason (lead/admin), **Rejection *Recommendation* only** for worker flag (`v8.3` — backend blocks direct reject!), higher-level completion verification (`v7.6`), audit trail.
     - **`409 CONFLICT` handler:** preserves unsaved note text + `Reload Latest`.

### Exit Gate M8
- [ ] Worker flag shows personal-only KPIs and cannot directly reject; lead flag can reassign w/ reason and review rejections.
- [ ] `developer_main_admin` sees health telemetry without unauthorized complaint edits.
- [ ] Rapid queue typing cancels stale requests (`AbortController`) cleanly with zero flicker.

---

## Phase M9 — `Review / Incidents`, `Clarifications` & `Operations` Tabs

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§6 Tab 2–4)
- [`08_Mobile_Component_Library.md`](08_Mobile_Component_Library.md) (§4 Modals)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-B06`, `B07`)

### Deep Tasks
1. **Tab 2 — `Review / Incidents`:**
   - HITL approval queue (sensitive categories, low-confidence, Critical-priority changes).
   - Duplicate/Incident clusters (`related_grievances` linking — **never deletes individual Grievance IDs!**).
   - Rejection-recommendation review queue (lead/state/authorised reviewer).
   - SLA escalation inbox.
2. **Tab 3 — `Clarifications`:**
   - Strictly scoped **Officer-initiated Clarification Request ↔ Citizen Response** threads (`ScopedClarificationThread` — **never free chat!**).
   - Shows AI non-response advisory (`v6.2` — non-response **never auto-rejects/closes**; SLA never pauses!).
3. **Tab 4 — `Operations` (`MoreScreen`):**
   - **`Change My Password`** (`ChangePasswordModal` — all 3 admin roles anytime!)
   - **`Active Sessions & Devices`** (`ActiveSessionsModal` — list/revoke multi-device sessions)
   - **Biometric App Lock & Auto-Lock Settings**
   - **Account Management** (strictly scoped: Local Lead → local workers/citizens; State → District/Municipal Admins; Dev Main Admin → global!)
   - **`AnnouncementsManagerModal` (`APR-050` — ONLY `state_admin` & `developer_main_admin`!):** Self-service CRUD for scrolling ticker updates & portal announcements (`en`/`hi`/`mr`, safe links, schedule, pin/reorder, active toggle, audited; `403` for `district_municipal_admin`!).
   - **`AgentTraceModal` (8-Node Inspector):** Node status, latency, RAG refs, policy `rule_ids`, tool outcomes — **ZERO hidden CoT**; displays **`"Observability not configured"`** cleanly when Langfuse URL unset!
   - **PDF/Excel Exports** (authorised roles only)
   - **Network & Sync Diagnostic Probe**
   - **`JanMitraManualModal`** (searchable quick guide) & **`JanMitraTutorialModal`** (single-time first launch, persisted in `AsyncStorage`)
   - **Privacy/Security Info** & **Sign Out** (clears `expo-secure-store`, deregisters push token, resets `mountedTabs`).

### Exit Gate M9
- [ ] Sensitive & Critical-priority cases appear in HITL queue and cannot auto-close.
- [ ] `AgentTraceModal` shows `"Observability not configured"` gracefully when Langfuse is unset (zero fake links).
- [ ] Tutorial shows once; Manual opens & searches cleanly; Sign Out wipes all tokens & caches.

---

## Phase M10 — Staff Operational Push Notifications & Deep-Link Routing

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§9)
- [`02_Mobile_App_Flow.md`](02_Mobile_App_Flow.md) (§7)
- [`07_Mobile_Rules_and_Security.md`](07_Mobile_Rules_and_Security.md) (`MOB-B08`, `B09`, `B14`, `MOB-S07`)

### Deep Tasks
1. **`src/services/pushNotificationService.ts` (`expo-notifications`):**
   - Request OS notification permission **ONLY after Staff sign-in** (never prompt Guests!).
   - Configure Android high-priority operational channel.
   - Register device token via FastAPI `POST /api/v1/staff/devices` (**never Firestore!**); deregister (`DELETE`) on Sign Out!
   - **Zero routine citizen status/progress push notifications (`v5.5`)!**
2. **Allowlisted Deep-Link Routing (ZERO PII in URLs!):**
   - `ASSIGNMENT` / `SLA_ESCALATION` → opens `Queue` / `Review / Incidents` tab + target case ID.
   - `CLARIFICATION_REPLY` → opens `Clarifications` tab + target thread.
   - Reject any non-allowlisted route key (`MOB-S07`).
3. **`NotificationCenterModal`:** Unread badge count, category filter, mark-read, tap-to-open target.

### Exit Gate M10
- [ ] Staff sign-in registers push token; Sign Out deregisters it cleanly.
- [ ] Deep links contain zero phone numbers, emails, OTPs, or tokens and open the right tab.
- [ ] Citizen accounts never receive routine status push prompts or alerts.

---

## Phase M11 — End-to-End QA, Demo Scenarios A/B/C & Native Builds

### Files to Analyze Before Building
- [`JanMitra_AI_Mobile_App_PRD.md`](JanMitra_AI_Mobile_App_PRD.md) (§11)
- [`06_Mobile_Tracker.md`](06_Mobile_Tracker.md) (`MOB-17`, `MOB-18`)

### Deep Tasks
1. **Unit & Type Checks:**
   - `cd frontend/shared && npm run typecheck`
   - `cd frontend/mobile-app && npm run typecheck && npm test`
2. **Device / Emulator QA Matrix:**
   - Small Android (`320–360dp`), standard phone (`390dp`), tablet (`>= 768dp` portrait & landscape), iOS safe areas / Dynamic Island / keyboard avoidance.
   - TalkBack (Android) & VoiceOver (iOS) labels + `>= 44×44dp` tap targets + reduced motion.
   - Offline → Online recovery, slow-link `4s`/`10s` notices, dirty-form Back guard, `409` conflict guard.
3. **Live Web ↔ Mobile Sync Verification (Scenarios A, B, C):**
   - **Scenario A:** Guest submits on Mobile w/ photo+video+PDF (no login!) → appears immediately in Web Staff Queue → updated on Web → reflected on Mobile ID tracker.
   - **Scenario B:** Sensitive case (`C017`/`C018`/`C026`) → blocked for human review, identity hidden, audit logged.
   - **Scenario C:** Duplicate cluster linked in Staff `Review / Incidents` without deleting either Grievance ID (or SLA escalation push deep-link).
4. **Native Builds & Bundle Hygiene Audit:**
   - `npm run build:debug` & `npm run build:release` (Android Gradle).
   - Verify **zero** secrets, **zero** Firebase SDK, **zero** demo passwords (`SEC-16`), and **zero** stray non-JanMitra code in bundle.
5. **Update [`06_Mobile_Tracker.md`](06_Mobile_Tracker.md)** honestly with actual tested commands & results only!

### Exit Gate M11
- [ ] All typechecks, unit tests, and debug/release builds pass with recorded outputs.
- [ ] Scenarios A, B, and C verified live across Web + Mobile with zero Sev-1/2 bugs.
- [ ] Security audit confirms tokens strictly in `expo-secure-store`, zero PII in logs/deep links.

---

## Quick Reference — Which Mobile Docs to Re-Read Before Each Area

| When Building... | Re-Read First |
| :--- | :--- |
| **Shared TS package / API types** | `04_Mobile_Shared_Schema_and_API.md` |
| **Network, tokens, biometrics, BackHandler** | `01_Mobile_TRD.md` · `07_Mobile_Rules_and_Security.md` |
| **Theme, fonts, buttons, Welcome screen** | `03_Mobile_Design_System.md` · `08_Mobile_Component_Library.md` |
| **Login, MFA, Change PW, Guest & Citizen flows** | `JanMitra_AI_Mobile_App_PRD.md` (§3, §5) · `02_Mobile_App_Flow.md` |
| **Staff 5 tabs, Agent Trace, Push alerts** | `JanMitra_AI_Mobile_App_PRD.md` (§6, §9) · `08_Mobile_Component_Library.md` |
| **Progress tracking & release gates** | `06_Mobile_Tracker.md` · `09_Mobile_Decisions.md` |

---

*Created: 21 December 2026 — Mobile-app-only master step-by-step build plan (Website plan lives separately in `../web docs/JanMitra_Web_StepByStep_Build_Plan.md`). Zero application code was built or modified to produce this plan.*
