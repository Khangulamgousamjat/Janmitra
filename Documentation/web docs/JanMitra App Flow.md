# JANMITRA AI — Application Flow Documentation (`v1.0`)

**AI-Powered Agentic Grievance Redressal System**  
**Subtitle:** Screen-by-screen journeys, navigation, permissions, workflow states and system hand-offs  
**Source Version:** `1.0` (`JanMitra_AI_App_Flow_Documentation_v1.0.pdf`, 20 Pages)  
**Source Baseline:** PRD Professional `v8.9` (authoritative internal baseline `v5.1`, per Consolidated PRD Page 116 rule) and TRD `v1.0`  
**Audience:** UI/UX designers, frontend developers, backend developers, AI engineers, QA and reviewers  
**Original Format:** PDF (20 pages) — converted to zero-skip Markdown with `[v2 Sync Note]` alignments  
**Alignment Sources (`[v2 Sync Note]`):** [JanMitra_AI_Complete_Consolidated_PRD.md](JanMitra_AI_Complete_Consolidated_PRD.md) (consolidated 116-page PRD + `JanMitra UX` UX + `JanMitra agent standards` + HackFusion 4 + Universal AI Coding Agent Rules) & [mobile-app/JanMitra_AI_Mobile_App_PRD.md](mobile-app/JanMitra_AI_Mobile_App_PRD.md) (React Native / Expo + `@janmitra/shared`)  
**Sync Date:** 19 December 2026

> [!IMPORTANT]
> **Preservation & Sync Policy:** Every section, table row, screen flow, screen ID, exception path, acceptance criterion, and open decision from the original 20-page PDF is preserved verbatim below. Updates aligning the older `v1.0` PDF baseline with the latest Consolidated PRD, HackFusion 4 Demo Profile, and Mobile App PRD are clearly tagged **`[v2 Sync Note]`** — nothing from the original PDF is silently dropped or invented.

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


## Document Control and Usage

| Field | Description |
| :--- | :--- |
| **Purpose** | Define the complete application journey and screen-level behaviour for each user role. |
| **Source baseline** | JanMitra AI PRD Professional v8.9 and Technical Requirements Document v1.0. |
| **Companion document** | This document complements the PRD and TRD. It does not replace either. |
| **Status** | Detailed flow specification. Provider selections and open policy values remain subject to approval. |
| **Out of scope** | Public hosting, domain, DNS, production deployment and online launch sequence. These are intentionally deferred. |

### Flow Notation

| Notation | Meaning |
| :--- | :--- |
| `[Screen]` | A user-visible page or screen. |
| `(Decision)` | A condition evaluated by the application or authorised user. |
| `{Service}` | Backend, AI, database, notification or external integration action. |
| `→` | Next step in the normal journey. |
| `[Exception]` | Error, retry, review or fallback path. |

> [!CAUTION]
> **Important system rule:** the backend is the source of truth for identity, permissions, policy, records, assignment, status and SLA. AI agents analyse and recommend. They cannot bypass backend policy or silently change official grievance state.

> **[v2 Sync Note — Cross-Platform Authority & Versioning]**  
> - Per Consolidated PRD Page 116 versioning rule, the authoritative internal PRD version is **`v5.1`**, while `v8.9` was the working-file label indexing amendments `v5.1`–`v8.9`.  
> - Both Web (`Next.js` App Router, default) and Mobile (`React Native / Expo 0.74.5` + `@janmitra/shared`) consume the single FastAPI (`/api/v1/*`) + PostgreSQL (`+ pgvector`) backend authority. **Zero** Firebase/Firestore client-side DB writes are permitted.

---

## 1. Product-Wide Application Structure

### 1.1 Application Surfaces

| Surface | Primary users | Purpose |
| :--- | :--- | :--- |
| **Public Citizen Portal** | Guest and registered citizens | Learn about JanMitra, submit grievances, access public-safe tracking and sign in. |
| **Citizen Workspace** | Registered citizens | Manage profile, drafts, submitted grievances, timeline, exports and permitted 30-minute edit/withdraw window. |
| **Staff Workspace** | Officers and Department Heads | Review queues, inspect AI analysis, act on assigned grievances, request clarification and update progress. |
| **Local Administration Workspace** | Taluka and District Admins | Manage permitted local users, workload, routing oversight, local reports and unresolved issue monitoring. |
| **State Administration Workspace** | State-Level Admins | State-wide oversight and scoped management of district/taluka administration. |
| **Super Admin Console** | Super Admin | System-wide administrative account, role, policy configuration and oversight functions. |
| **Developer Admin Console** | Developer Admin | Technical operations, integrations, AI workflow health, deployments, observability and platform maintenance. |

### 1.2 Shared Shell and Navigation

* **Header:** JanMitra identity, current workspace/role, language selector where supported, notification indicator only for roles and channels approved for the release, profile menu and sign-out.
* **Navigation:** role-specific sidebar or compact mobile navigation. The backend returns permitted navigation capabilities; the frontend must not rely on hidden buttons as a security control.
* **Content area:** dashboard cards, filters, data tables, maps, grievance detail panels, forms and review queues.
* **Responsive behaviour:** citizen intake must work on mobile and desktop. Staff tables may use responsive cards or horizontally scrollable data grids on narrow screens.
* **Loading and empty states:** show progress, skeletons or clear empty-state explanations. Never show a blank screen for a valid empty queue.
* **Error states:** preserve entered form data where safe, show a human-readable error and a retry path. Do not display raw stack traces or secrets.

> **[v2 Sync Note — JanMitra UX UX Shell, Typography, Arrows & 9-State Resilience]**  
> - **Web Sticky Header & Command Palette:** Two-row sticky header (`z-index: 800`, shrinks at `scrollY > 30px`) with `180ms` debounced Grievance-ID/Help search pill, `320px` (`max-width: 85vw`) mobile off-canvas drawer, `264px` desktop Staff sidebar (`280px` mobile drawer), and **`Ctrl+K` / `Cmd+K` Command Palette (`AdminCommandMenu`)** strictly filtered by role/permissions.  
> - **Visual-Neutral Typography & Tabular Numerals:** `Manrope` (`300–800`) + `Lato` (`300, 400, 700, 900`) + Devanagari fallback (`Noto Sans Devanagari`) across `en`/`hi`/`mr`, with `.tabular-nums` on all Grievance IDs, SLA timers, OTP/lockout countdowns, and KPI counters. Inputs use `>= 16px` font on mobile (prevents iOS Safari auto-zoom).  
> - **Vector Arrows (Option B — `lucide-react` Web / `Feather` Mobile):** Zero raw Unicode arrows (`→`, `←`, `↑`) in UI button chrome; use inline vector icons (`ArrowRight`, `ArrowLeft`, `ArrowUp`, `Chevron*`) with reduced-motion compliance.  
> - **Routine Citizen In-App Notification Ban:** The header Notification Bell is rendered for **Staff/Admin operational roles ONLY** — never as a routine citizen in-app inbox (`v5.1 Frontend §4`, `v5.5`). Transient `BrandToast` alerts are in-page UI feedback only.  
> - **Complete 9-State Defensive UX:** Every feature slice implements `EmptyState`, `NoResultsState`, `ErrorState`, `FieldError`, `FormErrorSummary` (clickable focus-jump), `OfflineBanner`, `SlowNetworkNotice`, `PermissionDeniedState` (`403` — no logout), and `SessionExpiredDialog` (`401` — preserves safe local draft).

### 1.3 Shared Navigation Map

```text
PUBLIC / CITIZEN PORTAL
  Home ── About / Help / Privacy / Terms
    ├── Submit without login ── Intake ── AI review ── Declaration ── Submit
    ├── Login / Register ── Citizen Workspace
    │      ├── Dashboard ── My Grievances ── Grievance Detail / Timeline
    │      ├── New Grievance ── Drafts
    │      └── Profile / Account Security
    └── Track by Grievance ID ── Public-safe progress view

STAFF / ADMIN WORKSPACES
  Login + password + email OTP ── Role-resolved workspace
    ├── Officer / Department Head
    ├── Taluka / District Administration
    ├── State-Level Administration
    ├── Super Admin Console
    └── Developer Admin Console
```

```mermaid
flowchart TD
    Home["Public Homepage (CIT-01)"]
    Home --> GuestPath["Path 3: Guest Path (No Login / No Account)"]
    Home --> Door1["Door 1: Citizen Login / Register (CIT-02 / CIT-03)"]
    Home --> Track["Public Track by Grievance ID Only (CIT-10)"]
    Home --> Help["About / Help / Privacy / Terms"]
    Home -.->|"Separate portal URL"| Door2["Door 2: Unified Staff & Admin Login (STF-01)\nNO public signup | NO role dropdown | NO demo creds"]

    GuestPath --> GContact["Guest Contact: mobile + email (CIT-04)"]
    GContact --> Intake["Common Grievance Intake (CIT-05)"]
    Intake --> AIReview["AI Follow-up & Review (CIT-06 / CIT-07)"]
    AIReview --> Decl["3 Unticked Declarations & Submit (CIT-08)"]
    Decl --> Receipt["Immediate-Only Receipt (CIT-09)"]

    Door1 --> CitDash["Citizen Dashboard (CIT-11)"]
    CitDash --> MyG["My Grievances + Date Filter (CIT-12)"] --> Detail["Grievance Detail / Timeline (CIT-13)"]
    CitDash --> Intake
    CitDash --> Drafts["Drafts (CIT-14)"]
    CitDash --> Profile["Profile & Change My Password (CIT-15 / CIT-16)"]

    Door2 --> LockCheck{"Lockout check\n(5 fails -> 300s)"}
    LockCheck -->|"Allowed"| OTP["Mandatory Single-Use Email OTP MFA\n(EVERY login for ALL 6 roles)"]
    LockCheck -->|"Locked"| Locked["Live tabular-nums mm:ss Countdown"]
    OTP -->|"Verified"| RoleResolve["Backend Resolves Role + Scope + HttpOnly Session"]
    RoleResolve --> Officer["Officer / Dept Head (STF-02..08)"]
    RoleResolve --> LocalAdmin["Taluka / District Admin (ADM-01..02)"]
    RoleResolve --> StateAdmin["State-Level Admin (ADM-03)"]
    RoleResolve --> SuperAdmin["Super Admin Console (SA-01..05)"]
    RoleResolve --> DevAdmin["Developer Admin Console (DEV-01..06)"]
```

