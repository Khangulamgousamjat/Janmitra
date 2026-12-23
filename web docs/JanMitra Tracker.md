# JANMITRA AI — 07 · Project Tracker (v1.0 + v2 PRD Sync)

> **AI-Powered Agentic Grievance Redressal System**  
> **Master work register, ownership, dependencies, milestones, risks, decisions and release evidence**

- **Version:** `1.0` *(aligned with `[v2 Sync Note]` tasks for `@janmitra/shared`, React Native mobile app, `Change My Password`, JanMitra UX UX, Staff MFA/Sessions, HackFusion Scenarios A/B/C & Priority 9 Agent DoD)*
- **Document series:** `07_Tracker`
- **Source baseline:** `JanMitra_AI_07_Tracker_v1.0.txt` (7 pages, 100% preserved)
- **Companion documents:** PRD v8.8 baseline · TRD · Application Flow Documentation · `04_DesignSystem v1.0` · `05_Schema v1.0` · `06_ImplementationPlan v1.0` · `09_ComponentLibrary v1.0` · `JanMitra_AI_Complete_Consolidated_PRD.md` · `mobile-app/JanMitra_AI_Mobile_App_PRD.md`
- **Audience:** Project owner, development team, AI engineers, QA and reviewers
- **Tracker status:** Initial baseline. All tasks (both v1.0 baseline and `[v2 Sync Note]` additions) are honestly marked **`Not Started`** (or **`Deferred`** for online hosting planning) because no implementation progress has been verified in this tracker. Update status only when evidence is available. Online deployment remains deferred for a later discussion.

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


## 1. Purpose and Operating Rules

This tracker is the working control document for executing JanMitra AI. It converts the Implementation Plan into manageable tasks and provides a consistent way to record ownership, progress, dependencies, blockers, decisions and acceptance evidence.

- Keep one accountable owner for every task. Add contributors separately if needed.
- Use the PRD for product requirements, TRD for architecture, Schema for data structures, App Flow for journeys and Design System for visual behaviour.
- Do not silently change approved requirements. Record proposed changes in the decision/change log and obtain approval before implementation.
- Mark a task `Accepted` only when its completion evidence has been reviewed.
- Use `Blocked` when progress depends on an unresolved decision, external service or upstream task.
- Record actual dates when work starts or finishes. Do not invent target dates.
- Online hosting, public launch and production deployment tasks remain `Deferred` until separately discussed.

### Status Definitions

| Status | Meaning | When to Use |
| :--- | :--- | :--- |
| **`Not Started`** | Work has not begun. | Default for all initial baseline tasks. |
| **`In Progress`** | Owner is actively implementing it. | Work has started and has a current next action. |
| **`Blocked`** | Cannot progress due to a dependency or issue. | Record blocker, responsible person and unblock action. |
| **`In Review`** | Implementation is ready for review or testing. | Attach PR, test run, design review or evidence. |
| **`Accepted`** | Completion criteria passed and reviewer approved. | Evidence link and reviewer are mandatory. |
| **`Deferred`** | Intentionally postponed by approved scope decision. | Record reason and revisit trigger. |

---

## 2. Project Dashboard

Update this dashboard during each team check-in. Counts should be calculated from the task register, not estimated.

| Dashboard Measure | Current Baseline (`v1.0` + `[v2 Sync Note]`) | Update Rule |
| :--- | :--- | :--- |
| **Total tasks** | **`102`** (`60` baseline + `42` `[v2 Sync Note]`) | Count unique task IDs. |
| **Not Started** | **`100`** (`58` baseline + `42` v2) | Count status = `Not Started`. |
| **In Progress** | **`0`** | Count status = `In Progress`. |
| **Blocked** | **`0`** | Count status = `Blocked`. |
| **In Review** | **`0`** | Count status = `In Review`. |
| **Accepted** | **`0`** | Count status = `Accepted` with evidence. |
| **Deferred** | **`2`** (`I-01`, `I-02` online deployment planning) | Count status = `Deferred`. |
| **Open critical/active risks** | **`14`** (`R-01..R-09` baseline + `R-10..R-14` v2) | Count risks not `Closed`. |
| **Open / deferred decisions** | **`11`** (`DEC-001..DEC-005` baseline + `DEC-006..DEC-011` v2) | Count decisions not `Approved` or `Rejected`. |

