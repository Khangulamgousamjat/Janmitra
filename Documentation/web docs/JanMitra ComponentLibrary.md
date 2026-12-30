# JANMITRA AI — 09 · Component Library (v1.0 + v2 PRD Sync)

> **AI-Powered Agentic Grievance Redressal System**  
> **Reusable interface inventory, component contracts, interaction states and quality standards**

- **Version:** `1.0` *(aligned with `[v2 Sync Note]` Web + React Native + `@janmitra/shared` cross-mapping)*
- **Document series:** `09_ComponentLibrary`
- **Source baseline:** `JanMitra_AI_09_ComponentLibrary_v1.0.txt` (10 pages, 100% preserved)
- **Companion documents:** PRD v8.8 baseline · TRD · Application Flow Documentation · `04_DesignSystem v1.0` · `05_Schema v1.0` · `06_ImplementationPlan v1.0` · `07_Tracker v1.0` · `08_Rules v1.0` · `JanMitra_AI_Complete_Consolidated_PRD.md` · `mobile-app/JanMitra_AI_Mobile_App_PRD.md`
- **Audience:** UI/UX designers, frontend engineers (Web & Mobile), accessibility reviewers, QA and implementation agents
- **Scope note:** The v1.0 baseline is a framework-neutral component specification. Exact colours, typography, spacing and radii must follow `04_DesignSystem` rather than being redefined here.

> **[v2 Sync Note — Target Implementation Mapping]:** Per `JanMitra_AI_Complete_Consolidated_PRD.md` and `mobile-app/JanMitra_AI_Mobile_App_PRD.md`, JanMitra AI implements a **monorepo** across:
> - **`frontend/shared` (`@janmitra/shared`)** — Zero RN/DOM runtime dependencies; shared TypeScript contracts (`types.ts`, `constants.ts`, `adapters.ts`, `validators.ts`).
> - **`frontend/web-app`** — `Next.js` App Router web portal (`lucide-react`, `createPortal`, `Recharts`).
> - **`frontend/mobile-app`** — `Expo ~51.0.28` / `React Native 0.74.5` / `React 18.2.0` / `TypeScript ~5.3.3` (`@expo/vector-icons` `Feather`, `expo-secure-store`, `expo-av`, `expo-print`, `expo-sharing`, `expo-local-authentication`, `expo-notifications`, `@react-native-community/netinfo`). **Zero Firebase/Firestore client writes.**

---

