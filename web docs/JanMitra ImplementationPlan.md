# JANMITRA AI — 06 · Implementation Plan (v1.0 + v2 PRD Sync)

> **AI-Powered Agentic Grievance Redressal System**  
> **Phased execution roadmap, engineering workstreams, dependencies, deliverables, quality gates and release criteria**

- **Version:** `1.0` *(aligned with `[v2 Sync Note]` HackFusion 4 15-phase build sequence, `@janmitra/shared` + Expo mobile app, Scenarios A/B/C, required docs suite & Priority 9 Universal Agent Rules)*
- **Document series:** `06_ImplementationPlan`
- **Source baseline:** `JanMitra_AI_06_ImplementationPlan_v1.0.txt` (10 pages, 100% preserved)
- **Companion documents:** PRD v8.8 baseline · TRD · Application Flow Documentation · `04_DesignSystem v1.0` · `05_Schema v1.0` · `07_Tracker v1.0` · `09_ComponentLibrary v1.0` · `JanMitra_AI_Complete_Consolidated_PRD.md` · `mobile-app/JanMitra_AI_Mobile_App_PRD.md`
- **Audience:** Product owner, frontend/backend/mobile engineers, AI engineers, database engineer, QA, security reviewer and hackathon team
- **Planning status:** This is a phased implementation blueprint. It does not freeze unresolved technology-provider decisions, invent calendar dates, or decide online hosting. Online deployment and public launch planning are intentionally reserved for a later discussion, as requested.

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


## Document Purpose and How to Use This Plan

This plan turns the approved JanMitra AI product behaviour and technical design into an executable sequence of work. It defines what to build first, what depends on earlier work, what each phase must deliver, and how the team proves that a phase is complete.

- Use the **PRD** as the source of truth for product behaviour and policy.
- Use the **TRD** as the source of truth for system architecture and technical interfaces.
- Use **`05_Schema`** for logical data entities and integrity constraints.
- Use **Application Flow Documentation** for screen-to-screen and role-based journeys.
- Use **`04_DesignSystem`** (and `09_ComponentLibrary`) for visual components, interaction states and accessibility.
- If a conflict is found, do not silently choose a new behaviour. Record the conflict and resolve it against the latest approved decision.

### Implementation Principles

- **Build vertical slices:** complete a real journey from browser/mobile through API, database and back, rather than building disconnected screens.
- **Backend authority:** authentication, permissions, policy, status, SLA and final submission are enforced server-side.
- **AI assists; the platform controls:** AI outputs are structured recommendations and never bypass backend rules or required human approval.
- **Use the supplied hackathon data.** Do not ask AI to invent demo records or official policy.
- **Build tests alongside each feature**, not as a final activity.
- **Keep online hosting/provider selection separate** until the user is ready to discuss it.

---

## 1. Scope, Assumptions and Exclusions

| Included in this implementation plan | Not decided / excluded from this plan |
| :--- | :--- |
| Citizen web experience for registered and guest submission, AI review, receipt and tracking. | Final public online hosting provider, domain, DNS, CDN, production cloud architecture and launch date. |
| Officer and administrative workspaces, role-aware access and grievance workflow. | Final production government integrations or live departmental system connections. |
| Backend APIs, relational data model, audit, SLA, evidence metadata and notifications. | Live SMS/WhatsApp, routine citizen progress emails and in-app notifications. |
| LangGraph-style agent workflow, structured LLM outputs, speech-to-text, RAG and duplicate suggestions. | A final LLM vendor/model, embedding provider, vector-store provider or final cloud vendor. |
| Import and validate supplied synthetic hackathon datasets. | Generating replacement demo datasets with AI. |
| Automated tests, security checks, monitoring foundations and a controlled demo release. | A claim of zero errors or guaranteed uninterrupted availability. |
| `[v2 Sync Note]` Monorepo **`@janmitra/shared`** TypeScript contract package + **`frontend/mobile-app`** (`Expo ~51.0.28` / `React Native 0.74.5` iOS & Android) consuming FastAPI `/api/v1/*` directly (zero Firebase/Firestore client writes). | `[v2 Sync Note]` Final Expo `bundleIdentifier`/`package`, EAS signing keys, FCM/APNs credentials, production API base URL. |

> Technology choices still under discussion must be represented behind replaceable interfaces. The team can build provider-neutral modules and local development workflows without pretending that Supabase, Firebase, Cloud Run, Render, Vercel or a specific model has been finally selected.

---

## 2. Product Delivery Sequence (Stages A–H + Reserved Stage I)

| Stage | Primary Outcome | Exit Condition |
| :--- | :--- | :--- |
| **A. Foundation** | Repository, coding standards, environments and architecture skeleton. | Team can run frontend, API, database and tests locally. |
| **B. Data and identity** | Imported reference data, core schema, authentication and permissions. | A test user can authenticate and access only permitted resources. |
| **C. Citizen vertical slice** | Draft, intake, evidence, AI review, final submission and tracking. | A test grievance is persisted once and visible only to authorised parties. |
| **D. AI workflow** | Policy validation, RAG, duplicate candidates, priority and human review gates. | Agent outputs are schema-valid, traceable and cannot commit forbidden decisions. |
| **E. Staff operations** | Queues, assignments, statuses, clarification, SLA and escalation. | Authorised staff can process a case with complete audit history. |
| **F. Reporting and field monitoring** | Dashboards, reports and privacy-safe geographic views. | Metrics reconcile with database records and respect access scope. |
| **G. Hardening and demo release** | Security, accessibility, performance, recovery and end-to-end testing. | Release gate passes with known limitations documented. |
| **H. Online deployment planning** | Separate production hosting and launch design. | Begins only after a dedicated hosting discussion and provider approval. *(See §12 Phase I reserved.)* |