> **[v2 Sync Note — Exact Entry-Door Count]**  
> Total entry surfaces = **`2` Login Doors + `1` No-Login Guest Path**.  
> - **Door 1 (Citizen):** Self-registration **ENABLED** (Email OTP on first signup only; no SMS OTP). Routine login has **no OTP**.  
> - **Door 2 (Unified Staff & Admin):** Shared portal for all 6 non-citizen roles. **NO public staff/admin registration (`Base §3.2`)**, **NO role-selector dropdown**, **NO hardcoded demo credentials (`SEC-16`)**, **mandatory Email OTP MFA on EVERY login**.  
> - **Path 3 (Guest):** No login, no account, mobile + email at submission (no OTP), Grievance-ID-only tracking (`v8.1`).

---

## 2. Roles, Access Boundaries and Workspace Entry

| Role | Default landing page | Core access boundary |
| :--- | :--- | :--- |
| **Citizen** | Citizen Dashboard | Own linked grievances and profile. Public tracking reveals only approved public-safe fields. |
| **Guest** | Submission receipt or tracking result | No account workspace. Tracking by Grievance ID only. No later receipt download. |
| **Officer** | Officer Dashboard / My Queue | Grievances visible under the established broad officer visibility rule; actions still require assignment/permission checks and are audited. |
| **Department Head** | Department Dashboard | Department workload, review queues, eligible assignment/reassignment and department reporting. |
| **Taluka Admin** | Taluka Dashboard | User and operational management only inside assigned taluka scope. |
| **District Admin** | District Dashboard | User and operational management only inside assigned district scope. |
| **State-Level Admin** | State Dashboard | State-wide oversight and delegated administration within the state. |
| **Super Admin** | Super Admin Dashboard | Global administrative control and admin-account authority, with audited privileged actions. |
| **Developer Admin** | Technical Operations Dashboard | Platform and infrastructure operations. No authority to decide grievance merits. |

> **[v2 Sync Note — Additional Role Safeguards from Consolidated PRD `v7.7`–`v8.8`]**  
> - **Officer Personal Stats (`v8.3 §2`):** Personal dashboard metrics are strictly limited to the signed-in Officer's own work (cannot view department totals or peer stats).  
> - **Officer Direct Rejection Ban (`v8.3 §1`):** Backend blocks direct Officer rejection; Officers submit a **rejection recommendation** to a higher-level authorised reviewer.  
> - **Broad Officer Citizen-Detail Visibility (`v7.7` / `v8.8 §30.4`):** Distinct from grievance-work permissions; gated on written deploying-authority lawful/necessity sign-off, named accounts, dedicated sensitive-data access logs, anomaly alerts, and bulk-export restrictions.  
> - **Account Management Hierarchy (`v7.8`):** Authorised Admins & Developer Admin may create/delete **citizen & officer** accounts within scope, **NOT** other Admin accounts (Super Admin controls Admin accounts globally).

### 2.1 Login Routing

1. User opens the application and chooses the relevant sign-in route.
2. Authentication service verifies credentials and required verification factors.
3. Backend resolves the user identity, active account state, role, scope and permissions.
4. Backend issues a secure session/token with the minimum required claims. Sensitive permissions are rechecked server-side on every protected operation.
5. Frontend loads the role-specific navigation and dashboard.
6. If the account is blocked, inactive, unverified or outside its permitted scope, access is denied with a clear message and an audit/security event.

> **Security:** a user must never gain access by changing a URL, request body, role label or client-side state. Backend authorisation is mandatory for every read and write.

> **[v2 Sync Note — Staff Auth Hardening, Lockout, `"Change My Password"` & Multi-Device Sessions]**  
> - **Token Storage Override:** Auth tokens/JWTs/OTPs/secrets/internal notes MUST **never** be stored in `localStorage` or `sessionStorage` (Web uses **`HttpOnly`, `Secure`, `SameSite` cookies** + CSRF protection; Mobile uses **`expo-secure-store`** hardware-backed Keystore/Keychain).  
> - **Server Lockout Countdown:** Failed Staff/Admin credential attempts decrement server-tracked attempts (**default reference: `5` failed attempts → `300s` / `5-minute` lockout**) displaying a live `tabular-nums` `mm:ss` countdown banner while keeping submit disabled until expiry or admin unlock. *(Configurable by Super Admin policy; exact production policy values remain open configuration items.)*  
> - **Mandatory Email OTP MFA:** Every Staff/Admin login transitions in-place (`<ArrowLeft /> Back to Credentials`) to a 6-digit single-use Email OTP challenge (`inputMode="numeric"`, `one-time-code`, expiry timer, `45s–60s` resend cooldown, server attempt limit).  
> - **In-Dashboard `"Change My Password"` Anytime:** Available inside **Citizen Profile → Account Security** AND **ALL 6 Staff/Admin roles** (`Operations / Account Settings → Change My Password`). Requires **Current Password** (verified against Argon2id hash) + **New Password** + **Confirm New Password**, runs `NetworkService.requireOnline()` guard, writes immutable `PASSWORD_CHANGED` audit event (zero password logging), sends security email alert, offers revocation of other active sessions, and clears all 3 fields immediately on close/success.  
> - **Staff Multi-Device Active Sessions (`v7.7 §7`):** Staff/Admin accounts may stay logged in on multiple devices simultaneously. Inside `Active Sessions`, staff view active device rows (`device label`, `last active`, `current` tag), revoke individual sessions, or click `"Sign out other devices"`.  
> - **Citizen Auth UX Extras:** Unified `LOGIN | REGISTER` card, internal `/` `?redirect=` sanitization (blocks open redirects), `Eye`/`EyeOff` password visibility toggle, inline `"Forgot Password?"` `createPortal` modal (`KeyRound`, `Escape`/scroll-lock, Email OTP reset), post-Google first-time onboarding gate (collect missing name/mobile/consent), and `verify-email` recovery with `45s–60s` resend cooldown.

---

## 3. Citizen Application Flow

### 3.1 Citizen Homepage (`CIT-01` — Updated `APR-048` to `APR-051`, 21 Dec 2026)

**Visual Layout Order (Top → Bottom — Clean Sticky Header, 4-Color Circles, Language Shutter, Solid No-Glass):**
```text
[1. Clean Sticky Header]   [GoI] [MH] JanMitra (205×51→180×45)  Home Submit Track Help  (●) ● ● ●  [🌐 EN ▾] [Sign In]
                           (NO visible Skip/A-/A+! Big color-only circles! Shutter lang dropdown!)
[2. Updates Ticker Bar]    [Latest Updates / ताज्या घडामोडी]  ← Scrolling announcements (State & Dev Main Admin!) → [Pause]
[3. Red Fort Hero Banner]  Full-width Lal Qila photo + Indian Flag (warm cream readability wash)
                           Centered solid pill bar: [Mic] Track Grievance ID or describe your issue [Q]
[Background Layer]         Subtle faint 24-spoke Ashoka Chakra wheel watermark on #FCF8F3 cream canvas (background ONLY)
[4. Leadership Banner]     Official Portrait Slot: PM of India (Shri Narendra Modi)
                           Official Portrait Slot: CM of Maharashtra (Shri Devendra Fadnavis)
[5. Entry Options Hub]     ├── Card A: [Citizen Login / Register]   (Drafts, 30-min edit, PDF history)
                           ├── Card B: [Submit Without Login]       (Guest — Photos, Videos & PDFs allowed! No blockage)
                           ├── Card C: [Track by Grievance ID]      (Public-safe lookup, no OTP)
                           └── Quiet Link: [Staff / Admin Login]    (No signup · Email OTP MFA)
[6. 2-Column Directory]    Left: How It Works (3 steps) + Departments  |  Right: IN FOCUS card
[7. Public Footer]         Accessibility · Privacy · RTI · Terms · Help · Prototype / Auth Note
```

