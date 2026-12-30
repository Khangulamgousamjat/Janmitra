# JANMITRA AI — React Native Mobile App & Shared Data PRD

**Product:** JanMitra AI — Multilingual, Agentic Grievance Redressal Mobile Application (`iOS` & `Android`)  
**Team:** SPARTANS | **Tagline:** *"Listens clearly. Understands carefully. Routes responsibly."*  
**Companion Master Specification:** [JanMitra_AI_Complete_Consolidated_PRD.md](../JanMitra_AI_Complete_Consolidated_PRD.md)  
**Mobile Architecture & UX Source Pattern:** Cross-platform Expo React Native + `@janmitra/shared` specification — **strictly excluding** e-commerce/shopping and pharmacy/medical business logic.
**Created:** 19 December 2026  
**Status:** Detailed Build PRD — Ready for Implementation Planning

> **CRITICAL ARCHITECTURE & GOVERNANCE RULES:**
> 1. **Single Backend Authority:** FastAPI (`/api/v1/*`) + PostgreSQL (`+ pgvector`) is the **only** source of truth for identity, permissions, policy, grievances, SLAs, and audit logs. **Do NOT use Firebase/Firestore** client-side database writes (zero client-side Firestore/Firebase).
> 2. **Exact `4` Login Roles & Zero Public Admin Registration (Locked 20 Dec 2026):** **`Citizen`** (self-signup allowed) · **`District / Municipal Admin`** (merges former Officer + Dept Head + City/Taluka/District Admin) · **`State Admin`** · **`Developer Main Admin`** (merges former Super Admin + Developer Admin) — **plus non-login Guest path** (`v8.1` ID-only tracking). **NO public registration** exists for any of the 3 administrative roles.
> 3. **In-Dashboard Self-Service `"Change My Password"` Anytime:** **all 4 login roles** can change their own password anytime inside their dashboard/profile (verifying Current Password + New Password + Confirm Password + audit log + email alert + session security).
> 4. **Locked Visual Palette (20 Dec 2026):** **Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`) — solid, opaque, zero glassmorphism/blur.** Typography (`Manrope` + `Lato` + Devanagari fallback), spacing, safe areas, touch heights (`>= 44dp`), vector icons (`Feather`), and UX state mechanics are locked verbatim.

---

## Table of Contents

1. [Monorepo Structure & Shared Data Package (`@janmitra/shared`)](#1-monorepo-structure--shared-data-package-janmitrashared)
2. [Technology Stack, Versions & Environment Configuration](#2-technology-stack-versions--environment-configuration)
3. [Authentication, Login Doors, MFA OTP, Biometric Lock & Change Password](#3-authentication-login-doors-mfa-otp-biometric-lock--change-password)
4. [Role-Resolved Navigation & App Shell (`App.tsx` Pattern)](#4-role-resolved-navigation--app-shell-apptsx-pattern)
5. [Citizen & Guest Mobile Experience — Screen-by-Screen Spec](#5-citizen--guest-mobile-experience--screen-by-screen-spec)
6. [Staff & Administrator Mobile Experience — 5-Tab Workspace](#6-staff--administrator-mobile-experience--5-tab-workspace)
7. [Reusable Native UI, Typography, Fonts & State Components](#7-reusable-native-ui-typography-fonts--state-components)
8. [Offline Resilience, Sync, Network Probes & Local Draft Rules](#8-offline-resilience-sync-network-probes--local-draft-rules)
9. [Push Notifications, Print/PDF Export & Device Permissions](#9-push-notifications-printpdf-export--device-permissions)
10. [Security, Privacy & Token Storage Overrides](#10-security-privacy--token-storage-overrides)
11. [Testing, Build, QA & Release Acceptance Checklist](#11-testing-build-qa--release-acceptance-checklist)
12. [Open Configuration Items — Do Not Invent Values](#12-open-configuration-items--do-not-invent-values)

---

## 1. Monorepo Structure & Shared Data Package (`@janmitra/shared`)

Monorepo `frontend/{web-app, mobile-app, shared}` workspace pattern so **Web (`Next.js`)** and **Mobile (`React Native / Expo`)** consume **one shared TypeScript contract** with zero duplicated enums, validators, or status normalizers:

```text
janmitra-ai/
├── backend/                        # FastAPI, SQLAlchemy 2.x, Alembic, LangGraph, PostgreSQL + pgvector
├── frontend/
│   ├── shared/                     # @janmitra/shared — ZERO runtime RN/DOM dependencies
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts            # Barrel export: types, constants, adapters, validators
│   │       ├── types.ts            # Canonical TS interfaces matching FastAPI Pydantic schemas
│   │       ├── constants.ts        # API paths, 8 official statuses, 4 login roles, 4 priorities, limits (10/3/3)
│   │       ├── adapters.ts         # Safe normalizers (timestamps, roles, statuses, error envelopes)
│   │       └── validators.ts       # Shared email, mobile, Grievance ID, password, file-limit checks
│   ├── web-app/                    # Next.js App Router web portal (Citizen + Staff/Admin)
│   └── mobile-app/                 # Expo React Native iOS & Android app (this PRD)
│       ├── app.config.js           # Loads ONLY public EXPO_PUBLIC_* vars (zero secrets)
│       ├── app.json                # App name, slug, icons, splash, permissions, deep-link scheme
│       ├── App.tsx                 # Root auth hydration, fonts, AppState check, Android BackHandler, tabs
│       ├── metro.config.js         # Monorepo watchFolders & nodeModulesPaths for @janmitra/shared
│       ├── package.json
│       ├── tsconfig.json
│       ├── android/                # Gradle native Android build project
│       ├── assets/
│       │   ├── fonts/              # Bundled Manrope (300–800) & Lato (300,400,700,900+italic) .ttf
│       │   └── brand/              # Adaptive icon, splash, compact/horizontal emblems
│       └── src/
│           ├── config/             # API base URL, feature flags (Demo vs Prod profile), locale list
│           ├── hooks/              # useAppFonts, useNetworkStatus, useSession, useOfflineDraft
│           ├── services/           # Typed FastAPI HTTP client (NO Firestore!)
│           │   ├── apiClient.ts
│           │   ├── authService.ts
│           │   ├── grievanceService.ts
│           │   ├── intakeService.ts
│           │   ├── evidenceService.ts
│           │   ├── clarificationService.ts
│           │   ├── notificationService.ts
│           │   ├── pushNotificationService.ts
│           │   ├── networkService.ts
│           │   ├── biometricService.ts
│           │   ├── pdfExportService.ts
│           │   └── draftStorageService.ts
│           ├── theme/
│           │   ├── colors.ts       # Semantic visual-neutral token slots
│           │   ├── typography.ts   # FONT_ASSETS + Manrope/Lato/Devanagari scale
│           │   └── index.ts
│           ├── screens/
│           │   ├── auth/           # Welcome, Login, Register, EmailOTP, ForgotPassword, GuestTrack
│           │   ├── citizen/        # Home, IntakeWizard, AIReview, MyGrievances, Detail, Drafts, Profile
│           │   └── staff/          # Dashboard, Queue, GrievanceDetail, Incidents, Clarifications, Operations
│           ├── components/
│           │   ├── brand/          # JanMitraLogo, BrandedTransitionLoader
│           │   ├── layout/         # AppTopHeader, ScreenContainer, FormScreenContainer
│           │   ├── notification/   # BrandToast, NotificationCenterModal (Staff only)
│           │   ├── state/          # EmptyState, ErrorState, NoResultsState, OfflineBanner, SkeletonCard, etc.
│           │   ├── modals/         # ChangePasswordModal, ConfirmationModal, ManualModal, TutorialModal
│           │   ├── inputs/         # PasswordInput, VoiceRecorderNative, EvidencePickerNative, LanguagePill
│           │   └── index.ts
│           └── __tests__/          # Unit & integration test suite
└── docs/
```

### `@janmitra/shared` Exact Contract Rules (Shared Monorepo Contract)
* **`package.json`:** `"name": "@janmitra/shared"`, `"main": "./src/index.ts"`, `"types": "./src/index.ts"`, `"exports": { ".": "./src/index.ts" }`, `"scripts": { "typecheck": "tsc --noEmit" }`.
* **`constants.ts`:**
  * `JANMITRA_API_PATHS` — Single registry matching all 15 `/api/v1/*` FastAPI endpoints (`intake/messages`, `intake/transcribe`, `grievances/drafts`, `grievances`, `/{id}/timeline`, `/{id}/disputes`, `/{id}/reopen`, `officer/queue`, `/{id}/assign`, `/{id}/actions`, `/{id}/escalate`, `agents/runs/{run_id}`, `admin/analytics`, `health`, plus auth/profile/password-change endpoints).
  * `OFFICIAL_GRIEVANCE_STATUSES` — Exact 8 statuses: `Submitted`, `Under AI Analysis`, `Pending Officer Review`, `Assigned`, `In Progress`, `Resolved`, `Rejected`, `Closed` (+ `DEMO_PROFILE_STATES` for HackFusion `REOPENED` / `RESOLVED_PENDING_CITIZEN_CONFIRMATION`).
  * `PRIORITY_LEVELS` — `Low`, `Medium`, `High`, `Critical`.
  * `OPERATIONAL_ROLES` — **`citizen`**, **`district_municipal_admin`** *(merges Officer + Dept Head + City/Taluka/District)*, **`state_admin`**, **`developer_main_admin`** *(merges Super Admin + Developer Admin)*. Fine-grained capability flags live in `permissions[]`.
  * `EVIDENCE_LIMITS` — `maxImages: 10` (`JPG/JPEG/PNG`), `maxVideos: 3` (`MP4`), `maxPdfs: 3` (`PDF`).
  * `SUPPORTED_LOCALES` — `en` (`en-IN`), `hi` (`hi-IN`), `mr` (`mr-IN`).
  * `CITIZEN_EDIT_WINDOW_MINUTES = 30`.
* **`adapters.ts`:**
  * `normalizeGrievanceStatus(raw)` — Safely maps backend status variants to canonical `GrievanceStatus` (never invents statuses).
  * `normalizeRole(raw)` — Maps backend role identifiers strictly to canonical `OperationalRole` (defaults unknown to least-privileged `citizen`, never admin!).
  * `normalizeTimestamp(rawIso)` — Consistent ISO parsing + locale-safe display time formatting (preserving original UTC ISO timestamp).
  * `normalizeApiError(payload)` — Maps FastAPI `{status, message, data, error_code, metadata}` envelope into user-safe localized copy.
* **Single Backend Sync Rule:** Changing a grievance status, password, profile, category, or assignment on **Web** reflects immediately on **Mobile** (and vice versa) via FastAPI + PostgreSQL queries + pull-to-refresh / foreground re-fetch.

---

## 2. Technology Stack, Versions & Environment Configuration

Expo SDK 51 / React Native `0.74.5` package baseline (upgrading only where security/Expo compatibility requires during build):

| Layer | Package / Tool | Pinned Baseline Version | JanMitra Purpose |
| :--- | :--- | :--- | :--- |
| **Runtime** | `expo` / `react-native` / `react` | `~51.0.28` / `0.74.5` / `18.2.0` | Cross-platform Android & iOS binary |
| **Language** | `typescript` | `~5.3.3` | Strict typing synced with `@janmitra/shared` |
| **Icons** | `@expo/vector-icons` (`Feather`) | `^14.0.3` | Crisp vector icons — **zero emojis in UI chrome** |
| **Fonts** | `expo-font` | `12.0.10` | Offline bundled `Manrope` + `Lato` `.ttf` assets |
| **Safe Area & Screens** | `react-native-safe-area-context` / `react-native-screens` | `4.10.5` / `~3.31.1` | Notches, home indicator, Android edge-to-edge |
| **Connectivity** | `@react-native-community/netinfo` | `11.3.1` | Real-time offline banner & write guards |
| **Media & Evidence** | `expo-image-picker` / `expo-document-picker` / `expo-file-system` | `~15.0.7` / `~17.0.1` | Camera/gallery photos/videos + PDF picker |
| **Voice Audio** | `expo-av` *(JanMitra addition)* | Expo SDK-matched | Record Marathi/Hindi/English audio -> Whisper API |
| **Biometric App Lock** | `expo-local-authentication` | `~14.0.1` | Optional device unlock for returning Staff/Citizen |
| **Secure Token Store** | `expo-secure-store` *(JanMitra security override)* | Expo SDK-matched | Hardware-backed Keystore/Keychain session storage |
| **Notifications** | `expo-notifications` | `~0.28.19` | **Staff operational push alerts only** (FCM/APNs) |
| **PDF & Export** | `expo-print` / `expo-sharing` | `~13.0.1` / `~12.0.1` | Grievance receipt PDF, multi-grievance export, share |
| **Draft Storage** | `@react-native-async-storage/async-storage` | `1.23.1` | Non-sensitive UI prefs & offline draft metadata **only** |

* **Strict Backend/Export Rule:** Zero `firebase` SDK (FastAPI auth/data client only); keep `xlsx` strictly optional for authorised admin report exports only.
* **`app.config.js` Public Env Pattern:** Load **only** `EXPO_PUBLIC_*` public non-secret configuration (`EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_APP_PROFILE=production|hackfusion_demo`, `EXPO_PUBLIC_SENTRY_DSN` optional). **NEVER bundle LLM keys, SMTP credentials, DB URLs, or backend secrets into the mobile binary.**

---

## 3. Authentication, Login Doors, MFA OTP, Biometric Lock & Change Password

### 3.1 Exact Login Doors (Identical to Master PRD `§3.0`)
* **Door 1 — Citizen Login / Register:**
  * Public self-registration **ENABLED** (Full Name, Mobile, Email, Password + Confirm -> **First-time Email OTP verification**; **no SMS OTP** in v1).
  * Login methods: Email + Password, Mobile + Password, or Google Sign-In (+ post-Google missing profile onboarding gate).
  * Routine citizen login: **NO OTP required every time.**
* **Door 2 — Unified Staff & Admin Login:**
  * Shared login screen for **all 3 administrative login roles** (`District / Municipal Admin`, `State Admin`, `Developer Main Admin` — no extra split login screens!).
  * **NO public staff/admin registration.** Zero signup link, zero role-selector dropdown, zero hardcoded demo passwords.
  * **Mandatory Two-Step Auth on EVERY login:** Official Email + Password -> **Single-Use Email OTP Challenge** (6-digit `number-pad`, expiry timer, `45s–60s` resend cooldown, server-enforced attempt cap).
  * **Server-Side Lockout Countdown:** Synchronized with backend lockout policy (e.g., 5 failed attempts -> 5-minute / `300s` lockout countdown in tabular numerals).
  * Backend resolves exact role & jurisdiction and loads the permitted dashboard.
* **Path 3 — Guest Path (NO Login / NO Account):**
  * Submit grievance directly (mobile + email, **no OTP**), **attach & upload full media evidence (`10` images, `3` videos, `3` PDFs) with NO login blockage (`APR-047` — server MIME & malware scan still enforced)**, receive Grievance ID receipt, and track **1 grievance at a time by Grievance ID only** (`v8.1` — NO mobile-number lookup!).

### 3.2 In-Dashboard `"Change My Password"` Anytime (Native `ChangePasswordModal`)
Available inside **Citizen Profile -> Account Security** AND **Staff/Admin `Operations / More -> Change My Password`** anytime while logged in:
1. Displays authenticated user's full name & masked/official email header card.
2. Three masked `PasswordInput` fields (with `Eye`/`EyeOff` toggle):
   * **Current Password** (verified server-side against Argon2id hash — prevents unattended-device hijack)
   * **New Password** (min policy length, complexity hint, live strength/match validation)
   * **Confirm New Password** (exact match required)
3. Runs `NetworkService.requireOnline()` guard before submission (password updates never queue offline!).
4. Submits to backend endpoint (e.g., `POST /api/v1/auth/change-password`) with busy `ActivityIndicator` on **`UPDATE PASSWORD`** button.
5. **Security & Audit Rules:**
   * Writes immutable audit log event (`PASSWORD_CHANGED`, actor, timestamp, device/IP metadata — **never logs password values**).
   * Sends security confirmation email alert to registered email.
   * Invalidates / offers revocation of other active device sessions (multi-device staff safety per `v7.7`).
   * Clears all 3 password input states immediately on close/success and shows `BrandToast` (`success`: `"Your password was updated."`).
   * **Separate Admin Reset:** Super Admin can still reset another admin's password (`Base §4.5`, p. 6), notifying the affected admin and forcing full two-step Email OTP login next time.
   * **Forgot Password (Logged Out):** Separate Email OTP reset flow (`Base §4.4`, p. 6) accessible from Login screen.

* **Biometric Unlock & Session Lifecycle (`expo-local-authentication` + `AppState`):**
  * Optional **Fingerprint / Face ID App Lock** (`biometricLockEnabled`, configurable `autoLockMinutes`) protects an *already authenticated* session when returning to the app. **Biometrics NEVER replace server-side password + Email OTP MFA on new login or token expiry.**
  * **Foreground Revalidation (`App.tsx` pattern):** On `AppState -> 'active'`, if `Date.now() - lastForegroundCheck > 60000ms` (`60s` cooldown), silently call backend session check. On revoked/expired token -> clear sensitive in-memory state, reset active modals, show `SessionExpiredDialog` (preserving safe non-sensitive local draft data!).
  * **Multi-Device Active Sessions (Staff/Admin — `v7.7 §7`):** Inside `Operations -> Active Sessions`, list active signed-in devices (`device label`, `last active`, `current` tag) with individual session revoke and `"Sign out other devices"` action — mirrored identically with Web.
  * **Forgot Password Modal (Logged-Out Citizen — `Base §4.4`):** Inline trigger below password opens email-OTP reset modal (`KeyRound`/`key` header icon, Escape/back close, inline error, `45s–60s` resend cooldown, confirm new password).

### 3.4 Complete Mobile API Endpoint Mapping (`/api/v1/*` — Shared with Web)
Consumed through `src/services/apiClient.ts` using paths from `@janmitra/shared` (`constants.ts`):
* **Auth & Account:** `POST /api/v1/auth/login` · `POST /api/v1/auth/verify-otp` · `POST /api/v1/auth/register` · `POST /api/v1/auth/google` · `POST /api/v1/auth/forgot-password` · `POST /api/v1/auth/change-password` · `GET/DELETE /api/v1/auth/sessions` · `DELETE /api/v1/account` *(immediate OTP required)* · `POST /api/v1/staff/devices` *(push token registration)*.
* **Grievance Intake & Tracking (all 15 Master PRD endpoints):** `POST /api/v1/intake/messages` · `POST /api/v1/intake/transcribe` · `POST /api/v1/grievances/drafts` · `POST /api/v1/grievances` *(+ `Idempotency-Key`)* · `GET /api/v1/grievances/{id}` · `GET /api/v1/grievances/{id}/timeline` · `POST /api/v1/grievances/{id}/disputes` *(Demo Profile)* · `POST /api/v1/grievances/{id}/reopen` *(Demo Profile)* · `GET /api/v1/officer/queue` · `POST /api/v1/grievances/{id}/assign` · `POST /api/v1/grievances/{id}/actions` · `POST /api/v1/grievances/{id}/escalate` · `GET /api/v1/agents/runs/{run_id}` · `GET /api/v1/admin/analytics` · `GET /api/v1/health`.

---

## 4. Role-Resolved Navigation & App Shell (`App.tsx` Pattern)

* **Startup Sequence:** Load bundled `Manrope`/`Lato` fonts (`useAppFonts` with graceful system fallback — never blank text!) -> hydrate secure session (`expo-secure-store`) -> show `BrandedTransitionLoader` (`mode="splash"`, `logoSize: 86`) -> resolve `Guest/Public Welcome` vs `Citizen Tabs` vs `Staff Role Tabs`.
* **Predictive Android Hardware Back Navigation (`BackHandler` — 5-tier priority stack):**
  1. Close active Notification modal / bottom sheet.
  2. Close Manual / Tutorial / `ChangePasswordModal` / Detail modal.
  3. Close active Grievance Submission Wizard (confirm discard if unsaved changes!).
  4. If on any secondary tab (`tab !== 0`), navigate back to root tab `0` (`Home` / `Dashboard`).
  5. On root tab `0`: require **double-press within `2000ms`** showing `ToastAndroid.show('Press back again to exit JanMitra AI', ToastAndroid.SHORT)` before exiting app.
* **Persistent Tab Mounting:** Keep previously opened tab views mounted (`mountedTabs`) so switching between `Queue` and `Dashboard` feels instant without losing scroll position or filter state.
* **Persistent Header (`AdminTopHeader` pattern):** Emblem + active screen/tab title + live **`Sync Active` / `Offline` pill** (tapping probes `NetInfo` + shows toast) + **Notification Bell with unread badge** (*Staff/Admin operational roles ONLY — never a routine citizen in-app inbox per `v5.1 Frontend §4`!*).

---

## 5. Citizen & Guest Mobile Experience — Screen-by-Screen Spec

| Surface / Tab | Key Capabilities & Strict Rules |
| :--- | :--- |
| **Welcome & Entry** | Faint **24-spoke Ashoka Chakra watermark background** (`APR-049`, background motif only) → clean sticky header (**visible `Skip`/`A-/A/A+` removed**) w/ compact **GoI Emblem + Government of Maharashtra Seal** + JanMitra mark (`32dp`) + **4 big color-only theme circles (`APR-051` — `#14475A` Peacock Blue DEFAULT, `#6E1F2E`, `#1A1A1A`, `#14233F`; zero names; persisted `janmitra_theme_v1`)** + **Language Shutter dropdown (`[🌐 EN ▾]` → `English`/`हिंदी`/`मराठी`)** → **scrolling Updates Ticker strip** (`APR-050`: fixed badge `Latest Updates`/`ताज़ा अपडेट`/`ताज्या घडामोडी`, Pause/Play, reduced-motion static fallback — **editable ONLY by `state_admin` & `developer_main_admin`!**) → compact **Red Fort (Lal Qila)** hero header w/ solid pill Track/Describe bar (no blur) → **Official Leadership Strip** (**PM of India — `Shri Narendra Modi`** & **CM of Maharashtra — `Shri Devendra Fadnavis`**, `APR-048`) → Entry cards: **`Sign In / Register` (Citizen)**, **`Submit Without Login` (Guest — media evidence enabled, no blockage, `APR-047`)**, **`Track by Grievance ID`**, subtle **`Staff / Admin Login`**, plus Help / Privacy / RTI / Terms. *(Authorised assets required before live launch.)* |
| **Citizen Bottom Tabs (5)** | `Home` (Summary counts: `Total / Pending / In Progress / Resolved / Rejected` + quick CTA) · `Submit` (Intake Wizard) · `My Grievances` (List + date filter) · `Track` (Lookup / Detail) · `Profile` (Account, Drafts, **`Change My Password`**, Delete Account w/ immediate OTP, Sign Out). *(No citizen login/device history log per `v8.2`!)* |
| **Intake Wizard (`FormScreenContainer`)** | Step 1: Text / **`VoiceRecorderNative`** (`mr-IN`/`hi-IN`/`en-IN`, editable Whisper transcript, manual fallback) -> Step 2: Location (`State/District/Taluka/Village-City/Ward`, address, optional GPS) + **`EvidencePickerNative`** (`max 10` images, `3` videos, `3` PDFs; pre-checks + malware-scan badges) -> Step 3: **Pre-Submission AI Review** (editable AI summary, suggested `category_id`, follow-up Q&A; **NO duplicate prompt to citizen per `v6.0`!**) -> Step 4: **3 Mandatory Unticked Declarations** -> Step 5: Official Receipt (`Grievance ID`, PDF print/share via `expo-print`/`expo-sharing`). |
| **Grievance Detail & Timeline** | Chronological backend-timed timeline (`v5.6`), responsible department name (**officer identity hidden per `v8.1`**), internal notes hidden, scoped Officer Clarification reply box (only when requested!), **logged-in 30-minute Edit & Withdraw window** (`Base §5.2`, `CITIZEN_EDIT_WINDOW_MINUTES = 30`, backend-enforced; locked after 30 min; excluded for Guests!), **5-star Citizen Feedback / Rating** post-completion where permitted (`Base §12.7`), PDF download (single or combined multi-select for logged-in). *HackFusion Demo Profile only: Dispute/Reopen trigger behind feature flag.* |
| **Guest Tracker** | Single Grievance ID input -> public-safe progress view & standard journey table (**NO mobile-number lookup, NO later receipt download per `v8.1`**). |
| **Drafts (Logged-In Only)** | Resume/delete local incomplete drafts (text/non-sensitive metadata only; **never** passwords/tokens/OTPs). Guest users cannot save drafts. |

---

## 6. Staff & Administrator Mobile Experience — 5-Tab Workspace

Standard 5-tab `App.tsx` administrative layout, dynamically filtered by server-resolved permissions across the 3 admin roles (`District / Municipal Admin`, `State Admin`, `Developer Main Admin`):

1. **Tab 0 — `Dashboard`:** Role-scoped KPI grid (`2` cols phone, `3–4` cols tablet, `tabular-nums`):
   * *Officer:* **Strictly personal-only metrics** (`v8.3` — cannot see department totals or peer stats!).
   * *Dept Head / District / Taluka / State / Super Admin:* Totals, overdue, SLA-at-risk, critical, pending review, escalations (official facts separated from AI delay forecasts!).
   * *Developer Admin:* Technical health, API/DB/LangGraph/Whisper/Vector/Storage/Email status (zero citizen complaint merits decision access).
2. **Tab 1 — `Queue`:** Searchable, filterable grievance cards (status, category, dept, priority, SLA risk, sensitivity badge, date) -> Detail Modal showing citizen details (**broad Officer visibility across departments/districts** per `v7.7` with audit logging & legal sign-off gate), original complaint, evidence swipe carousel, **before/after completion photos & ground-level location summary** (`Base §18` — public maps hide exact citizen coordinates!), AI summary/confidence/policy-gate rule IDs, internal notes, clarification request, assistance request (`v8.3`), reassignment (with mandatory reason — Dept Head/Admin), **rejection *recommendation* only for Officers** (`v8.3` — backend blocks direct reject!), higher-level verification where configured (`v7.6`), and audit trail.
3. **Tab 2 — `Review / Incidents`:** Human-in-the-loop (HITL) sensitive/low-confidence/Critical-priority review queue, Duplicate/Incident clusters (`Incident ID` / `related_grievances` linking without deleting individual IDs), Rejection Recommendation approvals, and SLA Escalation alerts.
4. **Tab 3 — `Clarifications`:** Strictly scoped **Officer-initiated Clarification Request <-> Citizen Response** threads (plus AI non-response assessment per `v6.2` — non-response **never auto-rejects/closes**). **Never an unrestricted free-chat box.**
5. **Tab 4 — `Operations` (`MoreScreen` pattern):** Role-filtered management modals:
   * **`Change My Password`** (`ChangePasswordModal` — available to **all 3 administrative roles** anytime!)
   * **Active Sessions & Devices** (list/revoke simultaneous staff sessions — `v7.7 §7`)
   * **Biometric App Lock & Auto-Lock Settings**
   * **User/Officer Account Management** *(Admins/Dev Admin in scope per `v7.8`; Admin accounts managed by Super Admin only!)*
   * **Agent Trace Inspector** (8-node LangGraph status, RAG refs, Policy rule IDs — **no hidden CoT**; shows `"Observability not configured"` if Langfuse unset)
   * **PDF/Excel Exports & Reports** (authorised roles only)
   * **Network & Sync Diagnostic Probe**, **In-App Quick Manual (`AdminMobileManualModal` pattern)**, **Single-Time First-Launch Tutorial (`AdminMobileTutorialModal` pattern)**, **Privacy/Security Info**, and **Sign Out** (clears `expo-secure-store` tokens & push device binding).

---

## 7. Reusable Native UI, Typography, Fonts & State Components

* **Typography (`src/theme/typography.ts` + `assets/fonts/` — Bundled Offline Assets):**
  * **`Manrope`** (`300Light`, `400Regular`, `500Medium`, `600SemiBold`, `700Bold`, `800ExtraBold`) — headings, KPI values, tab headers, card titles.
  * **`Lato`** (`300Light`, `400Regular`, `400Regular_Italic`, `700Bold`, `700Bold_Italic`, `900Black`) — body prose, form inputs, buttons, labels, timelines.
  * **Devanagari Fallback:** System Devanagari sans (`Noto Sans Devanagari` / OS fallback) tested cleanly on Marathi (`mr`) & Hindi (`hi`) conjuncts so matras never clip!
  * **Scale:** `micro: 10px` -> `caption: 12px` -> `body: 14–16px` -> `subheading: 18–20px` -> `title: 24–28px` -> `display: 30–34px`, using `fontVariant: ['tabular-nums']` on all Grievance IDs, SLA timers, OTP countdowns, and KPI counters.
* **Core Layout Wrappers:**
  * `ScreenContainer`: `SafeAreaView` + `StatusBar` + `KeyboardAvoidingView` (`iOS` `'padding'`) + tablet centering (`width >= 768` -> `maxWidth: 900`, `paddingHorizontal: 32`).
  * `FormScreenContainer`: Scrollable body (`keyboardShouldPersistTaps="handled"`) + **pinned bottom action bar** (`Cancel` + primary `Submit/Save` with spinner & disabled state).
  * `PasswordInput`: Masked input + inline `Feather` `eye`/`eye-off` toggle preserving text/focus.
* **Buttons, Double-Tap Idempotency & Vector Arrows (Web-to-Mobile Parity — `ActionButton` + `Feather`):**
  * **Synchronous `isExecutingRef` Double-Tap Guard** preventing duplicate submissions before React re-renders `disabled`, combined with backend `Idempotency-Key`.
  * **4-State Progression:** `Idle` -> `Loading` (`ActivityIndicator` + `disabled` + `accessibilityState={{ busy: true }}`) -> `Success` (**server-confirmed `2xx` ONLY:** `check` icon held `1200ms`) -> `Idle` (error returns immediately to `Idle` with inline alert).
  * **Vector Arrows (`Feather` — zero raw Unicode `→`):** Forward CTAs / Next / Login / Submit use `<Feather name="arrow-right" />`; Back / Guest exit use `<Feather name="arrow-left" />`; Back-to-top uses `<Feather name="arrow-up" />`; Drawer/list drill-downs use `<Feather name="chevron-right" />`; Carousel / filters use `<Feather name="chevron-left" />` / `<Feather name="chevron-right" />` / `<Feather name="chevron-down" />`.
* **Feedback, Slow-Network & Loading Primitives:**
  * `BrandedTransitionLoader`: `JanMitraLogo` emblem (`splash` `86px` / `transition` `64px`) + `ActivityIndicator` (`accessibilityRole="progressbar"`), **`4000ms`** slow-network notice & **`10000ms`** timeout recovery panel with `Retry` CTA.
  * `BrandToast`: 5 semantic types (`success`, `error`, `warning`, `offline`, `info`) with crisp `Feather` icons (`check-circle`, `alert-circle`, `alert-triangle`, `wifi-off`), zero emojis, `4500ms` hold on error/offline, and `getFriendlyErrorMessage()` translator stripping raw network/stack strings.
  * **Full Native State Suite:** `EmptyState`, `NoResultsState`, `ErrorState`, `FieldError`, **`FormErrorSummary`** (top-of-form alert with tap-to-scroll/focus jump to the exact invalid field!), `OfflineBanner`, `SlowNetworkNotice`, `PermissionDeniedState` (`403` — no logout!), `SessionExpiredDialog` (`401` — preserves safe draft!), `SkeletonCard` & `LoadingSkeleton` (zero-CLS shimmer matching KPI/queue rows), `NotificationCenterModal` (Staff category-filtered unread alerts), and `ConfirmationModal`.
  * **Onboarding & Help Modals (Standard Native Modals):** `JanMitraManualModal` (adapted from `AdminMobileManualModal` — searchable quick reference) & `JanMitraTutorialModal` (adapted from `AdminMobileTutorialModal` — single-time first-launch walkthrough persisted as non-sensitive flag in `AsyncStorage`).
* **Minimum Touch Targets & Accessibility:** `>= 44×44dp` touch targets, `accessibilityRole` + `accessibilityLabel` on all icon buttons, respect OS font scaling (except tightly constrained single-line brand lockups), never rely on colour alone for status/priority/SLA, TalkBack (Android) & VoiceOver (iOS) verified.

---

## 8. Offline Resilience, Sync, Network Probes & Local Draft Rules

* **`NetworkService` (`@react-native-community/netinfo` pattern):**
  * Subscribes globally to connectivity + internet reachability (`isConnected && isInternetReachable`).
  * Exposes `isOnline()`, `probeNetwork()` (active refresh from `OfflineBanner` `"Retry"` button or Header sync pill), and **`requireOnline()`** hard guard on all consequential mutations (`Submit`, `Change Password`, `Assign`, `Escalate`, `Verify`, `OTP`).
* **`OfflineBanner`:** Renders immediately when offline (`"No internet connection — changes cannot sync while offline"`) with inline **`Retry`** probe button and `"Back Online"` toast confirmation on recovery.
* **Local Draft Safety (Logged-In Citizen Only):**
  * Store incomplete intake text/field metadata locally until reconnect; sync idempotently using client-generated **`Idempotency-Key`**.
  * **NEVER** create a Grievance ID offline, **NEVER** queue password changes or OTP requests offline, and **NEVER** store passwords, OTPs, auth tokens, or staff internal notes in `AsyncStorage`.

---

## 9. Push Notifications, Print/PDF Export & Device Permissions

* **Staff Push Notifications (`expo-notifications`):**
  * Request notification permission **contextually after Staff sign-in** (never spam Guests).
  * Register Android high-priority operational channel + send push token to **FastAPI backend** (`POST /api/v1/staff/devices`), NOT Firestore.
  * Tapping a notification deep-links directly to the right tab (`ASSIGNMENT`/`SLA_ESCALATION` -> `Queue`/`Review`, `CLARIFICATION_REPLY` -> `Clarifications`).
  * **Routine citizen status/progress push notifications remain DEFERRED (`v5.5` rule):** Citizen tracking screen is primary.
* **On-Demand OS Permissions (`v8.8 §26.3`):** Request **Microphone** (voice intake), **Camera / Photo Library** (evidence), **Location/GPS** (optional complaint pin), and **Notifications** (Staff alerts) **only when the user taps that specific feature**, with graceful fallback if denied!
* **PDF Export & Sharing (`expo-print` + `expo-sharing`):** Generate public-safe Citizen Receipt PDF (single or combined multi-grievance for logged-in) and authorised Staff case/report exports; never expose private object-storage keys or staff internal notes in citizen PDFs.

---

## 10. Security, Privacy & Token Storage Overrides

* **Token Storage Override:** Store session/refresh tokens **exclusively in `expo-secure-store`** (Android Keystore / iOS Keychain) — **NEVER** in plaintext `AsyncStorage`, URLs, logs, or crash reports.
* **Authorisation:** Backend re-checks RBAC, department, jurisdiction, assignment, and account state (`ACTIVE` vs `BLOCKED`/`DEACTIVATED`) on **every** API request. Hiding a tab/button in React Native is UX only.
* **No Secrets / No Demo Bypasses:** Zero hardcoded API secrets, LLM keys, SMTP creds, or `@test.com` / `123456` logins in the app binary (`SEC-16`).
* **Privacy-Safe Logs:** Never log passwords, OTPs, tokens, citizen PII, evidence bytes, or raw audio in console/telemetry logs.
* **Evidence Security:** Client validates file extension & count (`10/3/3`); backend repeats signature/MIME check, malware scan, quarantine, and private object-storage isolation (`SEC-09`).
* **Deactivation / Logout Wipe:** Signing out or receiving account revocation clears `expo-secure-store`, deregisters push token from backend, resets tab mounts, and flushes cached grievance payloads in memory.

---

## 11. Testing, Build, QA & Release Acceptance Checklist

### Build & Type Commands
```bash
# 1. Verify shared package types first
cd frontend/shared && npm run typecheck

# 2. Verify mobile app types & unit tests
cd ../mobile-app && npm run typecheck && npm test

# 3. Local dev server (Expo Go / Emulator / Dev Client)
npm start            # or npm run android / npm run ios

# 4. Android native Gradle builds
npm run build:debug
npm run build:release
```

### Mandatory Acceptance Gates
- [ ] `@janmitra/shared` typechecks cleanly and both `web-app` & `mobile-app` consume the same statuses, roles, limits, API paths, and validators.
- [ ] `2` login doors work (`Citizen` w/ self-signup + `Staff/Admin` w/ **no signup**, **no role dropdown**, **mandatory Email OTP MFA**) + `Guest` ID-only tracking.
- [ ] **`Change My Password`** works anytime inside both Citizen Profile and Staff/Admin Operations tabs (rejects wrong current password, offline guard, audit event, email alert, clears fields).
- [ ] Bundled `Manrope` + `Lato` + Devanagari (`mr`/`hi`) fonts load cleanly with zero clipped text or blank fallback screens.
- [ ] Voice intake (`mr-IN`/`hi-IN`/`en-IN`) + editable transcript + manual fallback work end-to-end.
- [ ] Evidence picker enforces `10` images / `3` videos / `3` PDFs with malware scan badges.
- [ ] Pre-submission AI review shows editable summary + **3 unticked declarations**; **never** asks citizen duplicate question (`v6.0`).
- [ ] All 9 defensive states (`Empty`, `NoResults`, `Error`, `FieldError`, `FormErrorSummary`, `OfflineBanner`, `SlowNetworkNotice`, `PermissionDenied`, `SessionExpired`) + Android `BackHandler` double-back exit + `AppState` `60s` revalidation verified.
- [ ] `expo-secure-store` holds tokens (zero tokens/passwords/OTPs in `AsyncStorage`).
- [ ] Tested on Android phone, small screen (`320dp`–`360dp`), tablet (`>= 768dp` landscape & portrait), iOS Safari/device safe areas, keyboard avoidance, TalkBack/VoiceOver, and offline->online reconnect.
- [ ] **HackFusion 3 Demo Scenarios verified on mobile:** **Scenario A** (routine permitted grievance -> trace + mock action), **Scenario B** (sensitive case blocked -> human review + identity hidden), **Scenario C** (duplicate linked via `related_grievances` without deletion OR proactive SLA escalation alert).
- [ ] Zero Firebase/Firestore client writes, zero e-commerce code, zero pharmacy/ABHA code, and zero hardcoded secrets/demo creds in bundle.

---

## 12. Open Configuration Items — Do Not Invent Values
*(Inherited from [Master PRD §8.3](../JanMitra_AI_Complete_Consolidated_PRD.md); must be configured by accountable owners before production launch)*:
* Final Expo Application Identifier (`bundleIdentifier` / `package`), EAS project ID, app signing keys, and store listing metadata.
* Managed auth vs custom FastAPI JWT/session lifetimes, refresh rotation, biometric auto-lock default minutes, password complexity policy, OTP expiry/resend cooldown limits, and rate limits.
* Exact file size limits (bytes), max voice audio duration/resolution, PDF page limits, and offline draft expiry window.
* Push notification provider credentials (FCM / APNs), deep-link domain scheme, and production API base URL.
* Formal authority approval for broad Officer citizen-detail visibility, HackFusion Demo Profile toggle (`dispute/reopen` & `mock outbox`), legal notices (`mr`/`hi`/`en`), and retention/deletion policy.

---

## 13. Micro-Level Native Interaction, Elevation, Motion, Form Props, Microcopy & Edge-Case Specs
*(Synced 1:1 with Master PRD `§6.14` — zero guesswork for React Native / Expo implementation.)*

1. **Solid No-Glass Elevation Tokens (Android `elevation` + iOS `shadow*`, Zero Blur):**
   * `none`: `elevation: 0` (flat inputs, ginger-cream strips)
   * `xs`: `elevation: 1`, `shadowColor: '#4A121C'`, `shadowOpacity: 0.05`, `shadowRadius: 2`, `shadowOffset: { width: 0, height: 1 }` (pills, badges)
   * `sm`: `elevation: 2`, `shadowOpacity: 0.06`, `shadowRadius: 6`, `shadowOffset: { width: 0, height: 2 }` (standard cards, KPI tiles)
   * `md`: `elevation: 5`, `shadowOpacity: 0.09`, `shadowRadius: 12`, `shadowOffset: { width: 0, height: 4 }` (scrolled header, toast banner)
   * `lg`: `elevation: 10`, `shadowOpacity: 0.14`, `shadowRadius: 20`, `shadowOffset: { width: 0, height: 8 }` (modals, bottom sheets)
2. **Exact Animation & Timer Constants:**
   * Press opacity / micro-feedback: **`120ms`–`150ms`** · Bottom sheet / modal slide: **`280ms`–`320ms`** · Skeleton shimmer pulse: **`1400ms`** (`#F4E9DC` <-> `#FAF4EC`)
   * `ActionButton` post-commit checkmark hold: **`1200ms`** · Copy-ID `"Copied!"` feedback: **`1500ms`**
   * `BrandToast` hold: **`3500ms`** (`success`/`info`/`warning`), **`4500ms`** (`error`/`offline`)
   * Queue search debounce: **`180ms`** (+ `AbortController`) · Double-back exit window: **`2000ms`** · `AppState` foreground check cooldown: **`60000ms`**
   * Slow network bar: **`4000ms`** · Splash timeout recovery: **`10000ms`** · Honour `AccessibilityInfo.isReduceMotionEnabled()` instantly.
3. **Native Form Field Micro-Props (`TextInput`):**
   * Mandatory `autoComplete` / `textContentType` (`name`, `email`, `tel`, `password`, `newPassword`, `oneTimeCode`).
   * `keyboardType`: `'email-address'`, `'phone-pad'`, `'number-pad'` (6-digit OTP).
   * `autoCapitalize="none"` + `autoCorrect={false}` on email, password, OTP, and Grievance ID inputs.
   * Trim whitespace on submit for emails, names, titles, Grievance IDs (**NEVER trim passwords!**). Auto-uppercase & strip accidental spaces on Grievance ID paste.
   * Live character counter (`tabular-nums`) on Issue Title & Detailed Description, turning `#9E5E12` warning at `90%` of limit.
   * One-tap Copy button on Grievance ID (`expo-clipboard` or RN Clipboard) switching `copy` -> `check` + `"Copied!"` for `1500ms`.
   * Password visibility toggle (`Feather` `eye`/`eye-off`): `hitSlop` to `>= 44×44dp`, preserves cursor/text without dismissing keyboard.
   * Minimum input font size **`16`**, Devanagari (`mr`/`hi`) **`lineHeight >= 1.45 × fontSize`**.
4. **Exact Shared Microcopy Dictionary (No Raw Stack Traces — Translate to `hi`/`mr`):**
   * `400 VALIDATION_ERROR`: *"Please review the highlighted fields and try again."*
   * `401 UNAUTHORIZED`: *"Your session has expired. Please sign in again to continue."*
   * `403 FORBIDDEN`: *"You do not have permission to access this record or action."* *(Never logs out!)*
   * `404 NOT_FOUND`: *"We could not find a matching record for this ID."*
   * `409 CONFLICT`: *"This record was updated by another user. Tap Reload Latest to see changes."* *(Preserves unsaved note!)*
   * `413 FILE_TOO_LARGE`: *"This file exceeds the allowed size limit."*
   * `415 UNSUPPORTED_MEDIA`: *"Unsupported file format. Upload JPG, PNG, MP4, or PDF only."*
   * `422 POLICY_CONFLICT`: *"This action conflicts with official category or workflow policy."*
   * `429 RATE_LIMIT`: *"Too many attempts. Please wait a moment and try again."*
   * `500/503 SERVICE_ERROR`: *"Something went wrong on our side. Your draft is safe — please retry."* (+ `Ref: <correlation_id>`)
   * `OFFLINE`: *"No internet connection. Check Wi-Fi or mobile data and tap Retry."*
   * `LOCKOUT`: *"Too many failed attempts. Sign-in is temporarily locked for `<mm:ss>`."*
   * `EMPTY_MY_GRIEVANCES`: *"No grievances submitted yet."* + `"File Your First Grievance →"`
   * `EMPTY_STAFF_QUEUE`: *"You are all caught up — no grievances match this queue."*
   * `NO_SEARCH_RESULTS`: *"No matching records found for your filters."* + `"Clear All Filters"`
   * `ADMIN_LOGIN_NOTE`: *"Authorised accounts only. Contact your State Admin or Developer Main Admin for access."*
5. **Subtle Mobile Edge-Case Guards:**
   * **Dirty-form discard guard:** Tapping Back or close on a dirty Intake Wizard / Action note prompts `ConfirmationModal` (*"Discard unsaved changes?"*).
   * **Concurrent `409` edit guard:** Never silently overwrite another admin's update; keep unsaved note text copyable while offering `Reload Latest`.
   * **Long Grievance ID / URL wrapping:** Safe `selectable` text + no clipping across `320dp`–`360dp` small Android phones.
   * **Clean full-screen wipe on logout / revocation:** Clear `expo-secure-store`, deregister push token, clear in-memory caches, reset `mountedTabs` to `{ 0: true }`, and cancel pending `AbortController` requests.
