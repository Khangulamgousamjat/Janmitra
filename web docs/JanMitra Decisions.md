# JANMITRA AI — `10` · Decision Register (`v1.0`)

**AI-Powered Agentic Grievance Redressal System**  
**Subtitle:** Approved product decisions, open technical choices, decision ownership and change-control history  
**Source Version:** `1.0` (`JanMitra_AI_10_Decisions_v1.0.pdf`, 5 Pages)  
**Document Series:** `10_Decisions`  
**Companion Documents:** PRD `v8.8` baseline (authoritative internal baseline `v5.1` per Consolidated PRD Page 116), TRD, Application Flow Documentation, `04_DesignSystem v1.0`, `05_Schema v1.0`, `06_ImplementationPlan v1.0`, `07_Tracker v1.0`, `08_Rules v1.0`, `09_ComponentLibrary v1.0`  
**Alignment Sources (`[v2 Sync Note]`):** [JanMitra_AI_Complete_Consolidated_PRD.md](JanMitra_AI_Complete_Consolidated_PRD.md) & [mobile-app/JanMitra_AI_Mobile_App_PRD.md](mobile-app/JanMitra_AI_Mobile_App_PRD.md)  
**Audience:** Project owner, product/design, frontend/backend, AI, data, QA and security teams  
**Sync Date:** 19 December 2026