| Element | Behaviour |
| :--- | :--- |
| **4-Color Theme Circles & Language Shutter** | **Visible `Skip to Main Content` / `A- A A+` removed.** Sticky header shows **4 big color-only circles (NO text names)** in order: **`#14475A` Peacock Blue (DEFAULT)** · `#6E1F2E` Maroon · `#1A1A1A` Black · `#14233F` Midnight Navy (persisted via `janmitra_theme_v1`), plus **1 compact Language Shutter button (`[🌐 EN ▾]`)** opening a dropdown for `English` / `हिंदी` / `मराठी` (`APR-051`). |
| **Official Header & Emblems** | Pairs **Government of India Emblem** (`assets/brand/india-emblem.png`), **Government of Maharashtra Seal** (`assets/brand/maharashtra-seal.png`), and **horizontal JanMitra Logo** (`205×51px → 180×45px` desktop on scroll; `114×28px` mobile) with clean nav (`HOME`, `SUBMIT`, `TRACK`, `HELP`). *Requires official govt. authorisation before live public launch.* |
| **Updates Ticker Bar** | MahaDBT-style horizontal scrolling updates strip directly below header & above hero/images (`APR-050`) with fixed left badge (`Latest Updates` / `ताज़ा अपडेट` / `ताज्या घडामोडी`), Pause/Play toggle, hover/focus pause, and `prefers-reduced-motion` static fallback. **Editable ONLY by `state_admin` & `developer_main_admin`** directly inside their dashboards (zero code deploys!). |
| **Ashoka Chakra Backdrop** | Subtle faint thin-line **24-spoke Ashoka Chakra wheel** watermark over `#FCF8F3` cream canvas (`APR-049`, `pointer-events: none`, `aria-hidden="true"`). **Background motif only** — keeps locked Maroon/Cream palette unchanged. |
| **Red Fort Hero Banner** | Full-width **Red Fort (Lal Qila)** photo (`assets/brand/red-fort-banner.jpg`) with a warm cream gradient wash and a centered **solid `#FFFFFF` pill bar** (`2px solid #6E1F2E`, no blur) supporting either Grievance ID tracking or quick issue/voice intake. |
| **Leadership Banner** | Displays configurable, authorised portrait cards for the **Prime Minister of India (`Shri Narendra Modi`)** and **Chief Minister of Maharashtra (`Shri Devendra Fadnavis`)** in a balanced 2-column strip (stacked on narrow mobile screens). Must use approved official public-domain assets and never fabricate quotes or imply official endorsement without authorisation. |
| **Citizen Login / Register** | Opens Door 1 (Email/Mobile + Password or Google Sign-In; Email OTP signup). |
| **Submit Without Login (Guest)** | Starts the common grievance intake flow directly with **zero login/OTP wall** — **full media evidence upload enabled** (`10` images, `3` videos, `3` PDFs; `APR-047`). |
| **Track by Grievance ID** | Accepts Grievance ID and returns only public-safe tracking information (no mobile-number lookup). |
| **Staff / Admin Login** | Quiet link in entry row/footer opening Door 2 (shared login for `District / Municipal Admin`, `State Admin`, `Developer Main Admin` — no signup, no role dropdown, mandatory Email OTP MFA). |
| **2-Col Portal Section (`IN FOCUS`)** | IGOD-inspired directory: Left shows How It Works (3 steps) & Department links; Right shows `IN FOCUS` card (languages, official SLA info, support). |
| **Language** | Supports Marathi, Hindi and English in the initial release, subject to verified translation and speech quality. |
| **Help / Privacy / Terms** | Opens public information and policy pages. |

### 3.2 Guest Submission Journey

```text
[Citizen Homepage]
      ↓ Submit a Grievance
[Choose: Continue as Guest]
      ↓
[Guest Contact Details: mobile + email]
      ↓
[Common Grievance Form]
      ↓
[Text / Voice Intake + Evidence Upload]
      ↓
{Backend validates draft fields and upload limits}
      ↓
{LangGraph pre-submission analysis}
      ├── Missing / unclear → [Follow-up questions] → [Citizen edits]
      ├── Potential duplicate → [Show possible match notice; do not block]   <-- SEE [v2 Sync Note] BELOW
      ├── Low confidence / sensitive → [Mark for officer review]
      └── Analysis complete
      ↓
[Citizen Review: summary, category, location, urgency, evidence]
      ↓
[Required declaration checkbox]                                              <-- 3 unticked declarations (see §3.4 & [v2 Sync Note])
      ↓
[Final Submit]
      ↓
{Backend transaction creates Grievance ID + initial status + audit}
      ↓
{AI workflow continues with policy gates, retrieval and routing}
      ↓
[Success Receipt: Grievance ID + print/download now + email confirmation]
      ↓
[Public Tracking by Grievance ID]
```

> [!WARNING]
> **[v2 Sync Note — `PRD v6.0` Override on Duplicate Notice]**  
> The original `AppFlow v1.0` diagram above (and Section 3.4 / 3.5 tables) suggested *"Potential duplicate → [Show possible match notice; do not block]"*.  
> **Authoritative rule (`JanMitra_AI_PRD.pdf` `v6.0`, p. 38):** Duplicate analysis is strictly an **AI + Officer responsibility**. The system **MUST NEVER ask the citizen to decide/confirm duplicates**, **MUST NEVER display duplicate matching dialogs on the citizen review screen**, and **MUST NEVER block submission**. All duplicate candidates route exclusively to authorised Officers post-submission via `Incident ID` / `related_grievances` linking without deleting either Grievance ID.

#### Guest-Specific Rules

* **Full Media Evidence Upload — NO Login Blockage (`APR-047`, 21 Dec 2026):** Guest users can attach & upload media evidence directly during submission (**up to `10` `JPG/JPEG/PNG` images, `3` `MP4` videos, and `3` `PDF` files**) with **NO login wall, NO OTP gate, and NO blockage** (server-side MIME/signature validation, size checks, and malware scanning/quarantine still apply).
* Guest submission requires mobile number and email in the current release. No OTP is required at the moment of guest submission.
* Submission confirmation email includes the citizen-submitted grievance details, but excludes evidence attachments and internal staff notes.
* The receipt can be downloaded or printed immediately after successful submission only. It cannot later be downloaded by entering the Grievance ID.
* Guest tracking uses the Grievance ID only. Do not reintroduce mobile-number lookup.
* Guest cannot edit or withdraw a submitted grievance. A guest may later register and link the grievance after ownership verification; the original Grievance ID, status, SLA, evidence and history remain unchanged.
* Guest clarification response is through a secure email link tied to that grievance, not an unrestricted chat channel.

### 3.3 Registered Citizen Journey

```text
[Citizen Homepage] → [Login / Register]
      ↓
[Email + Password / Mobile + Password / Google]
      ↓ first-time email verification or missing profile completion as applicable
[Citizen Dashboard]
      ├── My Grievances → [List + date filter] → [Grievance Detail]
      ├── New Grievance → [Common Intake Flow]
      ├── Drafts → [Resume / Delete draft]
      └── Profile → [Edit profile / Verify email or mobile change]

[New Grievance]
      ↓
[Form + AI pre-submission analysis + citizen review]
      ↓
[Declaration + Submit]
      ↓
[Receipt + email confirmation]
      ↓
[My Grievances / Timeline]
```

#### Registered Citizen Dashboard

| Screen | Displayed information / actions |
| :--- | :--- |
| **Dashboard** | Total, Pending, In Progress, Resolved and Rejected counts; entry point to My Grievances and New Grievance. |
| **My Grievances** | Own linked grievances, Grievance ID, title, category, current status, submission date and approved public-safe progress. |
| **Grievance Detail** | Citizen-submitted information, category, location at permitted precision, evidence metadata, current status, responsible department name and timeline. |
| **Timeline** | Completed steps with backend timestamps, current step and applicable upcoming step. No internal staff notes. |
| **Drafts** | Autosaved incomplete forms. Citizen can resume or delete before submission. |
| **Profile** | Editable profile. Email/mobile changes require re-verification. |
| **Account Security** | Password reset and account deletion flow; deletion requires OTP immediately before confirmation. |

> **[v2 Sync Note — Citizen Dashboard Additions]**  
> - **Account Security** also includes in-dashboard **`Change My Password`** anytime (verifying Current Password + New + Confirm, online-only, audit log, email alert, revoke other sessions).  
> - **No Citizen Login/Device History (`v8.2`):** Do NOT display login/device/account activity history on the Citizen Dashboard.  
> - **Demo Profile Only (HackFusion 4):** When `APP_PROFILE=hackfusion_demo`, a citizen dispute/reopen trigger (`POST /api/v1/grievances/{id}/disputes`) is enabled on resolved cases. In Production Government Baseline (`v5.4`), citizen tracking remains strictly **read-only** with zero manual `"Not Solved"` / dispute buttons.

#### 30-Minute Edit and Withdrawal Window

* Only a logged-in citizen may edit or withdraw a submitted grievance within the first 30 minutes.
* Guest submissions are excluded from this feature.
* After 30 minutes the grievance is locked for citizen editing and withdrawal.
* Every permitted edit stores the previous and new values, actor and timestamp. Withdrawal is an auditable event, not silent deletion.
* After the window expires, no citizen correction-request workflow is introduced unless separately approved.

### 3.4 Common Grievance Form

| Form section | Fields / behaviour |
| :--- | :--- |
| **Contact** | Guest: mobile and email. Registered: verified account contact details, with confirmation of the contact route. |
| **Location** | State, District, Taluka, Village/City, Ward where applicable, full address/landmark; optional GPS; map-based issue location if enabled. |
| **Issue** | Issue title and detailed description. Citizen can type or use voice input. |
| **Category** | Citizen selects a category and sees AI-suggested category. Category must resolve to an official Category Master ID. |
| **Evidence** | Up to 10 images, 3 videos and 3 PDFs. Approved formats: JPG/JPEG, PNG, MP4 and PDF. |
| **Review** | AI summary, category suggestion, location extraction, urgency, missing details, possible duplicate *(see `[v2 Sync Note]` below — `v6.0` removes citizen duplicate prompt)* and uncertainty indicators. |
| **Declaration** | **Three required declarations.** Checkbox is not preselected. Store declaration version/text ID, acceptance and timestamp. |

> **[v2 Sync Note — Confirming 3 Required Unticked Declarations (`AppFlow p. 6` + `v6.7`)]**  
> All **3 required declarations** must remain **unchecked by default** before submission:  
> 1. Information submitted is accurate to the best of the citizen's knowledge.  
> 2. Uploaded evidence relates directly to the grievance.  
> 3. False or misleading information may carry applicable consequences.  
> Store declaration text/version ID, acceptance state, backend timestamp, and grievance reference.

#### Evidence Upload Behaviour