### `[v2 Sync Note]` HackFusion 4 — 15-Phase Build Sequence Cross-Map

*(Integrated directly from `JanMitra_AI_Complete_Consolidated_PRD.md §8.4`; every phase maps cleanly onto Stages A–H without dropping any baseline gate.)*

| HackFusion Phase | Deliverable / Focus | Maps to Baseline Stage |
| :---: | :--- | :---: |
| **1** | Repository inspection (tree, configs, existing conventions, Git status) | Stage A |
| **2** | Official HackFusion problem statement & supplied dataset schema review | Stage A / B |
| **3** | `docs/requirements.md` & compliance matrix (`docs/compliance-matrix.md`) | Stage A |
| **4** | `ARCHITECTURE.md`, data model, LangGraph state graph, API contracts | Stage A / B |
| **5** | Monorepo scaffolding (`backend/`, `frontend/shared`, `frontend/web-app`, `frontend/mobile-app`), lint, typecheck & test commands | Stage A |
| **6** | Deterministic backend, lifecycle transitions, Policy Master, RBAC, audit, mock adapters, Staff MFA Email OTP + `Change My Password` + multi-device sessions | Stage B / E |
| **7** | 8-agent LangGraph workflow + strict schema validation + unit tests | Stage D |
| **8** | RAG ingestion (`pgvector`) & duplicate candidate linking (`related_grievances`) | Stage D |
| **9** | Citizen / Officer / Admin / **Agent Observability View** frontend (Web `Next.js` + Mobile `Expo 0.74.5` consuming `@janmitra/shared`) | Stages C / E / F |
| **10** | Real frontend-backend integration (zero mock stubs in production paths; `Idempotency-Key`, 9-state defensive UX) | Stages C / E / F |
| **11** | Langfuse / LangSmith trace propagation (`"Observability not configured"` fallback if unset; never invent public trace URL) | Stage D / G |
| **12** | Automated tests, lint, type checks, security review (`SEC-01..SEC-16`), accessibility & responsive QA | Stage G |
| **13** | Seed deterministic **Scenarios A, B & C** and rehearse end-to-end demo (Web + Mobile) | Stage H (Demo Release) |
| **14** | Synchronise required repository docs strictly to *implemented* code (zero aspirational claims) | Stage H (Demo Release) |
| **15** | Clean install, migrate, seed, run, test, build & final demo checklist sign-off | Stage H (Demo Release) |

---

## 3. Workstream Ownership

| Workstream | Main Responsibilities | Primary Outputs |
| :--- | :--- | :--- |
| **Product / coordination** | Requirements traceability, decisions, scope, acceptance and risk tracking. | Decision log, backlog, phase sign-offs. |
| **Frontend (Web & Mobile `[v2]`)** | Citizen and staff interfaces (`Next.js` + `Expo 0.74.5` + `@janmitra/shared`), responsive behaviour, design-system components, accessibility. | Web app, mobile app, shared contracts and screen tests. |
| **Backend** | APIs, authentication integration, permissions, workflow rules, transactions and events. | API services, domain logic and integration tests. |
| **Database** | Migrations, reference data import, constraints, indexes, backups and restore checks. | Schema migrations, import reports and DB tests. |
| **AI engineering** | Agent graph, prompts, schemas, model adapter, RAG, STT, evaluation and traceability. | Agent workflows, model evaluation report and AI test set. |
| **QA / security** | Test strategy, automation, negative tests, privacy, security and release verification. | Test evidence, defect register and release recommendation. |
| **Design** | Figma screens, components, responsive states and interaction details. | Approved screen designs and design QA. |

> One person may hold multiple workstreams in a small hackathon team. Each task still needs one named owner and a reviewer for high-risk changes.

---

## 4. Phase A · Project and Engineering Foundation

### Objectives
- Create a predictable development workspace and source-control process.
- Make the application runnable locally without depending on production services.
- Agree API conventions, environment configuration, error format and code review rules.

### Tasks and Deliverables

| Task | Implementation Detail | Completion Evidence |
| :--- | :--- | :--- |
| **Repository setup** | Create `frontend/` (`shared`, `web-app`, `mobile-app`), `backend/`, AI workflow, database migrations, `tests/` and `docs/` folders or repositories; define branch and pull-request rules. | Clean clone can be installed and started from documented steps. |
| **Environment separation** | Create local development and test configuration; keep secrets out of source control; provide `.env.example` with placeholders only. | Secret scan passes; missing configuration fails clearly. |
| **API conventions** | Define version prefix (`/api/v1`), request IDs, error response shape, pagination, validation and idempotency approach. | API contract examples and automated schema checks. |
| **Observability baseline** | Add structured logs, correlation IDs, health/readiness endpoints and error capture interface. | A failed test request can be traced across frontend and backend. |
| **Coding standards** | Linting, formatting, type checking, dependency pinning and pull-request checklist. | CI runs checks on every change. |