> **Baseline note:** This document is a ready-to-update tracker template. **Update (23 Dec 2026):** **Web Phase 0** (Audit & Freeze: [`JanMitra_Web_Phase0_Audit_and_Freeze.md`](JanMitra_Web_Phase0_Audit_and_Freeze.md)), **Web Phase 1** (`backend/` FastAPI skeleton, `frontend/shared/` `@janmitra/shared`, `frontend/web-app/` Next.js App Router + `apiClient.ts`), **Web Phase 2** (`61` SQLAlchemy 2.x tables, Alembic migrations `0001`/`0002` + PostgreSQL RLS SQL, idempotent CSV validator/seeder for `20`/`30`/`800` rows, `bootstrap_admin` CLI), **Web Phase 3** (locked 4-theme tokens w/ `#14475A` default, `Manrope`+`Lato`+`Noto Sans Devanagari`, `AshokaChakraBackdrop`, `ThemeSwatchPicker`, `LanguageShutterDropdown`, `UpdatesTickerBar`, `ActionButton`, `PasswordInput`, `CharCounterInput`, `CopyableIdPill`, dual-encoded badges, `ModalPortal` w/ focus trap, `ToastHost`, `ConfirmDialog`, `Conflict409Banner`, `CommandPalette`, `SiteHeader`, `FooterBar`, all 9 defensive UI states, `useDirtyFormGuard`, `logoutChannel`), **Web Phase 4** (`CIT-01` Public Main Page w/ full `en`/`hi`/`mr` copy, GoI Emblem, MH Seal, Red Fort hero, PM/CM leadership strip, Guest `10/3/3` zero-blockage hub, live FastAPI `/api/v1/public/*`, and 5 public info pages), **Web Phase 5** (committed `a9c7038` — 4-login auth, mandatory Staff Email OTP MFA, 5-fail/300s lockout, multi-device sessions, `change-password`, Google onboarding adapter, Citizen-only OTP anonymised delete + `/login`, `/register`, `/staff/login`, `/profile/security`), **Web Phase 6** (`10/3/3` magic-byte/EICAR uploads for Guests & Citizens, `VoiceNoteRecorder`, drafts w/ resume `/submit`, `/submit/guest`, `/citizen/drafts`, `Idempotency-Key` `409` guard, `fail_closed` scanner test), and **Web Phase 7** (7A public-safe `/public-status`, `/me/grievances`, 30-min edit/withdraw w/ `409` version check, SLA-safe clarification replies, feedback, demo dispute profile gate, combined report export, guest linking + 7B `/track`, `/citizen`, `/citizen/grievances`, `/citizen/grievances/[id]`, `/citizen/profile` — verified via `ruff`, `pytest` `28/28`, `tsc`, `eslint`, `vitest`, `next build`) are completed; **Phase 8+ tasks remain `Not Started`**.

---

## 3. Milestone Tracker

| ID | Milestone | Key Exit Evidence | Owner | Status | Start | Target | Actual Finish |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `M-A` | Engineering foundation | Setup guide, CI checks, local run and API conventions | TBD | Not Started | TBD | TBD | TBD |
| `M-B` | Data and identity | Migrations, import report, auth and RBAC negative tests | TBD | Not Started | TBD | TBD | TBD |
| `M-C` | Citizen vertical slice | Submission, receipt and privacy-safe tracking E2E test | TBD | Not Started | TBD | TBD | TBD |
| `M-D` | AI workflow | Agent evaluation, schema validation and human-gate tests | TBD | Not Started | TBD | TBD | TBD |
| `M-E` | Staff operations | Assignment, status, clarification, SLA and audit tests | TBD | Not Started | TBD | TBD | TBD |
| `M-F` | Reporting and maps | Metric reconciliation and privacy-safe map tests | TBD | Not Started | TBD | TBD | TBD |
| `M-G` | Quality hardening | Security, accessibility, performance and restore evidence | TBD | Not Started | TBD | TBD | TBD |
| `M-H` | Demo release | Release candidate, known-gap list and demo runbook | TBD | Not Started | TBD | TBD | TBD |
| `M-I` | Online deployment planning | Separate hosting/provider decision and approved deployment design | TBD | Deferred | TBD | TBD | TBD |

---

## 4. Task Register

Task IDs are stable references for stand-ups, issue tracking and pull requests. The owner, dates, status and evidence fields are intentionally left editable by the team. A task may be split into smaller engineering tickets while retaining its parent ID.

### 4.1 Original v1.0 Baseline Tasks (`A-01` .. `I-02` — 60 Tasks, 100% Preserved)