* Show allowed formats, maximum count and remaining slots before upload.
* Validate file extension, MIME type and file signature on the server. Apply malware scanning and safe storage controls.
* Reject excess or unsupported files with a clear reason. Never silently replace or delete an existing attachment.
* After final submission, citizen cannot add further evidence in the current release.
* Do not expose private object-storage URLs. Use authorised, time-limited access where required.

> **[v2 Sync Note — Multimodal Intake UX (`VoiceRecorder` & `VisionUploader`)]**  
> - **Voice Input:** Hybrid live browser speech preview (`mr-IN` / `hi-IN` / `en-IN`, non-authoritative) → upload audio blob to backend **Whisper STT** → populate **editable Citizen Transcript Review Box** with original audio player retained. Manual text fallback always available if mic/STT fails.  
> - **Evidence Cards:** Display per-file progressive badges: `Uploading` → `Scanning for Malware` → `Verified Clean` | `Rejected / Quarantined — Reason`.

### 3.5 AI Pre-Submission Review Screen

| AI result | Citizen-facing behaviour |
| :--- | :--- |
| **Structured summary** | Display in the citizen's selected language where supported. Allow citizen correction before submission. |
| **Suggested category** | Show category name and explanation. Citizen may confirm or select another valid category. |
| **Missing information** | Ask concise follow-up questions. Keep unanswered or uncertain facts clearly marked. |
| **Location extraction** | Show extracted location for confirmation. Do not invent a missing village, ward or address. |
| **Urgency / priority signal** | Explain that the system is assessing urgency. Final official priority is subject to policy and authorised review. |
| **Potential duplicate** | *(Original `AppFlow v1.0` text:)* Show a non-blocking possible-match notice without exposing another citizen's identity or private details. **→ `[v2 Sync Note — OVERRIDDEN BY PRD v6.0]`** *Do NOT show duplicate notices or ask the citizen to decide duplicates on the pre-submission screen; route duplicate candidates exclusively to authorised Officers post-submission.* |
| **Sensitive / low confidence** | Explain that additional officer review may be needed. Never ask the citizen to bypass the review. |

> **Submission boundary:** AI analysis before final submission does not create a grievance record or Grievance ID. The backend creates the official grievance only after the citizen confirms the review, accepts the declaration and presses final Submit.

---

## 4. Grievance Processing Flow Inside the System

### 4.1 End-to-End Backend and Agent Workflow

```text
Citizen final Submit
   ↓
{API validates identity / guest contact / declaration / payload / files}
   ↓
{Database transaction creates Grievance ID + Submitted event + audit}
   ↓
{Persistent workflow job is enqueued}
   ↓
[Intake & Language Agent]
   ↓
[Category / Department Agent] ── reads Category Master
   ↓
[RAG Agent] ── retrieves historical cases as supporting evidence
   ↓
[Duplicate Agent] ── semantic + location + time candidates
   ↓
[Priority / SLA Risk Agent]
   ↓
[Policy Gate Agent]
   ├── Sensitive / identity-hiding / low confidence / restricted → [Pending Officer Review]
   ├── Missing or invalid master mapping → [Exception / Admin review queue]
   └── Allowed action under explicit policy → [Backend validates action]
   ↓
{Backend resolves department and jurisdiction; records assignment}
   ↓
{Audit event + timeline event + notification event}
   ↓
[Officer / Department Head Queue]
   ↓
[Human decision and operational work]
   ↓
[Resolution evidence / verification where local workflow requires]
   ↓
{Authorised backend status transition}
   ↓
[Citizen-safe timeline and public tracking updated]
```

> **[v2 Sync Note — Unified 8-Node LangGraph Mapping (HackFusion 4 `§4` × 12 PRD Sub-Capabilities)]**  
> The 8 workflow stages shown above map cleanly onto **8 focused LangGraph nodes** delivering 100% of all 12 PRD agent capabilities:  
> 1. **Intake Agent** (Language & Speech + Intake/Extraction)  
> 2. **Classification Agent** (Category Master + advisory Evidence Analysis)  
> 3. **RAG / Context Agent** (Historical/SOP retrieval, scope-filtered)  
> 4. **Duplicate Detection Agent** (Semantic + location + time candidate linking, never deletes/blocks)  
> 5. **Policy & Compliance Agent** (Policy Validation + Quality/Review Gate, exact `rule_ids`)  
> 6. **Priority & SLA Agent** (Severity/urgency/affected-population/recurrence + internal SLA breach prediction)  
> 7. **Department Routing Agent** (`Village/Ward → Taluka → District → Department` recommendation)  
> 8. **Action & Workflow Agent** (Controlled tool execution + notification outbox, backend-validated)  
> Explicit graph outcome states include: `NEEDS_MORE_INFO`, `AWAITING_CITIZEN_CONFIRMATION`, `HUMAN_REVIEW`, `READY_FOR_ROUTING`, `ASSIGNED`, `ESCALATED`, `CLOSED_BY_AUTHORISED_HUMAN` (plus Demo Profile flags `RESOLVED_PENDING_CITIZEN_CONFIRMATION` and `REOPENED`).

### 4.2 Agent Responsibilities and Boundaries

| Agent / service | Reads | Produces | Must not do |
| :--- | :--- | :--- | :--- |
| **Intake / Language** | Citizen text, transcript, permitted files | Structured draft, language, extracted fields, missing information | Create official grievance or invent facts. |
| **Category / Department** | Category Master and complaint fields | Category ID and department recommendation | Create a category or override master data. |
| **RAG** | Historical grievance corpus and embeddings | Similar case IDs, scores and short evidence summaries | Treat precedent as policy or expose other citizens' personal data. |
| **Duplicate** | Complaint text, broad location, time and candidate cases | Possible incident match and confidence | Block submission, merge records or remove individual Grievance IDs. |
| **Priority / SLA Risk** | Policy SLA values, case fields and historical duration data | Priority recommendation and breach-risk alert | Change official SLA or silently pause/reset/extend it. |
| **Policy Gate** | Category Master flags, confidence, action type and rules | Allow / hold / human review with policy reason | Auto-reject, decide legal liability or auto-close sensitive cases. |
| **Routing** | Department directory and jurisdiction mapping | Eligible department/assignee recommendation | Assign outside jurisdiction or bypass backend validation. |
| **Notification** | Confirmed backend events and approved templates | Delivery job and delivery result | Send based only on an uncommitted AI suggestion. |

### 4.3 Status Lifecycle

| Status | Entry condition / owner |
| :--- | :--- |
| **Submitted** | Backend has accepted final submission and created the official record. |
| **Under AI Analysis** | Background analysis is running after submission. |
| **Pending Officer Review** | Policy, sensitivity, uncertainty or exception requires an authorised human. |
| **Assigned** | Backend has recorded an eligible assignment. |
| **In Progress** | Authorised officer has begun official handling. |
| **Resolved** | Authorised workflow has confirmed resolution; verification by a higher-level officer applies only where local process requires it. |
| **Rejected** | Only an authorised human decision. AI cannot automatically reject. |
| **Closed** | Only through an authorised and policy-compliant closure action. |

> **Important:** *Clarification Requested* is a **timeline event**, not a separate status. A *citizen response* is also a **timeline event**. Clarification does **not** pause, reset, extend or otherwise alter the SLA.

```mermaid
stateDiagram-v2
    [*] --> Submitted: "Final submit + declaration + DB commit"
    Submitted --> UnderAIAnalysis: "Enqueue persistent job"
    UnderAIAnalysis --> PendingOfficerReview: "Sensitive / low conf / exception / policy hold"
    UnderAIAnalysis --> Assigned: "Permitted route validated by backend"
    PendingOfficerReview --> Assigned: "Authorised human review + route"
    PendingOfficerReview --> Rejected: "Higher-level authorised human decision"
    Assigned --> InProgress: "Authorised officer begins work"
    InProgress --> InProgress: "Timeline event: Clarification Req / Reply (SLA unchanged)"
    InProgress --> Resolved: "Resolution evidence (+ optional higher verification)"
    InProgress --> Rejected: "Officer recommends -> Higher reviewer approves"
    Resolved --> Closed: "Authorised closure action"
    Rejected --> Closed: "Final archived record (new topic = new ID)"

    state "HackFusion Demo Profile Flag ONLY (v5.4 suppresses in prod)" as DemoFlag {
        Resolved --> RESOLVED_PENDING_CITIZEN_CONFIRMATION
        RESOLVED_PENDING_CITIZEN_CONFIRMATION --> REOPENED: "Citizen dispute filed"
        REOPENED --> InProgress: "Re-assigned with full audit trail"
    }
```

> **[v2 Sync Note — `v5.4` Prod Baseline vs HackFusion 4 Demo Profile]**  
> - **Production Government Baseline (`v5.4`):** Strictly enforces the **8 official statuses** above; citizens have read-only timeline tracking and **cannot** manually mark `"Not Solved"` or trigger reopen.  
> - **HackFusion 4 Demo Profile (`APP_PROFILE=hackfusion_demo`):** Enables feature-flagged states `RESOLVED_PENDING_CITIZEN_CONFIRMATION` and `REOPENED` via `POST /api/v1/grievances/{id}/disputes` and `POST /api/v1/grievances/{id}/reopen` (`citizen_disputes` table) with immutable audit trail.

### 4.4 Routing and Assignment

1. Backend maps the issue location to the eligible jurisdiction using the configured location hierarchy and official directory.
2. Category Master provides the responsible department mapping and applicable policy fields.
3. System proposes an eligible first-level route, such as `Village/Ward → Taluka → District → Department`, according to the approved routing matrix.
4. Backend validates department, jurisdiction, active assignee and role eligibility before writing an assignment.
5. First-level Officer notification is created only after the final submission and relevant AI/policy checks.
6. Reassignment is performed by an authorised Department Head or Admin, with reason, previous assignee, new assignee, actor and timestamp recorded.
7. Reassignment does not reset the SLA, status, evidence or grievance history.