> [!IMPORTANT]
> **Purpose:** This register records decisions that shape JanMitra AI. It separates confirmed requirements from choices that still need discussion. A recommendation is not an approval. No open technology choice should be treated as final merely because it appears in a proposal or implementation example.  
> **Preservation Policy:** Every `APR-*`, `TEC-*`, baseline row, criterion, template field, change-control rule, and snapshot row from the original 5-page PDF is preserved verbatim below. New reconciliation rows aligning HackFusion 4, Mobile App PRD, `JanMitra UX` UX standards, and Universal AI Coding Agent Rules are appended cleanly in [**Section 9 (`[v2 Sync Note]`)**](#9-v2-sync-note--reconciliation-decisions-appended-19-december-2026) — zero original entries are erased or overwritten.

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


## 1. How to Use This Register

* Use this document as the central decision log. Each decision has a stable ID that can be referenced in PRD, TRD, schema, code reviews, tests and tracker tasks.
* Status values: `Approved`, `Open`, `Proposed`, `Deferred`, `Rejected` or `Superseded`.
* Only the project owner or explicitly authorised decision-maker can approve a project-level choice.
* Record the date, options considered, decision, rationale, consequences, affected documents and implementation owner.
* Do not change a confirmed product rule through a code change alone. Raise a change request and obtain approval.
* If an approved decision is later changed, retain the previous record and mark it `Superseded`. Never erase decision history.

### Status Meanings

| Status | Meaning |
| :--- | :--- |
| **Approved** | Explicitly confirmed by the project owner. |
| **Open** | Needs discussion or a decision. |
| **Proposed** | Recommendation awaiting approval. |
| **Deferred** | Intentionally postponed; do not implement as a final commitment. |
| **Rejected** | Considered and explicitly declined. |
| **Superseded** | Previously approved but replaced by a later decision. |

---

## 2. Confirmed Product and Workflow Decisions

The following are recorded as approved based on explicit project requirements already established. They are not new recommendations.

| ID | Decision | Recorded approved position | Affected areas |
| :--- | :--- | :--- | :--- |
| **APR-001** | Product purpose | Agentic grievance redressal platform; specialised AI agents assist public grievance processing while authorised officers retain consequential decision authority. | PRD, TRD, App Flow |
| **APR-002** | Initial languages | Marathi, Hindi and English for initial release; other Indian languages are future scope. | Intake, AI, UI |
| **APR-003** | Official category source | Use the supplied Grievance Category Master and its `category_id` values. AI must not invent categories. | Data, AI, validation |
| **APR-004** | Historical dataset | Use the hackathon-provided mock grievance history (about 800 records) for RAG and duplicate candidate analysis; it is supporting evidence, not policy. | Data, RAG |
| **APR-005** | Department data | Use the supplied department directory and approved jurisdiction mappings; do not fabricate missing official mappings. | Routing, data |
| **APR-006** | Guest and registered intake | Both guest and registered citizens use the same core grievance form and AI pre-check; account/contact handling differs. | Citizen flow |
| **APR-007** | Guest contact | Current release requires guest email and mobile; no OTP at guest submission. Email confirmation carries Grievance ID. | Identity, notifications |
| **APR-008** | Guest tracking | Public tracking is by Grievance ID only. Mobile-number lookup is excluded. | Tracking, privacy |
| **APR-009** | Receipt restriction | Guest receipt can be printed/downloaded immediately after successful submission only; later tracking does not provide receipt download. | Receipt |
| **APR-010** | Citizen edit/withdraw window | Registered citizens may edit or withdraw within 30 minutes after submission. Guests cannot. After 30 minutes, locked. | Citizen workflow |
| **APR-011** | Evidence limits | Per grievance: up to 10 images, 3 videos and 3 PDFs. Approved formats: JPG/JPEG, PNG, MP4 and PDF. | Uploads, storage |
| **APR-012** | Evidence after submission | Citizens cannot add evidence after final submission. | Uploads, workflow |
| **APR-013** | AI authority | AI does not automatically reject, resolve or close grievances; sensitive cases require human handling. | AI, workflow |
| **APR-014** | RAG authority | Historical grievance retrieval is supporting evidence only; official policy/category sources take precedence. | AI, policy |
| **APR-015** | Duplicate handling | Potential duplicates never block submission. AI cannot auto-merge, reject or close; authorised staff decide incident linkage. | AI, data |
| **APR-016** | Official statuses | Eight statuses: `Submitted`, `Under AI Analysis`, `Pending Officer Review`, `Assigned`, `In Progress`, `Resolved`, `Rejected` and `Closed`. | Workflow, timeline |
| **APR-017** | Clarification | Clarification Requested and citizen response are timeline events, not official statuses. Clarification does not pause/reset/extend SLA. | Workflow, SLA |
| **APR-018** | Non-response | Citizen non-response does not automatically reject or close a grievance. | Workflow |
| **APR-019** | Citizen progress | Citizen sees a progress timeline with backend-confirmed dates/times and safe information; internal notes and officer identity hidden. | Timeline, privacy |
| **APR-020** | Citizen communication | No in-app citizen-Officer chat or general direct messaging. Formal clarification only; platform support by email. | Communication |
| **APR-021** | Current notifications | Email only in current release. Routine citizen progress/status emails are excluded; submission confirmation email is included. | Notifications |
| **APR-022** | Priority levels | Low, Medium, High and Critical. AI may recommend; authorised staff control official changes. | AI, SLA |
| **APR-023** | SLA authority | Official category/priority policy defines SLA. AI cannot silently pause, reset, extend or override it. | SLA |
| **APR-024** | Assignment hierarchy | Initial routing uses approved `Village/Ward → Taluka → District → Department` mapping; uncertain cases go to review. | Routing |
| **APR-025** | Reassignment | Authorised Department Head/Admin may reassign with reason and audit; reassignment does not reset SLA or history. | Assignment |
| **APR-026** | Broad Officer visibility | Officers may view citizen details across departments/districts under the explicitly approved broad visibility rule; access must be authenticated, audited and monitored. | RBAC, security |
| **APR-027** | Admin hierarchy | State-Level Admin has delegated state scope; District/Taluka Admin is limited to assigned jurisdiction; Super Admin has global admin authority. | RBAC |
| **APR-028** | Developer Admin boundary | Developer Admin handles technical platform operations and does not make government grievance decisions or silently alter official records. | RBAC, operations |
| **APR-029** | Account deletion | Citizen account deletion requires OTP immediately before deletion; official grievance records/audit history are not silently erased. | Identity, retention |
| **APR-030** | Location privacy | GPS is optional; manual location remains available. Public maps/tracking must not expose identity, private address or sensitive location. | Location, privacy |
| **APR-031** | Demo data integrity | Use only hackathon-provided datasets for the supplied reference/history data; do not generate replacement demo records with AI. | Data, demo |
| **APR-032** | Implementation documentation | Maintain separate detailed documents for Design System, Schema, Implementation Plan, Tracker, Rules, Component Library and Decisions. | Documentation |

---

## 3. Technical Architecture Decisions Still Open

These decisions must be discussed before the technical architecture is frozen. Earlier options and recommendations are retained as proposals only.

| ID | Topic | Options to evaluate | Current status |
| :--- | :--- | :--- | :--- |
| **TEC-001** | Frontend framework | Next.js + React + TypeScript (`frontend/web-app/`). *(Legacy design-preview folder retired after preserving `favicon.svg`, keyframes & Ashoka Chakra SVG geometry.)* | `Approved (21 Dec 2026)` |
| **TEC-002** | UI styling/component system | Tailwind CSS + shadcn/ui; CSS Modules/design-token CSS; another accessible component library. | `Open` |
| **TEC-003** | Backend language/framework | Python + FastAPI + SQLAlchemy 2.x + Alembic (`backend/`). | `Approved (21 Dec 2026)` |
| **TEC-004** | Primary database | PostgreSQL + `pgvector` behind replaceable `DATABASE_URL` (Supabase / local / managed — final hosting deferred). | `Adapter Locked / Hosting Open` |
| **TEC-005** | Vector search | pgvector within PostgreSQL; Chroma; another managed vector service. | `Open` |
| **TEC-006** | AI orchestration | LangGraph proposed for explicit, stateful agent workflow; final version and persistence design open. | `Proposed` |
| **TEC-007** | LLM provider/model | Benchmark OpenAI, Gemini and any eligible alternative on supplied Marathi/Hindi/English demo cases. | `Open` |
| **TEC-008** | Speech-to-text | Whisper proposed; compare supported multilingual transcription quality, latency and cost. | `Proposed` |
| **TEC-009** | Embedding model | Select after multilingual retrieval benchmark on the supplied history dataset. | `Open` |
| **TEC-010** | File/object storage | Private managed object storage options; Supabase Storage, Cloudflare R2, AWS S3 or other. | `Open` |
| **TEC-011** | Authentication provider | Managed identity service versus custom auth; must support approved citizen and staff flows. | `Open` |
| **TEC-012** | Background jobs | Redis-backed queue/worker proposed; evaluate managed queue alternatives and job durability. | `Proposed` |
| **TEC-013** | AI observability | Langfuse proposed; decide trace retention, redaction and deployment mode. | `Proposed` |
| **TEC-014** | Frontend hosting | Vercel is being considered by the project owner; not approved as final deployment choice. | `Open` |
| **TEC-015** | Backend hosting | Google Cloud Run, Render, Vercel backend services or other; online hosting discussion deferred. | `Deferred` |
| **TEC-016** | CI/CD | GitHub Actions proposed; final pipeline and release gates open. | `Proposed` |
| **TEC-017** | Maps/geocoding | Provider, jurisdiction boundary source, precision and retention rules open. | `Open` |
| **TEC-018** | Email provider | Real SMTP / transactional email via local `.env` placeholders (zero real secrets committed). | `Approved (Env-Configured)` |
| **TEC-019** | Monitoring/error tracking | Application monitoring, alert routing, uptime and incident ownership open. | `Open` |
| **TEC-020** | Deployment environments | Local, test, preview/demo and production separation proposed; exact topology and secrets strategy open. | `Open` |

---

## 4. Proposed Baseline Architecture for Evaluation

This is a coherent candidate architecture to evaluate, not an approved stack.

| Layer | Candidate | Why it is being considered | Decision |
| :--- | :--- | :--- | :--- |
| **Web UI** | Next.js + React + TypeScript | Reusable typed UI, routing and strong web ecosystem. | `Open` |
| **UI system** | Design tokens + accessible component library | Consistent UI and faster implementation without visual drift. | `Open` |
| **API** | Python + FastAPI + Pydantic | Python ecosystem aligns with AI/ML and typed API validation. | `Proposed` |
| **Database** | Managed PostgreSQL | Relational grievance, user, department, assignment, SLA and audit data. | `Open` |
| **Vector search** | pgvector | Keeps retrieval vectors near relational records and simplifies operations. | `Open` |
| **Agent workflow** | LangGraph | Explicit workflow state, branching, retries and human-review checkpoints. | `Proposed` |
| **Models** | Benchmark OpenAI vs Gemini | Select based on actual multilingual accuracy, schema compliance, latency and cost. | `Open` |
| **Speech** | Whisper benchmark | Candidate speech transcription for Marathi/Hindi/English; evaluate actual quality. | `Proposed` |
| **File storage** | Private object storage | Separates media bytes from relational metadata and supports controlled access. | `Open` |
| **Worker queue** | Durable background jobs | Prevents long AI work from depending on a single browser/API request. | `Proposed` |
| **Frontend hosting** | Vercel candidate | Project owner is considering it; no deployment commitment yet. | `Open` |
| **API/worker hosting** | Separate managed service candidate | Independent scaling and failure isolation for API and AI worker. | `Deferred` |

> **Architecture principles that can guide evaluation regardless of provider:** one authoritative database; backend-enforced permissions; durable asynchronous AI jobs; provider adapters for LLMs; private evidence storage; structured AI outputs; auditable human approvals; and explicit failure/retry handling.

---

## 5. Decision Criteria

| Criterion | Questions to answer before approval |
| :--- | :--- |
| **Hackathon fit** | Can the team set it up quickly and demonstrate reliably within the available time? |
| **Smooth user experience** | Does it support fast pages, responsive layouts, predictable loading and recovery from network errors? |
| **Reliability** | Does it support retries, durable jobs, idempotency, backups, health checks and observable failures? |
| **AI quality** | How accurately does it handle Marathi, Hindi and English, policy grounding, structured output and uncertainty? |
| **Data integrity** | Can it enforce relationships, transactions, unique IDs, audit records and jurisdiction constraints? |
| **Security** | Can it support server-side RBAC, private files, safe secrets, session controls and auditability? |
| **Cost** | What are free-tier limits, usage-based costs, storage/egress charges and likely demo costs? |
| **Portability** | Can providers be replaced without rewriting the entire product? |
| **Team capability** | Can the team develop, debug and operate it with available skills? |
| **Deployment separation** | Can local/demo use be isolated from future real public production? |

---

## 6. Decision Record Template

| Field | Required entry |
| :--- | :--- |
| **Decision ID** | Unique stable ID, e.g. `TEC-021`. |
| **Date / proposer** | Date raised and person proposing it. |
| **Question** | One precise decision to resolve. |
| **Options** | Realistic options considered, including no-change where relevant. |
| **Evidence** | Benchmark, documentation, cost estimate, proof of concept or risk review. |
| **Decision** | Exact selected option, not just a product name. |
| **Rationale** | Why it best fits the project and what trade-offs are accepted. |
| **Consequences** | Code, data, security, cost, migration and operations impact. |
| **Approval** | Project owner/authorised approver and approval date. |
| **Affected documents** | PRD, TRD, Schema, Implementation Plan, Tracker, Rules, Component Library. |
| **Implementation owner** | Person/team responsible for applying it. |
| **Review trigger** | Conditions that require the decision to be revisited. |

---

## 7. Change-Control Rules

* Do not overwrite an approved decision. Create a new decision record and mark the previous one `Superseded` only after approval.
* Before approval, compare at least the realistic options against the decision criteria in Section 5.
* Technical proof-of-concept results must be recorded with reproducible inputs and measurable outcomes.
* Any choice affecting personal data, government policy, security, retention or public launch requires the relevant specialist review.
* Once approved, update all affected documents together and add implementation/test tasks to `07_Tracker`.
* Do not treat a provider trial account, console project or API key as proof that the provider has been selected for production.
* Online deployment remains deferred until a separate explicit discussion and approval.

---

## 8. Current Decision Snapshot

| Area | Snapshot |
| :--- | :--- |
| **Product and grievance workflow** | Confirmed decisions are recorded in Section 2. |
| **Core AI principles** | Confirmed: bounded agents, official policy grounding, human oversight and no AI auto-rejection/resolution/closure. |
| **Data** | Hackathon datasets are the intended source for category master, department directory and mock historical grievance records. |
| **Frontend stack** | Not final. |
| **Backend framework** | FastAPI is a proposal, not an approved final choice. |
| **Database/vector database** | Not final. |
| **LLM and speech models** | Benchmark and select; no final provider/model approval recorded. |
| **Storage, auth and queue** | Not final. |
| **Online hosting and public deployment** | Deferred for later discussion. |
| **Implementation progress** | Use `07_Tracker`; this document does not claim that any task is complete. |

---

## 9. `[v2 Sync Note]` Reconciliation Decisions Appended (19 December 2026)

The following dated decision records reconcile the `10_Decisions v1.0` PDF baseline with [JanMitra_AI_Complete_Consolidated_PRD.md](JanMitra_AI_Complete_Consolidated_PRD.md), HackFusion 4 specifications, [mobile-app/JanMitra_AI_Mobile_App_PRD.md](mobile-app/JanMitra_AI_Mobile_App_PRD.md), `JanMitra UX` UX standards, and Universal AI Coding Agent Rules (`PRIORITY 9`). **All original `APR-001`..`APR-032` and `TEC-001`..`TEC-020` rows above remain intact.**

```mermaid
flowchart LR
    PRD["116-Page PRD\n(v5.1 internal / v5.1–v8.9)"] --> Reconcile["19 Dec 2026 Reconciliation\n(Section 9)"]
    HF4["HackFusion 4\nMaster Prompt"] --> Reconcile
    DB["JanMitra UX UX &\nMobile App PRD"] --> Reconcile
    Rules["Universal AI Coding\nAgent Rules (PRIORITY 9)"] --> Reconcile
    Reconcile --> Output["Clean Profile Separation:\nProduction Baseline vs Demo Flag\n(zero silent overrides)"]
```

| ID | Date | Topic | Status | Recorded Reconciliation Position & Rationale | Affected Areas / Docs |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **APR-033** | 2026-12-19 | Citizen dispute / reopen (`v5.4` vs HackFusion 4 `§3.1.6`) | `Approved` *(Profile-Flagged)* | **Production Government Baseline (`v5.4`)** enforces read-only citizen timeline tracking with **NO manual `"Not Solved"` / dispute button** (supersedes `v5.3`). **HackFusion 4 Demo Profile (`APP_PROFILE=hackfusion_demo`)** enables feature-flagged states `RESOLVED_PENDING_CITIZEN_CONFIRMATION` and `REOPENED` via `POST /api/v1/grievances/{id}/disputes` (`citizen_disputes` table) with full audit trail. Zero confusion between prod and demo. | PRD §0.3, AppFlow §4.3, `08_Rules` HF4-001, Mobile PRD |
| **APR-034** | 2026-12-19 | Unified 8-node LangGraph vs 12 PRD sub-capabilities | `Approved` | Consolidate execution into **8 focused LangGraph nodes** (Intake, Classification, RAG/Context, Duplicate Detection, Policy & Compliance, Priority & SLA, Department Routing, Action & Workflow) that deliver **100% of all 12 PRD sub-capabilities** with zero duplication and deterministic `correlation_id` delegation envelopes. | PRD §1.2, AppFlow §4.1, `08_Rules` AI-017 |
| **APR-035** | 2026-12-19 | Notifications: Email-only (`APR-021`/`v5.5`) vs Demo mock outbox | `Approved` *(Profile-Flagged)* | **Production baseline** stays **Email-only** (no routine citizen progress/status emails). **Local Hackathon Demo Mode (`APP_PROFILE=hackfusion_demo`)** routes simulated email/WhatsApp/webhook events **strictly** into local `notification_outbox` + mock webhook adapter (`MOCK_WEBHOOK_BASE_URL`). Zero real external contact with synthetic placeholder addresses/numbers. | PRD §0.3, AppFlow §10, `08_Rules` HF4-002 |
| **TEC-021** | 2026-12-19 | Frontend stack canonical default (`Next.js` vs `React + Vite`) | `Approved (21 Dec 2026)` | Locked to fresh **`Next.js` (App Router, TypeScript)** at `frontend/web-app/` paired with `backend/` (FastAPI). Legacy preview folder retired after preserving reusable visual specs. | PRD §0.3 / §6.1, `TEC-001`, `Phase0 Freeze` |
| **TEC-022** | 2026-12-19 | Visual-neutral UX mandate & `"Civic Command Center"` palette | `Proposed` | Brand colours and aesthetic skinning remain **intentionally open / user-decided** (zero hardcoded boutique theme hexes). Typography (`Manrope` 300–800, `Lato` 300/400/700/900, Devanagari fallback, `.tabular-nums`), button geometry, arrows (`lucide-react` / `Feather`), and 9-state UX mechanics are locked structurally. HackFusion **`"Civic Command Center"` palette** (deep ink/navy, warm off-white, teal/emerald accent, amber attention, red risk) is recorded strictly as a **Proposed** reference pending UI sign-off. | PRD §0.3 / §6.5, `04_DesignSystem`, AppFlow §18 |
| **APR-036** | 2026-12-19 | In-dashboard `"Change My Password"` anytime & auth hardening | `Approved` | Add self-service **`"Change My Password"`** inside both Citizen Profile and ALL 6 Staff/Admin dashboards (Current Password verified via Argon2id + New + Confirm, online-only guard, `PASSWORD_CHANGED` audit event without logging secrets, email security alert, revoke other active sessions, clear fields on close). Enforce **2 Login Doors + 1 Guest Path**, zero public Staff/Admin signup, zero role dropdown, zero demo creds (`SEC-16`), and server-tracked lockout (`5` fail → `300s` default reference). | PRD §3.0–3.3, AppFlow §2.1, `08_Rules` IAM-015..018, Mobile PRD §3.2 |
| **APR-037** | 2026-12-19 | Token storage security override (`Web HttpOnly` & Mobile `expo-secure-store`) | `Approved` | **Strictly forbid** auth tokens, JWTs, OTPs, session secrets, full grievances, or internal notes in `localStorage`, `sessionStorage`, or plaintext `AsyncStorage` (overrides `JanMitra UX` Admin / `JanMitra agent standards` examples). Web uses **`HttpOnly`, `Secure`, `SameSite` cookies** + CSRF; Mobile (`React Native / Expo 0.74.5` + `@janmitra/shared`) uses hardware-backed **`expo-secure-store`** (Android Keystore / iOS Keychain) and **zero Firebase/Firestore client writes**. | PRD §0.3 / §6.4, `08_Rules` UX-004 / MOB-001..002, Mobile PRD §10 |
| **APR-038** | 2026-12-19 | Universal AI Coding Agent Rules (`PRIORITY 9`) adoption & precedence | `Approved` | Adopt all 20 Universal AI Coding Agent Rules (PRD Sections `9.1`–`9.20`) across all JanMitra engineering work. **Precedence:** Both sets apply; wherever JanMitra AI defines a **stricter or more specific rule** (stack, cookie/SecureStore token rule, Staff Email OTP MFA, `SEC-01`..`SEC-16`, zero invented open values, `v5.1` completion rule), **the stricter JanMitra requirement governs.** | PRD `PRIORITY 9`, `08_Rules` §22 |
| **APR-039** | 2026-12-19 | Duplicate notice on citizen review (`AppFlow p. 6` vs `PRD v6.0`) | `Approved` *(Supersedes AppFlow p. 6 wording)* | `AppFlow v1.0` p. 6 wording suggesting a non-blocking possible-match notice to citizens is **Superseded by `PRD v6.0` (p. 38)**. Duplicate analysis is strictly **AI + Officer responsibility**: never ask citizens to decide duplicates or block submission; route candidate links exclusively to Officers post-submission. | PRD §0.3, AppFlow §3.2 / §3.5, `08_Rules` INT-017 |
| **APR-040** | 2026-12-19 | Officer direct rejection block & personal-only stats (`v8.3`) | `Approved` | Officers **MUST NOT directly reject** a grievance (`v8.3 §1`); backend blocks direct `Rejected` transitions and requires submission as a recommendation to a higher-level authorised reviewer. Officer dashboard stats show **personal-only** metrics (`v8.3 §2`) — never peer stats or department totals. | PRD §2.3 / §5.5 / §5.7, AppFlow §5.1, `08_Rules` RBAC-013 |
| **APR-041** | 2026-12-19 | Broad Officer citizen-detail visibility legal sign-off gate (`v8.8 §30.4`) | `Approved` *(Gated for Prod)* | Retains `APR-026` broad visibility rule strictly distinct from grievance-work permissions, gated for production launch on written deploying-authority lawful/necessity confirmation, named accounts, dedicated sensitive-data access logs, anomaly alerts, and bulk-export restrictions. | PRD §2.4, `08_Rules` RBAC-014, `APR-026` |
| **APR-042** | 2026-12-19 | Authoritative PRD internal version string (`PDF p. 116`) | `Approved` | The authoritative internal PRD baseline version is **`v5.1`**. Earlier `v8.9` filenames were working-file labels indexing chronological amendments `v5.1`–`v8.9`. Companion documents retain cross-references to both for traceability. | PRD §0.1 / §0.3, all companion docs |
| **APR-043** | 2026-12-19 | Agent Observability View & graceful fallback | `Approved` | Authorised Staff / Dev Admin inspect 8-node LangGraph runs (`GET /api/v1/agents/runs/{run_id}`) showing concise rationale, RAG refs, policy `rule_ids`, latency, and tool outcomes — **ZERO hidden chain-of-thought (CoT)**. When Langfuse/LangSmith is unconfigured, render **`"Observability not configured"`** alongside DB-stored structured run metadata (never fabricate public trace links). | PRD §6.2 / §8.4, AppFlow §8.3, `08_Rules` AI-018, Mobile PRD §6 |

## 10. `[v3 LOCKED]` Visual, Login & Documentation Standards (`20 Dec 2026`)

| ID | Date | Decision | Status | Authoritative Rule |
| :--- | :--- | :--- | :--- | :--- |
| **APR-044** | 2026-12-20 | Visual Palette, No-Glass Finish & Upper-Bar Logo | `Approved` | **Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`)**, solid opaque `#FFFFFF` cards (**zero glassmorphism / blur / neon**), sticky upper-bar horizontal logo (`205×51px → 180×45px` desktop, `114×28px` mobile; `32×32dp` mobile app header emblem). |
| **APR-045** | 2026-12-20 | Simplified `4`-Login Architecture | `Approved` | Strictly **`4` Login Roles**: `citizen`, `district_municipal_admin` *(merges Officer + Dept Head + City/Taluka/District Admin)*, `state_admin`, `developer_main_admin` *(merges Super Admin + Developer Admin)* — **+ non-login Guest ID-only path**. Zero public registration for any admin role; mandatory Email OTP MFA on every admin login; `"Change My Password"` anytime for all 4 roles. |
| **APR-046** | 2026-12-20 | Self-Contained Native Docs & Micro-Level Spec Standard | `Approved` | Zero external project/repo names in JanMitra specs (native `--jm-*` / `jm-*` tokens only). Micro-level elevation, timing, form props, 16-row error copy, keyboard matrix, pagination, and edge-case specs apply identically across Web (`Master PRD §6.14`, `04_Design_System §18`) and Mobile (`Mobile PRD §13`, `03_Mobile_Design_System §5`). |
| **APR-047** | 2026-12-21 | Guest (No Login) Media Evidence Upload — Zero Blockage | `Approved` | Unauthenticated **Guest** users **CAN upload media evidence** during grievance submission (**up to `10` `JPG/JPEG/PNG` images, `3` `MP4` videos, and `3` `PDF` files** — exact same limits as logged-in citizens) with **NO login wall, NO OTP gate, and NO blockage**. Server-side MIME/signature validation, size limits, and malware scan/quarantine remain mandatory for security. *(Post-submission additional uploads remain blocked on Grievance-ID-only lookup for anti-tampering; optional verified email-link follow-up may be enabled if approved.)* |
| **APR-048** | 2026-12-21 | Public Main Page (`CIT-01`) IGOD-Inspired Layout, Emblems, Red Fort Hero & Leadership Banner | `Approved` | **Docs-only spec (do not build until requested):** Clean solid sticky upper-bar header (**visible `Skip to Main Content` & `A-/A/A+` removed**; optional hidden `sr-only` focus link) w/ **Government of India Emblem** (`assets/brand/india-emblem.png`) + **Government of Maharashtra Seal** (`assets/brand/maharashtra-seal.png`) + horizontal JanMitra logo (`205×51px → 180×45px` on scroll; `114×28px` mobile) + clean nav (`HOME \| SUBMIT \| TRACK \| HELP`) + **4 big color-only theme circles (`APR-051`)** + **Language Shutter dropdown button (`English` / `हिंदी` / `मराठी`)** + `Sign In` → **scrolling updates ticker (`APR-050`)** → **full-width Red Fort (Lal Qila) hero banner** (`assets/brand/red-fort-banner.jpg`, cream readability wash) w/ centered **solid pill search/intake bar** (`no blur`, `2px` primary border) → **Leadership Strip** (**PM of India — `Shri Narendra Modi`** & **CM of Maharashtra — `Shri Devendra Fadnavis`**) → **Entry Options Hub** (**Citizen Login / Register**, **Submit Without Login — Guest w/ media evidence enabled**, **Track by Grievance ID**, quiet **Staff / Admin Login**) → **IGOD-style 2-column section** (How It Works + Departments \| `IN FOCUS` card) → footer. *Compliance:* official emblems/seals/portraits are configurable assets requiring government authorisation for live public launch (use clear prototype label during demo). |
| **APR-049** | 2026-12-21 | Faint 24-Spoke Ashoka Chakra Watermark Background (Web & App) | `Approved` | Add a subtle, thin-line **24-spoke Ashoka Chakra geometric wheel watermark** in the background behind the UI on **both Website and Mobile App** (`pointer-events: none`, `aria-hidden="true"`, low subtle opacity over `#FCF8F3` Warm Cream). **Background motif ONLY** — keeps warm cream/ginger-cream surfaces intact across all 4 themes (`APR-051`). |
| **APR-050** | 2026-12-21 | Self-Service Scrolling Updates Ticker & Dynamic Announcements (`State Admin` & `Developer Main Admin` Only) | `Approved` | Directly **below the header and above the hero/banners** (MahaDBT-style strip), display a horizontal scrolling updates ticker with a fixed left badge (**`Latest Updates` / `ताज़ा अपडेट` / `ताज्या घडामोडी`**), pause/play control, hover/focus pause, and `prefers-reduced-motion` static fallback. **Strict Editing Authority:** **ONLY `state_admin` and `developer_main_admin`** can create, edit, schedule, pin, toggle active/inactive, reorder, or delete ticker notices and portal updates **directly from their dashboards (zero code deploys!)**; `district_municipal_admin`, `citizen`, and `guest` are strictly **read-only (`403` on writes)**. Supports multilingual text (`en`/`hi`/`mr`), safe allowlisted links only, start/end schedule timestamps, and full immutable audit logging. *(Extends self-service admin control principle to portal announcements, ticker, brand/leadership assets, FAQs, and policy/master configs.)* |
| **APR-051** | 2026-12-21 | 4-Color Circular Theme Switcher (`#14475A` Default) & Language Shutter Dropdown (Web & App) | `Approved` | **4 selectable UI themes** (Cream `#FCF8F3`, Ginger Cream `#F4E9DC`, Almond `#EFE1D1`, `#FFFFFF` cards, borders `#E5D4C1`, and semantic ok/warn/danger stay constant; only primary/accent/dark surfaces switch): **1. Peacock Blue `#14475A` (DEFAULT)** (`#0F3746`/`#0B2833`) · **2. Rich Maroon `#6E1F2E`** (`#571723`/`#45111B`) · **3. Classic Black `#1A1A1A`** (`#0F0F0F`/`#050505`) · **4. Midnight Navy `#14233F`** (`#0E1A30`/`#091120`). **UI:** Big solid **color-only circles with NO visible text names** (`28px` web desktop / `32dp` mobile w/ `44×44dp` tap area, `12px` gap; active outer `2.5px` ring + `2px` white gap; invisible `aria-label` only). Persists non-sensitive key **`janmitra_theme_v1`** (`peacock \| maroon \| black \| navy`) via Web `localStorage` (+ pre-paint `data-theme` on `<html>`) & Mobile `AsyncStorage` allowlist. **Language control:** single compact button (`[🌐 EN ▾]`) opening a smooth **shutter/dropdown** (`English`, `हिंदी`, `मराठी`), replacing 3 inline pills. **Visible `Skip to Main Content` and `A-/A/A+` bar removed.** |
| **APR-052** | 2026-12-21 | Fully Mobile-Responsive Web + Zero-App-Update Live Backend Sync | `Approved` | **(1) Standalone Mobile-Responsive Web:** Every Web page (`CIT-01`..`DEV-06`, including the sticky header, 4 color circles, Language Shutter, Updates Ticker, Red Fort hero bar, Leadership Banner, Entry Hub, 2-col Directory, forms, tables & dashboards) **MUST look crisp and work smoothly on every phone/tablet browser (`320px`, `360px`, `390px`, `430px`, `768px`, `1024px+`, `1920px`) with zero horizontal overflow** — citizens get a full, great experience on mobile web even without installing or updating the native app. **(2) Zero-Update Live Sync (Web & App):** All admin-managed content (`portal_announcements` scrolling ticker, `portal_assets`, `portal_leadership` PM/CM slots, departments, categories, SLAs, notices) is fetched dynamically from FastAPI so updates made by `state_admin` / `developer_main_admin` appear **immediately on both Web & Mobile App without any app-store update or code redeploy**. |

---

*End of `10 · Decision Register` (Synced v3.4: 4-Theme Switcher, Language Shutter, Mobile-Responsive Web & Zero-App-Update Live Sync)*