**Gate A — Pass when:** a new developer can follow the setup guide, run the frontend and backend locally, connect to the development database, execute tests and understand how to configure integrations without exposing secrets.

### `[v2 Sync Note]` Phase A Extension — `@janmitra/shared` & Mobile Workspace Foundation
- Scaffold `frontend/shared` (`@janmitra/shared` — zero RN/DOM runtime dependencies) containing `types.ts`, `constants.ts` (all 15 `/api/v1/*` paths, 8 official statuses, Demo Profile flags, 7 roles, `10/3/3` limits, `en-IN`/`hi-IN`/`mr-IN`, `CITIZEN_EDIT_WINDOW_MINUTES = 30`), `adapters.ts`, and `validators.ts`.
- Configure `frontend/mobile-app/metro.config.js` (`watchFolders` & `nodeModulesPaths` for `@janmitra/shared`) and `app.config.js` (loading **only** non-secret `EXPO_PUBLIC_*` variables).
- Verify `cd frontend/shared && npm run typecheck` and `cd ../mobile-app && npm run typecheck` pass cleanly before UI feature work begins.

---

## 5. Phase B · Data Foundation, Schema and Identity

### Objectives
- Implement the approved logical schema using version-controlled migrations.
- Import the hackathon datasets exactly, preserving source IDs and demo-data labels.
- Establish account identity, role assignment, jurisdiction scopes and backend authorisation.

### Tasks and Deliverables

| Task | Implementation Detail | Completion Evidence |
| :--- | :--- | :--- |
| **Schema implementation** | Create migrations for users, roles, permissions, assignments, departments, categories, jurisdictions, grievances, audit and core workflow tables. | Migrations apply cleanly to an empty database and can be rolled back in test. |
| **Dataset staging** | Load `grievance_category_master.csv`, `mock_grievance_history.csv` and `department_directory.csv` into staging; preserve original source identifiers. | Import manifest with checksums, counts, rejected rows and validation results. |
| **Reference-data validation** | Validate required columns, enums, unique IDs and foreign-key joins between category, history and department data. | No unresolved broken joins; quarantined rows have reasons. |
| **Demo/live separation** | Mark supplied rows as synthetic demo data; prevent mock endpoints, contact fields and webhooks from being called. | Automated tests prove no real outbound request is made from mock records. |
| **Authentication integration** | Implement the selected identity-provider adapter after approval; map provider subject to internal user. | Login, logout, verification and recovery flows tested. |
| **RBAC and scope** | Enforce role, department and jurisdiction permissions in backend services; do not rely on hidden UI controls. | Positive and negative permission tests for all seven roles. |

### Important Role Tests
- Citizen can access only their own account-linked grievances.
- Guest can use public tracking with Grievance ID, but the ID is not proof of identity.
- Officer access follows the approved broad grievance visibility rule and is audited.
- District/Taluka and State-Level Admin management actions remain within delegated scope.
- Super Admin can manage admin accounts as approved; Developer Admin retains technical duties and cannot make grievance decisions.
- Every privileged action records actor, target, timestamp, reason where applicable and result.

### `[v2 Sync Note]` Phase B Security & Auth Additions
- Implement **`POST /api/v1/auth/change-password`** (`Change My Password` anytime for **Citizen AND all 6 Staff/Admin roles**): verifies Current Password (Argon2id), enforces policy, writes `PASSWORD_CHANGED` audit event (never logging secrets), sends email alert, supports revoking other active device sessions.
- Implement **Mandatory Staff Two-Step Auth (Email OTP MFA)** for all 6 non-citizen roles with **brute-force lockout countdown** (`5` attempts → `300s` default reference) + pre-flight `BLOCKED`/`DEACTIVATED` rejection.
- Implement **Multi-Device Simultaneous Staff Sessions (`v7.7 §7`)** via `GET/DELETE /api/v1/auth/sessions` with individual device revocation & `"Sign out other devices"`.
- Enforce **Zero public staff registration**, **zero role-selector dropdown**, and **zero hardcoded demo passwords** (`SEC-16`).

**Gate B — Pass when:** schema migrations, dataset import and authentication tests pass; category and department joins validate; mock data is clearly labelled; and role/scope tests demonstrate that unauthorised operations are rejected.

---

## 6. Phase C · Citizen Experience and Submission Vertical Slice

### Build Order