> **[v2 Sync Note — Shared Workspace & No Mandatory Acceptance Gate (`v7.1`, `v7.4`, `v7.5`)]**  
> Newly assigned grievances appear immediately in the authorised team's shared operational queue with **one primary responsible Officer** and **no mandatory officer acceptance gate**. Authorised teammates may collaborate/assist without transferring primary ownership or resetting SLA.

### 4.5 Human Review Queue

* Queue cards show Grievance ID, category, location at permitted precision, AI summary, confidence, policy-gate reason, possible duplicate group, priority and SLA status.
* Reviewer opens the case and can inspect the original citizen text, AI-extracted fields, retrieved case references, policy flags and audit history.
* Reviewer actions: approve a permitted recommendation, reject a recommendation, return for clarification, correct a field, change priority with reason, reassign where authorised, or escalate according to role permissions.
* Each review action records reviewer identity, role, action, reason, before/after values, timestamp and related AI recommendation.
* Sensitive cases must never be auto-closed. No AI agent may self-approve its own high-impact recommendation.

---

## 5. Officer and Department Head Application Flow

### 5.1 Officer Dashboard

| Module | Behaviour |
| :--- | :--- |
| **Overview** | Assigned/open workload, due soon, overdue, priority distribution and recent activity. |
| **My Queue** | Filter by status, priority, category, due date, location and assignment. |
| **Grievance Detail** | Original complaint, approved AI summary, evidence, category, policy flags, similar cases, duplicate candidates, SLA and timeline. |
| **Clarification** | Request specific information from a logged-in citizen or send a secure guest email link. |
| **Work Update** | Add staff-only note, update progress and attach authorised work evidence. |
| **Resolution** | Submit resolution details and evidence; higher-level verification only where local workflow requires. |
| **Assignment** | View current assignment and eligible reassignment options if role permits. |
| **Reports** | Operational reports permitted by role and scope. |

> **[v2 Sync Note — Officer Restrictions (`v8.3`)]**  
> - **Personal-Only Overview Stats:** An Officer's overview shows **only** that signed-in Officer's own stats — never department totals or peer performance.  
> - **Assistance Request:** An Officer can request assistance from another authorised Officer inside scope without transferring primary ownership.  
> - **No Direct Rejection:** Officer submits a **rejection recommendation**; backend rejects any direct Officer `Rejected` transition.

### 5.2 Officer Handling Journey

```text
[Officer Login]
   ↓ password + email OTP
[Officer Dashboard]
   ↓ Open My Queue / Review Queue
[Queue + filters]
   ↓ Select grievance
[Grievance Detail]
   ├── Review original complaint and evidence
   ├── Review AI summary, category, confidence and policy reason
   ├── Review RAG evidence and possible duplicates
   ├── Review priority and official SLA
   └── Review assignment and history
   ↓
(Can officer act under current role and policy?)
   ├── No → [Request authorised review / escalate]
   └── Yes
        ├── [Start work / add staff note]
        ├── [Request clarification] → [Await citizen response as timeline event]
        ├── [Recommend reassignment] → [Authorised approver]
        └── [Submit resolution + evidence]
                  ↓
            {Backend validates transition}
                  ↓
            [Resolved or verification step per local workflow]
                  ↓
            [Timeline / audit / citizen-safe tracking updated]
```

### 5.3 Department Head Dashboard and Actions

* Department-level overview of total workload, new cases, in-progress cases, due-soon cases, overdue cases and priority distribution.
* View eligible officers, workloads and assignment history.
* Assign or reassign a grievance to an eligible Officer with a recorded reason.
* Review sensitive, low-confidence, critical-priority and interdepartmental cases within the authorised approval matrix.
* Monitor SLA risk and escalation alerts. AI prediction is shown separately from the official SLA deadline.
* Review department performance reports and export permitted data.
* Department Head does not gain unrestricted Super Admin or Developer Admin privileges.

---

## 6. Taluka, District and State-Level Admin Flows

### 6.1 Taluka Admin

```text
[Taluka Admin Login + OTP]
   ↓
[Taluka Dashboard]
   ├── Local grievance overview
   ├── Taluka queue / overdue / unresolved issues
   ├── Local map and workload monitoring
   ├── Manage permitted local staff accounts
   ├── Monitor Officer and Department activity
   └── Local reports and exports
```

All account and operational actions are checked against assigned Taluka scope.

### 6.2 District Admin

```text
[District Admin Login + OTP]
   ↓
[District Dashboard]
   ├── District-wide overview
   ├── Taluka comparison and unresolved issue map
   ├── District workload / SLA / escalation monitoring
   ├── Manage permitted District / Taluka operational users
   ├── Review local staffing and workload
   └── District reports and exports
```

Backend rejects all actions outside the assigned District scope.

### 6.3 State-Level Admin

```text
[State-Level Admin Login + OTP]
   ↓
[State Dashboard]
   ├── State-wide grievance and SLA overview
   ├── District / Taluka comparison
   ├── State map and hotspot monitoring
   ├── Manage District / Taluka Admins within delegated scope
   ├── Monitor departments and unresolved public issues
   └── State reports and exports
```

All actions remain within the assigned State and delegated permission set.

### 6.4 Shared Local Administration Behaviour

* User creation, blocking, deactivation and role changes must be restricted to the administrator's jurisdiction and permitted account types.
* Administrative actions must be audited with actor, target account, scope, before/after state, reason and timestamp.
* Admin dashboards may display operational information but must not expose citizen identity or precise private location on public-facing maps.
* Workload transfer during leave, inactivity or overload preserves the original assignment and complete assignment history.

---

## 7. Super Admin Application Flow

### 7.1 Super Admin Dashboard Modules

| Module | Purpose |
| :--- | :--- |
| **System Overview** | Global operational status, aggregate grievance counts, workload and SLA trends. |
| **Admin Accounts** | Create, edit, block, deactivate, reactivate, replace and delete admin accounts as authorised. |
| **Role and Permission Management** | Manage roles, permissions and delegation policies. |
| **Organisation / Jurisdiction Setup** | Manage approved state, district, taluka and department structures. |
| **Policy and Workflow Configuration** | Manage approved configuration values with change history and approval controls. |
| **Security and Access Logs** | Review admin logins, failed attempts, OTP events, sessions and privileged actions. |
| **Audit Logs** | Search and export authorised human and AI action logs. |
| **System Reports** | Global operational and governance reports. |

### 7.2 Privileged Account-Management Flow

```text
[Super Admin Login + password + email OTP]
   ↓
[Super Admin Dashboard]
   ↓ Admin Accounts
[Search / filter account]
   ↓ Select account
[Account Detail]
   ├── Create account
   ├── Edit role / scope
   ├── Reset password
   ├── Block / deactivate
   ├── Reactivate / replace
   └── Delete where permitted
        ↓
[Confirm action + mandatory reason]
        ↓
{Backend verifies Super Admin permission + policy}
        ↓
{Transaction updates account + writes immutable audit event}
        ↓
{Notification / session revocation where applicable}
        ↓
[Updated account state + audit reference]
```

> **Separation of duties:** Super Admin controls government/business administration and platform configuration. Developer Admin controls technical platform operations. These are separate roles and must not share credentials or silently perform each other's responsibilities.

---

## 8. Developer Admin Application Flow

### 8.1 Developer Admin Dashboard Modules

| Module | Purpose |
| :--- | :--- |
| **Platform Health** | Backend/API health, database connectivity, queue depth, worker health and service errors. |
| **AI Workflow Monitor** | LangGraph runs, agent hand-offs, tool-call outcomes, retries, latency and failure categories. |
| **Observability** | Trace search and operational dashboards. Show concise decision summaries, not private chain-of-thought. |
| **Integration Health** | Email provider, object storage, model provider, webhook and map/geocoding integration status. |
| **Data Operations** | Dataset import status, schema validation, vector indexing and controlled data maintenance. |
| **Security Operations** | Technical access logs, security alerts, dependency and vulnerability status. |
| **Backup / Recovery** | Backup status, restore-test evidence and disaster-recovery runbooks. |
| **Release Management** | Build, deployment, environment and rollback status when online deployment is later approved. |

### 8.2 Technical Incident Flow

```text
[Developer Admin Login + OTP]
   ↓
[Technical Operations Dashboard]
   ↓
(Alert / incident selected)
   ↓
[Inspect service health, logs, traces and recent changes]
   ↓
(Is it a platform defect or a grievance-policy decision?)
   ├── Platform defect → [Technical investigation / fix / test / release]
   └── Grievance decision → [Refer to authorised government role]
   ↓
[Record incident, impact, remediation, reviewer and closure evidence]
```

* Developer Admin must not decide whether a citizen grievance is valid, rejected, resolved or legally liable.
* Technical changes that affect policy, data, permissions or workflow require controlled approval and audit.
* Production personal data must not be copied into development or public observability dashboards without an approved, protected process.

### 8.3 `[v2 Sync Note]` Agent Observability View & HackFusion 4 Demo Flows

#### Agent Observability View Flow (`DEV-02` / `GET /api/v1/agents/runs/{run_id}`)