| Task ID | Area | Task / Deliverable | Depends on | Owner | Status | Acceptance Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `A-01` | Foundation | Create repository structure and branch rules | M-A | TBD | Not Started | Repo URL and branch policy |
| `A-02` | Foundation | Add frontend/backend local setup and run instructions | A-01 | TBD | Not Started | Verified clean setup |
| `A-03` | Foundation | Add lint, format, type-check and test commands to CI | A-01 | TBD | Not Started | Passing CI run |
| `A-04` | Foundation | Define API versioning, validation and error response conventions | A-01 | TBD | Not Started | API conventions document |
| `A-05` | Foundation | Add request IDs, structured logs and health/readiness endpoints | A-01 | TBD | Not Started | Traceable test request |
| `B-01` | Data | Implement versioned database migrations from approved schema | A-01 | TBD | Not Started | Migration test output |
| `B-02` | Data | Stage supplied category master CSV | B-01 | TBD | Not Started | Import report and row validation |
| `B-03` | Data | Stage supplied grievance history CSV | B-01 | TBD | Not Started | Import report and source IDs |
| `B-04` | Data | Stage supplied department directory CSV | B-01 | TBD | Not Started | Import report and mapping validation |
| `B-05` | Data | Validate IDs, relationships, enums and quarantined rows | B-02;B-03;B-04 | TBD | Not Started | Reconciliation report |
| `B-06` | Data | Separate synthetic demo data from live data paths | B-02;B-03;B-04 | TBD | Not Started | No-live-contact tests |
| `B-07` | Identity | Implement authentication provider adapter after approval | A-04;B-01 | TBD | Not Started | Login and recovery tests |
| `B-08` | Identity | Implement role and jurisdiction permission checks | B-01;B-07 | TBD | Not Started | Positive/negative RBAC tests |
| `C-01` | Citizen | Build citizen and guest entry screens | A-01 | TBD | Not Started | Responsive screen review |
| `C-02` | Citizen | Build registration, profile and recovery journeys | B-07 | TBD | Not Started | Identity E2E tests |
| `C-03` | Citizen | Build grievance draft and autosave | B-01;B-08 | TBD | Not Started | Draft persistence tests |
| `C-04` | Citizen | Build jurisdiction, address and issue form | B-02;B-04;C-03 | TBD | Not Started | Field validation tests |
| `C-05` | Citizen | Build category selection and AI suggestion presentation | B-02;C-04 | TBD | Not Started | Category ID validation |
| `C-06` | Citizen | Build secure evidence upload and file limits | B-01;C-03 | TBD | Not Started | Type/size/count/scan tests |
| `C-07` | Citizen | Build AI review and citizen correction screen | D-01;C-04;C-05;C-06 | TBD | Not Started | Review journey test |
| `C-08` | Citizen | Build declaration and final submit transaction | C-03;C-04;C-05;C-06;C-07 | TBD | Not Started | Idempotent submission test |
| `C-09` | Citizen | Build receipt, confirmation email and public tracking | C-08 | TBD | Not Started | Guest and citizen privacy tests |
| `C-10` | Citizen | Build citizen dashboard and status timeline | B-08;C-08 | TBD | Not Started | Own-record access tests |
| `D-01` | AI | Create model-provider adapter and structured output contracts | A-04 | TBD | Not Started | Schema validation tests |
| `D-02` | AI | Build language detection and transcription workflow | D-01 | TBD | Not Started | Marathi/Hindi/English evaluation |
| `D-03` | AI | Build category and policy validation agents | B-02;D-01 | TBD | Not Started | Category master grounding tests |
| `D-04` | AI | Build completeness and follow-up question agent | D-01 | TBD | Not Started | Missing/unclear input tests |
| `D-05` | AI | Build RAG retrieval over supplied history | B-03;D-01 | TBD | Not Started | Retrieval relevance and citation tests |
| `D-06` | AI | Build duplicate candidate detection | B-03;D-01 | TBD | Not Started | False-positive review set |
| `D-07` | AI | Build priority recommendation and rationale | D-01;D-03 | TBD | Not Started | Priority evaluation set |
| `D-08` | AI | Build evidence analysis with safe metadata extraction | C-06;D-01 | TBD | Not Started | Evidence safety tests |
| `D-09` | AI | Build workflow quality gate, retry and human-review routing | D-02;D-03;D-04;D-05;D-06;D-07;D-08 | TBD | Not Started | Human-gate and failure tests |
| `D-10` | AI | Add traceability, prompt/version records and evaluation reports | D-01;D-09 | TBD | Not Started | Trace and eval report |
| `E-01` | Staff | Build Officer queue and grievance detail view | B-08;C-08 | TBD | Not Started | Officer access tests |
| `E-02` | Staff | Implement assignment and authorised reassignment | E-01;B-08 | TBD | Not Started | Assignment audit tests |
| `E-03` | Staff | Implement status transition matrix and timeline events | E-01;B-01 | TBD | Not Started | Transition tests |
| `E-04` | Staff | Implement officer clarification and citizen response routes | E-01;C-10 | TBD | Not Started | Guest secure-link tests |
| `E-05` | Staff | Implement SLA calculation and immutable deadline snapshots | B-01;E-03 | TBD | Not Started | SLA calculation tests |
| `E-06` | Staff | Implement inaction reminders and escalation events | E-02;E-05 | TBD | Not Started | Escalation simulation |
| `E-07` | Staff | Implement resolution evidence and conditional verification | E-03;E-05 | TBD | Not Started | Resolution workflow tests |
| `E-08` | Staff | Build Department Head and scoped Admin workspaces | B-08;E-01 | TBD | Not Started | Role-scope E2E tests |
| `E-09` | Staff | Build Super Admin account/configuration controls | B-08 | TBD | Not Started | Privileged-action audit tests |
| `E-10` | Staff | Build separate Developer Admin technical workspace | B-08 | TBD | Not Started | No grievance-decision permission test |
| `F-01` | Insights | Build operational and department dashboards | E-03;E-05;B-08 | TBD | Not Started | Reconciled dashboard counts |
| `F-02` | Insights | Build location-wise unresolved issue reports | E-01;B-08 | TBD | Not Started | Jurisdiction scope tests |
| `F-03` | Insights | Build Officer workload and SLA reports | E-02;E-05;B-08 | TBD | Not Started | Report reconciliation |
| `F-04` | Insights | Build privacy-safe map monitoring | F-02 | TBD | Not Started | Location privacy review |
| `F-05` | Insights | Build authorised PDF/Excel exports | F-01;F-02;B-08 | TBD | Not Started | Export audit and expiry tests |
| `G-01` | Quality | Build unit and integration test suites for critical rules | A-03;B-01 | TBD | Not Started | CI test results |
| `G-02` | Quality | Build browser end-to-end journeys for all key roles | C-08;E-08 | TBD | Not Started | E2E report |
| `G-03` | Security | Test access control, injection, XSS, CSRF, IDOR and file security | B-08;C-06;E-08 | TBD | Not Started | Security findings and retest |
| `G-04` | Quality | Run performance and queue-load tests | C-08;D-09;E-01 | TBD | Not Started | Load-test report |
| `G-05` | Quality | Run accessibility and multilingual UI checks | C-01;C-10;E-01 | TBD | Not Started | Accessibility checklist |
| `G-06` | Reliability | Test backup restore, retries, dead-letter and provider failure paths | B-01;D-09 | TBD | Not Started | Recovery test evidence |
| `H-01` | Release | Prepare demo accounts and deterministic demo dataset reset | B-06;G-02 | TBD | Not Started | Demo reset runbook |
| `H-02` | Release | Prepare scripted happy path and failure demonstrations | D-09;E-07;G-02 | TBD | Not Started | Demo rehearsal record |
| `H-03` | Release | Create release notes, known gaps and architecture explanation | G-01;G-02;G-03 | TBD | Not Started | Reviewed release pack |
| `H-04` | Release | Approve demo release candidate | H-01;H-02;H-03;G-04;G-05;G-06 | TBD | Not Started | Release gate sign-off |
| `I-01` | Online - deferred | Hold hosting/provider decision workshop | H-04 | TBD | Deferred | Approved hosting decision record |
| `I-02` | Online - deferred | Create production deployment and operations design | I-01 | TBD | Deferred | Approved production design |