| Step | Feature | Backend Behaviour / Acceptance |
| :--- | :--- | :--- |
| `C1` | Homepage and entry choices | Offer Login/Register and Submit Without Login. Use shared responsive layout. |
| `C2` | Citizen registration and profile | Support approved signup fields, email verification, Google identity linking if selected, profile completion (`GoogleOnboardingGate`) and recovery. |
| `C3` | Grievance draft | Registered users can save, autosave and delete incomplete drafts. A draft is not a submitted grievance. |
| `C4` | Location and issue form | Capture jurisdiction selectors, full issue address, optional GPS, title and detailed description. Preserve original text and language. |
| `C5` | Category selection | Citizen selects a category and sees a separate AI suggestion. Validate selected category against Category Master. |
| `C6` | Evidence upload | Enforce 10 images, 3 videos and 3 PDFs; JPG/JPEG, PNG, MP4 and PDF only. Validate signature, size, scan state and private storage. |
| `C7` | AI review screen | Display extracted summary, category recommendation, missing information *(no citizen duplicate dialog per `v6.0`!)*. Allow correction. |
| `C8` | Declaration and final submit | Require unchecked-by-default declaration acceptance (3 declarations). Backend validates all fields and creates the grievance only on final submit. |
| `C9` | Receipt and tracking | Generate unique Grievance ID, send confirmation email, offer immediate guest receipt print/download, and provide safe tracking. |
| `C10` | Citizen dashboard | Show linked grievances, status timeline and approved summary counts. No citizen dispute/reopen action *(except behind `hackfusion_demo` feature flag)*. |

### Critical Submission Transaction

1. Validate request, caller and idempotency key (`Idempotency-Key`).
2. Validate required fields, category, jurisdiction and declaration.
3. Confirm evidence objects are uploaded, scanned and linked.
4. Create grievance and immutable public reference.
5. Create initial status history and SLA snapshot.
6. Record consent/declaration and audit event.
7. Write notification outbox event.
8. Commit transaction.
9. Return success only after commit.
10. Deliver email asynchronously; record delivery attempts.

### Citizen-Specific Acceptance Tests
- Guest submission requires mobile and email as currently approved; no OTP at guest submission.
- Guest cannot edit or withdraw a submitted grievance.
- Registered citizen can edit or withdraw only within the first 30 minutes (`CITIZEN_EDIT_WINDOW_MINUTES = 30`); after that it is locked.
- Citizen cannot upload evidence after final submission.
- Receipt download/print is available immediately after guest submission only; later guest tracking does not unlock receipt download.
- Public tracking never returns citizen contact, full address, precise GPS, officer identity, internal notes or evidence.
- Submission retry with the same idempotency key does not create a second grievance.

**Gate C — Pass when:** a citizen can complete a real end-to-end test journey, the database contains one valid grievance and related records, the public tracking response is privacy-safe, and the citizen timeline reflects only backend-confirmed events.

---

## 7. Phase D · AI Agent Workflow

> **Design rule:** The AI workflow is an orchestrated set of specialised steps, not a collection of unrestricted chatbots. Each agent receives only the minimum necessary input, returns a validated structured result, and cannot write official workflow state directly.

### Recommended Agent Sequence

| Agent / Node | Responsibility | Output / Control |
| :--- | :--- | :--- |
| **Intake normalisation** | Detect language, normalise text and extract key fields. | Structured extraction with source spans and uncertainty. |
| **Speech transcription** | Convert Marathi, Hindi or English voice to text using selected STT provider (Whisper). | Transcript plus language/confidence; citizen can correct it. |
| **Category agent** | Suggest category using official Category Master. | Existing `category_id` only; no invented category. |
| **Policy agent** | Check category rules, sensitive flag, identity hiding and permitted process. | Policy references and review flags; never invent policy. |
| **Completeness agent** | Find missing, unclear or contradictory information. | Specific follow-up questions; no fabricated answers. |
| **Duplicate agent** | Find possible similar historical/live grievances using permitted fields. | Candidate IDs, similarity and explanation; never blocks submission. |
| **Priority agent** | Recommend Low, Medium, High or Critical using approved inputs. | Recommendation and concise rationale; authorised human review for critical changes. |
| **RAG agent** | Retrieve relevant historical cases and resolutions. | Source record IDs and summaries; historical cases are supporting evidence only. |
| **Evidence analysis** | Classify evidence relevance and extract safe metadata where permitted. | Evidence observations with uncertainty; no unsupported factual claims. |
| **Quality / policy gate** | Validate output schemas and ensure required human review is triggered. | Pass, retry, return for correction or route to human review. |

### Implementation Tasks
- Build a model-provider adapter so model vendor can be changed without rewriting business logic.
- Use strict structured output schemas and validate all model responses with backend validators.
- Version prompts, agent graph, output schemas and policy snapshots.
- Set timeouts, bounded retries, token/cost limits, fallbacks and graceful degradation.
- Treat citizen text, PDFs, images, transcriptions and retrieved records as untrusted input; defend against prompt injection.
- Record model/provider, workflow version, trace ID, timings, schema validation, confidence, retrieved references and errors.
- Do not store hidden chain-of-thought. Store concise rationale, policy references and structured evidence sufficient for audit.
- Benchmark Marathi, Hindi and English quality using the supplied demo data and a human-reviewed evaluation set.

### Human Approval Gates
- Low-confidence categorisation and uncertain jurisdiction.
- Sensitive/confidential cases.
- Rejection and any action with serious legal, financial or public-safety implications.
- Priority changes to or from Critical.
- Exceptional reassignment and interdepartmental responsibility disputes.
- Any attempted AI action that would change official status, ownership or citizen-visible outcome.