> **[v3 LOCKED AMENDMENT — 20 Dec 2026 | Supersedes Old 7-Role Split & Open Visual Theme Across All Specs]**
> - **Canonical `4`-Login Role Model (`+ 1` No-Login Guest Path):**
>   1. **`Citizen` (`citizen`)** — Public self-registration allowed (Email OTP on signup; no SMS OTP; Email/Mobile+Password or Google Sign-In; no routine login OTP). Guest submits w/ mobile+email & tracks **1 Grievance ID only** (`v8.1`).
>   2. **`District / Municipal Admin` (`district_municipal_admin`)** — **MERGES former `Officer` + `Department Head` + `City / Taluka Admin` + `District Admin`.** **NO public registration.** Fine-grained backend permission flags preserve field-worker (`officer`: personal stats, investigate, clarify, assist, **rejection recommendation only**) vs lead/admin (`head`/`local_admin`: local staff accounts, assign/reassign w/ reason, review rejections, completion verification, maps, exports) inside **one login role** scoped by `district_id` / `municipal_id` / `city_id` / `department_id`.
>   3. **`State Admin` (`state_admin`)** — Statewide oversight, analytics, escalations, and managing `District / Municipal Admin` accounts within state scope. **NO public registration.**
>   4. **`Developer Main Admin` (`developer_main_admin`)** — **MERGES former `Super Admin` + `System / Developer Admin`.** Unified platform governance (managing `State Admin` & `District / Municipal Admin` accounts, RBAC flags, masters, SLA, security, audit) **AND** technical/AI ops (FastAPI/DB/Redis/LangGraph/RAG/Whisper/storage/deployments/backups/Langfuse). **NO public registration.** Cannot silently erase official grievance history or audit logs.
>   - *All 3 admin roles share one secure **NO-signup, NO-role-dropdown, NO-demo-password** Staff/Admin login screen with **mandatory single-use Email OTP MFA on every login** (`5`-fail / `300s` lockout countdown). All **4 login roles** support in-dashboard **`"Change My Password"`** anytime.*
>   - *Legacy 7-role references (`Officer`, `Dept Head`, `Taluka/District Admin`, `Super Admin`, `Developer Admin`) retained below in historical source tables map directly into the 4 canonical roles above via backend permission flags.*
> - **Locked Visual Palette & Logo Bar (No Glassmorphism):** **Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`)** solid opaque surfaces (**zero `backdrop-filter: blur` / glass / neon shine**), **`Manrope` + `Lato` + Devanagari fallback**, sticky upper-bar horizontal logo (`205×51px → 180×45px` desktop, `114×28px` mobile; `32×32dp` mobile app header emblem).


## 1. Purpose and Component Principles

The Component Library defines reusable building blocks for the JanMitra citizen portal, guest submission journey, Officer workspace, Department Head workspace, District/Taluka and State-Level Admin workspaces, Super Admin console and Developer Admin technical workspace.

- Build shared components once and configure them by role and use case. Do not create visually different copies of the same control without a documented reason.
- Use the approved Design System for tokens. Components consume tokens; they do not hard-code independent colour, typography or spacing values.
- Keep business rules and permission checks in backend/domain services. A hidden button is not an access-control mechanism.
- Every interactive component must define loading, disabled, error, empty, success and permission-denied behaviour where relevant.
- Use real labels, keyboard support, visible focus, screen-reader names and clear validation messages.
- Do not display an AI recommendation as an official status or completed action before backend confirmation.
- Design responsive behaviour for desktop, tablet and mobile, including long Marathi/Hindi/English content.

### Component Maturity

| Label | Meaning |
| :--- | :--- |
| **Core** | Required for the first usable end-to-end product flow. |
| **Workflow** | Required for a specific operational journey or role. |
| **Advanced** | Useful when the related feature is enabled and approved. |
| **Future** | Not part of the current release unless separately approved. |

---

## 2. Component Architecture and Naming

| Layer | Responsibility | Examples |
| :--- | :--- | :--- |
| **Design tokens** | Single source for visual values. | Colour, type, spacing, radius, elevation, motion, breakpoints. |
| **Primitives** | Small accessible controls without JanMitra business rules. | Button, TextField, Select, Checkbox, Dialog, Tooltip. |
| **Composites** | Reusable combinations of primitives. | SearchField, FileUploader, FilterBar, ConfirmDialog. |
| **Domain components** | JanMitra-specific data and actions. | GrievanceStatus, PriorityBadge, SLAIndicator, AssignmentPanel. |
| **Page patterns** | Role-specific page structures. | CitizenDashboard, OfficerQueue, AdminOverview. |
| **Application shell** | Navigation, identity and global feedback. | Header, Sidebar, Breadcrumbs, NotificationRegion. |

Suggested component naming: `PascalCase` for component names; descriptive prop names; explicit variants rather than ad-hoc styling; domain components named after the concept they represent. Keep data fetching and business orchestration outside low-level primitives.

### `[v2 Sync Note]` `@janmitra/shared` Contract Layer

| File | Exact Responsibility (Shared by Web & RN) |
| :--- | :--- |
| `src/index.ts` | Barrel export: types, constants, adapters, validators. |
| `src/types.ts` | Canonical TS interfaces matching FastAPI Pydantic schemas. |
| `src/constants.ts` | `JANMITRA_API_PATHS` (all 15 `/api/v1/*` endpoints + auth/session/device routes), `OFFICIAL_GRIEVANCE_STATUSES` (8), `DEMO_PROFILE_STATES` (HackFusion `REOPENED` / `RESOLVED_PENDING_CITIZEN_CONFIRMATION`), `PRIORITY_LEVELS` (4), `OPERATIONAL_ROLES` (7), `EVIDENCE_LIMITS` (`10/3/3`), `SUPPORTED_LOCALES` (`en-IN`, `hi-IN`, `mr-IN`), `CITIZEN_EDIT_WINDOW_MINUTES = 30`. |
| `src/adapters.ts` | `normalizeGrievanceStatus`, `normalizeRole` (unknown defaults to least-privileged `citizen`, never admin), `normalizeTimestamp`, `normalizeApiError`. |
| `src/validators.ts` | Shared email, mobile, Grievance ID, password policy, file-limit checks. |

---

## 3. Global Application Shell

| Component ID | Component | Purpose and Key Behaviour | Maturity | `[v2 Sync Note]` Web (`Next.js`) & Mobile (`RN / Expo 0.74.5`) Mapping |
| :--- | :--- | :--- | :--- | :--- |
| `SHELL-01` | `PublicHeader` | Brand, language control, Login/Register and Submit Grievance entry points. Responsive menu. | Core | **Web:** Two-row sticky `Header` (`z-index: 800`, shrinks at `scrollY > 30px`, `180ms` debounced Grievance-ID/Help search, utility cluster — zero cart/wishlist icons) + optional `AnnouncementBar` (`min-height: 35px`, `--sat/--sal/--sar`). **RN:** `Welcome` screen + `LanguagePill`. |
| `SHELL-02` | `AuthenticatedHeader` | User identity, role context, profile menu and sign-out. Never expose privileged controls to unauthorised roles. | Core | **Web:** `AdminTopHeader` (drawer toggle, `Ctrl+K` pill, live Sync Pill, operational Alert Bell for Staff ONLY, profile menu). **RN:** Persistent `AppTopHeader` (emblem, active title, `Sync Active`/`Offline` NetInfo probe pill, Staff-only Notification Bell). |
| `SHELL-03` | `RoleSidebar` | Role-filtered navigation with active route, collapse state and mobile drawer mode. | Core | **Web:** `AdminShell` + `AdminSidebar` (`264px` fixed desktop rail / `280px` `max-width: 85vw` mobile drawer, active role & jurisdiction badge, strictly permitted routes; hidden on `/login`). **RN:** Persistent 5-tab bar (`mountedTabs`) for Citizen & Staff. |
| `SHELL-04` | `MobileNavigation` | Keyboard-accessible navigation drawer; closes after route selection and supports Escape. | Core | **Web:** Mobile Off-Canvas Drawer (`320px`, `max-width: 85vw`, `translateX`, `Escape` + backdrop close, `<X size={18} />`, `44px` rows w/ `<ChevronRight size={15} />`, `--sab`). **RN:** 5-tier Android `BackHandler` (`2000ms` double-back exit on root tab 0). |
| `SHELL-05` | `Breadcrumbs` | Shows page hierarchy and navigable parent routes. | Workflow | **Web:** Breadcrumb trail with `<ChevronRight size={15} />`. **RN:** Compact back arrow header (`<Feather name="arrow-left" />`). |
| `SHELL-06` | `PageHeader` | Page title, description, breadcrumbs and permitted primary action. | Core | **Web:** `Manrope` H1/H2 (`text-wrap: balance`) + primary `ActionButton`. **RN:** `ScreenContainer` header row. |
| `SHELL-07` | `GlobalNotificationRegion` | Accessible live region for success, warning and error feedback. Avoid leaking grievance details. | Core | **Web & RN:** `BrandToast` (`aria-live="polite"` / `"assertive"`, `role="status"` / `"alert"`) — see §5 `FEED-02`. |
| `SHELL-08` | `LanguageSwitcher` | Switches Marathi, Hindi and English; preserves current route and user-entered data. | Core | **Web:** `LanguageSelector` segmented pill/dropdown (`en`/`hi`/`mr`, updates `Accept-Language`). **RN:** `LanguagePill` synced with `@janmitra/shared` `SUPPORTED_LOCALES`. |
| `SHELL-09` | `SessionExpiryDialog` | Warns about expiry and provides safe re-authentication without losing unsaved work where possible. | Workflow | **Web:** `SessionExpiredDialog` (`role="alertdialog"`, `401`, preserves IndexedDB draft, validated `?redirect=`). **RN:** `AppState` `60s` foreground check → `SessionExpiredDialog` preserving safe local draft. |
| `SHELL-10` | `PermissionDenied` | Explains that the action/page is not available to the current account; does not reveal restricted data. | Core | **Web & RN:** `PermissionDeniedState` (`403` — **never logs out session!**) with `<ArrowLeft />` safe return. |

> **[v2 Sync Note — Additional Shell & Utility Components]:**  
> - **`WarmCreamFooter` (Web):** 4-column semantic public legal footer (Overview/Attribution, Citizen Quick Links, Mandatory Legal URLs `Privacy/Terms/AI Transparency/Accessibility`, Official Support Channel + `<ArrowRight size={17} />`).  
> - **`AdminCommandMenu` (Web):** `Ctrl+K` / `Cmd+K` global command palette (`createPortal`), searches role-permitted queues/Grievance IDs/Escalations/Incidents/Reports/Admin actions (zero out-of-scope leak!), `ArrowUp`/`ArrowDown`/`Enter`/`Escape`, active `<ArrowRight size={16} />`.  
> - **`ScreenContainer` & `FormScreenContainer` (RN):** `SafeAreaView` + `StatusBar` + `KeyboardAvoidingView` (iOS `'padding'`) + tablet centering (`>= 768` → `maxWidth: 900`, `paddingHorizontal: 32`); `FormScreenContainer` pins `Cancel` + primary `Submit/Save` bottom action bar (`keyboardShouldPersistTaps="handled"`).  
> - **`ScrollProgressBar` (Web):** Fixed `3px` top reading indicator (`role="progressbar"`, active only when scrollable height `> 150px`).  
> - **`BackToTop` (Web):** Fixed `44×44px` circular `<ArrowUp size={20} />` fading in above `scrollY > 350px`, positioned above `--sab` safe area; honours `prefers-reduced-motion`.  
> - **`BrandedAppLoader` / `BrandedTransitionLoader` (Web & RN):** Min hold `450ms`/`1200ms` (Web), `splash 86px` / `transition 64px` (RN), **`4000ms`** slow-network notice, **`10000ms`** timeout recovery with `Retry` CTA.  
> - **`PageTransition` (Web):** `@view-transition` `180ms`, `popstate` reset, **`7000ms` watchdog fail-safe**, instant bypass under `prefers-reduced-motion`.

---

## 4. Foundational Controls

| Component ID | Component | Contract / Behaviour | Maturity | `[v2 Sync Note]` Web & Mobile Implementation |
| :--- | :--- | :--- | :--- | :--- |
| `CTRL-01` | `Button` | Variants: primary, secondary, tertiary, destructive and link. Sizes: small, medium, large. Supports loading, disabled, icon and full-width. | Core | **Web & RN `ActionButton`:** 5 variants (`primary`, `secondary`, `outline`, `ghost`, `destructive`/`danger`); citizen `36/44/50px`, admin `32/40/48px`; **synchronous `isExecutingRef` double-click/tap lock** + `Idempotency-Key`; 4-state (`Idle` → `Loading` → server-confirmed `Success 1200ms` → `Idle`/`Error`); Option-B vector arrows (`lucide-react` / `Feather`, zero raw `→`). |
| `CTRL-02` | `IconButton` | Icon-only action requires accessible name, tooltip and adequate hit area. | Core | **Web & RN `IconButton`:** Strictly circular (`50%`) — **`sm: 32px`, `md: 38px`, `lg: 44px`** (RN touch target `>= 44×44dp`). Mandatory `aria-label` / `accessibilityLabel` TS prop. |
| `CTRL-03` | `TextField` | Label, hint, required indicator, value, validation message, character limit and autocomplete semantics. | Core | Persistent `<label>`, `18px` leading vector icon (`User`/`Mail`/`Phone`/`Lock`), `>= 16px` mobile font (no iOS zoom). |
| `CTRL-04` | `TextArea` | Multi-line input with character count, resize policy and long-text handling. | Core | `Lato` prose font, Devanagari safe line-height. |
| `CTRL-05` | `PasswordField` | Show/hide control, password-manager support and non-revealing validation messages. | Core | **Web & RN `PasswordInput`:** Inline `Eye`/`EyeOff` (Web) / `Feather` `eye`/`eye-off` (RN) toggle preserving text/focus. Used across Login, Register, Forgot Password, and **`ChangePasswordModal`**. |
| `CTRL-06` | `Select` | Single selection, search when options are long, clear behaviour and dependent-field loading. | Core | Native/accessible controlled select; preserves value during unrelated loading. |
| `CTRL-07` | `Combobox` | Searchable controlled selection with keyboard navigation and no arbitrary value acceptance for official IDs. | Workflow | Category Master & Jurisdiction official-ID lookups only. |
| `CTRL-08` | `Checkbox` | Explicit checked/unchecked state; declaration checkboxes are never preselected. | Core | `aria-required="true"` on mandatory DPDP/terms declarations. |
| `CTRL-09` | `RadioGroup` | Mutually exclusive options with group label and keyboard navigation. | Core | Keyboard arrow-key cycling. |
| `CTRL-10` | `Switch` | For reversible preferences only; never substitute for a legally meaningful declaration. | Workflow | e.g., Biometric App Lock toggle (RN `Settings`). |
| `CTRL-11` | `DatePicker` | Locale-aware date selection, keyboard entry and clear validation. | Workflow | Backend stores canonical UTC ISO timestamp. |
| `CTRL-12` | `FileInput` | Accessible browse and drop-zone alternative; validates count/type/size and reports errors. | Core | Shared validation via `@janmitra/shared` `EVIDENCE_LIMITS` (`10/3/3`). |
| `CTRL-13` | `SearchInput` | Debounced search, clear action, loading state and accessible result count. | Workflow | `180ms` debounce in Header search pill; cancel stale requests. |
| `CTRL-14` | `Pagination` | Page size, current page, total count and stable query state. | Workflow | `<ChevronLeft size={20} />` / `<ChevronRight size={20} />`, `.tabular-nums`. |
| `CTRL-15` | `Tabs` | Keyboard-accessible tab navigation with clear selected state. | Workflow | Scrollable `.admin-tabs-scroll` on `<= 768px`; `ArrowLeft`/`ArrowRight` nav. |
| `CTRL-16` | `Tooltip` | Supplementary information only; never the sole place for essential instructions. | Workflow | Hover + keyboard focus accessible. |

> **[v2 Sync Note — Auth & Password Modals (`CTRL-05` Extensions)]:**  
> - **`ChangePasswordModal` (Web & RN — BOTH Citizen Profile & ALL 6 Staff/Admin roles):** Authenticated header card + 3 masked `PasswordInput` fields (`Current Password`, `New Password`, `Confirm New Password`), `NetworkService.requireOnline()` guard, `UPDATE PASSWORD` busy `ActionButton`, Argon2id verify, immutable `PASSWORD_CHANGED` audit event, email alert, revoke other active sessions option, clears all fields on close/success.  
> - **`ForgotPasswordModal` (`createPortal` Web / RN Modal):** `KeyRound` header icon, `Escape`/backdrop close, email input, `role="alert"` banner, `45s–60s` OTP resend cooldown.  
> - **`GoogleOnboardingGate` (`CustomerProfileOnboardingForm` pattern):** Post-Google first-time missing profile gate + mandatory DPDP checkbox + `"Complete Profile & Continue"` (`ArrowRight`) + `"Sign out"` escape.  
> - **`EmailVerificationRecovery` (`verify-email` pattern):** Masked email, auto-verify callback, `"I've Verified My Email"` check button, `45s–60s` `tabular-nums` resend cooldown.  
> - **`LockoutCountdownBanner` + `EmailOTPChallenge`:** Staff login Step 1 brute-force lockout (`5` attempts → `300s` `mm:ss` `tabular-nums` countdown, disabled submit) → Step 2 mandatory 6-digit single-use Email OTP (`inputMode="numeric"`, `one-time-code`, `45s–60s` resend cooldown). Zero public staff signup, zero role dropdown.

---

## 5. Feedback, Overlays and System States

| Component ID | Component | Required States and Rules | Maturity | `[v2 Sync Note]` Web & Mobile Implementation + 9-State Map |
| :--- | :--- | :--- | :--- | :--- |
| `FEED-01` | `InlineAlert` | Info, success, warning and error; concise text and optional recovery action. | Core | `role="alert"` for errors; human-readable copy. |
| `FEED-02` | `Toast` | Transient confirmation for low-risk actions; errors requiring action remain visible in page context. | Core | **`BrandToast`:** Web bottom-right (`--sab/--sar`), `4000ms` info/success/warning, `6000ms` error, pause on hover/focus, optional CTA. RN 5 types (`success`, `error`, `warning`, `offline`, `info`), `Feather` icons, `4500ms` hold on error/offline, `getFriendlyErrorMessage()`. |
| `FEED-03` | `FieldError` | Connected to input and announced to assistive technology. | Core | **9-State #4:** `aria-describedby` + `aria-invalid="true"`, micro icon + text below field. |
| `FEED-04` | `Skeleton` | Matches expected content shape; not used as a substitute for an error state. | Core | **`SkeletonLoader` (7 zero-CLS variants):** `kpiCard`, `tableRow`, `orderRow` (Grievance Card Row), `banner`, `categoryCircle`, `text`, `rect`. RN: `SkeletonCard` & `LoadingSkeleton`. |
| `FEED-05` | `Spinner` | Used for short operations; long operations show explanatory progress/pending state. | Core | `16px` inline SVG / `ActivityIndicator`; pair long jobs with `SlowNetworkNotice` (**9-State #7**). |
| `FEED-06` | `EmptyState` | Explains why there is no data and offers an authorised next action. | Core | **9-State #1 (`EmptyState`)** + **9-State #2 (`NoResultsState`**, distinct with 1-click `"Clear All Filters"` preserving search context). |
| `FEED-07` | `ErrorState` | Human-readable issue, retry when safe, support/reference ID where appropriate. | Core | **9-State #3 (`ErrorState`):** Localized (`en`/`hi`/`mr`), displays **`correlation_id`**, `Retry` CTA, zero stack traces/SQL. |
| `FEED-08` | `OfflineBanner` | Indicates connectivity loss and whether current changes are safely saved. | Workflow | **9-State #6 (`OfflineBanner`):** Web verified reachability probe + IndexedDB draft safety note + `"↻ Reconnect"`. RN `@react-native-community/netinfo` `NetworkService` + `"Retry"` probe + `"Back Online"` toast. |
| `FEED-09` | `Dialog` | Focus trap, labelled title, Escape handling where safe, and focus restoration. | Core | **`Modal` (`createPortal` to `document.body`, `z-index: 1300`):** Body scroll lock, pinned Header/Footer + scrollable body (`min-height: 0; overflow-y: auto`), **bottom-sheet at `<= 640px` (`--sab`)**. **CRITICAL:** Focus capture/restore `useEffect` MUST depend **ONLY on `[isOpen]`** (never unstable `onClose` callbacks!). |
| `FEED-10` | `ConfirmDialog` | Used for destructive or consequential actions; states exact effect and asks for confirmation. | Core | **`ConfirmationModal`:** Same `createPortal` / `[isOpen]`-only focus contract on Web; native `ConfirmationModal` on RN. |
| `FEED-11` | `Drawer` | Side panel for contextual detail; responsive full-screen mode on narrow devices. | Workflow | Slide-in drawer (`Escape`/backdrop close) for Agent Observability trace inspection, evidence metadata, mobile navigation. |
| `FEED-12` | `ProgressIndicator` | Shows multi-step form progress without implying that a backend operation has completed. | Core | **Guided Review Stepper** (`5` steps) + `ScrollProgressBar` (`3px`). |

> **[v2 Sync Note — Complete 9-State Defensive UX Summary]:**  
> `1. EmptyState` · `2. NoResultsState` · `3. ErrorState` · `4. FieldError` · `5. FormErrorSummary` *(top-of-form `role="alert"` with clickable scroll-and-focus-jump buttons)* · `6. OfflineBanner` · `7. SlowNetworkNotice` *(advisory bar during Whisper/LangGraph/scan/export: "Still processing — do not refresh or re-submit")* · `8. PermissionDeniedState` (`403`, keeps session) · `9. SessionExpiredDialog` (`401`, preserves safe draft).

> **[v2 Sync Note — Progressive Media & Help/Notification Modals]:**  
> - **`OptimizedImage`:** Aspect-ratio-locked wrapper + `.jm-skeleton` shimmer → `250ms` opacity cross-fade (`cubic-bezier(0.16, 1, 0.3, 1)`) on `onLoad` → safe fallback icon on `onError`.  
> - **`SwipeCarousel` / `useSwipeGesture`:** Used for evidence viewer (`<= 10` photos / `<= 3` videos). **`8px` movement discrimination** (`|deltaX| >= |deltaY|` locks horizontal, else yields to native vertical scroll), `±60px` drag clamp, advance on `|deltaX| >= 35px` (`800ms`) or fast flick (`< 300ms` & `> 20px`), `42×42px` `<ChevronLeft />`/`<ChevronRight />`, `8px → 22px` active pill dots, `ArrowLeft`/`ArrowRight` keyboard nav.  
> - **`NotificationCenterModal` (Staff Operational ONLY):** Category-filtered unread alerts (assignments, SLA escalations, HITL reviews, clarification replies) with deep-link routing (`expo-notifications` on RN). Never a routine citizen inbox.  
> - **`JanMitraManualModal` & `JanMitraTutorialModal` (Web/RN Parity):** Adapted from JanMitra UX `AdminMobileManualModal` (searchable quick reference) and `AdminMobileTutorialModal` (single-time first-launch walkthrough persisted as non-sensitive flag in `AsyncStorage`/`localStorage`).

---

## 6. Citizen and Guest Components

| Component ID | Component | Purpose and Behaviour | Maturity | `[v2 Sync Note]` Web & Mobile Implementation |
| :--- | :--- | :--- | :--- | :--- |
| `CIT-01` | `GrievanceFormShell` | Step-based form shell shared by guest and registered citizen journeys. | Core | **5-Step Guided Stepper:** `1. Issue & Voice/Text` → `2. Location & Evidence` → `3. AI Review & Clarifications` → `4. Declaration & Submit` → `5. Official Receipt`. RN uses `FormScreenContainer`. |
| `CIT-02` | `JurisdictionSelector` | State, District, Taluka, Village/City and applicable Ward; dependent loading and official IDs. | Core | Uses `@janmitra/shared` official IDs; never clears sibling fields during load. |
| `CIT-03` | `IssueLocationForm` | Full issue address/landmark and optional GPS; distinguishes issue location from device location. | Core | On-demand OS Location permission (RN). |
| `CIT-04` | `MapLocationPicker` | Optional map-based issue location with manual fallback and location review. | Workflow | Always provides manual text fallback. |
| `CIT-05` | `IssueDescriptionFields` | Title and detailed description with length guidance and multilingual input. | Core | Preserves original language/text (`mr`/`hi`/`en`). |
| `CIT-06` | `CategoryPicker` | Citizen category selection using approved Category Master values only. | Core | Validated server-side against Category Master. |
| `CIT-07` | `AICategorySuggestion` | Shows suggested category, confidence/uncertainty and reason; citizen can accept or choose another valid category. | Core | Clearly labelled `"AI Recommended Category"`. |
| `CIT-08` | `VoiceComplaintInput` | Records or selects audio, shows recording state and submits for transcription; permissions and failure states required. | Workflow | **`VoiceRecorder` (Web) / `VoiceRecorderNative` (RN `expo-av`):** `mr-IN`/`hi-IN`/`en-IN`, pulsing mic ring + live audio bar + `tabular-nums` timer, `Space`/`Enter` keyboard toggle, live interim caption + Whisper STT upload, mandatory manual-typing fallback on mic denial. |
| `CIT-09` | `TranscriptReview` | Displays original/transcribed text and permits citizen correction before submission. | Workflow | Preserves audio player beside editable transcript box. |
| `CIT-10` | `EvidenceUploader` | Enforces 10 images, 3 videos and 3 PDFs; accepted formats JPG/JPEG, PNG, MP4 and PDF. **Enabled for BOTH Logged-In Citizens and Guests (No Login) with zero login/OTP blockage (`APR-047`).** | Core | **`VisionUploader` (Web) / `EvidencePickerNative` (RN `expo-image-picker` + `expo-document-picker`):** Drag-over highlight, live `10/3/3` validation via `@janmitra/shared`, per-file progress & malware scan status pills (`Uploading` → `Scanning for Malware` → `Verified Clean` \| `Rejected / Quarantined`). |
| `CIT-11` | `EvidencePreviewGrid` | Preview, remove before submission, file type and upload/scan state; no public exposure. | Core | Uses `OptimizedImage` thumbnails + `SwipeCarousel` preview. |
| `CIT-12` | `AIPrecheckPanel` | Presents missing details, possible duplicate, category/department suggestions and uncertainty as advisory findings. | Core | **[v2 Sync Note — `v6.0` Override]:** Shows editable AI summary, category suggestion & follow-up Q&A. **MUST NOT display duplicate warnings or ask citizen *"Is your complaint a duplicate?"*** — duplicate routing is **Officer-only** post-submission! Never displays mock Grievance ID or simulated SLA timer pre-submit. |
| `CIT-13` | `FollowUpQuestionCard` | Displays targeted AI-generated questions; citizen answers remain citizen-provided data. | Workflow | Optional quick-answer suggestion chips for missing/ambiguous details. |
| `CIT-14` | `GrievanceReviewSummary` | Final review of citizen-entered data and AI suggestions before submit. | Core | Editable AI summary retaining diff/version history on backend. |
| `CIT-15` | `DeclarationPanel` | Three required declarations, unchecked by default; stores versioned acceptance on backend. | Core | Unticked by default; `aria-required="true"`. |
| `CIT-16` | `SubmissionResult` | Shows Grievance ID and confirmation only after backend commit; copy/print/download receipt controls as permitted. | Core | Web `@media print` receipt; RN `expo-print` + `expo-sharing` PDF receipt. |
| `CIT-17` | `PublicTrackingLookup` | Looks up public-safe status by Grievance ID only; no mobile-number lookup and no private actions. | Core | Strictly **1 Grievance ID** lookup (`v8.1`). |
| `CIT-18` | `CitizenGrievanceCard` | Shows ID, title, current status, department and safe dates; no officer identity. | Core | `.tabular-nums` on ID & date; hidden officer identity (`v8.1`). |
| `CIT-19` | `GrievanceTimeline` | Shows backend-confirmed citizen-safe events and timestamps; hides internal notes. | Core | `break-inside: avoid` for print. |
| `CIT-20` | `CitizenEditWindowNotice` | Shows remaining 30-minute edit/withdraw eligibility based on server time; guest has no edit/withdraw controls. | Core | Uses `@janmitra/shared` `CITIZEN_EDIT_WINDOW_MINUTES = 30`, `.tabular-nums` countdown. |
| `CIT-21` | `ClarificationResponse` | Authenticated response for citizens; guest secure-link response for the relevant clarification only. | Workflow | **Scoped Clarification Thread (`ChatInterface` pattern):** `aria-live="polite"`, clear speaker badges (`Citizen`, `Assigned Department Officer`, `AI Assistant (Draft Review Only)`), strictly scoped 1:1 thread — **NEVER unrestricted free-chat!** |
| `CIT-22` | `CitizenExportPanel` | PDF export for logged-in citizen's authorised grievance records; guest receipt is immediate-only. | Workflow | Single or combined multi-select PDF (`expo-print` / `expo-sharing` on RN). |
| `CIT-23` | `LeadershipBanner` | Configurable official portrait strip on Public Main Page (`CIT-01`) for **PM of India (`Shri Narendra Modi`)** and **CM of Maharashtra (`Shri Devendra Fadnavis`)** (`APR-048`). | Core | Balanced 2-card grid (`object-cover object-top`, solid `#FFFFFF` + `#E5D4C1` border); authorised public-domain govt. portraits only (`assets/brand/leader-pm-india.jpg`, `leader-cm-maharashtra.jpg`; placeholder in preview/demo mode). |
| `CIT-24` | `PortalEntryHub` | Clear entry option cards directly below Leadership Banner: **Citizen Login / Register**, **Submit Without Login (Guest — Media Evidence Enabled)**, **Track by Grievance ID**, plus subtle **Staff / Admin Login** link (`APR-048`). | Core | Never hides Guest path behind signup; explicitly badges `10 Images · 3 Videos · 3 PDFs — No Login Blockage` on Guest card. |
| `CIT-25` | `MonumentHeroBanner` | IGOD-inspired full-width **Red Fort (Lal Qila)** hero banner (`assets/brand/red-fort-banner.jpg`) with centered solid `#FFFFFF` pill search/intake bar (`2px solid #6E1F2E`, **no blur**) (`APR-048`). | Core | Warm cream gradient readability wash; mic/text quick complaint OR Grievance ID tracking; pairs with `OfficialEmblemHeader` (`GoI` + `MH` seals, pill-outlined nav) & `AccessibilityStrip` (`Skip`, `A-/A/A+`, contrast, `en/hi/mr`). |
| `CIT-26` | `InFocusPortalGrid` | IGOD-inspired 2-column section below Entry Hub: How It Works + Departments directory (left) and `IN FOCUS` sidebar card (right) (`APR-048`). | Core | Solid opaque cards; responsive 1-col stack on mobile. |
| `CIT-27` | `AshokaChakraBackdrop` | Faint thin-line **24-spoke Ashoka Chakra wheel** watermark rendered behind the `#FCF8F3` cream canvas on Web & Mobile (`APR-049`). | Core | `pointer-events: none`, `aria-hidden="true"`, subtle low opacity; **background motif only** (locked Maroon/Cream palette unchanged). |
| `CIT-28` | `UpdatesTickerBar` | MahaDBT-style horizontal scrolling updates strip directly below header & above hero/banners (`APR-050`). | Core | Fixed left badge (`Latest Updates` / `ताज़ा अपडेट` / `ताज्या घडामोडी`), Pause/Play toggle, hover/focus pause, `prefers-reduced-motion` static fallback; reads live `portal_announcements`. |
| `ADM-09` | `AnnouncementsManagerPanel` | Self-service CRUD panel for creating, editing, scheduling, reordering, toggling & deleting ticker updates and portal notices (`APR-050`). | Core | **Strictly gated to `state_admin` & `developer_main_admin`** (`403` for all others); `en`/`hi`/`mr` fields, safe link validator, audit log on every save/delete. |
| `CIT-29` | `ThemeSwatchPicker` | **4 big color-only circular theme swatches** — **NO visible text names** (`APR-051`). | Core | Order: `#14475A` (default), `#6E1F2E`, `#1A1A1A`, `#14233F`. Size `28px` web / `32dp` mobile (`44dp` tap area); active outer `2.5px` ring + `2px` white gap; `aria-label` only; persists `janmitra_theme_v1`. |
| `CIT-30` | `LanguageShutterDropdown` | Single compact button (`[🌐 EN ▾]`) that clicks open like a smooth shutter/dropdown for `English`, `हिंदी`, `मराठी` (`APR-051`). | Core | Closes on selection, outside click, or `Escape`; replaces 3 inline language pills; preserves unsaved form drafts. |

---

## 7. Officer and Department Workflow Components

| Component ID | Component | Purpose and Behaviour | Maturity | `[v2 Sync Note]` Additional Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `OFF-01` | `GrievanceQueue` | Filterable assigned/visible queue with server-enforced access and pagination. | Core | Desktop table auto-reflows to structured mobile triage cards at `<= 768px`. |
| `OFF-02` | `GrievanceDetailHeader` | Grievance ID, official status, priority, due date and permitted actions. | Core | `.tabular-nums` on ID/SLA timers. |
| `OFF-03` | `PriorityBadge` | Displays Low, Medium, High or Critical; distinguishes AI recommendation from official priority. | Core | Icon + text always (never colour alone). |
| `OFF-04` | `SLAIndicator` | Shows official due date, time remaining or breach; predicted risk is visually distinct and labelled. | Core | Separate official SLA vs AI delay forecast. |
| `OFF-05` | `AIAnalysisPanel` | Shows summary, category, confidence, duplicate candidates and evidence references as recommendations. | Core | Embeds expandable **AI Evidence Advisory Panel** (`"AI Observation (Advisory Only)"`). |
| `OFF-06` | `HumanReviewPanel` | Approve, reject or return for clarification only when role and review policy permit; reason required. | Workflow | **Officers:** *Rejection recommendation ONLY* (`v8.3` — backend blocks direct reject!). |
| `OFF-07` | `AssignmentPanel` | Shows current responsible Officer and eligible reassignment options for authorised users. | Core | Broad Officer view audited per `v7.7`. |
| `OFF-08` | `ReassignmentDialog` | Requires eligible target, reason and confirmation; shows that SLA/history remain unchanged. | Core | Uses `ConfirmationModal` (`createPortal`, `[isOpen]`-only focus). |
| `OFF-09` | `ClarificationComposer` | Officer initiates a formal question; not a general chat composer. | Workflow | Renders inside **Scoped Clarification Thread**; non-response never auto-rejects/closes (`v6.2`). |
| `OFF-10` | `InternalNoteEditor` | Staff-only notes with clear private label and strict access control. | Workflow | Hidden from citizens & public tracking. |
| `OFF-11` | `ResolutionEvidencePanel` | Records work-completion evidence and any locally required verification step. | Workflow | Supports before/after completion photos + ground-level location summary. |
| `OFF-12` | `StatusTransitionControl` | Only displays transitions allowed by backend policy; final result shown after confirmation. | Core | Powered by `ActionButton` + `Idempotency-Key`. |
| `OFF-13` | `AuditHistoryPanel` | Chronological actions with actor, time, reason and changed values according to permission. | Workflow | `.tabular-nums` timestamps. |
| `OFF-14` | `IncidentLinkPanel` | Shows possible duplicate candidates; authorised Officer links/unlinks after review. | Workflow | Links via `related_grievances` **without deleting either Grievance ID**. |
| `OFF-15` | `DepartmentTransferPanel` | Shows primary/supporting department recommendation and authorised transfer action. | Workflow | Mandatory reason + audit event. |
| `OFF-16` | `WorkloadSummary` | Displays queue counts and workload distribution within permitted scope. | Workflow | **Officer:** strictly personal-only metrics (`v8.3`) — no department totals or peer stats! |

---

## 8. Admin and Technical Administration Components

| Component ID | Component | Purpose and Behaviour | Maturity | `[v2 Sync Note]` Additional Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `ADM-01` | `AdminOverviewCards` | Operational counts, backlog and SLA indicators; values derived from authorised backend queries. | Core | `.admin-kpi-grid`: `2` cols mobile → `3` cols tablet → `4` cols desktop, `min-height: 136px`, `.tabular-nums`. |
| `ADM-02` | `StaffDirectoryTable` | Search/filter staff accounts within the administrator's permitted scope. | Workflow | Table→card reflow `<= 768px`. |
| `ADM-03` | `StaffAccountForm` | Create or update permitted staff accounts with role and jurisdiction validation. | Workflow | Zero public staff self-registration. |
| `ADM-04` | `RolePermissionMatrix` | Displays permissions and scope; privileged changes require confirmation and audit. | Workflow | `ConfirmationModal` + audit log. |
| `ADM-05` | `JurisdictionScopeEditor` | Assigns approved state/district/taluka scope; cannot create unsupported jurisdiction mappings. | Workflow | Validated server-side. |
| `ADM-06` | `AccountStatusControl` | Block/deactivate/reactivate actions according to role authority; reason and audit required. | Workflow | Immediately invalidates revoked sessions. |
| `ADM-07` | `AdminAccountConsole` | Super Admin-only management of administrative accounts and role assignments. | Workflow | Developer Admin cannot create/delete Admin accounts (`v7.8`). |
| `ADM-08` | `SystemHealthPanel` | Developer Admin technical view of service health, queues, errors and integrations; no grievance decision controls. | Workflow | Live API/DB/LangGraph/Whisper/Vector/Storage/Email status. |
| `ADM-09` | `AgentRunMonitor` | Shows agent/workflow run state, latency, errors and trace references without exposing unnecessary citizen data. | Workflow | **`[v2 Sync Note]` Agent Observability View:** 8-node LangGraph pipeline (`current`/`completed`/`blocked`/`failed`), expandable event drawer (input/output summary, duration, confidence, refs, rule IDs, tool calls), RAG Retrieval panel, Policy Gate panel (`allow`/`block`/`human_review` + exact rule reason), **shows `"Observability not configured"` when Langfuse/LangSmith unset** (never invent URL!). |
| `ADM-10` | `ConfigurationHistory` | Versioned configuration changes, approver, effective time and rollback reference. | Advanced | Read-only immutable history. |
| `ADM-11` | `AuditSearch` | Authorised audit search/filter/export with restricted access and logging. | Workflow | Server-enforced scope + audit export event. |
| `ADM-12` | `SessionManagement` | Lists permitted active sessions and supports individual revocation. | Workflow | **Multi-Device Active Sessions (`v7.7 §7`):** Shows device label, last active, `current` badge, individual revoke & `"Sign out other devices"` (Web + RN `Operations -> Active Sessions`). |

---

## 9. Analytics, Maps and Reporting Components

| Component ID | Component | Purpose and Behaviour | Maturity | `[v2 Sync Note]` Additional Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `REP-01` | `MetricCard` | Label, value, time period, source/refresh timestamp and optional trend context. | Core | `min-height: 136px`, `.tabular-nums`. |
| `REP-02` | `DateRangeFilter` | Locale-aware date range; server validates permitted range and timezone. | Core | Preserved across detail drill-down/back. |
| `REP-03` | `ReportFilterBar` | Department, jurisdiction, category, status, priority and other approved dimensions. | Workflow | Visible removable filter chips + count. |
| `REP-04` | `ChartContainer` | Accessible title, summary/table alternative and loading/error/empty states. | Workflow | **`AnalyticsCharts` (`Recharts` / SVG):** Mandatory **Measured Official Fact vs AI Advisory Forecast** legend + **`sr-only` data summary / tabular toggle**. |
| `REP-05` | `DataTable` | Sortable/filterable table with stable row identity and accessible headers. | Core | Automatic card reflow `<= 768px`. |
| `REP-06` | `ExportMenu` | PDF/Excel export only for authorised rows/columns; export action audited. | Workflow | RN uses `expo-print` / `expo-sharing` (`xlsx` optional for authorised staff). |
| `REP-07` | `LocationIssueMap` | Aggregated unresolved issue markers at permitted geographic granularity; no citizen identity/private address. | Workflow | Always includes non-map list/table alternative. |
| `REP-08` | `MapLegend` | Explains categories, status and aggregation level. | Workflow | Text + icon/shape (not colour alone). |
| `REP-09` | `AIInsightCard` | Separates recorded metric from AI interpretation, forecast, confidence and source period. | Advanced | Clearly marked advisory/prediction. |
| `REP-10` | `OfficerPerformanceTable` | Role-scoped workload and SLA performance; avoid misleading comparisons without context. | Workflow | Dept Head / Admin only (Officers see personal stats only). |

---

## 10. Shared Domain Display Components

| Component ID | Component | Rules |
| :--- | :--- | :--- |
| `DOM-01` | `GrievanceId` | Copyable reference; never treated as authentication. *(v2: `.tabular-nums`.)* |
| `DOM-02` | `StatusBadge` | Maps only the eight approved official statuses; unknown status is handled safely. *(v2: `normalizeGrievanceStatus` in `@janmitra/shared`; Demo Profile tags gated behind feature flag.)* |
| `DOM-03` | `PriorityBadge` | Distinguishes official priority from AI-proposed priority. |
| `DOM-04` | `DepartmentLabel` | Shows department name to citizens; does not expose Officer name/contact. |
| `DOM-05` | `PrivacyRedactedValue` | Displays masked/omitted data when caller lacks permission; avoid leaking value in tooltips or DOM. |
| `DOM-06` | `ConfidenceIndicator` | Shows calibrated confidence or explicit uncertainty; do not imply probability if not calibrated. |
| `DOM-07` | `SourceReferenceList` | Links AI recommendations to permitted source records or policy references. |
| `DOM-08` | `Timestamp` | Uses server timestamp and clear locale/timezone presentation. *(v2: `normalizeTimestamp` + `.tabular-nums`.)* |
| `DOM-09` | `FileSecurityState` | Pending scan, safe, rejected or unavailable; do not offer unsafe download. |
| `DOM-10` | `AuditActor` | Displays actor identity only to roles permitted to view it. |

---

## 11. Component Interaction Contracts

### Standard Inputs
- Controlled components receive a value and an `onChange` callback; the parent owns persisted form state.
- Expose label, hint, required, disabled, read-only, invalid and error-message properties consistently.
- Do not clear a field because an unrelated dependent request is still loading.
- Preserve user input across recoverable network failures and route transitions where safe.

### Standard Asynchronous Actions
- Use explicit idle, loading, success, error and retry states.
- Disable duplicate submission while a request is in flight (`isExecutingRef` synchronous guard), but also enforce idempotency on the backend (`Idempotency-Key`).
- Only show success after receiving a confirmed backend result (`2xx`).
- Use cancellation or stale-response protection for search and dependent dropdown requests.
- Display a safe reference ID (`correlation_id`) for support when a server operation fails.

### Destructive and Consequential Actions
- Explain what will change before asking for confirmation.
- Require a reason for actions where `08_Rules` requires one.
- Never rely on a client-side role flag to authorise the action.
- After the backend confirms the action, refresh affected data and show the recorded outcome.

---

## 12. Component State Matrix

| Component Family | Minimum States |
| :--- | :--- |
| **Buttons and form fields** | Default, hover, focus, active, disabled, loading, invalid. |
| **Selects and autocomplete** | Empty, loading, options, no results, invalid, unavailable, selected. |
| **File uploader** | Empty, selecting, uploading, scan pending, accepted, rejected, failed, limit reached. |
| **AI panels** | Waiting, analysing, result, uncertain, needs human review, failed, timed out. |
| **Tables and queues** | Loading, populated, empty, filtered-empty, error, stale, permission denied. |
| **Dialogs and drawers** | Closed, open, submitting, success, failure; focus entry and restoration (`[isOpen]`-only hook!). |
| **Timeline and status** | No events, events available, loading, error; no speculative future completion state. |
| **Maps and charts** | Loading, populated, no data, partial data, error, unavailable, accessible alternative. |

---

## 13. Accessibility and Multilingual Requirements

- Target **WCAG 2.2 AA** as the design and testing baseline, subject to formal accessibility review.
- All functions must be operable by keyboard; focus order must follow the visual and logical order.
- Use semantic headings, landmarks, labels, table headers and button names.
- Do not communicate status, priority, errors or chart meaning by colour alone.
- Provide text alternatives or data tables for charts and maps.
- Support zoom/reflow and touch targets suitable for mobile use (`>= 44px` Web / `>= 44×44dp` RN).
- Use Unicode-safe fonts (`Manrope` + `Lato` + `Noto Sans Devanagari`) and test Marathi Devanagari, Hindi Devanagari and English across forms, tables, PDFs and notifications.
- Keep translated labels and validation messages in locale files; do not concatenate sentence fragments.
- Announce asynchronous result changes and field errors without repeatedly interrupting screen readers.

---

## 14. Performance and Responsive Behaviour

- Use pagination or virtualisation for large grievance queues and audit tables.
- Lazy-load non-critical charts, maps and large media previews.
- Compress and resize image previews client-side where safe; retain original evidence securely when required.
- Use skeletons (`SkeletonLoader` 7 variants) for expected loading content and meaningful progress (`SlowNetworkNotice`) for long AI operations.
- Prevent layout shifts by reserving space for media (`OptimizedImage`), charts and asynchronous sections.
- Debounce search (`180ms`) and cancel stale requests; do not debounce final submit actions.
- Use responsive tables or card alternatives on small screens (`<= 768px`) without hiding critical status or action information.
- Keep animation purposeful, brief and respectful of reduced-motion preferences.

---

## 15. Security and Privacy Requirements for Components

- Render only fields returned by authorised backend endpoints; do not fetch broad records and hide sensitive fields in the browser.
- Do not put secrets, private storage credentials or privileged tokens in frontend code (RN loads ONLY public `EXPO_PUBLIC_*` vars).
- **Token storage (`[v2 Sync Note]`):** Zero `localStorage`/`sessionStorage` auth tokens on Web (`HttpOnly` cookies); RN stores tokens **exclusively in `expo-secure-store`** (never plaintext `AsyncStorage`).
- Escape untrusted complaint text and file metadata; do not render raw HTML from citizen input or AI output.
- Treat AI-generated text as untrusted display content and validate links before making them clickable.
- Validate `?redirect=` query parameters strictly as internal `/` relative paths (block `//`, `http:`, `https:`, `javascript:`).
- Use secure, time-limited access for private evidence previews and downloads.
- Do not place sensitive grievance text, phone numbers or private addresses in toast messages, URLs or analytics events.
- Protect against duplicate actions, stale forms and cross-account data leakage.

---

## 16. Suggested Component Acceptance Tests

| Test ID | Scenario | Expected Result |
| :--- | :--- | :--- |
| `CMP-T01` | Keyboard-only navigation through a citizen form. | All controls reachable; focus visible; logical order; no keyboard trap. |
| `CMP-T02` | Submit declaration without checking required boxes. | Submission blocked with clear, associated errors (`FieldError` + `FormErrorSummary`). |
| `CMP-T03` | Upload more than 10 images or 3 videos/PDFs. | Additional file rejected; existing selected files remain unchanged. |
| `CMP-T04` | Guest opens tracking using a valid Grievance ID. | Only public-safe status and timeline fields are returned. |
| `CMP-T05` | Guest attempts to edit or withdraw. | No edit/withdraw action is available; backend rejects unauthorised request. |
| `CMP-T06` | AI suggests a category with low confidence. | Uncertainty shown; human-review route used where required. |
| `CMP-T07` | AI panel suggests a status change. | No official status changes until authorised backend action. |
| `CMP-T08` | Officer without reassignment permission opens assignment panel. | Action is absent or disabled and backend denies direct API attempt. |
| `CMP-T09` | Citizen opens grievance timeline. | No officer identity, internal note or other citizen data appears. |
| `CMP-T10` | Map is viewed by a public user. | No precise private address, identity or restricted evidence is exposed. |
| `CMP-T11` | Backend request fails during submission. | No success receipt appears; safe retry path preserves form data. |
| `CMP-T12` | Screen reader navigates chart/report. | Chart purpose and data alternative (`sr-only` / table toggle) are available. |
| `CMP-T13` | Switch interface language while a form has data. | Entered values remain intact; labels and errors change locale. |
| `CMP-T14` | Long Marathi/Hindi text is displayed in a table/card. | Text wraps without clipping or breaking critical controls. |
| `CMP-T15` *(v2)* | Rapid double-click/double-tap on `ActionButton` submit. | `isExecutingRef` blocks second client call; backend `Idempotency-Key` guarantees single record. |
| `CMP-T16` *(v2)* | Typing inside `ConfirmationModal` / `ChangePasswordModal` triggers parent re-render. | Focus does NOT jump or close (`[isOpen]`-only `useEffect` dependency). |
| `CMP-T17` *(v2)* | `Change My Password` attempted offline on Web or RN. | `NetworkService.requireOnline()` blocks submit with clear offline notice; fields cleared on close/success. |
| `CMP-T18` *(v2)* | Staff opens `Ctrl+K` `AdminCommandMenu` as Officer. | Only permitted routes appear; zero Super Admin/RBAC actions leak. |

---

## 17. Build Order and Ownership

| Build Group | Recommended Order | Primary Owner |
| :--- | :--- | :--- |
| **Shared contracts (`[v2]`)** | `@janmitra/shared` types, constants, adapters, validators (`tsc --noEmit`). | Frontend + backend |
| **Foundations** | Tokens, typography (`Manrope`/`Lato`/Devanagari), primitives, focus styles, form validation and feedback (9-state suite). | Design system + frontend |
| **Application shell** | Headers, navigation (`AdminSidebar`, `Ctrl+K`, RN 5-tab + `BackHandler`), page layout, language switcher and session states. | Frontend |
| **Citizen components** | Jurisdiction, issue form, voice (`VoiceRecorder`), evidence (`VisionUploader`), AI review, declaration, receipt and tracking. | Frontend + product |
| **Officer components** | Queue, detail, AI panel, review, assignment, SLA, timeline, scoped clarifications and audit. | Frontend + backend |
| **Admin components** | Staff directory, role/scope, account controls, active sessions, `ChangePasswordModal`, system health and Agent Observability View. | Frontend + backend/security |
| **Reporting components** | Metrics, filters, tables, charts (`AnalyticsCharts`), exports and maps. | Frontend + data/backend |
| **Quality** | Accessibility, multilingual, responsive (`320px+`, `<= 768px`, tablet), print, security and component regression tests. | QA + all owners |

---

## 18. Definition of Done

- [ ] Component follows `04_DesignSystem` tokens and documented variants.
- [ ] Props, events, validation and backend dependencies are documented.
- [ ] Loading, empty, error, disabled and permission-denied states are implemented where relevant.
- [ ] Keyboard, screen-reader, responsive and multilingual checks pass.
- [ ] Unit/component tests cover normal, edge and failure states.
- [ ] Domain actions are enforced by backend rules and covered by API/integration tests.
- [ ] Story/demo page shows examples without using fabricated live grievance records.
- [ ] Component is reviewed and accepted before being treated as shared production-ready UI.
- [ ] `[v2 Sync Note]` Both Web (`Next.js`) and Mobile (`Expo 0.74.5`) consume `@janmitra/shared` contracts with zero duplicated enums/validators and zero raw Unicode arrows.
- [ ] `[v3 Micro-Level Sync]` Every interactive control implements: `autocomplete`/`inputMode`/`textContentType`, no-trim passwords, paste-safe auto-uppercase Grievance IDs, `CopyableIdPill` (`1500ms` `"Copied!"`), `CharCounterInput` (`90%` warning), `aria-sort` table headers (`ArrowUp`/`ArrowDown`/`ArrowUpDown`), URL-safe filter sync (no PII/tokens in URL), `beforeunload` dirty-form guard, `BroadcastChannel('jm-auth-logout')` cross-tab clear, `409 CONFLICT` reload keeping unsaved note, and solid no-glass `#6E1F2E` / `#FCF8F3` / `#F4E9DC` styling.

---
*End of `09 · Component Library` (Synced v3: Web, Mobile, Shared & Micro-Level Interaction Specs)*