```mermaid
flowchart LR
    Select["Authorised Staff / Dev Admin Opens Grievance or Run ID"]
    Select --> Call["GET /api/v1/agents/runs/{run_id}"]
    Call --> Check{"Langfuse / LangSmith\nConfigured?"}
    Check -->|"Yes"| Trace["Render 8-Node LangGraph Trace\n(RAG refs, Policy rule_ids, Tool outcomes, Latency, Confidence)"]
    Check -->|"No"| Fallback["Show graceful banner:\n\"Observability not configured\"\n+ DB-stored structured run summary"]
    Trace --> Guard["Strict Privacy Rule:\nZERO hidden chain-of-thought (CoT)\nZERO secrets / OTPs / redacted PII"]
    Fallback --> Guard
```

#### HackFusion 4 Mandatory Demo Scenarios (`A`, `B`, `C`)

| Scenario | Trigger | System & Agent Flow | Expected Verified Result |
| :--- | :--- | :--- | :--- |
| **Scenario A — Routine Permitted Automation** | Non-sensitive complete grievance (`mr`/`hi`/`en`) | 8-node LangGraph classifies → RAG retrieves precedent → Policy Gate `allow` → SLA estimate → Route → permitted mock tool action (`work_orders` / `notification_outbox`) | Timeline updated, trace visible, simulated event stored in local `notification_outbox` (zero real external contact). *(Auto-resolution only where configured policy permits.)* |
| **Scenario B — Sensitive Case Policy Block** | Sensitive category / identity-hiding flag | Policy & Compliance Agent emits `human_review` + exact `rule_ids`, blocks auto-close/auto-reject → routes to authorised Officer/Reviewer queue | Reporter identity hidden from unauthorised roles; trace prints exact blocked action + rule ID; never auto-closed. |
| **Scenario C — Duplicate Linking or Proactive SLA Escalation** | Two similar reports from distinct citizen IDs OR approaching SLA deadline | Duplicate Agent surfaces candidates to Officer (`related_grievances` link — **never** deletes either ID) **OR** SLA job fires proactive escalation alert | Both Grievance IDs remain independent with own timeline/SLA; trace shows similarity/SLA evidence & backend state. |

---

## 9. Clarification, Escalation, Duplicates and Interdepartmental Flows

### 9.1 Clarification Request

```text
[Officer opens grievance]
   ↓
[Request clarification + specify question]
   ↓
{Backend creates clarification timeline event}
   ├── Registered citizen → [Authenticated Citizen Workspace response]
   └── Guest → [Secure email link tied to grievance]
   ↓
[Citizen response stored as timeline event]
   ↓
[Officer notified through approved internal workflow]
   ↓
[Officer continues handling]
```

> A clarification request does not create a new official status and does not pause, reset or extend the SLA. If the citizen does not respond, the system does not automatically reject or close the grievance.

### 9.2 SLA Reminder and Escalation

```text
{Scheduled backend job evaluates official SLA deadline}
   ↓
(Approaching deadline / overdue / predicted breach?)
   ├── No → [Continue monitoring]
   └── Yes
        ↓
   [Create alert with reason and evidence]
        ↓
   [Notify authorised next authority]
        ↓
   [Record escalation event]
        ↓
   [Current owner and status remain unchanged unless authorised action occurs]
```

### 9.3 Duplicate / Incident Grouping

```text
[New grievance accepted with unique Grievance ID]
   ↓
[Duplicate Agent searches semantic + time + broad location candidates]
   ↓
(Potential related incident?)
   ├── No → [Continue as standalone grievance]
   └── Yes → [Show candidate group to authorised Officer]
                    ↓
              [Officer confirms or rejects linkage]
                    ↓
              [Incident ID linked while each Grievance ID remains independent]
```

* AI never silently merges, rejects, blocks or closes a grievance because it resembles another.
* Each citizen retains an individual Grievance ID, status, SLA, assignment history and timeline.
* Other complainants' identities, contact details, precise addresses and restricted attachments are never exposed.

### 9.4 Interdepartmental Transfer

```text
[Officer / Department Head identifies multi-department issue]
   ↓
[AI recommends primary and supporting departments]
   ↓
[Authorised human reviews recommendation]
   ↓
[Select transfer / supporting department + reason]
   ↓
{Backend validates transfer authority and department mapping}
   ↓
[Preserve original Grievance ID, history and SLA rules]
   ↓
[Track department-specific work and notify Department Heads]
```

---

## 10. Notification and Communication Flows

| Event | Current release behaviour | Important boundary |
| :--- | :--- | :--- |
| **Final submission** | Send confirmation email and create receipt. | Triggered only after backend commit. |
| **Assignment / reassignment** | Create approved internal notification event. | Recipient determined by backend permissions and routing. |
| **Citizen progress emails** | Not included as routine notifications in current release. | Citizen sees progress through tracking / workspace. |
| **Clarification request** | Registered citizen workspace or secure guest email link. | Not general chat. |
| **SLA / escalation** | Internal alert to authorised staff. | AI risk alert is separate from official deadline. |
| **Support request** | Citizen may email JanMitra support for platform/service issues. | Not a substitute for submitting a grievance. |

SMS, WhatsApp and in-app citizen notifications are future options, not assumed current-release features. Hackathon dataset contact emails, phone numbers and webhook IDs are synthetic placeholders and must never be contacted.

> **[v2 Sync Note — HackFusion 4 Local Mock `notification_outbox` / Webhook]**  
> - **Production Government Baseline:** Remains strictly **Email-only** (zero routine citizen status/progress emails; `v5.5`).  
> - **Local Hackathon Demo Mode (`APP_PROFILE=hackfusion_demo`):** Simulated email, WhatsApp, and webhook notifications route **exclusively** into a local **`notification_outbox`** database table and mock webhook adapter (`MOCK_WEBHOOK_BASE_URL=http://localhost:8000/mock-webhooks`). **Zero real external emails/SMS/WhatsApp messages or placeholder contacts are ever dispatched.**

---

## 11. Maps, Evidence and Public Tracking

### 11.1 Ground-Level Monitoring

* Taluka and District dashboards show unresolved issues by village, ward, taluka and district, subject to access scope.
* Show department, assigned Officer where authorised, work start, last activity, status, overdue state and approved before/after evidence.
* State-Level Admin sees statewide patterns and comparisons.
* AI may flag repeated issues, inactivity, unresolved clusters or unsupported completion for human review.
* Public map views must not reveal citizen identity, exact private address, sensitive grievance content or restricted evidence.

### 11.2 Public Tracking Page

| Visible | Not visible |
| :--- | :--- |
| Grievance ID, submission date, approved status and citizen-safe timeline. | Citizen name, email, mobile, exact private address, evidence files and internal staff notes. |
| Responsible department name and progress milestones. | Officer names, personal contact details or private staff information. |
| Public-safe location precision if approved. | Sensitive case details or other complainants' records. |

### 11.3 Evidence Viewing

* Only authorised users may view protected evidence.
* Evidence access is logged where required by the security/audit design.
* Use private storage and short-lived authorised access rather than permanent public URLs.
* AI image/video assessments are labelled as AI-generated observations and never presented as verified facts.

---

## 12. Error, Retry and Recovery Paths

| Failure | Required application behaviour |
| :--- | :--- |
| **Network interruption during form entry** | Preserve local form state where safe; show retry. Do not create a duplicate submission. |
| **Submission response timeout** | Use an idempotency key and let the client check submission result before retrying. |
| **AI provider unavailable** | Keep the submitted grievance safe. Queue/retry analysis or move to a controlled manual-review fallback. |
| **Background worker crash** | Persist job state, retry safely and prevent duplicate side effects. |
| **Database unavailable** | Return a controlled error; do not claim submission succeeded unless the transaction committed. |
| **File upload failure** | Identify failed file, preserve other successful uploads and allow safe retry within limits. |
| **Email delivery failure** | Keep the grievance committed; log delivery failure and retry under configured policy. |
| **Map/geocoding failure** | Allow manual location selection; do not invent coordinates or block unrelated submission fields. |
| **Permission denied** | Show access-denied state; write security/audit event as configured; do not reveal protected record data. |
| **Concurrent update** | Use version checks/optimistic locking; ask the user to refresh or reconcile instead of overwriting silently. |

### 12.1 Global Loading, Empty and Error States

* Every list page must distinguish loading, empty, filtered-empty, error and permission-denied states.
* Every write action must show pending state and prevent accidental double-click submission.
* On successful write, display the backend-confirmed result and reference ID.
* On failed write, preserve user input where possible and show whether the action was not committed or its result is still being checked.
* Never display a success toast before the backend confirms success.

---

## 13. Screen Inventory for Design and Development