> **[v2 Sync Note — Agent Observability & Public Trace Link]:** Build the **Agent Observability View** (`ADM-09`) displaying the 8-node LangGraph pipeline (`current`/`completed`/`blocked`/`failed`), expandable event drawer, RAG Retrieval panel, and Policy Gate rule panel. Integrate Langfuse/LangSmith trace propagation — if credentials are absent, display **`"Observability not configured"`** and **never** invent a public trace URL.

**Gate D — Pass when:** all agents return schema-valid outputs or controlled errors; no agent can bypass backend permissions; RAG sources are traceable; duplicate suspicion never blocks submission; and mandatory human-review cases cannot be auto-approved.

---

## 8. Phase E · Officer and Administration Operations

### Work Queue and Case Processing

| Feature | Build Details | Acceptance |
| :--- | :--- | :--- |
| **Officer dashboard** | Assigned and visible grievance queues, filters, status, priority, SLA and last activity. *(v2: strictly personal-only KPI metrics per `v8.3`.)* | Counts reconcile with authorised database query. |
| **Case detail** | Original complaint, citizen-confirmed summary, AI findings, evidence, policy references, RAG references and timeline. | AI recommendation and official facts are visually distinct. |
| **Assignment** | Route by approved village/ward to taluka, district and department mapping; support authorised reassignment. | Every assignment has actor, reason, target and history. |
| **Status workflow** | Implement eight approved statuses and permitted transition matrix. | Invalid transitions rejected server-side; every change audited. |
| **Clarification** | Officer-initiated request; logged-in citizen response or verified guest secure link. | No general chat; clarification is timeline event and does not pause SLA. |
| **Resolution** | Officer submits completion and evidence (before/after photos); higher-level verification only where local workflow requires. | Resolved state requires approved workflow conditions. |
| **Admin management** | Scoped staff management, department setup and authorised account actions. | Account permissions match approved role hierarchy. |
| **Super Admin** | System-wide admin-account and configuration management with audit. | No unlogged privilege or role changes. |
| **Developer Admin** | Technical monitoring, maintenance and infrastructure access separated from grievance decisions. | No authority to approve/reject/resolve grievances by virtue of technical role. |

### SLA and Escalation Engine
- Snapshot the applicable official category/priority SLA at the relevant workflow point.
- Calculate response and resolution due times using the configured calendar rules.
- Clarification does not pause, reset or extend SLA.
- AI breach prediction is separate from the official SLA deadline.
- Escalation notifies the next authority after configured inaction; it does not automatically reassign, change status or alter the deadline.
- Priority changes and SLA exceptions require permission, reason, history and applicable human review.

**Gate E — Pass when:** staff can process a grievance from assignment through authorised resolution, all transitions and reassignments are audited, SLA calculations are reproducible, and no citizen-facing view leaks internal staff data.

---

## 9. Phase F · Reporting, Analytics and Ground Monitoring

| Module | Implementation Tasks | Quality Control |
| :--- | :--- | :--- |
| **Operational dashboard** | Overall submitted, pending, resolved, rejected, reopened and overdue counts where approved. | Use server-side aggregation; show date range and refresh time. |
| **Department / location reports** | Break down workload and unresolved issues by department, district, taluka, village/city and ward. | Respect scope; reconcile totals to source records. |
| **Officer performance** | Show workload, action history, overdue cases and SLA performance. | Avoid misleading rankings without context or approved definitions. |
| **AI analytics** | Identify repeated issues, rising categories, hotspots and predicted delay risk. | Separate verified facts from AI interpretation and forecasts. |
| **Map monitoring** | Display aggregated issue locations, status and last activity; support authorised drill-down. | Never publish identity, private address or precise sensitive location. |
| **Exports** | Generate authorised PDF/Excel reports asynchronously. | Audit export, apply scope snapshot, expire download access. |

**Gate F — Pass when:** report figures reconcile with database queries, role filters are enforced server-side, maps use privacy-safe aggregation, and every forecast is labelled with its method/uncertainty and is not presented as an official decision.

---

## 9B. `[v2 Sync Note]` Mobile App (`frontend/mobile-app` — Expo `0.74.5`) Implementation Phases

| Mobile Phase | Scope & Deliverables | Exit Evidence |
| :--- | :--- | :--- |
| **M1. Workspace & Theme** | Configure `metro.config.js`, `app.config.js` (`EXPO_PUBLIC_*` only), bundled `Manrope`/`Lato` + Devanagari fonts (`useAppFonts`), semantic `src/theme/colors.ts`, `ScreenContainer` & `FormScreenContainer`. | Fonts load offline; zero blank screens; `@janmitra/shared` resolves cleanly. |
| **M2. Auth, Security & Session** | `expo-secure-store` token storage (zero tokens/passwords/OTPs in `AsyncStorage`), `2` login doors + Guest ID-only tracker, `ChangePasswordModal`, `ForgotPassword`, optional `expo-local-authentication` biometric lock, `AppState` `60s` foreground revalidation, Active Sessions list/revoke. | Security review confirms zero secrets in bundle or `AsyncStorage`. |
| **M3. Citizen & Guest Screens** | 5-tab Citizen workspace (`Home`, `Submit`, `My Grievances`, `Track`, `Profile`), `VoiceRecorderNative` (`expo-av`), `EvidencePickerNative` (`10/3/3`), AI Review (no citizen duplicate dialog), 3 unticked declarations, `expo-print`/`expo-sharing` receipt PDF, 30-min edit/withdraw, Drafts (logged-in only). | Citizen intake → receipt → tracking E2E on Android & iOS. |
| **M4. Staff 5-Tab Workspace** | `Dashboard` (Officer personal-only KPIs), `Queue` + Detail + before/after photos, `Review / Incidents`, scoped `Clarifications`, `Operations` (`Change My Password`, Active Sessions, Agent Trace Inspector, Exports, Manual/Tutorial modals), Staff-only `expo-notifications` (`POST /api/v1/staff/devices`). | Role-scoped permissions & deep-link routing verified. |
| **M5. Offline & Native QA** | `NetworkService` (`NetInfo`), `OfflineBanner` + `Retry`, 9 defensive states, 5-tier Android `BackHandler` (`2000ms` double-back exit), phone (`320dp–360dp`) + tablet (`>= 768dp`), TalkBack/VoiceOver, Scenarios A/B/C, `npm run build:debug` / `build:release`. | All Mobile PRD §11 acceptance gates checked off. |

