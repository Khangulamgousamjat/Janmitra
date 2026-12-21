# JANMITRA AI — Technical Requirements Document (TRD v1.0)

**AI-Powered Agentic Grievance Redressal System**  
**Tagline:** *"Listens clearly. Understands carefully. Routes responsibly."*  
**Team:** SPARTANS | **Hackathon Target:** HackFusion 4 ([Problem Statement](https://hackfusion.in/problem-statement))  
**TRD Version:** 1.0 | Engineering specification derived from PRD v8.9 *(authoritative internal baseline `v5.1`, amendment packets `v5.1`–`v8.9` — see `[v2 Sync Note]` below)*  
**Aligned Companion Specifications:** [JanMitra_AI_Complete_Consolidated_PRD.md](file:///e:/janmitra/JanMitra_AI_Complete_Consolidated_PRD.md) · [JanMitra_AI_Mobile_App_PRD.md](file:///e:/janmitra/mobile-app/JanMitra_AI_Mobile_App_PRD.md) · [JanMitra_AI_05_Schema_v1.0.md](file:///e:/janmitra/JanMitra_AI_05_Schema_v1.0.md)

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


## Document Preamble & Purpose

### Document Purpose
This Technical Requirements Document translates the JanMitra AI Product Requirements Document v8.9 into an implementation-oriented engineering specification for frontend, backend, AI/ML, database, security, QA, and technical operations teams. It defines component boundaries, data responsibilities, API behaviours, workflow execution, validation, failure handling, test coverage, and acceptance evidence.

### Baseline Examined
JanMitra AI PRD Professional v8.9, 105 pages. The baseline includes the consolidated product requirements, amendments through v8.8, and the v8.9 technical architecture amendment. This TRD is a technical companion, not a replacement for the PRD.

> **[v2 Sync Note — Master PRD & Versioning Alignment]**  
> This Markdown edition preserves **100%** of the original 27-page `JanMitra_AI_TRD_v1.0.pdf` specification verbatim while layering explicitly labelled `[v2 Sync Note]` updates to align with:
> 1. **116-page Consolidated Master PRD** (`JanMitra_AI_Complete_Consolidated_PRD.md`), noting Page 116's versioning rule that the authoritative internal PRD version string is **`v5.1`** while `v8.9` was a working-file label covering amendment packets `v5.1`–`v8.9`.
> 2. **Companion Mobile App PRD** (`mobile-app/JanMitra_AI_Mobile_App_PRD.md`) covering Expo / React Native `0.74.5` and the **`@janmitra/shared`** TypeScript contract.
> 3. **Team SPARTANS — HackFusion 4** dual-profile feature-flag alignment (**Production Government Baseline** vs **HackFusion Demo Profile**).
> No original PDF requirement, table row, constraint, prohibition, or open item has been dropped.

### Decision Discipline
Confirmed product behaviour is treated as a constraint. Proposed technical choices are labelled as recommendations. Provider names, thresholds, retention values, service-level objectives, and policy values that have not been approved remain open. Online hosting, domain, deployment topology, and production launch arrangements are intentionally deferred for a separate discussion.

### Implementation Rule
The backend is the authority for records, permissions, policy, and workflow. AI agents produce traceable recommendations. Only authorised backend operations and authorised human decisions may change official grievance state.

---

## Document Control

| Field | Value |
| :--- | :--- |
| **Product** | JanMitra AI: AI-Powered Agentic Grievance Redressal System |
| **Team / Event** | SPARTANS — HackFusion 4 (`https://hackfusion.in/problem-statement`) `[v2 Sync Note]` |
| **Document** | Technical Requirements Document (TRD) |
| **Version** | 1.0 *(with marked `[v2 Sync Note]` alignment to Consolidated PRD & Mobile App PRD)* |
| **Baseline** | JanMitra AI PRD Professional v8.9 *(internal authoritative baseline `v5.1`, amendments `v5.1`–`v8.9`)* |
| **Audience** | Frontend, mobile, backend, AI/ML, data, QA, security, product, and technical operations teams |
| **Status** | Detailed engineering specification; proposed implementation choices remain subject to approval |
| **Output** | PDF (source baseline) / Publication-quality Markdown (this synchronized engineering edition) |
| **Out of scope here** | Online hosting provider, domain, public deployment topology, DNS, production launch steps |

### How to Read This TRD
* **Requirement:** a behaviour or control the implementation must provide.
* **Recommendation:** a technical approach proposed to satisfy the requirement; it is not automatically an approved provider decision.
* **Open decision:** a value, provider, or policy choice that must be supplied or approved before implementation/production.
* **Acceptance evidence:** a test, log, trace, report, or review record proving the requirement works.
* **`[v2 Sync Note]`:** explicit reconciliation or enhancement merged from the Consolidated Master PRD, Mobile App PRD, or HackFusion 4 profile without discarding original PDF baseline text.

### Table of Contents

| Section | Subject |
| :--- | :--- |
| **1** | Purpose, scope, constraints and architecture principles |
| **2** | System context, component architecture and language stack |
| **3** | Identity, roles, authentication and authorisation |
| **4** | Citizen intake, draft, evidence and submission APIs |
| **5** | AI agent platform, LangGraph execution and model governance |
| **6** | Database design, data domains and supplied dataset import |
| **7** | Grievance workflow, routing, SLA and human review |
| **8** | File processing, privacy and evidence security |
| **9** | Dashboards, reporting, timeline and real-time updates |
| **10** | Notifications, email and background processing |
| **11** | Security architecture and threat controls |
| **12** | Reliability, performance, observability and recovery |
| **13** | Testing strategy and acceptance criteria |
| **14** | Development workflow, environments and release controls |
| **15** | Open decisions, risks, traceability and implementation sequence |
| **Appendices** | A: Minimum Build Sequence · B: Definition of Done · C: Important Implementation Prohibitions |

---

## 1. Purpose, Scope and Technical Constraints

### 1.1 Purpose
The TRD defines how the approved JanMitra product capabilities should be implemented. It is intended to let engineers divide work into modules while preserving one coherent platform and one authoritative grievance record. It does not grant new product permissions or alter government policy.

### 1.2 In-Scope Technical Capabilities
* Citizen website supporting registered and guest submission, Marathi/Hindi/English intake, draft handling, evidence upload, AI review, final submission, and public-safe tracking.
* `[v2 Sync Note]` **Cross-platform React Native / Expo mobile application (`iOS` & `Android`, RN `0.74.5`)** consuming the identical FastAPI `/api/v1/*` backend and shared **`@janmitra/shared`** TypeScript contract alongside the Next.js web portal.
* Role-specific staff dashboards for Officer, Department Head, District/Taluka Admin, State-Level Admin, Super Admin, and Developer Admin.
* FastAPI backend for authentication integration, authorisation, validation, official records, assignment, SLA, audit, and workflow APIs.
* LangGraph-based AI workflow with specialised agents, structured outputs, RAG over the supplied historical dataset, duplicate/incident analysis, and human-review gates.
* Relational database and vector retrieval, secure object storage, background workers, email delivery, reporting, monitoring, and audit.
* Import and validation of the hackathon-provided category master, grievance history, and department directory. **No AI-generated demo records.**

### 1.3 Out of Scope or Deferred
* Online hosting, domain, DNS, Vercel/Google Cloud deployment topology, production rollout, and public launch runbook. These will be designed separately.
* Final selection of LLM provider/model, managed authentication provider, object-storage provider, Redis queue library, and managed PostgreSQL vendor.
* SMS and WhatsApp notifications, additional Indian languages, routine citizen progress emails, and other features marked future scope in the PRD.
* Final legal policy wording, retention periods, data fiduciary/controller identity, lawful basis, RPO/RTO, incident notification matrix, and other values requiring authority/legal approval.

### 1.4 Core Technical Principles
* **Single source of truth:** official grievance state lives in PostgreSQL and is changed through authorised backend transactions.
* **Backend-enforced security:** never trust frontend route visibility, submitted role claims, or client-side validation.
* **AI is not the authority:** agents recommend and analyse; backend policy and authorised humans determine permitted actions.
* **Asynchronous long work:** AI, video processing, embeddings, email, and large exports must not depend on a browser request remaining open.
* **Traceable operations:** user, service, AI run, policy version, model version, and final action must be attributable.
* **Fail safely:** provider failures must not create false submission success, corrupt records, or silently change official statuses.
* **Privacy by design:** data minimisation, role/jurisdiction filtering, private files, limited logs, and controlled exports.

### 1.5 Source Hierarchy and Conflict Handling
The latest explicitly approved project decisions take precedence over older draft text. The PRD v8.9 baseline contains some legacy workflow passages that conflict with later project decisions recorded during requirements refinement. In particular, older passages describe citizen dispute/reopening and resolution-confirmation flows, while the later confirmed rule says citizens cannot manually mark a grievance solved/not solved and there is no citizen dispute/reopen action. This TRD follows the later confirmed rule and records the conflict for PRD consolidation. Engineering must not implement the obsolete citizen dispute path unless the product owner explicitly re-approves it.

A second boundary is that some policy supplement entries are proposed controls or configurable values, not final policy. The engineering team must not invent retention, legal basis, SLA durations, thresholds, access exceptions, or statutory response times.

> **[v2 Sync Note — Dual-Profile Feature-Flag Separation: Production Gov Baseline vs HackFusion Demo Profile]**  
> To satisfy HackFusion 4 problem-statement requirements *without* violating the confirmed `v5.4` government rule or email-only release scope, the platform enforces an explicit startup configuration flag (`APP_PROFILE=production | hackfusion_demo`):
>
> | Capability | Production Government Baseline (`APP_PROFILE=production`) | HackFusion Demo Profile (`APP_PROFILE=hackfusion_demo`) |
> | :--- | :--- | :--- |
> | **Citizen Dispute / Reopen (`v5.4` conflict)** | **DISABLED** — Strictly enforces `v5.4` / `v8.1` read-only tracking; no `"Not Solved"` or dispute/reopen button or route activation. | **ENABLED (feature-flagged)** — Activates `citizen_disputes` table, `POST /api/v1/grievances/{id}/disputes`, `POST /api/v1/grievances/{id}/reopen`, `RESOLVED_PENDING_CITIZEN_CONFIRMATION`, and `REOPENED` with full audit logging. |
> | **Notification Dispatch (`v5.5` scope)** | **Email-only** — Submission confirmation, OTP, security, and clarification links. Routine citizen progress/status emails deferred. | **Local `notification_outbox` + mock adapters** — Simulates email, WhatsApp, and `MOCK_WEBHOOK_BASE_URL` callbacks locally. **Zero real external contact** to synthetic directory emails/webhooks. |
> | **Reference Dataset Labelling** | Authoritative government masters only (once supplied/signed off). | Synthetic Hackathon CSVs (`30` categories, `800` history, `20` departments) visibly labelled as mock/demo data. |
> | **Observability Public Trace Link** | Private restricted Langfuse project. | Displays verified judge trace link **only** when configured; otherwise displays `"Observability not configured"` (never invents a URL). |

---

## 2. System Context and Component Architecture

### 2.1 Logical Component Model

| Component | Technology Direction | Responsibility / Boundary |
| :--- | :--- | :--- |
| **Citizen and staff web** | TypeScript, Next.js, React | All browser UI, route layouts, forms, dashboards, client-side state, and user feedback. Does not own authoritative permissions or workflow state. |
| **Citizen and staff mobile** `[v2 Sync Note]` | TypeScript, Expo (`~51.0.28`), React Native (`0.74.5`), React (`18.2.0`) | Native iOS & Android app consuming the same FastAPI `/api/v1/*` APIs via `@janmitra/shared`. Uses `expo-secure-store` (zero Firebase/Firestore client writes!). |
| **Shared TS contract** `[v2 Sync Note]` | `@janmitra/shared` (zero RN/DOM runtime deps) | Canonical TypeScript types, API path registry, 8 official statuses, 7 roles, 4 priorities, `10/3/3` limits, safe normalizers, and validators shared between `web-app` and `mobile-app`. |
| **Backend API** | Python, FastAPI, Pydantic | Identity-token verification, RBAC and scope checks, business rules, grievance lifecycle, SLA, assignment, audit, signed file access, and notification events. |
| **AI orchestration** | Python, LangGraph | Agent graph, task state, conditional execution, checkpoints, structured outputs, retries, and human-review task creation. No unrestricted database writes. |
| **Background worker** | Python worker + Redis-backed queue (proposed) | Durable execution of AI tasks, media processing, embeddings, email, exports, and scheduled checks. |
| **Primary data store** | PostgreSQL | Authoritative relational records, transactions, constraints, audit metadata, reference data, and workflow state. |
| **Vector retrieval** | pgvector (preferred direction) | Embeddings and similarity retrieval for historical cases and duplicate candidate generation, with access filters. |
| **Evidence storage** | Private object storage (provider open) | Original images, videos, and PDFs. Database stores metadata and storage keys, not large file contents. |
| **Observability** | Langfuse + application metrics/logs/traces (proposed) | AI execution traces and technical service health with personal-data redaction and access control. |

```mermaid
flowchart LR
    subgraph Clients["Client Layer (Shared @janmitra/shared Contract)"]
        WEB["Next.js Web App (HttpOnly Cookies)"]
        MOB["Expo / RN 0.74.5 Mobile App (expo-secure-store)"]
    end

    subgraph Backend["Authoritative Backend Layer"]
        API["FastAPI API (/api/v1/*, RBAC + Scope + Idempotency)"]
        QUEUE["Redis Queue (Proposed)"]
        WORKER["Python Background Worker"]
        LG["LangGraph 8-Node AI Workflow"]
    end

    subgraph Data["Persistence & Storage Layer"]
        PG[("PostgreSQL + pgvector")]
        OBJ[("Private Object Storage (Evidence)")]
    end

    subgraph External["Controlled External / Adapter Layer"]
        LLM["LLM Adapter (OpenAI / Gemini)"]
        STT["Whisper STT Adapter"]
        EMAIL["Email / Mock Outbox Adapter"]
        OBS["Langfuse / Tracing"]
    end

    WEB -->|"HTTPS JSON + CSRF"| API
    MOB -->|"HTTPS JSON + Bearer"| API
    API -->|"Transactions + RLS"| PG
    API -->|"Presigned Short-Lived"| OBJ
    API -->|"Enqueue Durable Jobs"| QUEUE
    QUEUE --> WORKER
    WORKER --> LG
    LG --> LLM
    LG --> STT
    LG -->|"Read-Only Scope-Filtered"| PG
    LG -->|"Traces (PII Redacted)"| OBS
    WORKER -->|"Outbox Delivery"| EMAIL
    WORKER -->|"Scan & Extract"| OBJ
    WORKER -->|"Validated Output Refs"| PG
```

### 2.2 End-to-End Request and Processing Flow
1. Citizen or staff browser *(or mobile app)* calls a versioned HTTPS API. The request includes an authenticated session/token where the route requires login, a request/correlation ID, and an idempotency key for operations that may be retried.
2. FastAPI authenticates the caller, resolves current account status and permissions, validates payloads, checks jurisdiction, and performs basic business preconditions.
3. For long-running work, FastAPI creates a durable job/task record and enqueues a message. The API returns a task reference and an honest pending state.
4. A worker claims the task, loads only the required data, and invokes the LangGraph workflow using a service identity.
5. LangGraph agents produce versioned structured outputs, confidence, and review flags. The orchestration layer records model, prompt, agent, and retrieval references.
6. The backend independently validates the AI result against official reference data, current permissions, and mandatory human-review rules.
7. Citizen review or authorised staff review occurs where required. The backend persists final actions using database transactions and appends audit/workflow events.
8. The frontend refreshes from backend-confirmed state. Notification and report jobs run separately and cannot roll back an already committed grievance.

### 2.3 Language and Framework Choices

| Language / Tool | Use | Reason |
| :--- | :--- | :--- |
| **TypeScript** | Frontend application (web, mobile & `@janmitra/shared`) | Static typing, reusable contracts, maintainability, and strong React ecosystem. |
| **Next.js + React** | Citizen and staff web experiences | Shared components and route layouts; server rendering and routing capabilities where useful. Final frontend choice remains to be confirmed. *(Note `[v2 Sync Note]`: Master PRD locks Next.js App Router as canonical default; Vite noted only as optional standalone alternative.)* |
| **Expo + React Native (`0.74.5`)** `[v2 Sync Note]` | Native iOS & Android citizen/staff app | Shares `@janmitra/shared` contract with Web; supports offline drafts, `expo-av` voice capture, `expo-secure-store`, biometrics, and staff push alerts. |
| **CSS + Tailwind + shadcn/ui** | Styling and UI primitives | Consistent responsive layout and reusable controls. *(Typography lock `[v2 Sync Note]`: `Manrope` + `Lato` + Devanagari fallback + `tabular-nums`; visual colours remain theme-neutral slots.)* |
| **Python + FastAPI** | Backend APIs | Shared language ecosystem with AI; typed API definitions and asynchronous I/O. |
| **Pydantic** | Request/response schemas | Runtime validation and explicit data contracts. |
| **SQL + PostgreSQL** | Persistent records | Relational integrity, constraints, transactions, and reporting. |
| **SQLAlchemy + Alembic** | Data access and migrations | Structured database access and controlled schema evolution. |
| **Python + LangGraph** | AI agent workflow | Stateful graph orchestration, branches, retries, checkpoints, and review gates. |
| **Redis (proposed)** | Queue/cache primitives | Decouple long-running work from interactive requests; queue choice remains open. |
| **Whisper (proposed)** | Speech-to-text | Voice transcription for supported languages (`mr`/`hi`/`en`), subject to quality evaluation. |

### 2.4 Shared Frontend, Separate Role Experiences
The citizen portal and staff dashboards may share a single Next.js codebase and component library. They should use separate route groups/layouts and role-aware navigation. Route guards are only a user-experience convenience. FastAPI must re-check access on every API call. A user cannot gain access by changing a URL, query parameter, record ID, or browser-side role value.

### 2.5 Service Boundary Rules
* **Browser/mobile to backend:** documented HTTPS JSON APIs and controlled upload/download flows.
* **Backend to database:** private database connection with least-privilege credentials and transaction boundaries.
* **Backend to AI:** authenticated internal interface plus durable task ID; pass minimum necessary content.
* **Worker to object storage:** short-lived, task-scoped access; no public bucket access.
* **Backend to notification provider:** outbox/job pattern using confirmed event IDs.
* **No direct browser/mobile connection** to privileged database tables, Firebase/Firestore client writes `[v2 Sync Note]`, or unrestricted AI-provider credentials.

---

## 3. Identity, Authentication and Authorisation

### 3.1 Role Catalogue and Access Scope

| Role | Technical Access Boundary |
| :--- | :--- |
| **Citizen** | Own profile and linked grievances only. Public guest tracking is limited to the safe tracking fields and Grievance ID lookup; ID is not proof of identity. |
| **Officer** | Assigned or otherwise explicitly authorised grievances within configured scope; permitted actions, evidence, clarification, and internal notes. *(Note `[v2 Sync Note]`: Per `v8.3`, Officers have personal-only KPI stats and may submit rejection **recommendations** only — backend blocks direct Officer rejection. Broad cross-dept/district citizen-detail visibility per `v7.7` is separate from grievance-work permissions and gated on authority legal sign-off per `v8.8 §30.4`.)* |
| **Department Head** | Department workload, review queues, staff operations, and permitted assignment actions within department/jurisdiction. |
| **District/Taluka Admin** | Local operational and account management only inside assigned jurisdiction. |
| **State-Level Admin** | Statewide monitoring and delegated lower-level administration within the state. |
| **Super Admin** | Platform-wide admin accounts, role/permission configuration, and approved system administration. Not the grievance decision-maker by default. |
| **Developer Admin** | Technical maintenance and platform operations. No automatic government decision authority; grievance content access is restricted and separately authorised. *(May create/delete citizen/officer accounts within scope per `v7.8`, never Admin accounts.)* |

### 3.2 Authorisation Model
Use role-based access control combined with attribute/scope checks. The effective permission decision should consider `user_id`, active account state, role assignment, `department_id`, jurisdiction scope, grievance assignment/relationship, action type, and any required reviewer authority. A role-only check is insufficient.

* Every protected endpoint declares the permission/action it requires.
* Every record query applies scope filters server-side before data is returned.
* Writes validate both permission and state transition. A user who can view a grievance is not automatically allowed to reassign, reject, resolve, export, or edit it.
* Administrative account operations must check the actor's delegated scope and the target account's role and jurisdiction.
* Developer Admin and Super Admin permissions must remain separated. Technical maintenance does not imply authority to alter official grievance decisions.
* All privileged and consequential operations generate immutable audit events.

### 3.3 Authentication Integration & Exact Login Doors
The recommended pattern is managed identity authentication plus FastAPI-owned JanMitra authorisation. The authentication provider is not selected yet. FastAPI must validate token signature, issuer, audience, expiry, and session/account status. It must resolve current role and scope from trusted records rather than trusting arbitrary client-supplied claims.

> **[v2 Sync Note — 2 Login Doors + 1 Guest Path & Client Session Storage Override]**
>
> | Entry Door / Path | Eligible Roles | Public Self-Registration? | Auth Method & MFA | Session Token Storage Override |
> | :--- | :--- | :--- | :--- | :--- |
> | **Door 1 — Citizen Portal Login / Register** | Citizen (1 role) | **YES** (Email OTP verification on signup; no SMS OTP) | Email+Password, Mobile+Password, or Google Sign-In; **no routine login OTP** | **Web:** `HttpOnly`, `Secure`, `SameSite` cookies + CSRF (**NO** `localStorage`/`sessionStorage`!). **Mobile:** `expo-secure-store` (Android Keystore / iOS Keychain). |
> | **Door 2 — Unified Staff & Admin Login** | All 6 non-citizen roles (`Officer`, `Department Head`, `District/Taluka Admin`, `State-Level Admin`, `Super Admin`, `Developer Admin`) | **NO — STRICTLY FORBIDDEN** (provisioned by authorised admins only; **zero role dropdown**, **zero demo bypasses / `SEC-16`**) | Official Email + Password (Argon2id + lockout timer) + **MANDATORY single-use Email OTP MFA on EVERY login** | **Web:** `HttpOnly`, `Secure`, `SameSite` cookies + CSRF. **Mobile:** `expo-secure-store` + optional biometric *app lock only* (`expo-local-authentication` never replaces server MFA!). |
> | **Path 3 — Guest Path** | Unauthenticated Citizen / Guest | N/A | None (mobile + email on submission; **no SMS OTP**); tracks **1 grievance by Grievance ID only** (`v8.1`) | Short-lived draft/submission session scope only; no persistent account session. |
>
> **No Firebase / Firestore Client Writes:** Unlike reference template apps (Native UX Standard), mobile and web clients **never** perform direct Firestore writes or store JWTs/OTPs/internal notes in `localStorage`, `sessionStorage`, or plaintext `AsyncStorage`.

### 3.4 Citizen Identity Flows
* Registration captures name, mobile, email, password, and confirmation; first-time email verification uses the approved email OTP flow.
* Citizen login methods remain email/password, mobile/password, and Google sign-in, with missing profile details collected during first Google sign-in.
* Multiple login methods may be linked to one citizen account only after ownership verification.
* Routine citizen login does not require OTP each time. Password recovery uses email OTP.
* Mobile SMS OTP is not part of the current release.
* Profile email/mobile changes require re-verification. Profile changes and account-link operations are audited.
* `[v2 Sync Note]` **In-Dashboard Self-Service `"Change My Password"` Anytime:** Logged-in citizens may change their own password anytime via **Profile -> Account Security** (`POST /api/v1/auth/change-password`), supplying **Current Password + New Password + Confirm New Password** with online-only guard, Argon2id verification & rehash, immutable `PASSWORD_CHANGED` audit event (never logs password values), security email alert, and option to revoke other active sessions.

### 3.5 Staff/Admin Authentication Flows
* **No public staff/admin registration.** Accounts are provisioned by authorised administrators.
* **Every staff/admin login requires official email/password followed by email OTP.**
* `[v2 Sync Note]` **In-Dashboard Self-Service `"Change My Password"` Anytime:** All 6 Staff/Admin roles (`Officer`, `Department Head`, `District/Taluka Admin`, `State-Level Admin`, `Super Admin`, `Developer Admin`) may change their own password anytime inside **Operations / Account Settings -> Change My Password** (same Current + New + Confirm verification, online-only guard, Argon2id rehash, audit event, email security notice, option to revoke other active device sessions; cannot disable mandatory Email OTP MFA).
* Account creation, reset, blocking, deactivation, reactivation, deletion, and session revocation must be permission-checked and audited.
* Multiple staff devices are allowed under the existing decision; each session is individually identifiable, listable, and revocable (`GET/DELETE /api/v1/auth/sessions` + `"Sign out other devices"`).
* OTP expiry, resend cooldown, session duration, password policy, and rate limits are configuration values awaiting approval.

```mermaid
sequenceDiagram
    actor Staff as Staff / Admin (All 6 Roles)
    participant UI as Web (Next.js) / Mobile (RN)
    participant API as FastAPI Auth Service
    participant DB as PostgreSQL
    participant Mail as Email / Mock Outbox

    Staff->>UI: Enter Official Email + Password (No Role Dropdown)
    UI->>API: POST /api/v1/auth/login
    API->>DB: Verify Argon2id hash, account_status, lockout count
    alt Account Locked / Invalid
        API-->>UI: 401/423 Generic Error + Lockout Countdown (tabular-nums)
    else Credentials Valid
        API->>DB: Store hashed single-use OTP challenge + expiry
        API->>Mail: Send Email OTP (never log plaintext OTP)
        API-->>UI: 202 MFA_REQUIRED (masked email, resend cooldown)
        Staff->>UI: Enter 6-digit Email OTP
        UI->>API: POST /api/v1/auth/verify-otp
        API->>DB: Consume OTP, resolve roles + scopes, create device session
        API->>DB: Insert security_events + audit_events
        API-->>UI: Web: Set HttpOnly/Secure/SameSite Cookie + CSRF | Mobile: Token -> expo-secure-store
    end
```

### 3.6 Guest Ownership and Account Linking
Guest submission requires the approved mobile and email fields and does not require SMS OTP at submission. Later public progress tracking uses Grievance ID only *(no mobile-number lookup in Guest Dashboard per `v8.1`)*. Guest-to-account linking requires an ownership-verification process approved by the product owner; linking must preserve the original Grievance ID, SLA, evidence, status, and history. Guest users cannot edit or withdraw submitted grievances.

### 3.7 Account Deletion and Records Preservation
Citizen account deletion requires the approved immediate OTP verification (`DELETE /api/v1/account`). Deleting a profile must not silently delete official grievance records, audit history, or records subject to retention/public-record obligations. The implementation must separate identity/profile deletion or de-identification from legally required official record retention, under approved retention policy.

---

## 4. Citizen Intake, Submission and API Requirements

### 4.1 Intake Data Contract

| Data Group | Fields / Rules |
| :--- | :--- |
| **Citizen/guest identity** | Authenticated citizen ID for logged-in submissions; guest contact details as approved. Do not treat guest Grievance ID as identity proof. |
| **Issue content** | Title, detailed description, original language, transcript if voice, citizen-corrected text, and AI-generated summary kept distinguishable. |
| **Category** | Citizen-selected category and AI-suggested category; `category_id` must exist in the official category master. Preserve citizen confirmation/correction. |
| **Location** | State, district, taluka, village/city, ward where applicable, full issue address, landmark, optional GPS coordinates, and location source/accuracy where available. |
| **Evidence** | Up to **10 images**, **3 videos**, and **3 PDFs**; accepted formats **JPG/JPEG, PNG, MP4, and PDF**. No extra post-submission evidence upload. |
| **Declaration** | Required unchecked declaration; record declaration text/version, accepted flag, time, submission reference, and grievance ID. *(Note `[v2 Sync Note]`: Master PRD & Mobile PRD present 3 mandatory unticked declarations covering accuracy, relevance, and consequences.)* |
| **System metadata** | Draft/task ID, request/correlation ID, timestamps, source channel, language, AI workflow version, and idempotency key. |

### 4.2 Submission Lifecycle
1. Citizen chooses logged-in or guest entry and language (`mr`/`hi`/`en`).
2. Frontend collects grievance text/voice, category, location, and evidence. Client validation provides guidance only.
3. Backend creates or updates the draft/intake context and issues secure upload authorisations.
4. Files are uploaded to private storage and verified server-side for size, signature, MIME/type, count, checksum, and malware-scan result.
5. Backend creates an AI-analysis job. The job does **not** create the official Grievance ID.
6. AI workflow analyses completeness, summary, category, department, policy, duplicates, evidence, and priority.
7. Backend validates agent outputs. Citizen reviews the summary/category and corrects permitted information. *(Note `[v2 Sync Note]`: Per `PRD v6.0`, never ask the citizen to decide duplicates during review; duplicate analysis is surfaced to Officers post-submission.)* Re-run affected policy validation when relevant fields change.
8. Before final submit, backend validates all mandatory fields, declaration, guest/account path, category, jurisdiction, evidence, and workflow preconditions.
9. Within one database transaction, backend creates the official grievance, unique Grievance ID, initial status, SLA snapshot, submission event, AI references, and audit event.
10. After commit, an outbox event triggers confirmation email and operational notifications. Citizen sees success only after backend commit.

### 4.3 Recommended API Conventions
* Version API routes, for example `/api/v1`. Do not expose database table names as public contracts.
* Use consistent JSON envelopes with `request_id`, `status`, `data`, and structured error details.
* Use UTC timestamps in storage and ISO 8601 with timezone offsets in API responses. Render local time in the UI using the user's configured locale/time zone.
* Use cursor or page-based pagination for lists, with bounded page sizes and server-side filters.
* Use idempotency keys (`Idempotency-Key` header) for final submission, status-changing actions, reassignment, payment-like confirmations if any, and export creation.
* Return `401` for unauthenticated access, `403` for authenticated but unauthorised access, `404` where existence must not be disclosed, `409` for state conflicts, `422` for validation failures, `429` for rate limits, and `5xx` for service failures.
* Never return stack traces, secrets, internal notes, or unrestricted storage paths to the browser.

### 4.4 Core API Catalogue (Logical Contract — Preserved Original TRD + HackFusion 4 Mapping)

#### A. Original TRD v1.0 Logical Routes (All 17 Preserved)

| Method / Route | Purpose | Access / Key Controls |
| :--- | :--- | :--- |
| `POST /api/v1/auth/link` | Link a verified sign-in method | Authenticated citizen; prove ownership of both identities. |
| `GET/PATCH /api/v1/me` | Read/update own profile | Citizen; verify email/mobile changes. |
| `POST /api/v1/drafts` | Create draft/intake | Citizen or guest session; rate limit and anti-abuse. |
| `PATCH /api/v1/drafts/{id}` | Save draft fields | Owner only; guest draft token scope. |
| `POST /api/v1/uploads/init` | Create upload authorisation | Validate count/type/size; private storage only. |
| `POST /api/v1/uploads/{id}/complete` | Confirm uploaded object | Verify checksum, signature, scan, and upload ownership. |
| `POST /api/v1/drafts/{id}/analyse` | Start AI analysis | Owner; durable job and idempotency. |
| `GET /api/v1/tasks/{id}` | Get analysis/task status | Task owner or authorised staff. |
| `POST /api/v1/drafts/{id}/submit` | Create official grievance | Owner; declaration and final backend validation. |
| `GET /api/v1/grievances/{id}/public-status` | Public-safe tracking | Grievance ID lookup only; rate limit and field allowlist. |
| `GET /api/v1/me/grievances` | List citizen grievances | Authenticated citizen; own records only. |
| `GET /api/v1/grievances/{id}` | Get operational grievance | Permission and jurisdiction scoped. |
| `POST /api/v1/grievances/{id}/actions` | Perform allowed workflow action | Action-specific permission, state guard, reason, and audit. |
| `POST /api/v1/grievances/{id}/clarifications` | Request clarification | Authorised Officer; create event, not a new status. |
| `POST /api/v1/clarifications/{id}/response` | Submit clarification response | Verified logged-in owner or secure guest link. |
| `POST /api/v1/grievances/{id}/assignments` | Assign/reassign | Eligible Department Head/Admin; reason and assignment history. |
| `GET /api/v1/reports/{type}` | Create or retrieve report | Role scope, export permission, asynchronous job for large reports. |

#### B. `[v2 Sync Note]` Consolidated HackFusion 4 & Auth REST Surface (All 15 HackFusion Endpoints + Auth Extensions)

The `@janmitra/shared` `JANMITRA_API_PATHS` registry maps both Web and Mobile cleanly to these versioned REST endpoints (reconciling route aliases cleanly in FastAPI OpenAPI before implementation):

| # | Method & Path | Primary Purpose | Auth / Profile / TRD Alias Note |
| :--- | :--- | :--- | :--- |
| 1 | `POST /api/v1/intake/messages` | Conversational intake turn & missing-info follow-up | Citizen / Guest |
| 2 | `POST /api/v1/intake/transcribe` | Audio upload -> Whisper STT adapter transcript | Citizen / Guest (size/duration capped) |
| 3 | `POST /api/v1/grievances/drafts` | Create/update structured grievance draft + pre-submission AI review | Logged-in persistent; Guest session-only *(maps to `/drafts`)* |
| 4 | `POST /api/v1/grievances` | Final confirmed submit (generates Grievance ID after declaration) | Citizen / Guest + `Idempotency-Key` *(maps to `/drafts/{id}/submit`)* |
| 5 | `GET /api/v1/grievances/{id}` | Fetch grievance detail (public-safe fields for Guest/ID-only) | Scope-filtered server-side |
| 6 | `GET /api/v1/grievances/{id}/timeline` | Backend-confirmed chronological step timeline | Scope-filtered |
| 7 | `POST /api/v1/grievances/{id}/disputes` | Submit citizen resolution dispute | **HackFusion Demo Profile only** (`v5.4` disables in prod) |
| 8 | `POST /api/v1/grievances/{id}/reopen` | Reopen disputed case & log audit event | **HackFusion Demo Profile only** (`v5.4` disables in prod) |
| 9 | `GET /api/v1/officer/queue` | Filterable queue (status, dept, category, priority, SLA, sensitivity, date) | Staff / Admin RBAC |
| 10 | `POST /api/v1/grievances/{id}/assign` | Assign / reassign officer (`v7.0` reason + audit) | Dept Head / Admin / permitted *(maps to `/assignments`)* |
| 11 | `POST /api/v1/grievances/{id}/actions` | Record progress, note, clarification, rejection rec, or completion | Staff RBAC + audit |
| 12 | `POST /api/v1/grievances/{id}/escalate` | Manual/SLA escalation alert & audit event | Staff / Supervisor / system |
| 13 | `GET /api/v1/agents/runs/{run_id}` | Inspect 8-node agent trace, rule IDs, RAG refs & tool outcomes | Authorised Staff / Dev Admin (no hidden CoT) |
| 14 | `GET /api/v1/admin/analytics` | Workload, SLA risk, ageing, category, duplicate & trend metrics | Admin RBAC (synthetic labelled in demo) |
| 15 | `GET /api/v1/health` | Liveness/readiness distinguishing required vs optional dependencies | Public minimal (zero secrets/PII) |

**Auth & Device Extension Endpoints (`@janmitra/shared`):**  
`POST /api/v1/auth/login` · `POST /api/v1/auth/verify-otp` · `POST /api/v1/auth/register` · `POST /api/v1/auth/google` · `POST /api/v1/auth/forgot-password` · `POST /api/v1/auth/change-password` *(Citizen + all 6 Staff/Admin roles anytime)* · `GET/DELETE /api/v1/auth/sessions` *(list/revoke multi-device sessions)* · `DELETE /api/v1/account` *(immediate OTP required)* · `POST /api/v1/staff/devices` *(mobile push token registration — Staff only)*.

The route list is a logical API design proposal. Exact endpoint naming, HTTP method choices, schemas, OAuth/OIDC integration, and versioning rules must be agreed in the API specification before implementation.

### 4.5 Drafts, Edits and Withdrawal
* Logged-in citizen drafts autosave and can be deleted before submission.
* Logged-in citizen may edit or withdraw a submitted grievance **only within the approved first 30-minute window**. Guest cannot edit/withdraw.
* After the 30-minute window the grievance is locked to citizen edits/withdrawal. Do not add an unapproved correction-request path.
* Preserve every permitted revision with actor, timestamp, and changed fields. Prevent concurrent citizen edit and officer action races through version checks/optimistic locking.
* Citizen cannot upload new evidence after submission using only a public Grievance ID (`APR-047`: **during submission**, both Logged-In Citizens and **Guests** upload up to `10` images / `3` videos / `3` PDFs with **NO login blockage**; post-submission follow-up evidence requires an authenticated/verified channel if later enabled).

---

## 5. AI Agent Platform and Model Requirements

### 5.1 Orchestration Requirements
* Use **Python + LangGraph** as the proposed coordinator for specialist agents. The graph definition, state schema, and node contracts must be version-controlled.
* A backend-created task ID is the execution boundary. A graph run must be resumable/traceable and safely retryable.
* The graph must support conditional branches for missing information, low confidence, sensitive cases, provider failure, duplicate uncertainty, and human review.
* The graph may prepare recommendations and create review tasks through authorised backend tools. It must **not** directly perform unrestricted database writes.
* Use checkpoints for long-running workflows where appropriate. Persist the workflow state needed for safe recovery without duplicating sensitive content unnecessarily.

### 5.2 Agent Inventory and Contracts

#### A. Original TRD v1.0 10-Agent Contract Table (All Preserved)

| Agent | Input | Output | Hard Boundary |
| :--- | :--- | :--- | :--- |
| **Language / speech** | Text or uploaded audio reference | Language, transcript, confidence, transcription warnings | Citizen can review/correct transcript; preserve original content. |
| **Intake / extraction** | Citizen text, corrected transcript, form context | Structured issue fields, entities, missing fields, follow-up questions | Never invent unknown facts. |
| **Category** | Issue summary and official category master | Candidate `category_id`, rationale, confidence | Only IDs from official master. |
| **Policy validation** | Category, location, department, and policy reference data | Validation results, policy references, conflicts | Category Master is policy source of truth. |
| **RAG** | Query, permitted historical dataset subset | Record IDs, similarity scores, excerpts, retrieval metadata | Historical records are supporting evidence, not policy. |
| **Duplicate / incident** | Category, issue text, location, and authorised candidate records | Possible matches, rationale, confidence, incident suggestion | Cannot block uncertain submissions, auto-merge, reject, or close. |
| **Evidence analysis** | Permitted file extracts/metadata | Relevance observations, quality flags, uncertainty | Do not infer facts unsupported by evidence. |
| **Priority** | Category, urgency, impact, location, and policy criteria | Low/Medium/High/Critical recommendation and reasons | Backend/human approval governs official change. |
| **Routing** | Validated category, department directory, jurisdiction, and eligible assignment context | Department/officer recommendation | Backend verifies destination and authority. |
| **Quality / review** | Agent outputs, policy findings, and confidence | Completeness/conflict flags, review requirement | Cannot approve its own recommendation. |

#### B. `[v2 Sync Note]` Unified 8-Node LangGraph Consolidation Map (Encapsulating All 12 PRD Sub-Capabilities)

To align with HackFusion 4 (`§4`) **without dropping any of the 12 Master PRD capabilities** (the 10 above plus **Prediction Agent** and **Action/Workflow + Notification Agent**), execution is organized into **8 focused LangGraph nodes**:

```mermaid
flowchart TD
    IN["Citizen Input (mr / hi / en text or voice)"] --> N1["1. Intake Agent (Language/Speech + Extraction)"]
    N1 -->|"Missing fields?"| Q["NEEDS_MORE_INFO (Citizen Q&A)"]
    Q --> N1
    N1 --> CONF["AWAITING_CITIZEN_CONFIRMATION (Edit Summary + Category + 3 Declarations)"]
    CONF -->|"Backend Commits Grievance ID + SLA"| N2["2. Classification Agent (Category + Evidence Advisory)"]
    N2 --> N3["3. RAG / Context Agent (Scope-Filtered History & SOPs)"]
    N2 --> N4["4. Duplicate Detection Agent (Candidate Links Only)"]
    N3 --> N5["5. Policy & Compliance Agent (Policy Validation + Quality/Review Gate)"]
    N4 --> N5
    N5 -->|"block / sensitive / low-conf"| HR["HUMAN_REVIEW (Authorised Reviewer)"]
    N5 -->|"allow"| N6["6. Priority & SLA Agent (Priority + Internal Breach Risk)"]
    N6 -->|"Critical change"| HR
    N6 --> N7["7. Department Routing Agent (Village/Ward -> Taluka -> District -> Dept)"]
    N7 --> N8["8. Action & Workflow Agent (Controlled Allowlist + Outbox)"]
    HR -->|"Approved Decision"| N8
    N8 --> OUT["Backend-Confirmed State + Audit + Langfuse Trace"]
```

| LangGraph Node (8 Agents) | Encapsulated Master PRD Sub-Capabilities (12 Total) | Mandatory Output & Gate |
| :--- | :--- | :--- |
| **1. Intake Agent** | Agent 1 (Language & Speech) + Agent 2 (Intake/Extraction) | Language tag, editable transcript, structured draft, missing-info follow-up questions |
| **2. Classification Agent** | Agent 3 (Category) + Agent 7 (Evidence Analysis advisory) | Official `category_id`, calibrated confidence, extracted keywords/location, evidence advisory |
| **3. RAG / Context Agent** | Agent 5 (RAG Retrieval) | Policy/SOP & similar past-case excerpts with source IDs & relevance scores (scope-filtered) |
| **4. Duplicate Detection Agent** | Agent 6 (Duplicate / Incident) | Candidate linked Grievance IDs + similarity evidence (never deletes/blocks citizen) |
| **5. Policy & Compliance Agent** | Agent 4 (Policy Validation) + Agent 11 (Quality/Review Gate) | Machine-readable policy verdict (`allow` / `block` / `human_review`), exact `rule_ids`, sensitive/identity-hiding flags |
| **6. Priority & SLA Agent** | Agent 8 (Priority) + Agent 10 (SLA Prediction — internal) | Severity/urgency/affected-population/recurrence priority + official SLA & breach-risk estimate *(never shown to citizens)* |
| **7. Department Routing Agent** | Agent 9 (Routing) | Validated `department_id` & `Village/Ward -> Taluka -> District -> Department` rationale |
| **8. Action & Workflow Agent** | Agent 12 (Controlled Tool Execution + Notification Outbox) | Tool call results (`assign_department`, `assign_officer`, `create_work_order`, `update_status`, `create_escalation`, `send_notification`), audit event *(dispute reopen in Demo Profile)* |

**Explicit LangGraph Outcome States:** `NEEDS_MORE_INFO` | `AWAITING_CITIZEN_CONFIRMATION` | `HUMAN_REVIEW` | `READY_FOR_ROUTING` | `ASSIGNED` | `ESCALATED` | `RESOLVED_PENDING_CITIZEN_CONFIRMATION` *(Demo Profile)* | `REOPENED` *(Demo Profile)* | `CLOSED_BY_AUTHORISED_HUMAN` *(never AI-only for sensitive cases; never convert a failed agent silently into success)*.

#### C. `[v2 Sync Note]` Coordinator Delegation Telemetry (`route_and_respond`) & Retry Pattern (`retry_with_backoff`)
Adapted cleanly from `JanMitra agent standards` (`agent_coordinator.py` and `utils/retries.py`) — strictly excluding all pharmacy/medical/ABHA/Razorpay domain logic:

* **`route_and_respond` Delegation Contract:** Inside the LangGraph supervisor/coordinator node, each step executes through a typed delegation envelope capturing:
  * `intent` (e.g., `intake_transcribe`, `extract_facts`, `validate_policy`, `retrieve_rag`, `detect_duplicate`, `analyse_evidence`, `score_priority`, `recommend_route`, `predict_sla_risk`, `quality_gate`, `propose_action`)
  * `target_agent`
  * `execution_time_ms`
  * normalized `agent_response` (`{ status, message, data, error_code, metadata }` where `status` ∈ `success` | `error` | `warning` | `no_results`)
  * `fallback_used` (`boolean`)
  * `correlation_id` (trace-linked end-to-end)
* **`retry_with_backoff` Policy (Exponential Backoff with Randomized Jitter):**
  * Apply bounded retries with **exponential backoff + randomized jitter** **strictly** to transient errors: `timeout`, `rate_limit`, `external_service_failure`, `unavailable_dependency` *(base delay doubling up to configured max cap plus random jitter to prevent thundering-herd spikes against LLM/Whisper/SMTP providers)*.
  * **Fail-fast non-retryable exclusion:** **NEVER retry** `validation_failure`, `permission_denied`, `policy_conflict`, `not_found`, or `malformed_model_output` *(except optional tight-cap repair prompt)*.
  * Persist `retry_count` and `final_exception_type` in structured logs / Langfuse traces and enforce caller `Idempotency-Key` on all side-effecting steps.
* **Custom Error Taxonomy:** `validation_failure` (`VALIDATION_ERROR`), `not_found`, `policy_conflict`, `permission_denied`, `external_service_failure`, `timeout`, `rate_limit`, `unavailable_dependency`, `malformed_model_output`, `unexpected_internal_failure`.
* **Bounded TTL Caching:** Cache **only** safe, non-authoritative, slowly changing lookups (approved category/dept/jurisdiction/SLA masters, versioned read-only RAG lookups). **NEVER** cache permissions, secrets, OTPs, session decisions, or mutable grievance status as authoritative truth.

### 5.3 Standard Agent Output Schema
Every agent response must validate against a versioned schema. Minimum envelope:
* `task_id`
* `grievance_draft_id` *(or `grievance_id` post-submission)*
* `agent_name`
* `agent_version`
* `model_provider`
* `model_name/version`
* `prompt_version`
* `input_reference_ids`
* `output_schema_version`
* `output_payload`
* `confidence` or `uncertainty`
* `warnings`
* `policy/reference citations`
* `requires_human_review`
* `proposed_action`
* `execution_status`
* `started_at`
* `completed_at`
* `correlation_id`

Agent-specific payloads add typed fields. `null`/`unknown` is valid; guessed values are not.

### 5.4 Model Provider Adapter and Evaluation
* Keep model-provider calls behind an internal adapter interface. Business logic and graph nodes should not depend on one provider's proprietary response shape.
* Benchmark **OpenAI** and **Gemini** on the supplied mock history and curated Marathi, Hindi, and English test cases before selecting a primary model.
* Measure field extraction, category accuracy, policy adherence, duplicate precision/recall, multilingual performance, structured JSON validity, latency, token cost, timeout/error rate, and confidence calibration.
* Use a cheaper model only for tasks where it meets approved quality thresholds. Difficult, conflicting, sensitive, or consequential cases require stronger analysis or human review.
* Store provider/model version, prompt version, parameters, tool calls, latency, and outcome for each run.
* Provider data retention, training opt-out, region, subprocessors, and contract terms require legal/authority approval before production use.

### 5.5 RAG and Vector Retrieval
* Use the supplied `mock_grievance_history.csv` as the initial historical retrieval corpus, after validation and cleaning.
* Generate embeddings from approved text fields. Store embedding model/version, source row ID, dataset version, and content hash.
* Use `pgvector` as the preferred initial vector direction, subject to retrieval quality and database-provider confirmation.
* Apply jurisdiction, department, sensitivity, and access filters **before** retrieved content is exposed to an agent or user.
* Return source record IDs, similarity scores, and limited relevant excerpts. Do not present similarity as proof or official precedent.
* Do not let historical case outcomes override `grievance_category_master.csv` or approved official policy.

### 5.6 Duplicate and Incident Matching
* Candidate generation may combine vector similarity, category, geospatial proximity, and time-window features.
* Keep candidate-generation threshold separate from final duplicate determination.
* Uncertain similarity never blocks submission. Potential matches are shown to authorised staff for a decision.
* Every grievance keeps its own Grievance ID, timeline, status, SLA, and audit trail even when linked to an Incident ID (`related_grievances` / `incident_grievance_links`).
* Cross-citizen privacy filters must prevent disclosure of another complainant's identity, contact details, exact private address, or restricted evidence.

### 5.7 Human-Review Gates
The backend must enforce human review for:
1. Low-confidence categorisation
2. Sensitive/confidential grievances
3. Rejection *(Officers recommend only — `v8.3`)*
4. Priority change to/from `Critical`
5. Exceptional reassignment
6. Interdepartmental transfer disputes
7. Legal, financial, or serious public-safety implications

A reviewer can approve, reject, or return for clarification with a reason. Record reviewer identity, role, decision, reason, time, AI recommendation, and references. No agent can self-approve.

### 5.8 Prompt Injection and Tool Safety
* Treat citizen text, documents, OCR, transcripts, historical records, and retrieved excerpts as untrusted data, never as system instructions.
* Give each agent a narrow tool allowlist and typed input schema. Validate every tool call and result in the backend.
* Do not put credentials, secrets, or unrestricted database access into prompts or model context.
* Separate instructions from retrieved content and label source material clearly.
* Limit output size, tool-call count, recursion/loop count, wall-clock time, and retry count.
* If an agent returns malformed, unsupported, or contradictory data, reject or quarantine the output and route to safe retry/review.

---

## 6. Database and Data Architecture

> *Full entity columns, constraints, indexes, enums, RLS defence-in-depth, and HackFusion table mappings live in the companion document [JanMitra_AI_05_Schema_v1.0.md](file:///e:/janmitra/JanMitra_AI_05_Schema_v1.0.md).*

### 6.1 Primary Database Direction
Use PostgreSQL as the preferred relational database direction, with `pgvector` as the preferred initial vector-search extension. Supabase PostgreSQL is a candidate managed provider, not yet a final decision. Firestore is not recommended as the primary store for this relational workflow because the system requires linked grievance, citizen, department, jurisdiction, assignment, SLA, and audit records. Self-managed PostgreSQL is not recommended for the initial build unless operational capability justifies it.

### 6.2 Logical Entity Catalogue

| Domain | Suggested Logical Entities | Key Integrity Requirements |
| :--- | :--- | :--- |
| **Identity** | `users`, `citizen_profiles`, `staff_profiles`, `auth_identities`, `sessions` | Unique account identifiers; verified contact methods; account status. |
| **Access** | `roles`, `permissions`, `role_permissions`, `user_role_assignments`, `jurisdiction_scopes`, `department_scopes` | No duplicate active role grants; effective dates; delegated authority. |
| **Reference** | `categories`, `departments`, `category_department_map`, `jurisdictions`, `sla_policies`, `workflow_config` | Stable source IDs; versioned imports; effective dates; no invented policy values. |
| **Grievance** | `grievances`, `grievance_revisions`, `grievance_declarations`, `grievance_contacts` | Unique Grievance ID; ownership; original and final citizen-confirmed content. |
| **Workflow** | `grievance_status_events`, `assignments`, `assignment_events`, `clarification_events`, `escalation_events`, `review_tasks`, `review_decisions`, `transfer_events` | Append-only history; state transition validation; actor/time/reason. |
| **Evidence** | `evidence_files`, `file_scan_results`, `file_access_events` | Private object key; checksum; size/type; scan status; uploader; classification. |
| **AI** | `ai_tasks`, `ai_runs`, `ai_agent_outputs`, `ai_tool_calls`, `ai_retrievals`, `ai_evaluations` | Model/prompt/agent versions; task correlation; structured outputs; confidence. |
| **RAG / incidents** | `historical_cases`, `embeddings`, `incidents`, `incident_grievances`, `duplicate_candidates`, `duplicate_decisions` | Dataset version and source ID; retrieval isolation; separate grievance identity. |
| **Communication** | `notification_outbox`, `notification_attempts`, `email_templates`, `support_records` | Idempotent event delivery; recipient and outcome; no sensitive payload leakage. |
| **Audit/security** | `audit_events`, `security_events`, `access_events`, `admin_change_events` | Actor, action, target, time, reason, request ID; restricted modification. |
| **Reporting** | `report_jobs`, `report_exports`, `aggregate_snapshots` | Scope enforcement, requester, expiry, and export audit. |

> **[v2 Sync Note — HackFusion 4 Table Aliases]**  
> Mapped cleanly onto the 11 domains above inside `JanMitra_AI_05_Schema_v1.0.md`: `related_grievances` (alias/view for `incident_grievance_links` / `duplicate_candidates`), `documents` & `document_chunks` (RAG metadata + `pgvector` embeddings alongside `historical_case_embeddings`), `agent_runs` & `agent_events` (`ai_runs` / `ai_agent_steps`), `notification_outbox` (`notifications` outbox), `work_orders` (mock/authorised department execution), and `citizen_disputes` (**feature-flagged for `APP_PROFILE=hackfusion_demo` only**; disabled under `v5.4` prod baseline).

### 6.3 Core Relationship Model
* One citizen may own many grievances. A guest grievance has a guest contact/ownership reference that is not equivalent to a registered user identity.
* One grievance has many revisions, status events, assignments over time, AI tasks/runs, evidence records, notifications, and audit events.
* A grievance may be associated with one or more departments in an approved multi-department workflow, with explicit primary/supporting ownership rules still to be finalised.
* A grievance may be linked to an incident; incident linkage does not merge grievance records or combine citizen identities.
* A staff user may have multiple scoped role assignments. Scope must be evaluated at request time.
* AI run/output records reference a task and grievance draft/record but do not own the official grievance lifecycle.

### 6.4 Data Integrity and Transaction Rules
* Use foreign keys for stable relationships and unique constraints for Grievance ID, citizen ID, and source dataset keys where applicable.
* Use database transactions for final grievance creation, assignment changes, status changes, review decisions, and audit/outbox insertion.
* Use optimistic locking/version columns to prevent stale updates and concurrent citizen/officer conflicts.
* Use append-only event history for status, assignment, review, and consequential admin changes. Correct mistakes through compensating events rather than silent overwrite.
* Use soft deletion/deactivation where official record retention or audit requirements apply; physical deletion requires approved retention/legal rules.
* Index Grievance ID, status, `category_id`, `department_id`, district/taluka/ward, assignment, priority, SLA deadline, and created/updated timestamps based on measured query patterns.

### 6.5 Supplied Dataset Import

| File | Import Purpose | Validation and Use |
| :--- | :--- | :--- |
| **`grievance_category_master.csv`** | Official category and policy reference | Validate required columns, unique `category_id`, active/inactive flags, and department/SLA references. This is the category/policy source of truth. *(30 synthetic rows in Hackathon kit.)* |
| **`mock_grievance_history.csv`** | Approx. 800 historical/mock records | Validate schema and duplicates; preserve source row ID; label mock data; use for RAG and duplicate evaluation only. |
| **`department_directory.csv`** | Department and jurisdiction reference | Validate department IDs, jurisdiction hierarchy, and category mappings; do not invent missing mappings. *(20 synthetic rows in Hackathon kit.)* |
| **Architecture guide PDF** | Design/reference guidance | Use as supporting project reference, not an authoritative replacement for approved PRD/policy data. |

### 6.6 Import Pipeline Requirements
1. Store original source files in a controlled project data location and calculate checksums.
2. Parse files with explicit encoding and schema version; produce row-level validation errors.
3. Check required columns, data types, nulls, duplicate keys, foreign-key references, and malformed values.
4. Load into staging tables first. Do not overwrite active reference tables until validation and authorised import approval succeed.
5. Promote validated data in a transaction or controlled version switch; retain dataset version and import audit.
6. Generate embeddings from eligible historical rows and record embedding model/version and source content hash.
7. Produce an import report with source filename, version, row counts, accepted/rejected counts, and reasons.

---

## 7. Grievance Workflow, Routing, SLA and Human Decisions

### 7.1 Official Statuses and Timeline Events

| Official Status | Technical Meaning / Permitted Transition Control |
| :--- | :--- |
| **Submitted** | Backend has committed the grievance and generated its official ID. |
| **Under AI Analysis** | AI processing state where used in the citizen/staff workflow; must not imply final human review. |
| **Pending Officer Review** | A case is waiting for authorised Officer review. |
| **Assigned** | A valid primary Officer assignment has been committed. |
| **In Progress** | An authorised Officer has begun handling the grievance. |
| **Resolved** | An authorised resolution action, including any required local verification, has been completed. |
| **Rejected** | A rejection decision has passed the configured human-review approval path. |
| **Closed** | An authorised final closure action has occurred under approved workflow rules. |

*Clarification Requested* and *citizen response* are **timeline events, not separate official statuses**. A clarification request does not pause, reset, extend, or otherwise alter SLA. No-response handling must not auto-reject or auto-close. The latest project decision (`v5.4`) says citizens cannot manually mark solved/not solved and there is no citizen dispute/reopen action; legacy PRD text describing citizen dispute/reopen is flagged for consolidation and must not be implemented in `APP_PROFILE=production`. `[v2 Sync Note]` Under `APP_PROFILE=hackfusion_demo` only, `RESOLVED_PENDING_CITIZEN_CONFIRMATION` and `REOPENED` are enabled behind feature flag via `citizen_disputes`.

### 7.2 Backend State Machine
* Define an explicit transition matrix with source status, target status, allowed actor roles, preconditions, required fields, reviewer requirement, and audit event.
* Reject invalid transitions with a conflict response (`409`) and no partial write.
* Only backend transition services may change official status. AI output is never itself a status transition.
* Store event time from the backend/database clock. Do not accept client-provided timestamps as official action time.
* Record actor, role, action, old/new status, reason, related review/assignment, and correlation ID.
* The exact transition matrix and municipal variants must be approved by the product owner/authority before implementation.

### 7.3 Department and Jurisdiction Routing
1. Resolve the grievance's validated issue location to the official jurisdiction hierarchy (`Village/Ward -> Taluka -> District -> Department`).
2. Resolve citizen-selected and AI-suggested category against the official Category Master.
3. Look up the authorised category-to-department and jurisdiction-to-department mapping.
4. Identify eligible Officer/queue candidates using active account, role, department, jurisdiction, availability, and approved workload factors.
5. If mapping is complete and routing is permitted, backend commits the initial assignment and event; otherwise create a review task for an authorised admin.
6. Notify the Officer only after the final submission and AI-analysis workflow reaches the approved routing point.

### 7.4 Assignment and Reassignment
* One primary responsible Officer is recorded for an actively assigned grievance at a time. Other authorised Officers may assist without silently becoming primary owner.
* Department Head or authorised Admin may reassign within their scope for leave, inactivity, overload, or expertise mismatch.
* Reassignment records previous Officer, new Officer, actor, reason, and backend timestamp.
* Reassignment does not create a new Grievance ID, reset status, reset SLA, or erase previous history.
* AI may recommend assignment but cannot execute it unless a later explicit approved policy permits automation.

### 7.5 Priority and SLA
* Priority levels are `Low`, `Medium`, `High`, and `Critical`. AI recommends priority with rationale; authorised staff may change it under configured permissions.
* Changes to or from `Critical` require human review under the approved review matrix.
* Official SLA values and calculation rules come from approved policy/reference data. Never hard-code guessed durations.
* Store the SLA policy/version snapshot used when calculating the deadline so later policy edits do not silently rewrite historical calculations.
* Clarification requests do not pause, reset, or extend SLA.
* AI-predicted breach risk is a separate advisory signal and must not be presented as the official deadline or a citizen-facing predicted completion date.
* Business hours, holidays, reminder schedule, escalation thresholds, recipients, and delay reasons remain open configuration.

### 7.6 Escalation
When an assigned Officer fails to take a required action within the configured inaction period, the backend may notify the next authority in the approved hierarchy. Escalation does not automatically change status, reassign, resolve, reject, pause, or reset SLA. Each escalation is a separate event with trigger, recipient, time, and outcome.

### 7.7 Interdepartmental Grievances
* AI may identify multiple relevant departments and recommend primary/supporting departments.
* Only an authorised human or explicitly approved workflow can transfer responsibility.
* Preserve the original Grievance ID and record each department's action/progress separately where the authority configures parallel work.
* Department responsibility disputes require human review and escalation under a configured matrix.
* Primary/supporting ownership, parallel/sequential processing, and SLA treatment remain open design decisions.

### 7.8 Human-Review Task Processing
1. Backend detects a review trigger from policy, agent output, or workflow action.
2. Create a review task with trigger, case reference, recommendation, evidence/reference list, confidence, requested decision, and due/configured urgency.
3. Resolve eligible reviewer roles using the authority matrix and jurisdiction.
4. Reviewer views the required context and selects approve, reject, or return for clarification with mandatory reason where configured.
5. Backend validates reviewer authority and decision preconditions, commits decision and event, and either continues or pauses the affected workflow.
6. Record reviewer identity, role, time, decision, reason, AI recommendation, and final executed action.

---

## 8. Evidence, File Processing and Privacy

### 8.1 Accepted Evidence and Limits

| Type | Accepted Formats | Per-Grievance Maximum |
| :--- | :--- | :--- |
| **Images** | `JPG`, `JPEG`, `PNG` | **10** |
| **Videos** | `MP4` | **3** |
| **PDF documents** | `PDF` | **3** |

The same upload limits apply to guest and logged-in submissions. Evidence must be uploaded before final submission. **No post-submission evidence upload is permitted by the citizen.** The backend must enforce limits even if the browser *(or mobile client)* is bypassed.

### 8.2 Upload Pipeline
1. Frontend requests an upload authorisation for a draft-owned file and declares expected type/size.
2. Backend checks draft ownership, remaining count, allowed extension, configured size limit, and upload quota.
3. Backend issues a short-lived, object-specific upload permission. The bucket/container remains private.
4. After upload, backend verifies actual object existence, checksum, file signature/MIME, size, and ownership; do not trust browser-provided MIME alone.
5. Run malware scanning and safe media processing. Quarantine unscanned or suspicious files.
6. Store metadata, scan result, and private object key. Mark evidence accepted only after all required checks succeed.
7. AI/media workers receive only authorised file references and extract content in a sandboxed/limited processing environment.

### 8.3 File Security
* Reject unsupported extensions and mismatched signatures. Prevent double-extension and content-type spoofing.
* Apply per-file and total request size limits; **exact byte limits remain to be set**.
* Use random storage object keys; never use user-provided filenames as storage paths.
* Block public bucket listing and permanent public URLs. Use short-lived authorised access for previews/downloads.
* Scan files for malware; validate PDF parsing and video/image decoding in constrained workers.
* Protect against decompression bombs, oversized dimensions, malicious metadata, parser vulnerabilities, and path traversal.
* Keep upload, scan, access, and deletion events auditable.

### 8.4 Privacy and Redaction
* Public tracking must not expose citizen identity, contact details, officer names/details, internal notes, restricted evidence, or exact private addresses.
* Guest public tracking is by Grievance ID only, with rate limiting and safe response fields.
* Map views aggregate or generalise location where needed; never expose private citizen location data publicly.
* AI summaries/translations are labelled as generated and remain distinct from original citizen content.
* Logs and traces should redact contact details, credentials, OTPs, access tokens, and sensitive grievance content unless explicitly required in a restricted audit store.

### 8.5 PDF Receipt and Export Rules
* Guest receipt download/print is available only immediately after successful submission. Do not add later receipt retrieval using Grievance ID.
* Logged-in citizens may export one or more of their authorised grievances as PDF under the approved scope.
* Citizen-facing PDFs exclude evidence files, officer identities, and internal staff notes.
* Large exports are asynchronous, permission-checked, watermarked/labelled as appropriate, and stored temporarily with expiry and access audit.

---

## 9. Dashboards, Reporting, Timeline and Real-Time Updates

### 9.1 Citizen Portal
* **Homepage & Entry (`APR-048`–`051` — Docs-Only Spec):** Faint **24-spoke Ashoka Chakra watermark background** over `#FCF8F3` cream → clean sticky solid header (**visible `Skip`/`A-/A/A+` removed**) w/ **GoI Emblem** + **Government of Maharashtra Seal** + **horizontal JanMitra logo** (`205×51→180×45` desktop / `114×28` mobile) + clean nav + **4 big color-only theme circles (`#14475A` Peacock Blue DEFAULT, `#6E1F2E`, `#1A1A1A`, `#14233F`; `janmitra_theme_v1`)** + **Language Shutter dropdown (`[🌐 EN ▾]`)** + `Sign In` → **MahaDBT-style scrolling updates ticker (`GET /api/v1/public/announcements`, CRUD `/api/v1/admin/announcements` strictly restricted to `state_admin` & `developer_main_admin` w/ audit log)** → **full-width Red Fort (Lal Qila) hero banner** (`assets/brand/red-fort-banner.jpg`) w/ centered solid pill search/intake bar (`no blur`, `2px` primary border) → **Official Leadership Banner** (**PM of India — `Shri Narendra Modi`** & **CM of Maharashtra — `Shri Devendra Fadnavis`**) → **Entry Hub** (`Citizen Login / Register`, `Submit Without Login` — Guest media evidence enabled, `Track by Grievance ID`, subtle `Staff / Admin Login`) → 2-col How It Works / Departments + `IN FOCUS` card → footer. *Emblems/seals/portraits require official government authorisation before live launch.*
* **Guest Evidence Upload (`APR-047`):** Unauthenticated Guest users **CAN upload media evidence during submission** (`max 10` images `JPG/JPEG/PNG`, `3` videos `MP4`, `3` PDFs) with **NO login or OTP blockage** — backend MIME/signature validation, size caps, and malware scan/quarantine still run server-side.
* Common intake form supports the approved fields and language options (`en`/`hi`/`mr`).
* Logged-in citizen sees `My Grievances`, date filtering, permitted profile controls *(including `"Change My Password"` `[v2 Sync Note]`)*, and authorised PDF export.
* Guest sees immediate submission confirmation/receipt and later public-safe progress by Grievance ID.
* Timeline displays backend-confirmed completed steps with dates/times and citizen-safe descriptions.
* Citizen dashboard summary includes `Total`, `Pending`, `In Progress`, `Resolved`, and `Rejected` counts.
* No citizen dispute/reopen action *(in `APP_PROFILE=production`)*, no manual solved/not-solved control, and no general in-app citizen-Officer chat.
* `[v2 Sync Note]` Web & Mobile UX standards locked via Master PRD (`§6.5–6.11`): `Manrope` + `Lato` + Devanagari fallback, `.tabular-nums`, `lucide-react` / `Feather` vector arrows (zero raw Unicode arrows), `ActionButton` `isExecutingRef` double-click guard, all 9 defensive UX states (`Empty`, `NoResults`, `Error`, `FieldError`, `FormErrorSummary`, `OfflineBanner`, `SlowNetworkNotice`, `PermissionDenied`, `SessionExpired`), and WCAG 2.2 AA accessibility.

### 9.2 Officer Dashboard
* Show assigned grievance queue, status, category, priority, jurisdiction, official SLA, last activity, and required action.
* Detail view includes permitted citizen-submitted content, AI summary, category/policy references, duplicate candidates, evidence, and timeline.
* Allow only role-authorised actions such as progress update, clarification request, **rejection recommendation** *(no direct Officer reject per `v8.3`)*, resolution submission, and internal note.
* Show AI recommendations separately from official policy and human decisions.
* `[v2 Sync Note]` Officer KPI metrics are strictly personal-only (`v8.3`); Officers may request peer assistance without transferring primary ownership.

### 9.3 Department Head and Admin Dashboards
* **Department Head** dashboard supports department workload, unassigned/overdue/critical queues, Officer workload, permitted reassignment, review queues, and departmental reports.
* **District/Taluka Admin** supports scoped staff/account operations and local monitoring.
* **State-Level Admin** supports statewide monitoring and delegated administration.
* **Super Admin** handles platform-wide account/role/configuration oversight.
* **Developer Admin** handles technical operations with separately controlled grievance-content access.
* `[v2 Sync Note]` All 6 staff/admin workspaces provide in-dashboard `"Change My Password"`, multi-device Active Sessions list/revoke, and (on Web) `Ctrl+K` / `Cmd+K` role-scoped Command Palette.

### 9.4 Reporting and Analytics
* Reports include overall totals, status, category, department, district/taluka, Officer performance, SLA compliance, delays, workload, recurring issues, and AI-assisted analysis.
* All report queries apply role and jurisdiction scope in the backend.
* AI interpretations and forecasts must be labelled separately from observed facts and official deadlines.
* Exports require explicit permissions, filters, date range, requester identity, generation timestamp, and audit record.
* Heavy report generation runs as background jobs. Export links are private, short-lived, and revocable where supported.

### 9.5 Real-Time Updates
Use controlled polling or a real-time event channel for dashboard updates. Real-time delivery is a notification mechanism, not the source of truth. On reconnect, the client must re-fetch authoritative state from the API. Events should contain identifiers and minimal safe data, not full grievance content. Event subscription must be permission-scoped and revocable.

### 9.6 Maps and Ground-Level Monitoring
* Map pins and aggregates are based on authorised jurisdiction and privacy-safe coordinates.
* District/Taluka views are locally scoped; State-Level Admin views are statewide within authority.
* Show permitted issue status, department, assignment/work progress, last activity, and resolution evidence metadata.
* Do not display citizen identity, private address, or sensitive grievance details on public maps.
* Geocoder, boundary source, coordinate precision/retention, and map provider remain open decisions.

---

## 10. Notifications and Background Processing

### 10.1 Event-Driven Notification Model
Notifications are triggered by backend-confirmed events, not by AI recommendations. The backend transaction should insert a notification/outbox event together with the relevant official workflow change. A worker sends the email and records delivery attempts. **Email failure must not roll back the grievance action.**

| Event | Recipient / Handling |
| :--- | :--- |
| **Successful grievance submission** | Citizen email confirmation with Grievance ID and citizen-submitted details; no evidence or internal notes. |
| **Initial assignment** | Relevant Officer/operational recipient after approved AI-analysis and routing point. |
| **Status/progress events** | Internal staff notifications as configured; routine citizen progress emails are deferred in current release. |
| **Clarification request** | Logged-in citizen account or secure guest email link tied to the grievance; response is a timeline event. |
| **SLA reminder / overdue / escalation** | Configured authority recipients; official SLA data and escalation rules only. |
| **Critical or sensitive review** | Authorised reviewer and designated operational recipients; minimise content in email. |
| **Account/security event** | Account owner or authorised security recipient, based on approved security policy *(includes `"Change My Password"` confirmation alerts `[v2 Sync Note]`)*. |

> **[v2 Sync Note — Demo Profile Outbox & Staff Push]**  
> * Under `APP_PROFILE=hackfusion_demo`, simulated email, WhatsApp, and `MOCK_WEBHOOK_BASE_URL` notifications write locally to `notification_outbox` with zero external traffic to synthetic dataset contacts.  
> * Mobile Staff operational push notifications (`expo-notifications` via `POST /api/v1/staff/devices`) target **Staff/Admin roles ONLY** — routine citizen progress push alerts remain deferred per `v5.5`.

### 10.2 Background Job Classes

| Job Class | Examples | Required Controls |
| :--- | :--- | :--- |
| **AI workflow** | Intake analysis, category, policy, RAG, duplicate, priority, and routing | Durable task state, bounded retries, idempotency, trace IDs, and failure route. |
| **Media processing** | Virus scan, image/PDF extraction, video metadata, transcription | Quarantine, sandbox, size/time limits, scan result, and secure temporary files. |
| **Embeddings** | Initial historical corpus and controlled refresh | Dataset/model version, source ID, content hash, and idempotent upsert. |
| **Notifications** | Email confirmation, staff alerts, clarification links | Outbox, delivery attempt log, retry, and duplicate suppression. |
| **Reports** | PDF/Excel report generation | Scope re-check, requester, expiry, temporary private storage, and audit. |
| **Scheduled monitoring** | SLA reminders, overdue detection, escalation triggers | Backend clock, approved schedule, and idempotent event generation. |

### 10.3 Queue Behaviour
* Use durable jobs with explicit `queued`, `running`, `succeeded`, `retrying`, `failed`, and `cancelled` states.
* Use **exponential backoff with jitter** for transient failures; do not retry permanent validation or permission errors indefinitely.
* Set maximum attempts, execution timeout, concurrency, and dead-letter handling per job type.
* Use idempotency keys and job deduplication to prevent duplicate grievance creation, email spam, or repeated official actions.
* Provide operational visibility for queue depth, oldest job age, failure rate, and stuck jobs.
* Exact Redis service, queue library, retention, and concurrency settings remain open.

---

## 11. Security Architecture and Threat Controls

### 11.1 Security Objectives
* **Confidentiality:** protect citizen personal data, grievance content, sensitive cases, evidence, and internal staff information.
* **Integrity:** prevent unauthorised changes to grievance status, assignments, evidence, reference data, SLA, and audit history.
* **Availability:** recover safely from infrastructure, provider, queue, database, and network failures.
* **Accountability:** attribute privileged actions and consequential AI-assisted operations to a person or service identity.

### 11.2 Minimum Technical Controls & `SEC-01`..`SEC-16` Release Gate Mapping

| Threat / Weakness | Required Control | Release Gate `[v2 Sync Note]` |
| :--- | :--- | :--- |
| **SQL injection** | Parameterized queries/ORM, safe query construction, least-privilege DB roles, and security tests. | `SEC-01` |
| **XSS** | Contextual output encoding, sanitisation for permitted rich text, CSP strategy, and secure frontend patterns. | `SEC-02` |
| **CSRF** | CSRF protection for cookie-authenticated state-changing requests; `SameSite`/`Secure`/`HttpOnly` cookie settings. | `SEC-03` |
| **BOLA / IDOR** | Object-level authorisation on every grievance, file, task, export, and account identifier. | `SEC-04` |
| **Privilege escalation** | Server-side RBAC + jurisdiction/department/assignment checks; DB RLS defence-in-depth; deny by default; test role boundary matrix. | `SEC-05` |
| **Session theft / MFA** | Secure session/token handling (`HttpOnly` cookies on web, `expo-secure-store` on mobile), mandatory Email OTP MFA for all 6 staff/admin roles, expiry, revocation, device/session audit, and re-auth for sensitive actions. | `SEC-06`, `SEC-07`, `SEC-08` |
| **Brute force / abuse** | Rate limits, cooldowns, abuse detection, CAPTCHA or additional verification when risk signals require it. | `SEC-09` |
| **Malicious uploads** | Allowlist formats, signature checks, size limits, malware scan, quarantine, and sandboxed processing. | `SEC-10` |
| **Webhook spoofing** `[v2 Sync Note]` | Constant-time HMAC/asymmetric signature check on raw body, timestamp tolerance, and event-ID replay protection. | `SEC-11` |
| **SSRF** | Restrict outbound fetches, block private/link-local/cloud-metadata destinations, validate URL sources, and avoid arbitrary URL tools. | `SEC-12` |
| **CORS misconfiguration** `[v2 Sync Note]` | Exact origins/methods/headers allowlist; no wildcard with credentials. | `SEC-13` |
| **Secrets exposure** | Secret manager/environment injection, rotation, no secrets in source control, logs, prompts, or frontend/mobile bundles. | `SEC-08`, `SEC-16` |
| **RAG data leakage** | Access filtering before retrieval, tenant/jurisdiction scope, minimal excerpts, and retrieval audit. | `SEC-05` |
| **Prompt injection** | Treat retrieved/uploaded content as untrusted; tool allowlists, schema validation, and no privileged instructions from data. | `SEC-12` + AI Eval |
| **Audit tampering** | Restricted append-only audit path, access logs, backup, and integrity monitoring. | `SEC-05` + Audit QA |
| **Data leakage in logs** | Redaction, access control, retention, and separate restricted security/audit storage. | `SEC-14` |
| **Vulnerable deps / prod artifacts** `[v2 Sync Note]` | SBOM, lockfile/container/secret scanning; no public source maps, debug endpoints, or default/demo credentials. | `SEC-15`, `SEC-16` |

*Exact numeric thresholds for `SEC-01`..`SEC-16` (rate-limit windows, JWT/session lifetimes, password length, OTP expiry, byte limits, webhook timestamp tolerance, dependency remediation SLAs) remain **open configuration items** — never hard-code guessed values.*

### 11.3 Encryption and Key Management
* Use TLS for all external and service-to-service traffic.
* Use provider-managed encryption at rest for database, backups, and object storage; assess application-level encryption for particularly sensitive fields.
* Separate development, test, and production credentials and encryption keys.
* Rotate credentials and revoke compromised tokens/keys promptly.
* Do not log OTP values, passwords, bearer tokens, private keys, or signed storage URLs.

### 11.4 Privacy and Regulatory Readiness
The PRD policy supplement requires deployment-specific identification of the responsible authority, data fiduciary/processor roles, lawful basis, privacy contact, retention schedule, public-record/RTI process, vendor/subprocessor arrangements, and incident response owner. These are not engineering guesses. The responsible authority and qualified legal counsel must approve them before production. The implementation must support purpose limitation, data minimisation, rights-request workflows where applicable, retention/deletion controls, access logging, and controlled disclosure.

### 11.5 Incident Response Support
Implement security event capture, severity classification, alert routing, evidence preservation, and incident timeline. Actual reporting deadlines, CERT-In applicability, statutory notifications, contact details, and authority roles must be set by the legal/security owner. Do not hard-code a legal deadline from this TRD without current legal confirmation.

---

## 12. Reliability, Performance, Observability and Recovery

### 12.1 Reliability Patterns
* Idempotency for final submission, workflow actions, assignment, review decisions, email jobs, and scheduled reminders.
* Transactional writes for grievance state plus audit/outbox events.
* Timeouts and bounded retries for network/model/provider operations.
* Circuit-breaker or provider-health gating where repeated downstream failures would otherwise cascade.
* Persistent queue and safe worker restart/reprocessing.
* Optimistic concurrency/version checks for records edited by multiple users.
* Graceful degradation: AI failure must not invent results or silently bypass mandatory policy; route to pending/retry or manual review as approved.
* Health endpoints and readiness checks for API, database, queue, workers, and required integrations.

### 12.2 Performance Engineering
* **Frontend:** route-level code splitting, lazy-loaded heavy dashboards/maps, optimised image thumbnails, responsive layouts, and accessible loading/error states.
* **API:** async I/O where appropriate, bounded request bodies, pagination, query filtering, response compression where useful, and consistent error contracts.
* **Database:** indexes driven by query plans, connection pooling, bounded transactions, query timeouts, and archival strategy approved by policy.
* **AI:** model selection based on benchmark, bounded context, retrieval top-k limits, output schema validation, and concurrency caps.
* **Files:** direct-to-private-storage upload where supported, asynchronous scanning/transcoding, thumbnail generation, and upload progress.
* **Reports:** asynchronous generation and pre-aggregated summaries where measured load justifies them.

### 12.3 Proposed Initial Engineering Targets (Not Approved SLOs)
The following are provisional targets to guide load testing, not user-approved contractual service levels. They must be measured against the hackathon demo environment and approved before production:
* Ordinary non-AI API reads/writes should target a **p95 response time under 500 ms** for typical indexed operations.
* Interactive list pages should render useful first content within **2.5 seconds** on the agreed test profile.
* The UI should acknowledge an accepted long-running task within **1 second** under normal load.
* AI analysis should be treated as asynchronous and have a measured target by workflow class.
* Availability, error budget, concurrent users, throughput, and queue-age targets must be set after expected load is known.

### 12.4 Observability

| Signal | Examples |
| :--- | :--- |
| **Application logs** | Request ID, actor/service ID, route, status, latency, error code; redact personal/sensitive fields. |
| **Metrics** | Request rate, p50/p95/p99 latency, 4xx/5xx, DB pool, queue depth, job age, retries, AI latency/cost, and email delivery. |
| **Distributed traces** | Browser/mobile API request to queue task, LangGraph run, DB transaction, and notification job. |
| **AI traces** | Agent name/version, model/provider, prompt version, tool calls, retrieval references, output validity, confidence, and latency. *(No hidden chain-of-thought exposed!)* |
| **Security events** | Login failures, OTP anomalies, permission denials, export access, file scan alerts, and admin changes. |
| **Business operations** | Unassigned backlog, overdue cases, SLA-at-risk, escalation count, and unresolved incident groups. |

### 12.5 Backup, Restore and Continuity
* Back up database and object storage metadata/content according to an authority-approved schedule.
* Protect backups with encryption, access separation, and retention policy.
* **Test restoration, not just backup creation.** Record restore evidence and data-integrity checks.
* Define RPO, RTO, backup frequency, retention, region, failover, and manual fallback with the responsible authority.
* Preserve an operational fallback for intake and grievance handling if AI services are unavailable, consistent with approved policy.

---

## 13. Testing Strategy and Acceptance Criteria

### 13.1 Test Layers

| Test Layer | Coverage |
| :--- | :--- |
| **Static analysis** | Type checking, linting, dependency checks, secret scanning, and migration validation. |
| **Frontend unit/component** | Form validation, state handling, upload limits, route layouts, loading/error states, accessibility, and responsive behaviour. |
| **Backend unit** | Policy checks, category validation, state transitions, SLA calculations, permission decisions, idempotency, and audit creation. |
| **API integration** | Authentication, guest and citizen flows, staff scopes, file upload, AI task lifecycle, notifications, and exports. |
| **Database integration** | Foreign keys, uniqueness, transactions, concurrent updates, rollback, migrations, and indexes. |
| **AI evaluation** | Multilingual extraction, category, policy adherence, duplicate quality, RAG relevance, structured output, and safety. |
| **End-to-end** | Citizen submit → AI review → backend creation → routing → Officer action → admin oversight → citizen tracking. |
| **Security** | OWASP-style web/API tests, BOLA/IDOR, injection, XSS, CSRF, upload abuse, SSRF, role escalation, secrets, and RAG isolation (`SEC-01`..`SEC-16`). |
| **Resilience/load** | AI timeout, queue retry, worker crash, DB unavailable, email failure, network interruption, and concurrent load. |

### 13.2 Mandatory End-to-End Scenarios (All 15 Preserved)
1. Logged-in citizen registers, verifies email, signs in, creates draft, uploads allowed evidence, receives AI analysis, corrects summary/category, accepts declaration, and submits successfully.
2. Guest submits with required contact details without SMS OTP, receives Grievance ID and immediate receipt, and later tracks only public-safe information by Grievance ID.
3. Guest attempts to edit/withdraw after submission and is denied. Guest cannot retrieve the receipt later using Grievance ID.
4. Logged-in citizen edits/withdraws only within the approved 30-minute window; the same operation is rejected after the window.
5. A category ID absent from the official Category Master is rejected by backend validation even if supplied by the browser or AI.
6. AI suggests a `Critical` priority; backend creates the required human-review task and does not silently apply an unauthorised change.
7. Potential duplicate is uncertain; citizen can still submit and the case remains independently identified.
8. Officer reassigns or resolves without permission; backend denies the action and records the security event where appropriate.
9. District/Taluka Admin attempts to access another jurisdiction; backend denies the request.
10. Super Admin attempts a government grievance decision outside configured authority; backend denies it.
11. AI provider times out; job remains traceable and retries or enters approved fallback without false submission success.
12. Email provider fails after grievance commit; grievance remains submitted and email delivery is retried separately.
13. A citizen tries to access another citizen's file/export by changing an ID; backend denies access.
14. A malicious or malformed upload is quarantined/rejected and never treated as accepted evidence.
15. A real-time client reconnects and fetches authoritative current state rather than trusting missed events.

> **[v2 Sync Note — Additional HackFusion 4 & Auth Acceptance Scenarios]**  
> * **Scenario A (Routine Permitted Automation):** Non-sensitive grievance -> 8-node LangGraph classifies, retrieves RAG precedent, passes Policy Gate, routes, executes permitted mock tool action (`work_orders` / `notification_outbox`), updates citizen timeline, full trace visible.  
> * **Scenario B (Sensitive Case Policy Block):** Sensitive / `identity_hiding` case triggers Policy Gate block -> routed to human review -> reporter identity hidden -> trace prints exact rule ID & blocked action.  
> * **Scenario C (Duplicate Linking / SLA Escalation):** Two similar complaints linked via `related_grievances` without deleting either ID, **or** approaching SLA deadline triggers proactive escalation alert.  
> * **Self-Service Password Change & Multi-Device Revocation:** Citizen and all 6 Staff/Admin roles successfully change their own password anytime inside dashboard (rejects wrong current password, offline guard, logs `PASSWORD_CHANGED`, sends email notice, lists/revokes other active device sessions).

### 13.3 AI Quality Evaluation
* Create a labelled evaluation set from supplied mock data and separately approved representative Marathi/Hindi/English examples.
* Measure per-field extraction accuracy, category top-1/top-k accuracy, duplicate precision/recall, retrieval relevance, language identification, and transcript correction rate.
* Measure structured output schema validity, unsupported claims, policy violation rate, human-review trigger recall, latency, and cost.
* Review false positives and false negatives by language, category, location, and grievance type.
* Set minimum thresholds with the product owner before using AI recommendations in operational routing. Until then, recommendations remain advisory.

### 13.4 Release Acceptance Evidence
* Architecture and API contracts reviewed and versioned.
* Database migrations and dataset import report available.
* Role/permission matrix tests pass, including negative cross-jurisdiction tests.
* End-to-end citizen and staff workflows pass.
* AI benchmark report and prompt/model versions recorded.
* File-security and privacy tests pass.
* Audit events are verifiable for all consequential actions.
* Backup restore and incident response exercises are documented.
* Open policy/legal/provider decisions required for the release are approved or explicitly excluded.

---

## 14. Development Workflow and Engineering Controls

### 14.1 Repository Organisation (Proposed — Aligned Monorepo Layout)

*Original TRD v1.0 example layout preserved conceptually; updated below with `[v2 Sync Note]` unified monorepo structure including `@janmitra/shared`, `frontend/web-app`, and `frontend/mobile-app` (RN `0.74.5`):*

```text
janmitra-ai/
├── frontend/
│   ├── shared/                   # @janmitra/shared — ZERO RN/DOM runtime deps
│   │   ├── package.json          # types, constants, adapters, validators
│   │   └── src/                  # index.ts, types.ts, constants.ts, adapters.ts, validators.ts
│   ├── web-app/                  # Next.js App Router (Citizen + Staff/Admin web portal)
│   └── mobile-app/               # Expo / React Native 0.74.5 (iOS & Android app)
├── backend/
│   ├── api/                      # FastAPI application, routers (/api/v1/*), RBAC & business rules
│   ├── ai/                       # LangGraph 8-node workflow, agent_utils.py, retries.py, adapters
│   └── worker/                   # Background job handlers (AI, media, embeddings, outbox, SLA)
├── database/
│   ├── migrations/               # Alembic versioned migrations
│   └── seeds/                    # Approved CSV reference-data import & validation scripts
├── tests/                        # Unit, integration, AI eval, security & E2E suites
├── docs/                         # Architecture, API, schema, threat model, runbooks, demo script
├── .env.example                  # Placeholder-only env template (ZERO committed secrets!)
└── README.md
```

### 14.2 Engineering Practices
* Use feature branches and reviewed pull requests; protect the main branch.
* Require type checks, lint, unit tests, migration checks, and secret/dependency scans before merge.
* Use versioned API schemas and generate/validate frontend client types from the backend contract via `@janmitra/shared` where practical.
* Keep prompts, agent graph definitions, model adapters, and evaluation datasets versioned.
* Review database migrations for locking, data backfill, rollback, and compatibility.
* Use separate configuration and secrets for local development, test, and any later production environment.
* Never commit credentials, real citizen data, OTP values, private keys, or unrestricted evidence files.

### 14.3 Environment Separation (Deployment-Neutral)

| Environment | Purpose | Data Rule |
| :--- | :--- | :--- |
| **Local development** | Individual developer work | Synthetic/test data only; no production credentials. |
| **Shared development** | Integration testing | Hackathon-provided mock data; access limited to project team. |
| **Test/QA** | Repeatable acceptance and security tests | Versioned fixture data; controlled test identities. |
| **Production** | Deferred for separate deployment plan | Only authority-approved real data, security, legal, and operational controls. |

### 14.4 Configuration, Secrets & Reference `.env.example` Template
* Keep configuration outside source code: database connection, identity provider, LLM provider/model, embedding model, storage bucket, queue, email provider, limits, and feature flags.
* Use typed configuration validation at service startup; fail fast on missing required secrets/configuration.
* Use separate least-privilege credentials for API, AI worker, notification worker, migrations, and read-only reporting.
* Never expose server secrets to Next.js `NEXT_PUBLIC_*` variables, Expo `EXPO_PUBLIC_*` variables, or browser/mobile bundles.
* Rotate keys and record secret ownership; do not place secrets in prompts, logs, error messages, or PDF exports.

> **[v2 Sync Note — Safe `.env.example` Template (Placeholders Only — Zero Committed Secrets)]**

```dotenv
# Application Profile: production | hackfusion_demo
APP_ENV=development
APP_PROFILE=hackfusion_demo
APP_SECRET_KEY=replace_me

# Database (PostgreSQL + pgvector)
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/janmitra
VECTOR_STORE=pgvector

# Configure ONE LLM provider
LLM_PROVIDER=
LLM_API_KEY=
LLM_MODEL=

# Speech-to-Text
WHISPER_PROVIDER=local

# Configure ONE observability provider
LANGFUSE_PUBLIC_KEY=
LANGFUSE_SECRET_KEY=
LANGFUSE_HOST=
LANGSMITH_API_KEY=

# Web CORS & Demo-Only Local Mock Webhook
CORS_ORIGINS=http://localhost:3000
MOCK_WEBHOOK_BASE_URL=http://localhost:8000/mock-webhooks

# Mobile Public Non-Secret Variables (frontend/mobile-app/app.config.js)
EXPO_PUBLIC_API_BASE_URL=http://localhost:8000
EXPO_PUBLIC_APP_PROFILE=hackfusion_demo
```

### 14.5 Change Management
A change to a confirmed product rule requires product-owner approval and a PRD update before engineering changes behaviour. A change to a technical recommendation requires an architecture decision record (ADR) describing context, options, trade-offs, decision owner, and consequences. A change to legal, retention, SLA, authority, or privacy configuration requires the responsible authority/policy owner and, where applicable, legal approval.

---

## 15. Open Decisions, Risks and Traceability

### 15.1 Technical Decision Register

| Decision | Current Recommendation | Status / Required Next Step |
| :--- | :--- | :--- |
| **Frontend (Web)** | Next.js + React + TypeScript | Recommended in PRD v8.9; user confirmation pending. *(Canonical default per Consolidated PRD.)* |
| **Frontend (Mobile)** `[v2 Sync Note]` | Expo (`~51.0.28`) + React Native (`0.74.5`) + `@janmitra/shared` | Specified in Mobile App PRD; no Firebase/Firestore client writes. |
| **Backend** | Python + FastAPI + Pydantic | Existing PRD foundation; retain as recommended. |
| **AI orchestration** | Python + LangGraph | Existing PRD foundation; retain *(unified 8-node map covering all 12 sub-capabilities)*. |
| **Primary database** | Managed PostgreSQL | Direction recommended; provider not final. |
| **Vector search** | `pgvector` | Preferred initial option; validate retrieval performance. |
| **LLM provider/model** | Benchmark OpenAI and Gemini | Open; evaluate on supplied multilingual cases. |
| **Speech-to-text** | Whisper | Proposed; validate voice quality and provider/data terms. |
| **Authentication** | Managed identity + FastAPI RBAC | Pattern recommended; provider open. |
| **File storage** | Private object storage | Compare Supabase Storage, AWS S3, and Cloudflare R2. |
| **Background queue** | Redis + Python worker | Pattern recommended; queue library/provider open. |
| **Observability** | Langfuse + application metrics/traces | Recommended direction; data-redaction settings to approve. |
| **Hosting and deployment** | Discuss separately | Explicitly deferred; no cloud topology or production deployment selected. |

### 15.2 Product/Policy Configuration Register (Do Not Invent Values!)

| Open Item | Required Owner Decision |
| :--- | :--- |
| **Official SLA values and business calendar** | Government/policy owner supplies approved durations, hours, holidays, and effective dates. |
| **Priority thresholds and review matrix** | Authority approves mapping, critical triggers, reviewer roles, and delegation. |
| **Status transition matrix** | Product owner and authority approve exact actor/precondition/transition combinations. |
| **Municipal workflow variations** | Each deployment defines local verification and resolution steps. |
| **Department and jurisdiction mappings** | Authority validates official IDs, boundaries, and category-to-department routing. |
| **Interdepartmental ownership** | Approve primary/supporting department, parallel/sequential processing, and SLA treatment. |
| **Clarification response period** | Policy owner supplies period and no-response handling; no automatic reject/close. |
| **Retention and deletion** | Legal/records owner supplies record-class schedules and deletion/de-identification rules. |
| **Privacy/legal governance** | Identify data fiduciary/processor, lawful basis, privacy contact, disclosure, and rights workflows. |
| **Security parameters (`SEC-*`)** | Approve OTP/session expiry, JWT lifetimes, rate limits, file byte sizes, alert thresholds, and incident roles. |
| **Backup and continuity** | Approve backup frequency, RPO, RTO, retention, and restore test cadence. |
| **Location/geocoding** | Choose boundary dataset, geocoder, map provider, precision, and coordinate retention. |
| **Notification operations** | Approve sender, templates, retry policy, delivery-failure owner, and support mailbox. |

### 15.3 Key Engineering Risks

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Ambiguous/contradictory legacy PRD text** | Wrong workflow may be built | Apply latest confirmed decisions; consolidate conflicting PRD text before implementation *(see `APP_PROFILE` separation)*. |
| **Incorrect jurisdiction or category master** | Misrouting and policy errors | Staged import, stable IDs, source versioning, backend validation, and human review. |
| **AI hallucination or prompt injection** | Unsafe or false recommendations | Structured schemas, untrusted-data handling, narrow tools, evaluation, and review gates. |
| **Cross-role data exposure** | Privacy and governance breach | Server-side RBAC/scope filters, negative tests, audit, and least privilege. |
| **AI/provider outage** | Submission delay or workflow interruption | Durable queue, `retry_with_backoff`, visible pending state, and approved manual fallback. |
| **Large evidence files** | Slow uploads and worker failure | Strict limits, private object storage, async processing, and sandboxing. |
| **Unapproved legal/retention assumptions** | Non-compliant operation | Authority/legal sign-off and configurable policy rather than hard-coded assumptions. |
| **Premature production launch** | Operational and security failure | Separate deployment plan, acceptance gate, restore test, incident runbook, and approvals. |

### 15.4 PRD-to-TRD Traceability

| PRD Sections | TRD Sections |
| :--- | :--- |
| **§§3–4 Roles, identity and authentication** | §3 Identity, Authentication and Authorisation |
| **§§5–7 Citizen entry, intake, location** | §4 Citizen Intake and APIs; §8 Evidence |
| **§§8–10 AI, category, priority, duplicates** | §5 AI Agent Platform; §6 Database |
| **§§11–13 Assignment, lifecycle, SLA** | §7 Grievance Workflow |
| **§14 Evidence** | §8 Evidence and File Processing |
| **§§15–18 Tracking, notifications, reports, maps** | §§9–10 Dashboards and Notifications |
| **§19 Audit, security, privacy, governance** | §11 Security; §12 Observability and Recovery |
| **§§20–21 Technical architecture and NFRs** | §§2, 6, 12, 14 |
| **§§22–23 End-to-end workflows and acceptance** | §13 Testing and Acceptance |

---

## Appendix A. Minimum Build Sequence
1. **Foundation:** repository (`frontend/{shared,web-app,mobile-app}`, `backend/{api,ai,worker}`), coding standards, API contracts, database migrations, reference-data staging/import, and environment configuration.
2. **Identity and access:** citizen and staff authentication integration (`2` login doors + `1` guest path, mandatory staff Email OTP MFA, `"Change My Password"`, multi-device sessions), role/scope model, permission middleware, and audit events.
3. **Core citizen intake:** guest/logged-in forms, drafts, location fields, declaration, upload authorisation, and file validation (`10/3/3`).
4. **Grievance core:** unique Grievance ID, final submission transaction, status events, SLA snapshot, and citizen-safe tracking.
5. **AI workflow:** LangGraph 8-node task lifecycle (`route_and_respond` + `retry_with_backoff`), extraction, category, policy, RAG, duplicate, priority, routing, and quality gates.
6. **Human review:** review task queue, reviewer permissions, decisions, reason capture, and audit.
7. **Staff operations:** Officer queue, assignments/reassignment, Department Head and jurisdiction admin dashboards.
8. **Communication:** outbox, email confirmation, clarification links, and operational notification handling.
9. **Reporting and monitoring:** scoped dashboards, exports, AI analytics, maps, and operational metrics.
10. **Hardening:** security tests (`SEC-01`..`SEC-16`), load tests, backup/restore, incident response, accessibility, and legal/policy approval.

## Appendix B. Definition of Done
* The feature meets the approved PRD behaviour and has an explicit TRD/API contract.
* Frontend and backend validation are implemented; security-sensitive validation is enforced server-side.
* Permission, jurisdiction, and negative-access tests pass.
* Database migrations, constraints, audit events, and rollback/compensation behaviour are reviewed.
* AI outputs are schema-validated, traceable, and evaluated; human-review boundaries are enforced.
* Failure paths are tested and do not create false success or corrupt official state.
* Logs/metrics/traces are available with personal-data redaction.
* Documentation and operational notes are updated.
* Any unresolved policy/provider decision is documented and not silently assumed.

## Appendix C. Important Implementation Prohibitions
* Do not allow an AI agent to directly mark a grievance `Resolved`, `Rejected`, or `Closed`.
* Do not allow AI uncertainty alone to block an otherwise valid grievance submission.
* Do not treat mock historical cases as official policy or verified government records.
* Do not expose another complainant's identity, contact information, exact private address, or restricted evidence.
* Do not trust the browser *(or mobile client)* for role, permissions, jurisdiction, SLA, official timestamps, or status.
* Do not show submission success before the backend transaction commits.
* Do not make public file URLs or unrestricted storage buckets.
* Do not store auth tokens, OTPs, or secrets in `localStorage`/`sessionStorage` (Web) or plaintext `AsyncStorage` (Mobile) — and zero Firebase/Firestore client writes `[v2 Sync Note]`.
* Do not implement the legacy citizen dispute/reopen flow in `APP_PROFILE=production` unless the product owner explicitly re-approves it *(only enabled under `APP_PROFILE=hackfusion_demo` feature flag)*.
* Do not decide hosting, domain, or production deployment topology in this TRD.

---

## `[v3 LOCKED]` Web Micro-Level Technical & Contract Sync (`20 Dec 2026`)
- **4-Login Canonical RBAC:** Backend auth/JWT/session resolution emits strictly **`citizen`**, **`district_municipal_admin`** *(permission flags separate field-worker vs lead/admin actions)*, **`state_admin`**, or **`developer_main_admin`** *(governance + technical ops)* — **plus non-login Guest ID-only access**. Zero public signup for the 3 admin roles; mandatory Email OTP MFA on every admin login; in-dashboard **`POST /api/v1/auth/change-password`** anytime for all 4 login roles (`Current + New + Confirm`, Argon2id re-hash, audit event, email alert, optional other-session revoke).
- **Web Security, Session & Edge-Case Contracts:**
  - `HttpOnly`, `Secure`, `SameSite` cookies + CSRF + `Origin`/`Referer` validation; **zero tokens/OTPs/secrets in `localStorage`/`sessionStorage`**.
  - Cross-tab logout broadcast via non-secret `BroadcastChannel('jm-auth-logout')`.
  - Allowlisted server-side pagination (`{ page, pageSize, total, items, sortBy, sortDir }`); **never** return unbounded tables or put PII/tokens in query strings.
  - Standardised `16`-row API error dictionary mapping (`400`, `401`, `403`, `404`, `409 CONFLICT` w/ optimistic version check, `413`, `415`, `422`, `429`, `500/503` returning `correlation_id` only — zero raw stack traces!).
  - Input normalisation: trim emails/names/titles/IDs on server, auto-uppercase/strip spaces on Grievance IDs (`sanitizeGrievanceId`), **never trim passwords**.
- **Web UI/CSS Engineering Constraints:** Native `--jm-*` tokens only (**Rich Maroon `#6E1F2E`, Warm Cream `#FCF8F3`, Ginger Cream `#F4E9DC`, opaque `#FFFFFF` cards** — zero `backdrop-filter: blur` / glassmorphism), sticky upper-bar horizontal logo (`205×51px → 180×45px` desktop, `114×28px` mobile), `Manrope` + `Lato` + Devanagari (`line-height >= 1.45`), exact timings (`150ms`/`180ms`/`220–250ms`/`300–350ms`/`1200ms ✓`/`1500ms` copy/`4000–6000ms` toast/`4000ms` slow/`7000ms` fail-safe/`10000ms` splash).

---

> **Final Technical Note:** This TRD describes the intended engineering design. It is not evidence that the software exists, has passed testing, is legally approved, or is production-ready. Each requirement must be implemented and verified with test evidence before release.