| Screen ID | Screen name | Role | Core purpose |
| :--- | :--- | :--- | :--- |
| **CIT-01** | Public Homepage | Guest / Citizen | Entry points, language, help, privacy, terms. |
| **CIT-02** | Citizen Login | Citizen | Email/mobile + password, Google sign-in. |
| **CIT-03** | Citizen Registration | Citizen | Profile fields, email verification. |
| **CIT-04** | Guest Contact | Guest | Mobile and email collection. |
| **CIT-05** | Grievance Intake | Guest / Citizen | Location, issue, category, voice/text, evidence. |
| **CIT-06** | AI Follow-up | Guest / Citizen | Missing/unclear detail questions. |
| **CIT-07** | AI Review | Guest / Citizen | Summary, category, location, urgency, duplicates *(see `[v2 Sync Note]`: `v6.0` hides duplicate prompts from citizens)*, confidence. |
| **CIT-08** | Declaration & Submit | Guest / Citizen | Required declarations (3 unticked) and final submission. |
| **CIT-09** | Submission Receipt | Guest / Citizen | Grievance ID, immediate print/download, email confirmation. |
| **CIT-10** | Public Tracking | Guest / Citizen | Grievance ID-only public-safe tracking. |
| **CIT-11** | Citizen Dashboard | Citizen | Counts, recent grievances, quick actions. |
| **CIT-12** | My Grievances | Citizen | List, date filter, status and details. |
| **CIT-13** | Grievance Detail | Citizen | Own grievance and public-safe timeline. |
| **CIT-14** | Drafts | Citizen | Resume or delete incomplete drafts. |
| **CIT-15** | Citizen Profile | Citizen | Edit profile and re-verify contact changes. |
| **CIT-16** | Account Security | Citizen | Password reset, in-dashboard `Change My Password` `[v2]`, and OTP-protected account deletion. |
| **STF-01** | Staff Login | All staff | Password + email OTP (no signup, no role dropdown, 5-fail `300s` lockout `[v2]`). |
| **STF-02** | Officer Dashboard | Officer | My queue, workload, SLA and alerts *(personal-only stats per `v8.3` `[v2]`)*. |
| **STF-03** | Officer Queue | Officer | Filters, sorting and case list. |
| **STF-04** | Grievance Detail / Review | Officer | Complaint, AI output, policy, evidence, RAG, audit. |
| **STF-05** | Clarification Composer | Officer | Question and secure delivery route. |
| **STF-06** | Work Update | Officer | Progress, staff note and evidence. |
| **STF-07** | Resolution | Officer | Resolution statement and evidence submission. |
| **STF-08** | Department Dashboard | Department Head | Department workload and assignment oversight. |
| **ADM-01** | Taluka Dashboard | Taluka Admin | Local operations and map. |
| **ADM-02** | District Dashboard | District Admin | District and taluka operations. |
| **ADM-03** | State Dashboard | State-Level Admin | State-wide oversight. |
| **ADM-04** | User Management | Scoped Admin | Permitted local account management. |
| **SA-01** | Super Admin Dashboard | Super Admin | Global administrative overview. |
| **SA-02** | Admin Account Management | Super Admin | Create, edit, block, reset, reactivate, replace, delete. |
| **SA-03** | Roles & Permissions | Super Admin | Role, permission and delegation setup. |
| **SA-04** | Policy / Configuration | Super Admin | Controlled policy and workflow configuration. |
| **SA-05** | Audit & Security Logs | Super Admin | Privileged access and action history. |
| **DEV-01** | Developer Admin Dashboard | Developer Admin | Technical health. |
| **DEV-02** | AI Workflow Monitor | Developer Admin | Agent runs, failures, retries, traces (`"Observability not configured"` fallback `[v2]`). |
| **DEV-03** | Integration Monitor | Developer Admin | Provider and connector health. |
| **DEV-04** | Data Operations | Developer Admin | CSV import, schema and vector index status. |
| **DEV-05** | Backup / Recovery | Developer Admin | Backup and restore evidence. |
| **DEV-06** | Release / Incident Operations | Developer Admin | Technical incident and release records. |

---

## 14. Key Data Objects Used by Application Flows

| Object | Purpose / key relationship |
| :--- | :--- |
| **User / Account** | Citizen or staff identity, verification state, account status and role. |
| **Role / Permission / Scope** | Capabilities and jurisdiction boundaries resolved by backend. |
| **Grievance** | Official complaint record with unique Grievance ID, citizen/guest ownership, location, category, description and status. |
| **Grievance Revision** | Before/after citizen edits within the permitted 30-minute window. |
| **Evidence Asset** | Private file metadata, owner grievance, type, scan status and authorised access reference. |
| **Category Master** | Official category/subcategory, department mapping, SLA, sensitivity and policy flags. |
| **Department / Jurisdiction** | Department directory, responsible scope and eligible routing mapping. |
| **Assignment History** | Previous/new assignee, actor, reason and timestamp. |
| **Status / Timeline Event** | Backend-confirmed status transitions and citizen-safe progress events. |
| **AI Analysis / Agent Run** | Structured agent outputs, model, confidence, trace ID, tool calls and concise rationale. |
| **RAG Reference** | Historical case IDs, similarity scores and supporting evidence snippets. |
| **Incident Group** | Possible duplicate relationship; does not replace individual grievances. |
| **Clarification** | Question, secure response route, citizen response and timeline references. |
| **SLA / Escalation** | Official deadline, reminders, breach state, prediction and escalation history. |
| **Audit Event** | Actor type, actor ID, action, target, timestamp, reason and before/after values. |
| **Notification Event** | Confirmed backend event, recipient, template, attempt and delivery result. |

---

## 15. Frontend-to-Backend Interaction Contract

### 15.1 Standard Screen Request Lifecycle

```text
User action
  ↓
Frontend validates basic format and required input for usability
  ↓
Authenticated request or guest-scoped request to API
  ↓
Backend validates session / ownership / role / scope / policy
  ↓
Backend validates payload and current record version
  ↓
Database transaction commits official change
  ↓
Audit + timeline + outbox event are committed consistently
  ↓
API returns authoritative result + reference ID
  ↓
Frontend updates screen from server response
```

```mermaid
sequenceDiagram
    participant U as "User (Web / Mobile)"
    participant UI as "Frontend (ActionButton + isExecutingRef)"
    participant API as "FastAPI Backend (/api/v1/*)"
    participant DB as "PostgreSQL + Outbox"
    U->>UI: "Triggers action (Submit / Assign / Change Password)"
    UI->>UI: "Client usability check + synchronous isExecutingRef lock"
    UI->>API: "Request + Idempotency-Key + X-Correlation-ID + HttpOnly cookie / SecureStore token"
    API->>API: "Validate session, active state, RBAC, scope, policy, record version"
    alt "401 Unauthorised / Expired"
        API-->>UI: "401"
        UI->>UI: "Clear sensitive state, preserve safe draft, show SessionExpiredDialog"
    else "403 Forbidden"
        API-->>UI: "403"
        UI->>UI: "Keep session alive, show PermissionDeniedState"
    else "2xx Committed"
        API->>DB: "Atomic TX: official record + audit + timeline + outbox"
        DB-->>API: "Commit OK"
        API-->>UI: "Authoritative result + Reference ID"
        UI->>UI: "Transition Loading -> Success (check 1200ms) -> Idle"
    end
```

### 15.2 Suggested API Areas

| API area | Typical operations |
| :--- | :--- |
| **Authentication** | Register, login, verify email, OTP, reset password, session revoke, Google identity link. *(Plus `[v2]` `POST /api/v1/auth/change-password`, `GET/DELETE /api/v1/auth/sessions`.)* |
| **Citizen profile** | Read/update profile, verify contact changes, request account deletion. |
| **Grievances** | Create, read own, list own, edit within window, withdraw within window, public track by ID. |
| **AI analysis** | Create pre-submission analysis job, retrieve analysis result, answer follow-up, confirm draft fields. |
| **Evidence** | Upload, scan status, list metadata, authorise evidence access. |
| **Categories / Departments** | Read approved Category Master and department/jurisdiction data. |
| **Officer workflow** | Queue, grievance detail, clarification, work update, resolution, assignment requests. |
| **Administration** | Scoped user management, dashboards, configuration, role/permission management. |
| **Reports** | Filtered reports and controlled export. |
| **Audit / Observability** | Search permitted audit records and technical traces. |

Exact endpoint names, request schemas and response schemas are defined in the TRD and implementation API contract. The application flow document defines user-visible transitions and permission boundaries rather than duplicating every API field.

---

## 16. UI/UX Interaction Requirements

* Keep citizen submission linear and understandable: one clear primary action per step, visible progress and plain-language explanations.
* Use inline validation close to the relevant field. Do not wait until final submission to reveal simple formatting errors.
* Use clear distinction between citizen-provided information, AI-generated suggestions and official backend-confirmed status.
* Use badges and colours consistently for status and priority, with text labels so colour is never the only signal.
* Show dates and times in the user's configured locale while storing canonical timestamps in the backend.
* Support keyboard navigation, visible focus, readable contrast, scalable text and accessible form labels.
* On mobile, keep the main submit and continue actions reachable without hiding validation messages.
* Long-running AI analysis must show a meaningful processing state and allow safe navigation away if the job is persisted.
* Do not expose chain-of-thought. Show concise explanations, policy reason codes, evidence references and trace IDs to authorised reviewers.
* Use confirmation dialogs for destructive or privileged actions, with mandatory reason where required.

---

## 16A. `[v2 Sync Note]` Mobile App Flow Parity (`React Native / Expo` + `@janmitra/shared`)

All flows above apply identically on `iOS` and `Android` using the shared `@janmitra/shared` contract (`types`, `constants`, `adapters`, `validators`), with the following native lifecycle flows from [mobile-app/JanMitra_AI_Mobile_App_PRD.md](mobile-app/JanMitra_AI_Mobile_App_PRD.md):

### 16A.1 Predictive Android Hardware `BackHandler` (5-Tier Priority)

```mermaid
flowchart TD
    Back["Android Hardware Back Press"] --> T1{"Tier 1: Notification modal\nor bottom sheet open?"}
    T1 -->|"Yes"| C1["Close Notification / Bottom Sheet"]
    T1 -->|"No"| T2{"Tier 2: Manual / Tutorial /\nChangePassword / Detail modal open?"}
    T2 -->|"Yes"| C2["Close Active Modal"]
    T2 -->|"No"| T3{"Tier 3: Grievance Submission\nWizard active?"}
    T3 -->|"Yes"| C3["Close Wizard (confirm discard if unsaved!)"]
    T3 -->|"No"| T4{"Tier 4: On secondary tab\n(tab != 0)?"}
    T4 -->|"Yes"| C4["Navigate to root tab 0 (Home / Dashboard)"]
    T4 -->|"No"| T5{"Tier 5: Double-press\nwithin 2000ms?"}
    T5 -->|"No"| Toast["ToastAndroid: 'Press back again to exit JanMitra AI'"]
    T5 -->|"Yes"| Exit["Exit Application"]
```