---

## 10. Phase G · Quality, Security and Reliability Hardening

### Test Layers

| Test Level | What to Test | Required Evidence |
| :--- | :--- | :--- |
| **Unit** | Validators, policy rules, status transitions, SLA calculations, permission functions, serializers and AI output parsers. | Automated test results and coverage for critical domain logic. |
| **Integration** | API + database transactions, identity provider, storage, queue, email adapter, vector retrieval and AI provider adapter. | Repeatable integration suite using test credentials/mocks. |
| **End-to-end** | Citizen submission, guest tracking, login, officer processing, clarification, reassignment, resolution and admin tasks. | Automated browser & mobile journeys and test run record. |
| **Security** | SQL injection, XSS, CSRF, BOLA/IDOR, privilege escalation, brute force, OTP abuse, SSRF, CORS, file upload and secret leakage. | Security findings, severity, remediation and retest evidence. |
| **Performance** | Concurrent submissions, queue growth, dashboard pagination, AI latency, file processing and database connection load. | Load-test profile, response percentiles and bottleneck report. |
| **Accessibility** | Keyboard, screen reader, contrast, zoom, reduced motion, map alternatives and Marathi/Hindi text rendering. | Accessibility checklist and defect closure. |
| **Recovery** | Database restore, object-storage recovery, queue retry and provider outage simulation. | Restore test record and recovery runbook. |

### Reliability Patterns Required
- Use request IDs and correlation IDs across frontend, API, workers and AI traces.
- Use idempotency keys for submission and external actions.
- Use transactional outbox for events that must follow a committed database change.
- Use bounded retries with exponential backoff and dead-letter handling for failed background jobs.
- Use timeouts and circuit breakers for external model, email, geocoding and storage services.
- Keep user-entered form data safe during recoverable errors; never show success before backend confirmation.
- Use health checks, alert thresholds, structured logs and actionable error ownership.
- Document backup frequency, retention, recovery objectives and restoration steps before any real production data.

**Gate G — Pass when:** all critical end-to-end journeys pass; no open critical/high security issue remains without an explicitly approved mitigation; backups have been restored successfully in a test; and known limitations and operational owners are documented.

---

## 11. Phase H · Demo Release Readiness

- Freeze a demo scope and tag a release candidate.
- Use only the supplied synthetic hackathon datasets and clearly label demo content.
- Verify no mock email, phone, webhook or department endpoint is contacted.
- Prepare demo accounts for Citizen, Guest, Officer, Department Head, District/Taluka Admin, State-Level Admin, Super Admin and Developer Admin.
- Reset test data to a known state before the demonstration.
- Prepare a scripted happy path and failure-path demonstrations: low confidence, duplicate candidate, sensitive case, missing field, AI timeout, email failure and permission denial.
- Prepare a short architecture diagram, agent workflow diagram, schema overview and test evidence.
- Record all known gaps; do not claim a feature works if it is only a static UI or mocked response.

### `[v2 Sync Note]` Mandatory HackFusion Scenarios A / B / C Seeding & Verification

| Scenario | Deterministic Seed / Trigger | Required Outcome & Proof |
| :--- | :--- | :--- |
| **Scenario A — Routine Permitted Automation** | Non-sensitive grievance with complete details | 8-node LangGraph classifies, retrieves RAG precedent, passes Policy Gate, estimates SLA, routes, executes permitted mock tool action (`work_orders` / `notification_outbox`), updates citizen timeline, full trace visible. *(Auto-resolution allowed ONLY where configured policy permits.)* |
| **Scenario B — Sensitive Case Policy Block** | Sensitive category / identity-hiding flag | Policy Gate **blocks** automated resolution/closure → routes to authorised human review → reporter identity hidden from unauthorised roles → trace prints exact rule ID & blocked action. |
| **Scenario C — Duplicate Linking or Proactive SLA Escalation** | Two similar reports from distinct citizen IDs **OR** approaching SLA deadline | Linked via `related_grievances` **without deleting either Grievance ID**, **OR** proactive escalation alert triggered → trace shows similarity/SLA evidence & resulting backend state. |

### `[v2 Sync Note]` Required Repository Documentation Suite *(Sync Strictly to Implemented Code)*