### 4.2 `[v2 Sync Note]` Added Tasks — Shared Contracts, Mobile App, Auth, UX, HackFusion & Agent DoD (42 Tasks)

| Task ID | Area | Task / Deliverable | Depends on | Owner | Status | Acceptance Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SH-01` | `@janmitra/shared` | Scaffold `frontend/shared` (`package.json`, `tsconfig.json`, `src/index.ts`) with zero RN/DOM deps | A-01 | TBD | Not Started | `npm run typecheck` passes |
| `SH-02` | `@janmitra/shared` | Author `types.ts` & `constants.ts` (all 15 `/api/v1/*` paths, 8 statuses, Demo Profile flags, 7 roles, `10/3/3` limits, `en-IN`/`hi-IN`/`mr-IN`, `30`-min edit window) | A-04;SH-01 | TBD | Not Started | Schema sync check vs FastAPI |
| `SH-03` | `@janmitra/shared` | Author `adapters.ts` (`normalizeGrievanceStatus`, least-privileged `normalizeRole`, `normalizeTimestamp`, `normalizeApiError`) & `validators.ts` | SH-02 | TBD | Not Started | Unit tests for edge/unknown inputs |
| `SH-04` | `@janmitra/shared` | Wire both `frontend/web-app` and `frontend/mobile-app` to consume `@janmitra/shared` with zero duplicate enums/validators | SH-03 | TBD | Not Started | Workspace typecheck + import audit |
| `MB-01` | Mobile App | Configure `frontend/mobile-app` Expo `~51.0.28` / RN `0.74.5`, `metro.config.js`, `app.config.js` (`EXPO_PUBLIC_*` only — zero secrets/Firebase) | SH-01 | TBD | Not Started | Clean Metro start & env audit |
| `MB-02` | Mobile App | Bundle `Manrope` (300–800) + `Lato` (300/400/700/900+italic) + Devanagari fallback (`useAppFonts`), `colors.ts`, `ScreenContainer`, `FormScreenContainer` | MB-01 | TBD | Not Started | Offline font load & tablet centering check |
| `MB-03` | Mobile App | Implement `expo-secure-store` token storage (zero tokens/passwords/OTPs in `AsyncStorage`), FastAPI `apiClient.ts`, `AppState` `60s` foreground check & optional `expo-local-authentication` biometric lock | B-07;MB-01 | TBD | Not Started | Security audit + `401`/`403` tests |
| `MB-04` | Mobile App | Implement 5-tier Android `BackHandler` (`2000ms` double-back exit on root tab `0`), persistent `mountedTabs` shell & `AppTopHeader` | MB-02 | TBD | Not Started | Android hardware back QA record |
| `MB-05` | Mobile App | Build Citizen 5-tab workspace (`Home`, `Submit`, `My Grievances`, `Track`, `Profile`) & Guest ID-only tracker (no mobile lookup) | C-08;MB-03;MB-04 | TBD | Not Started | Citizen & Guest E2E on phone/tablet |
| `MB-06` | Mobile App | Build `VoiceRecorderNative` (`expo-av`, `mr-IN`/`hi-IN`/`en-IN`, editable Whisper transcript, manual fallback) & `EvidencePickerNative` (`10/3/3` + scan pills) | D-02;C-06;MB-05 | TBD | Not Started | Mic/camera denial fallback tests |
| `MB-07` | Mobile App | Build RN Receipt PDF export & sharing (`expo-print` + `expo-sharing`) + local non-sensitive Drafts (logged-in only) | C-09;MB-05 | TBD | Not Started | Receipt PDF privacy review |
| `MB-08` | Mobile App | Build Staff 5-tab workspace (`Dashboard` personal-only Officer KPIs, `Queue`, `Review / Incidents`, scoped `Clarifications`, `Operations`) | E-01;E-08;MB-03;MB-04 | TBD | Not Started | Role-filtered tab & API RBAC tests |
| `MB-09` | Mobile App | Integrate Staff-only `expo-notifications` (`POST /api/v1/staff/devices` deep-links; routine citizen push deferred) | MB-08 | TBD | Not Started | Push deep-link test (Staff only) |
| `MB-10` | Mobile App | Implement `NetworkService` (`NetInfo`), `OfflineBanner`, 9 native state components, `BrandedTransitionLoader`, `JanMitraManualModal` & `JanMitraTutorialModal` | MB-02 | TBD | Not Started | Offline→online reconnect QA |
| `MB-11` | Mobile App | Verify RN UI on small phone (`320dp–360dp`), tablet (`>= 768dp`), iOS safe areas, TalkBack & VoiceOver | MB-05;MB-08;MB-10 | TBD | Not Started | Cross-device accessibility report |
| `MB-12` | Mobile App | Run Android native Gradle `build:debug` & `build:release` verification + `npm test` | MB-11 | TBD | Not Started | Passing Gradle build & test logs |
| `PW-01` | Password Security | Implement backend `POST /api/v1/auth/change-password` (Argon2id verify, policy check, `PASSWORD_CHANGED` audit without secrets, email alert, revoke other sessions) | B-07 | TBD | Not Started | Positive/negative API + audit tests |
| `PW-02` | Password Security | Build Web `ChangePasswordModal` (Citizen Profile & ALL 6 Staff/Admin roles, `requireOnline()`, clear fields on close/success) | PW-01;UX-04 | TBD | Not Started | Web E2E + offline block test |
| `PW-03` | Password Security | Build Mobile RN `ChangePasswordModal` (Citizen Profile & Staff `Operations -> Change My Password`, `PasswordInput` `eye`/`eye-off`, clear fields) | PW-01;MB-05;MB-08 | TBD | Not Started | Mobile E2E + offline block test |
| `UX-01` | JanMitra UX UX | Load Web `Manrope` 300–800, `Lato` 300/400/700/900+italic, optional `Dancing_Script` (public motto only), `Noto Sans Devanagari`, `.tabular-nums`, `text-wrap: balance`, `>= 16px` mobile inputs | A-01 | TBD | Not Started | Computed font & iOS zoom check |
| `UX-02` | JanMitra UX UX | Implement `ActionButton` (5 variants, citizen `36/44/50px`, admin `32/40/48px`, `isExecutingRef` lock, 4-state `1200ms` success), `IconButton` (`32/38/44px`) & Option-B vector arrows (zero raw `→`, `translateX(3px)` hover) | UX-01 | TBD | Not Started | Double-click & arrow glyph audit |
| `UX-03` | JanMitra UX UX | Implement all 9 defensive state components (`Empty`, `NoResults`, `Error` w/ `correlation_id`, `FieldError`, `FormErrorSummary` focus-jump, `OfflineBanner`, `SlowNetworkNotice`, `PermissionDenied` `403`, `SessionExpired` `401`) | UX-01 | TBD | Not Started | State-coverage QA matrix |
| `UX-04` | JanMitra UX UX | Implement `createPortal` `Modal` / `ConfirmationModal` (internal scroll `min-height: 0`, `[isOpen]`-only focus restoration, bottom-sheet `<= 640px`), `BrandToast`, `ScrollProgressBar` & `BackToTop` | UX-02 | TBD | Not Started | Focus-jump regression test (`CMP-T16`) |
| `UX-05` | JanMitra UX UX | Implement 2-row sticky `Header` (`180ms` debounce), `AnnouncementBar`, Mobile Drawer (`320px`), `WarmCreamFooter`, `AdminSidebar` (`264px`/`280px`), `AdminTopHeader` & `AdminCommandMenu` (`Ctrl+K`/`Cmd+K`) | UX-04 | TBD | Not Started | Officer `Ctrl+K` scope test (`CMP-T18`) |
| `UX-06` | JanMitra UX UX | Implement `BrandedAppLoader` (`4000ms`/`10000ms`), `PageTransition` (`180ms`/`7000ms` watchdog), `SkeletonLoader` (7 variants), `OptimizedImage` & `SwipeCarousel`/`useSwipeGesture` | UX-01 | TBD | Not Started | CLS & touch-scroll discrimination QA |
| `UX-07` | JanMitra UX UX | Implement safe-area tokens (`--sat/--sar/--sab/--sal`, `100dvh`), `<= 768px` table→card reflow, `>= 320px` overflow audit, `@media print` receipts & `@media (prefers-reduced-motion: reduce)` | UX-05 | TBD | Not Started | Mobile/tablet/print/reduced-motion QA |
| `UX-08` | JanMitra UX UX | Implement `VoiceRecorder`, `VisionUploader`, `LanguageSelector`, 5-step Guided Review Stepper (no citizen duplicate prompt per `v6.0`), Scoped Clarification Thread & `AnalyticsCharts` (`sr-only` + Official vs AI legend) | D-02;C-06;UX-03 | TBD | Not Started | Component tests `CMP-T01..T14` |
| `AU-01` | Auth & Sessions | Implement mandatory Staff Email OTP MFA on EVERY login for all 6 non-citizen roles (6-digit, `45s–60s` resend cooldown, zero public signup, zero role dropdown) | B-07 | TBD | Not Started | All 6 roles MFA E2E tests |
| `AU-02` | Auth & Sessions | Implement brute-force lockout counter & `tabular-nums` `mm:ss` countdown banner (`5` attempts → `300s` default reference) + `BLOCKED`/`DEACTIVATED` neutral reject | AU-01 | TBD | Not Started | Lockout expiry & reset tests |
| `AU-03` | Auth & Sessions | Implement multi-device Staff Active Sessions list, individual revoke & `"Sign out other devices"` (`GET/DELETE /api/v1/auth/sessions`, Web & Mobile) | AU-01 | TBD | Not Started | Cross-device revocation E2E test |
| `AU-04` | Auth & Sessions | Implement post-Google Citizen Onboarding Gate (`GoogleOnboardingGate`) & Email Verification Recovery (`verify-email` + `45s–60s` resend cooldown) | C-02 | TBD | Not Started | Google first-login & recovery tests |
| `HF-01` | HackFusion Demo | Seed & automate **Scenario A** (routine permitted grievance → RAG + Policy Gate + mock tool action + timeline + trace) | D-09;E-03 | TBD | Not Started | Automated Scenario A pass log |
| `HF-02` | HackFusion Demo | Seed & automate **Scenario B** (sensitive case Policy Gate block → human review + identity hidden + rule ID in trace) | D-09;E-01 | TBD | Not Started | Automated Scenario B pass log |
| `HF-03` | HackFusion Demo | Seed & automate **Scenario C** (duplicate linked via `related_grievances` without deletion OR proactive SLA escalation alert) | D-06;E-06 | TBD | Not Started | Automated Scenario C pass log |
| `HF-04` | HackFusion Demo | Build **Agent Observability View** (`ADM-09`: 8-node LangGraph pipeline, event drawer, RAG & Policy Gate panels, `"Observability not configured"` fallback) | D-10;E-10 | TBD | Not Started | Observability UI + fallback test |
| `HF-05` | HackFusion Demo | Verify Langfuse/LangSmith public trace link **when credentials are configured** (never invent URL) & gate HackFusion Demo Profile toggle (`REOPENED` / `RESOLVED_PENDING_CITIZEN_CONFIRMATION`) | HF-04 | TBD | Not Started | Verified live link OR documented unset state |
| `HF-06` | HackFusion Docs | Author & sync required docs suite to *actual* code: `README.md`, `ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `DEVELOPMENT.md`, `DEPLOYMENT.md`, `SECURITY.md`, `CHANGELOG.md`, `.env.example`, `docs/compliance-matrix.md`, `docs/demo-script.md` | H-03 | TBD | Not Started | Docs-vs-code accuracy audit |
| `AG-01` | Agent Rules / DoD | Verify start-of-task repo/Git inspection & scope boundaries recorded before major PRs (`PRIORITY 9 §9.2–9.3`) | A-01 | TBD | Not Started | PR template / plan checklist |
| `AG-02` | Agent Rules / DoD | Verify strict layered separation, typed contracts, zero `any`/dead code/magic constants & centralized error handling (`PRIORITY 9 §9.4–9.10`) | A-03 | TBD | Not Started | Lint + typecheck + code review |
| `AG-03` | Agent Rules / DoD | Verify clean install, frontend builds (Web & Mobile), backend boot, migrations & automated tests pass without weakened checks (`PRIORITY 9 §9.11`) | G-01;G-02 | TBD | Not Started | Full verification run output |
| `AG-04` | Agent Rules / DoD | Verify zero committed secrets, `.env`, generated artifacts, debug logs or unrelated diff changes (`PRIORITY 9 §9.8, §9.16, §9.18`) | G-03 | TBD | Not Started | Secret scan + `git diff` review |
| `AG-05` | Agent Rules / DoD | Verify 10-point Agent Definition of Done & honest disclosure of known limitations / unverified items (`PRIORITY 9 §9.19`) | H-04 | TBD | Not Started | Signed-off DoD checklist |

---

## 5. Workstream Board

| Workstream | Definition of Complete | Owner | Status | Next Action / Blocker |
| :--- | :--- | :--- | :--- | :--- |
| **Product & coordination** | Requirements mapped, decisions logged, scope and acceptance signed off. | TBD | Not Started | TBD |
| **Frontend (Web & Mobile `[v2]`)** | Role journeys, design-system states, `@janmitra/shared`, Expo mobile app, responsive layouts and accessibility pass. | TBD | Not Started | TBD |
| **Backend** | API contracts, policy enforcement, MFA/sessions/`ChangePassword`, transactions and workflow rules pass tests. | TBD | Not Started | TBD |
| **Database** | Migrations, data import, integrity, indexes and restore evidence pass. | TBD | Not Started | TBD |
| **AI engineering** | Agent graph, schemas, provider adapter, evaluation, Observability View and safety gates pass. | TBD | Not Started | TBD |
| **QA & security** | Critical journeys, Scenarios A/B/C and negative security tests pass; defects tracked and retested. | TBD | Not Started | TBD |
| **Design** | Approved screens and interaction states match Design System (visual-neutral palette sign-off pending). | TBD | Not Started | TBD |

---

## 6. Dependency and Blocker Register

| ID | Date Raised | Related Task | Blocker / Dependency | Impact | Owner | Action to Unblock | Status | Resolved Date |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BL-001` | TBD | TBD | Example: final database provider selection pending | Provider integration cannot be frozen | TBD | Continue with provider-neutral data access layer; schedule decision | Open | TBD |
| `BL-002` | TBD | TBD | Example: dataset column/ID mismatch discovered during import | Reference-data validation delayed | TBD | Record exact rows and request data clarification | Open | TBD |
| `BL-003` | TBD | TBD | Example: model output fails structured schema | AI workflow cannot pass quality gate | TBD | Tighten schema/prompt; add retry and human-review fallback | Open | TBD |

> The examples above are illustrative tracker entries, not confirmed current blockers. Replace or close them after the team verifies the situation.

---

## 7. Risk Register

| Risk ID | Risk | Likelihood | Impact | Mitigation / Control | Owner | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `R-01` | Multilingual AI output may be inaccurate | Medium | High | Evaluate all three languages; citizen correction; human review on uncertainty. | TBD | Open |
| `R-02` | Prompt injection through complaint or evidence | Medium | High | Treat content as untrusted; restrict tools; validate actions server-side. | TBD | Open |
| `R-03` | Bad CSV joins could route a grievance incorrectly | Medium | High | Staging, foreign-key checks, quarantine and import reconciliation. | TBD | Open |
| `R-04` | Duplicate detection may produce false positives | Medium | Medium | Candidate-only detection; human confirms incident link (`related_grievances`). | TBD | Open |
| `R-05` | AI/model provider unavailable or slow | Medium | High | Timeout, bounded retry, graceful pending state and provider adapter. | TBD | Open |
| `R-06` | Sensitive citizen data exposed through reports/maps | Medium | High | Role scope, aggregation, privacy tests and access audit. | TBD | Open |
| `R-07` | File upload contains malicious or invalid content | Medium | High | Private storage, signature checks, malware scan and strict limits. | TBD | Open |
| `R-08` | Incomplete audit trail for consequential actions | Low | High | Transactional audit events and audit completeness tests. | TBD | Open |
| `R-09` | Premature production launch | Medium | High | Separate demo and production gates; defer online plan pending approval. | TBD | Open |
| `R-10` *(v2)* | Mobile app token/PII leakage via plaintext `AsyncStorage` or bundled secrets | Medium | High | Enforce `expo-secure-store` for tokens, `EXPO_PUBLIC_*`-only env config, bundle scan (`MB-01`, `MB-03`). | TBD | Open |
| `R-11` *(v2)* | React modal focus-loss regression on typing in `ChangePasswordModal`/`ConfirmationModal` | Medium | Medium | Mandate `[isOpen]`-only `useEffect` dependency + regression test `CMP-T16` (`UX-04`). | TBD | Open |
| `R-12` *(v2)* | Fabricated/broken public Langfuse/LangSmith trace URL submitted for HackFusion | Low | High | Enforce `"Observability not configured"` fallback + explicit live-link verification (`HF-04`, `HF-05`). | TBD | Open |
| `R-13` *(v2)* | Unintended citizen access to Demo Profile features (`dispute/reopen`) in production | Low | High | Gate strictly behind `EXPO_PUBLIC_APP_PROFILE` / backend `APP_PROFILE=hackfusion_demo` flag (`HF-05`). | TBD | Open |
| `R-14` *(v2)* | Weakened tests or bypassed CI/security checks under hackathon deadline pressure | Medium | High | Enforce `PRIORITY 9` DoD gates & reviewer sign-off (`AG-03`, `AG-04`, `AG-05`). | TBD | Open |

---

## 8. Decision and Change Log

| Decision ID | Date | Topic | Options Considered | Decision / Rationale | Approver | Status | Affected Docs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `DEC-001` | TBD | Database provider | Supabase PostgreSQL / Firebase / self-managed PostgreSQL | Not final. Keep provider-neutral until explicit approval. | Project owner | Open | TRD, Schema |
| `DEC-002` | TBD | Backend hosting | Cloud Run / Render / Vercel services / other | Deferred to online deployment discussion. | Project owner | Deferred | TRD, Implementation Plan |
| `DEC-003` | TBD | LLM provider | Benchmark OpenAI / Gemini / other | Provider selection remains open; compare with supplied demo cases. | Project owner | Open | TRD, AI design |
| `DEC-004` | TBD | File storage provider | Managed object storage options | Provider selection remains open; private storage and signed access are requirements. | Project owner | Open | TRD, Schema |
| `DEC-005` | TBD | Authentication provider | Managed identity / custom auth | Final provider decision required; backend RBAC remains mandatory. | Project owner | Open | TRD, Schema |
| `DEC-006` *(v2)* | TBD | Final brand colour palette & logo | v1.0 provisional civic blue/teal vs HackFusion `"Civic Command Center"` reference | Visual-neutral slots (`--theme-*`) locked; final palette/logo/dark mode await product-owner sign-off. | Project owner | Pending Approval | `04_DesignSystem`, Mobile PRD |
| `DEC-007` *(v2)* | TBD | Mobile Expo identifiers & signing | `bundleIdentifier`, Android `package`, EAS project ID | Open configuration items; do not invent placeholder production store IDs. | Project owner | Open | Mobile PRD |
| `DEC-008` *(v2)* | TBD | Staff MFA/lockout/password policy values | OTP TTL, resend cooldown (`45s–60s`), lockout duration (`300s` ref), complexity | Confirm final production values; keep configurable via Super Admin policy/env. | Security / Project owner | Pending Approval | Master PRD, Mobile PRD, `06_ImplementationPlan` |
| `DEC-009` *(v2)* | TBD | Biometric auto-lock default & offline draft expiry | `autoLockMinutes`, draft TTL, max bytes/audio duration/PDF pages | Open configuration items; confirm before production launch. | Product / Security owner | Open | Mobile PRD, Master PRD §8.3 |
| `DEC-010` *(v2)* | TBD | Formal approval for broad Officer citizen-detail visibility | Cross-dept/district visibility + audit logging | Requires formal legal/authority sign-off before live citizen data. | Legal / Project owner | Pending Approval | Master PRD §2.4, `08_Rules` |
| `DEC-011` *(v2)* | TBD | HackFusion Demo Profile toggle (`dispute/reopen`, mock outbox) & Push provider | FCM/APNs credentials, Langfuse/LangSmith public trace policy | Gate demo capabilities cleanly behind `APP_PROFILE`; confirm push creds for Staff alerts. | Project owner | Open | Master PRD §8.4, Mobile PRD |

> When a decision changes an approved requirement, record the change request, impact analysis, affected documents, migration plan and approval before updating the source documents.

---

## 9. Defect and Issue Log

| Issue ID | Date | Severity | Area | Description / Reproduction | Assigned to | Target Fix | Status | Retest Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BUG-001` | TBD | Critical / High / Medium / Low | TBD | TBD | TBD | TBD | Open | TBD |
| `BUG-002` | TBD | Critical / High / Medium / Low | TBD | TBD | TBD | TBD | Open | TBD |
| `BUG-003` | TBD | Critical / High / Medium / Low | TBD | TBD | TBD | TBD | Open | TBD |

### Defect Severity Guide

| Severity | Definition | Release Handling |
| :--- | :--- | :--- |
| **Critical** | Data exposure/loss, unauthorised privileged action, corrupted grievance state or core workflow unavailable. | Block release. |
| **High** | Major user journey or policy control fails with no safe workaround. | Block release unless formally mitigated and approved. |
| **Medium** | Feature degraded or limited workaround exists. | Prioritise before release; document accepted exception. |
| **Low** | Minor visual, copy or non-critical usability issue. | Schedule and record. |

---

## 10. Test Evidence Register

| Evidence ID | Task / Milestone | Test Type | Build / Commit | Result | Report or Link | Reviewer | Date |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `EV-001` | TBD | Unit / integration / E2E / security / performance / accessibility / recovery | TBD | Pending | TBD | TBD | TBD |
| `EV-002` | TBD | Unit / integration / E2E / security / performance / accessibility / recovery | TBD | Pending | TBD | TBD | TBD |
| `EV-003` | TBD | Unit / integration / E2E / security / performance / accessibility / recovery | TBD | Pending | TBD | TBD | TBD |

---

## 11. Weekly Review Template

| Review Field | Record |
| :--- | :--- |
| **Review date** | TBD |
| **Attendees** | TBD |
| **Milestones moved to Accepted** | TBD |
| **Tasks completed with evidence** | TBD |
| **Top three priorities next cycle** | TBD |
| **New blockers and owners** | TBD |
| **New risks or risk changes** | TBD |
| **Decisions required from project owner** | TBD |
| **Scope changes requested** | TBD |
| **Demo readiness / critical defects** | TBD |

### Review Questions
- What changed in the working product since the last review, and where is the evidence?
- Which task is blocked, who owns unblocking it, and what is the next concrete action?
- Did any implementation diverge from the PRD, TRD, App Flow, Design System or Schema?
- Did any AI recommendation incorrectly appear as an official decision or status?
- Can every role access only the data and actions approved for that role?
- Are demo records and mock integrations isolated from real-world communications?

---

## 12. Acceptance and Release Gates

| Gate | Required Evidence | Approval |
| :--- | :--- | :--- |
| **Schema freeze** | Schema review, migrations, reference-data import and integrity checks. | Database owner + project owner |
| **Citizen flow** | Guest and registered citizen E2E tests, declaration, receipt, tracking and privacy tests. | Product owner + QA |
| **AI safety** | Structured output tests, evaluation, prompt-injection tests and mandatory human-review tests. | AI owner + product owner |
| **Staff workflow** | RBAC, MFA OTP, lockout, active sessions, `Change My Password`, assignment, statuses, clarification, SLA, escalation and audit tests. | Backend owner + QA |
| **Mobile & Shared `[v2]`** | `@janmitra/shared` typecheck, Expo Android/iOS build, `expo-secure-store` audit, 9 states, offline reconnect, phone+tablet QA. | Frontend/Mobile owner + QA |
| **Demo release** | Critical journeys + Scenarios A/B/C pass; Agent Observability & verified trace link (or unset fallback); docs synced; no unresolved critical defect; known gaps disclosed; demo reset tested. | Project owner + QA |
| **Production readiness** | Separate online deployment decision, security/legal review, operations and recovery plan. | Explicit future approval |

> **Acceptance rule:** no milestone or release gate is accepted solely because a screen exists or a demonstration appears successful. Verify the API, database state, permissions, audit history and failure behaviour.

---

## 13. How to Maintain This Tracker

- At project start, replace `TBD` owners with actual team members and record repository/document links.
- At each check-in, update task status, next action, blocker and actual dates.
- When moving a task to `In Review`, attach test or review evidence.
- When accepted, record reviewer and evidence reference. Do not delete completed tasks.
- Create a blocker or risk entry when an item may affect schedule, safety, correctness or scope.
- Add a decision record before changing a provider, workflow, data field, role permission or approved requirement.
- Keep this tracker versioned with the project documentation. Publish a new version when its structure or baseline changes.

### `[v3 LOCKED]` Additional Web, Mobile & Palette Tracking Items (`20 Dec 2026` — Honest Status)
| ID | Area | Deliverable | Verification Gate | Status |
| :--- | :--- | :--- | :--- | :--- |
| `V3-01` | Auth / RBAC | Consolidate backend & UI to canonical **`4`-Login Model** (`citizen`, `district_municipal_admin`, `state_admin`, `developer_main_admin` + Guest ID-only) | Negative RBAC tests; zero admin signup; permission-flag enforcement | Spec Done / Build Pending |
| `V3-02` | Visual / CSS | Implement locked **Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`)** (`--jm-*` / `colors.ts`), zero glassmorphism/blur | Visual QA; grep confirms zero `backdrop-filter: blur` | Spec Done / Build Pending |
| `V3-03` | Header / Logo | Sticky upper-bar horizontal `JanMitraLogo` (`205×51px → 180×45px` desktop, `114×28px` mobile; `32×32dp` mobile app) + center pill search | Scroll shrink & `320px` mobile clipping QA | Spec Done / Build Pending |
| `V3-04` | Web Micro-UX | `CopyableIdPill` (`1500ms`), `CharCounterInput` (`90%`), no-trim passwords, `16`-row error copy, `aria-sort`, URL-safe filters, `beforeunload`, `BroadcastChannel('jm-auth-logout')`, `409` reload | Unit + Playwright E2E checks | Spec Done / Build Pending |
| `V3-05` | Mobile Micro-UX | Solid RN elevation (`#4A121C`), `TextInput` `autoComplete`/`textContentType`, paste-safe IDs, dirty-form `BackHandler` modal, `409` reload, Devanagari `lineHeight >= 1.45×` | Android `320dp`/tablet + iOS QA | Spec Done / Build Pending |
| `V3-06` | Doc Hygiene | Zero external project names & zero `.pdf` source files remaining | Automated scan confirms `0` external names / `0` PDFs | **Verified Done (`20 Dec 2026`)** |

---
*End of `07 · Project Tracker` (Synced v3: 4-Login Model, Maroon No-Glass, Upper-Bar Logo & Micro-Level Web/Mobile Gates)*