### 16A.2 Native Session, Biometric Lock, Permissions & Offline Flow

| Native Flow | Exact Behaviour |
| :--- | :--- |
| **`AppState` `60s` Foreground Revalidation** | When returning to `'active'`, if `Date.now() - lastForegroundCheck > 60000ms`, silently call backend session check. On revoked/expired token: clear sensitive in-memory state, close modals, show `SessionExpiredDialog` (preserving safe non-sensitive local drafts). |
| **Optional Biometric App Lock (`expo-local-authentication`)** | Protects an *already authenticated* session (`biometricLockEnabled`, configurable `autoLockMinutes`). **NEVER** replaces server-side password + Email OTP MFA on fresh login or token expiry. |
| **On-Demand OS Permissions (`v8.8 §26.3`)** | Request **Microphone** (voice intake), **Camera/Gallery** (evidence), **Location/GPS** (optional complaint pin), and **Push Notifications** (**Staff operational alerts ONLY**) **only when the user taps that feature**. Always degrade gracefully if denied. |
| **`OfflineBanner` + `NetworkService.requireOnline()`** | Live `NetInfo` subscription (`isConnected && isInternetReachable`) drives persistent `OfflineBanner` with `"Retry"` probe. All consequential mutations (`Submit`, `Change Password`, `Assign`, `Escalate`, `Verify`, `OTP`) call `requireOnline()` hard guard — **never** create a Grievance ID or queue password/OTP updates offline. |
| **Secure Token Store** | Tokens stored exclusively in `expo-secure-store` (Android Keystore / iOS Keychain). `AsyncStorage` stores **only** non-sensitive UI prefs & logged-in draft metadata. |
| **Persistent Tab Mounting** | Previously visited tabs stay mounted (`mountedTabs`) so switching `Queue ↔ Dashboard` preserves scroll and filter state. |

---

## 17. Acceptance Checklist

- [ ] Guest can submit with required email and mobile, without OTP at submission.
- [ ] Registered citizen can sign in through approved methods and access only linked grievances.
- [ ] Citizen can track a grievance using Grievance ID and sees only public-safe fields.
- [ ] Guest cannot use later Grievance ID lookup to download the original receipt.
- [ ] Registered citizen can edit/withdraw only inside the 30-minute window; guest cannot.
- [ ] AI pre-submission analysis does not create the official grievance or Grievance ID.
- [ ] Final submission creates one unique grievance record and an auditable initial event.
- [ ] Category ID must exist in Category Master; AI cannot invent a category.
- [ ] Sensitive cases remain in human review and can never be auto-closed.
- [ ] AI cannot automatically reject a grievance or decide legal liability.
- [ ] RAG results are supporting evidence only and cannot override policy.
- [ ] Potential duplicate never blocks submission or silently merges records.
- [ ] Each duplicate-linked grievance retains its own ID, status, SLA and timeline.
- [ ] Clarification is a timeline event and does not pause or reset SLA.
- [ ] Non-response to clarification does not automatically reject or close the grievance.
- [ ] Officer and admin actions are checked by backend role and jurisdiction permissions.
- [ ] Every assignment/reassignment stores actor, reason, old/new assignee and timestamp.
- [ ] Escalation alert does not silently reassign or change official status.
- [ ] Public tracking and maps hide personal identifiers and private precise locations.
- [ ] Developer Admin cannot make grievance-merit decisions.
- [ ] All consequential AI and human actions have traceable audit events.
- [ ] Provider failure or worker crash does not lose a committed grievance.
- [ ] Notification is triggered only from confirmed backend events.
- [ ] All list and detail screens implement loading, empty, error and permission-denied states.

### `[v2 Sync Note]` Additional Acceptance Items

- [ ] **2 Login Doors + 1 Guest Path** enforced; zero public Staff/Admin signup, zero role dropdown, zero hardcoded demo credentials (`SEC-16`).
- [ ] **`Change My Password`** works anytime inside Citizen Profile and ALL 6 Staff/Admin dashboards (online-only, current-password check, audit log, email alert, field wipe).
- [ ] **3 required unticked declarations** enforced before final submit; zero duplicate question surfaced to citizen (`v6.0`).
- [ ] **Officer direct rejection blocked at backend (`v8.3`)**; Officer personal stats exclude peer/department totals.
- [ ] **Staff multi-device active sessions** list/revoke works; `5`-fail → `300s` lockout countdown works (server-tracked).
- [ ] **Agent Observability View** shows zero hidden CoT and falls back cleanly to `"Observability not configured"` when Langfuse/LangSmith unset.
- [ ] **HackFusion Scenarios A/B/C** verified deterministically with local mock `notification_outbox` / webhook (zero real external contact in Demo Mode).
- [ ] **Mobile Parity:** 5-tier Android `BackHandler`, `AppState` `60s` revalidation, biometric lock boundary, on-demand OS permissions, `OfflineBanner` + `NetworkService.requireOnline()`, and `expo-secure-store` verified.

---

## 18. Open Decisions Before UI Sign-Off

| Decision area | Current state |
| :--- | :--- |
| **Final visual design system, logo, colours, typography and responsive breakpoints** | Needs UI/UX sign-off. *(Note `[v2]`: typography `Manrope`/`Lato`/Devanagari & breakpoints locked structurally; brand colours remain open — HackFusion `"Civic Command Center"` palette is a proposed reference only.)* |
| **Exact screen layouts, components and field-level microcopy** | To be finalised in wireframes/prototypes. |
| **Map/geocoding provider and boundary dataset** | Open; online provider discussion deferred. |
| **Exact authentication provider and session configuration** | Technical provider decision open. |
| **Exact notification provider, sender identity and retry schedule** | Open. |
| **Exact file storage provider and malware scanning service** | Open. |
| **Role-by-role reviewer matrix, dual approval and delegation rules** | Open where not already explicitly defined. |
| **Official SLA values, holidays, reminder thresholds and escalation recipients** | Must be supplied/approved by authorised policy owner. |
| **Public tracking fields and location precision** | Requires privacy and policy sign-off. |
| **Online hosting, domain, DNS, production deployment and live release plan** | Intentionally deferred to a separate discussion. |

---

## 19. Implementation Hand-Off

1. UX team creates wireframes for the screen inventory and validates citizen, officer, local admin, Super Admin and Developer Admin journeys.
2. Product owner checks every wireframe against the approved PRD rules, especially guest vs registered citizen differences, 30-minute edit window, status rules and role boundaries.
3. Frontend team implements role-aware navigation and screen states, while treating backend permissions as authoritative.
4. Backend team implements APIs, state transitions, validation, transaction boundaries, audit events and persistent workflow jobs.
5. AI team implements structured agent outputs, policy-gated tools, traceability and human-review routing.
6. QA team maps every acceptance checklist item to positive, negative, permission, failure and recovery tests.
7. Security reviewer tests role bypass, IDOR/BOLA, session handling, file access, prompt injection and data leakage.
8. Only after these flows are validated should online hosting and deployment architecture be finalised.

## 20. `[v3 LOCKED]` Web Micro-Level Interaction, Recovery & Keyboard Flows (`20 Dec 2026`)
- **4-Login Routing (Supersedes Old 7-Role Split):** Public `Citizen` Login/Register (**self-signup allowed**) · Shared `Admin` Login (**NO signup, NO role dropdown, mandatory Email OTP MFA every login, `5`-fail / `300s` lockout**) resolving automatically to **`District / Municipal Admin`**, **`State Admin`**, or **`Developer Main Admin`** · **`Guest`** no-login ID-only path (`v8.1`). All 4 login roles support **`Change My Password`** anytime inside Profile / Operations.
- **Sticky Upper-Bar Navigation Flow:** Horizontal `JanMitraLogo` left (`205×51px → 180×45px` at `scrollY > 30px` desktop; `114×28px` mobile), pill search center (`180ms` debounce + `AbortController` + `ArrowUp`/`ArrowDown`/`Enter`), utility cluster right; solid `#F4E9DC` Ginger Cream Row 2 nav bar; zero glass/blur.
- **Web Form, Recovery & Edge-Case Flows:**
  - **Paste & Input Hygiene:** Auto-uppercase/strip spaces on Grievance ID paste; live char counters (`90%` warning); **never trim passwords**; trailing `Eye`/`EyeOff` (`36×36px`, `type="button"`).
  - **One-Click Copy Grievance ID:** Receipt & Detail headers toggle `Copy` → `Check ("Copied!")` for **`1500ms`**.
  - **Dirty-Form Exit Guard:** Triggers `beforeunload` warning only when form is dirty and unsubmitted.
  - **Concurrent Edit Conflict (`409`):** Shows conflict notice with `Reload Latest` CTA while preserving the user's unsaved note text copyable (never silently overwrites!).
  - **Cross-Tab Logout:** Signing out emits `BroadcastChannel('jm-auth-logout')` so all open browser tabs clear sensitive in-memory state immediately.
  - **Keyboard Matrix:** `Ctrl+K`/`Cmd+K` Command Palette · `Escape` close & restore focus · `ArrowUp`/`ArrowDown` menu rows · `ArrowLeft`/`ArrowRight` carousel/tabs · `Enter` submit/activate · `Space`/`Enter` voice toggle · `Tab`/`Shift+Tab` modal focus trap.
  - **Standardised 16-Row Error/Empty Copy:** Uses exact user-safe messages and recovery CTAs from Master PRD `§6.14.5` (zero raw stack traces).

---

*End of Application Flow Documentation (Synced v3: 4-Login Model, Maroon/Ginger Cream No-Glass, Upper-Bar Logo & Micro-Level Web Flows)*