`README.md` · `ARCHITECTURE.md` · `API.md` · `DATABASE.md` · `DEVELOPMENT.md` · `DEPLOYMENT.md` · `SECURITY.md` · `CHANGELOG.md` · `.env.example` · `docs/compliance-matrix.md` · `docs/demo-script.md` (`2–5 min` walkthrough of Scenarios A/B/C).

> **Demo release gate:** The demo is ready only when the core citizen-to-officer journey is end-to-end functional, policy gates are enforced by backend code, agent results are traceable (public Langfuse/LangSmith trace link **actually verified** if configured), the provided datasets are correctly imported, Scenarios A/B/C pass, and the team can explain which integrations are real, mocked or not yet implemented.

---

## 12. Phase I · Online Deployment Planning (Reserved)

Online deployment is deliberately not specified in this document because the user requested that hosting and public online operation be discussed later. Once that discussion begins, prepare a separate decision record for:

- Frontend hosting, backend API hosting and background worker hosting.
- Database provider, region, backups, private networking and recovery objectives.
- Object storage, file scanning and signed download design.
- Domain, DNS, TLS, CDN, WAF, rate limiting and bot protection.
- Secrets management, production identity provider and admin OTP delivery.
- CI/CD, preview environments, production approvals and rollback.
- Monitoring, alert ownership, incident response, support mailbox and service objectives.
- Legal review, privacy notices, data-processing agreements and production-data readiness.

> Do not treat a successful local or hackathon demo as evidence that the system is ready for public production use.

---

## 13. Dependency Map and Parallel Work

```text
Foundation / repo (+ @janmitra/shared [v2])
   |
   +--> Schema + reference-data import
   |       |
   |       +--> Auth + RBAC + jurisdiction (+ MFA OTP, Change Password, Sessions [v2])
   |               |
   |               +--> Citizen submission APIs
   |               |       |
   |               |       +--> AI pre-submission review
   |               |       +--> Receipt + public tracking
   |               |
   |               +--> Officer queues + case actions
   |                       |
   |                       +--> SLA + escalation
   |                       +--> Resolution verification
   |
   +--> Design system + citizen/staff screen shells (Web Next.js + RN Expo 0.74.5 [v2])
           |
           +--> Integrate each completed API vertical slice

AI provider adapter + evaluation harness can proceed in parallel
after reference-data contracts and privacy boundaries are agreed.
Reporting, maps and exports depend on stable domain events,
permission scopes and reliable source records.
Security and QA run continuously across every phase.
```

### Safe Parallel Work
- Design can create approved screen shells while backend contracts are defined, but should not invent workflow behaviour.
- Database import and frontend design can proceed in parallel after field names and reference-data meanings are agreed.
- AI evaluation harness can start with the supplied synthetic dataset while the API is being built.
- Officer dashboards can be prototyped with clearly labelled fixtures, but must be connected to real authorised API data before acceptance.
- Reports and maps should wait for stable status, jurisdiction and assignment data contracts.

---

## 14. Definition of Done

| Dimension | A feature is done only when |
| :--- | :--- |
| **Product** | It matches the approved PRD and relevant user journey. |
| **Design** | It follows the shared design system and responsive/accessibility requirements. |
| **Frontend** | Loading, empty, error, success, disabled and permission states are implemented where relevant. *(v2: all 9 states + Web/RN `@janmitra/shared` sync.)* |
| **Backend** | Input is validated; authorisation and policy are server-enforced; failures are safe and predictable. |
| **Data** | Migrations, constraints, indexes and audit requirements are included. |
| **AI** | Output is schema-validated, traceable, evaluated and unable to bypass human/policy gates. |
| **Security** | Sensitive data is protected; negative permission tests pass; secrets are not exposed. |
| **Testing** | Unit, integration and relevant end-to-end tests pass. |
| **Documentation** | API, configuration, known limitations and support/operation notes are updated. |
| **Review** | A second team member reviews the change and the phase owner accepts the evidence. |

### `[v2 Sync Note]` Universal AI Coding Agent Verification Gates (`PRIORITY 9`)

> All AI coding agents working on JanMitra AI must obey `Consolidated PRD PRIORITY 9` (**stricter JanMitra rule always governs**). Before declaring **any** task complete, verify at minimum:
1. Application installs / dependencies resolve using the documented package manager and lockfile.
2. Frontend(s) (`web-app` & `mobile-app` + `@janmitra/shared`) build / typecheck cleanly.
3. Backend starts cleanly and key `/api/v1/*` routes respond as specified.
4. Database migrations / schema setup apply cleanly.
5. Relevant automated tests (unit, integration, negative auth/validation, E2E) pass — **never weaken tests or disable checks to pass**.
6. No secrets, `.env`, generated artifacts, or local-only files were accidentally added; `git diff` reviewed; known limitations/skipped checks explicitly disclosed.

---

## 15. Project Risks and Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Provider choices not final** | Rework if code binds tightly to one vendor. | Use provider adapters and keep hosting decisions open. |
| **Poor multilingual accuracy** | Incorrect category or missing facts. | Evaluate Marathi/Hindi/English, show uncertainty and require citizen correction/human review. |
| **Untrusted prompt or evidence content** | Agent may follow malicious instructions or expose data. | Treat inputs as data, isolate tools, filter RAG and validate all actions server-side. |
| **Bad source data joins** | Wrong department, category or SLA. | Staging import, FK validation, quarantine and import manifest. |
| **Duplicate false positives** | Incorrectly group unrelated grievances. | Candidate-only AI detection; authorised human links incidents. |
| **Broad Officer visibility** | Excessive access to personal data. | Preserve approved rule but log sensitive access, monitor unusual patterns and review permissions. |
| **Slow or unavailable LLM** | Submission delays or failed analysis. | Timeouts, retries, graceful fallback and clear pending/review state. |
| **File abuse or malware** | Data compromise or service disruption. | Private storage, server-side file validation, malware scanning and limits. |
| **Incomplete audit trail** | Cannot explain consequential decisions. | Transactional audit events and trace correlation; test audit completeness. |
| **Premature public launch** | Privacy, security or operational failure. | Separate demo gate from production readiness; complete online deployment and legal review later. |

---

## 16. Milestone Tracker Template

| Milestone | Owner | Status | Evidence / Link | Accepted by |
| :--- | :--- | :--- | :--- | :--- |
| **A · Engineering foundation** *(+ `@janmitra/shared`)* | TBD | Not started | Setup guide, CI checks, shared typecheck | TBD |
| **B · Data and identity** *(+ MFA/ChangePW/Sessions)* | TBD | Not started | Migrations, import report, RBAC & MFA tests | TBD |
| **C · Citizen vertical slice** | TBD | Not started | E2E submission and tracking test | TBD |
| **D · AI workflow** *(+ Observability View)* | TBD | Not started | Agent evaluation, safety & trace tests | TBD |
| **E · Staff operations** | TBD | Not started | Workflow, SLA and audit tests | TBD |
| **F · Reporting and maps** | TBD | Not started | Reconciliation and privacy checks | TBD |
| **G · Quality hardening** *(+ Mobile QA)* | TBD | Not started | Security, accessibility, performance, mobile & restore evidence | TBD |
| **H · Demo release** *(+ Scenarios A/B/C & Docs Suite)* | TBD | Not started | Release candidate, Scenarios A/B/C, docs & demo runbook | TBD |
| **I · Online deployment planning** | TBD | Deferred | Separate approved hosting decision | TBD |

> Status values: `Not started` · `In progress` · `Blocked` · `In review` · `Accepted`. A milestone must not be marked `Accepted` without evidence and an accountable reviewer.

---

## 17. Final Implementation Checklist

- [ ] PRD, TRD, App Flow, Design System and Schema are version-aligned.
- [ ] Open technical decisions are visible and no provider is presented as approved prematurely.
- [ ] Repository, CI, local environment and API conventions are working.
- [ ] Supplied datasets are imported, validated and labelled synthetic.
- [ ] Database migrations and integrity constraints are tested.
- [ ] Authentication, seven-role model, scope and account-management permissions are enforced.
- [ ] Citizen and guest submission journeys are end-to-end functional.
- [ ] AI analysis uses official category master and historical records only as supporting evidence.
- [ ] AI outputs are structured, versioned, evaluated and auditable.
- [ ] Human-review gates prevent forbidden automated decisions.
- [ ] Officer and admin workflows preserve status, assignment, SLA and audit history.
- [ ] Clarification, notification, escalation and resolution behaviour matches the PRD.
- [ ] Reporting and maps protect citizen identity and private location.
- [ ] File uploads are private, validated, scanned and limited.
- [ ] Critical security, accessibility, performance and recovery tests pass.
- [ ] Demo data and mock integrations cannot accidentally trigger real-world communications.
- [ ] Demo release notes distinguish implemented, mocked, deferred and incomplete features.
- [ ] Online deployment is left for the separate future discussion.
- [ ] `[v2 Sync Note]` `@janmitra/shared` & `frontend/mobile-app` (`Expo 0.74.5`) verified against FastAPI with zero Firestore writes and zero bundle secrets.
- [ ] `[v2 Sync Note]` Scenarios A/B/C deterministic seeds, Agent Observability View, verified public trace link (or `"Observability not configured"`), and required docs suite complete.
- [ ] `[v2 Sync Note]` Universal AI Coding Agent Rules (`PRIORITY 9`) verification gates passed.
- [ ] `[v3 Web & Mobile Micro-Level Gate]` Locked **Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`)** solid no-glass styling verified (zero `backdrop-filter: blur`!), sticky upper-bar horizontal logo (`205×51px → 180×45px` desktop, `114×28px` mobile; `32×32dp` mobile app header), **`4`-Login RBAC** + `"Change My Password"` anytime, and all micro-level UX rules verified (`--jm-*` tokens, `CopyableIdPill`, `CharCounterInput`, `16`-row error copy, `409` conflict reload, `beforeunload`, `BroadcastChannel('jm-auth-logout')`, `aria-sort`, keyboard matrix, Devanagari `line-height >= 1.45`).

---
*End of `06 · Implementation Plan` (Synced v3: 15-Phase Web, Mobile `M1–M5`, 4-Login Model, Maroon No-Glass & Micro-Level QA Gates)*
