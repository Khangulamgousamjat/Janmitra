# JANMITRA AI — Complete Consolidated Product & Implementation Requirements Document (PRD)

**Product:** JanMitra AI — AI-Powered Agentic Grievance Redressal System  
**Primary Source Document:** `JanMitra_AI_PRD.pdf` (116 Pages: Base v5.1 + Amendments v5.1 through v8.9 + Policy Framework v8.8 + Security Engineering v8.9 + Agent Engineering v8.9 + Frontend Engineering v8.9 + Frontend Implementation Standards v5.1)  
**Additional Integrated Engineering Specs:** Complete Web & Mobile Frontend UX, Auth, Typography (`Manrope`/`Lato`), Button/Arrow (`Option B`), Navigation, Modals, Toasts, Loaders, Skeletons, 9-State Resilience, Multimodal Voice/Vision/Chat/Analytics, Coordinator Delegation (`route_and_respond`), and Bounded Retry Backoff (`retry_with_backoff`) — **all owned directly as native JanMitra AI specifications** (no e-commerce/shopping or pharmacy/medical domain logic).
4. **Companion React Native + Shared Data Mobile App PRD:** [mobile-app/JanMitra_AI_Mobile_App_PRD.md](mobile-app/JanMitra_AI_Mobile_App_PRD.md) (Expo / React Native `0.74.5` + `@janmitra/shared` monorepo spec).
**Consolidation Date:** 19 December 2026  
**Status:** Living working specification (Consolidated with **Section-Wise Priority for AI Agents** + **Complete Frontend UX & Interaction Architecture** + **Universal AI Coding Agent Rules**; zero requirements omitted)

> **CRITICAL IMPLEMENTATION & GOVERNANCE RULE:**  
> - **Do not edit the original `JanMitra_AI_PRD.pdf`.** This document is a newly created, complete, section-prioritized consolidation of all 116 pages.  
> - **Confirmed requirements** are authoritative system behaviour.  
> - **Open / Specification Backlog / Configurable items** must **never** be invented, guessed, or hard-coded by developers or AI agents.  
> - **Versioning Rule (Page 116):** Note that while amendment packets inside the 116-page PDF used working-file labels up to `v8.9`, Page 116 states: *"The authoritative PRD version is 5.1. The earlier v8.9 filename was a working-file label and did not match the version printed inside the PRD. Going forward, use the document's internal version number consistently in the filename, cover page, document-control table and running headers."* Both the authoritative internal baseline (`v5.1`) and every amendment label (`v5.1`–`v8.9`) are preserved with exact page citations below for total traceability.

---

## Table of Contents (Priority-Ordered)

1. [Document Control, 116-Page Source Map & Version Reconciliation](#0-document-control-116-page-source-map--version-reconciliation)
2. [**PRIORITY 1 — AI Agent Architecture, Orchestration, Engineering & Governance**](#priority-1--ai-agent-architecture-orchestration-engineering--governance)
3. [**PRIORITY 2 — Product Overview, Scope Boundaries & 4-Login Access Model**](#priority-2--product-overview-scope-boundaries--4-login-access-model)
4. [**PRIORITY 3 — Identity, Authentication, Sessions, Entry Paths & Citizen Dashboard**](#priority-3--identity-authentication-sessions-entry-paths--citizen-dashboard)
5. [**PRIORITY 4 — Grievance Submission, Intake, Location, Evidence & Communication**](#priority-4--grievance-submission-intake-location-evidence--communication)
6. [**PRIORITY 5 — Operational Workflows, Lifecycle, Routing, SLA, Monitoring & Dashboards**](#priority-5--operational-workflows-lifecycle-routing-sla-monitoring--dashboards)
7. [**PRIORITY 6 — Technical Architecture, Data Foundation, Deep Frontend UX, Fonts, Arrows, Buttons, Login & Reliability**](#priority-6--technical-architecture-data-foundation-frontend--reliability)
   - `6.1`–`6.3` Architecture, Stack, Data Domains & Reliability Controls
   - `6.4` Frontend Engineering Directory Layout, API Client & Session Security (`localStorage` Forbidden Override)
   - `6.5` Visual-Neutral UX Mandate & Exact Typography / Font System (`Manrope`, `Lato`, `Dancing Script`, `.tabular-nums`)
   - `6.6` Complete Button System (`ActionButton`, `IconButton`), Double-Click Guard & Vector Arrow Convention (`lucide-react` Option B)
   - `6.7` Citizen & Staff Authentication, Registration, MFA OTP, Lockout Timer, Onboarding & Email Verification UX
   - `6.8` Navigation Architecture, Sticky Header, Mobile Drawer, Admin Sidebar, `Ctrl+K` Command Palette & Footer
   - `6.9` Modals (`createPortal`), Toasts, Swipe Gestures, Scroll Progress, Back-to-Top & Print Stylesheet (`@media print`)
   - `6.10` App Loader, View Transitions, Zero-CLS Skeletons, `OptimizedImage` & 9-State Resilience UX
   - `6.11` Multimodal AI Frontend UX (`VoiceRecorder`, `VisionUploader`, `LanguageSelector`, Guided Stepper, `ChatInterface`, `AnalyticsCharts`)
   - `6.12`–`6.14` Responsive Web (`v7.9` `320px+` Mobile, `v8.0` Tablet, Safe-Area Insets), WCAG 2.2 AA Accessibility (`v8.8 §37`) & Micro-Level Interaction / CSS / Error Copy / Keyboard / Edge-Case Specs
8. [**PRIORITY 7 — Security, Privacy, Governance, Compliance & Audit**](#priority-7--security-privacy-governance-compliance--audit)
9. [**PRIORITY 8 — Consolidated Acceptance Criteria, Pre-Launch Checklists & Open Backlog Registers**](#priority-8--consolidated-acceptance-criteria-pre-launch-checklists--open-backlog-registers)
10. [**PRIORITY 9 — Universal AI Coding Agent Instructions, Engineering Rules & Definition of Done (Sections 1–20)**](#priority-9--universal-ai-coding-agent-instructions-engineering-rules--definition-of-done)

---

## 0. Document Control, 116-Page Source Map & Version Reconciliation

### 0.1 Document Control & Reading Conventions
* **Product:** JanMitra AI: AI-Powered Agentic Grievance Redressal System (Pages 1–2)
* **Primary Readers:** Product owner, UI/UX designers, frontend/backend developers, AI engineers, QA, security, legal/policy reviewers, and deployment teams (Pages 2, 77)
* **Source of Truth:** Approved requirements and decisions from JanMitra AI project discussions, consolidated baseline, and versioned amendments (Page 2)
* **Change Approach:** Preserve approved behaviour; add new decisions without silently changing previously approved scope (Page 2)
* **Requirement Classifications (Page 2):**
  * **Confirmed requirement:** Explicitly approved in the project discussion; implement as system behaviour.
  * **Implementation constraint:** Technical or governance rule that implementation must enforce.
  * **Future scope:** Capability explicitly deferred from the initial release.
  * **Specification backlog:** Detail that remains undecided. Do not invent a value or implement an assumed policy.
* **Policy Status Labels from v8.8 Supplement (Page 78):**
  * **Confirmed product rule:** Already approved in the JanMitra project; preserve unless explicitly changed.
  * **Proposed policy control:** Detailed control recommended for approval and implementation; not a claim that every operational value is already approved.
  * **Configurable value:** Must be supplied by the authorised government/policy owner; do not invent a fixed value.
  * **Legal / authority approval:** Requires review and approval by the responsible public authority and qualified legal counsel before publication or production use.
  * **Future scope:** Not included in the current release unless separately approved.

### 0.2 Complete 116-Page Source Index

| PDF Pages | Document / Amendment Segment | Internal Label | Core Contents Covered |
| :--- | :--- | :--- | :--- |
| **Pages 1–27** | Base Consolidated PRD | v5.1 (Updated 13 Dec 2026) | Document control, Sections 1–24 (Vision, Scope, 7 Roles, Auth, Entry Paths, Intake, Location, AI Agents, Category/Priority/Policy, Duplicate/Incident, Assignment/Routing, Lifecycle, SLA, Evidence, Tracking/Exports, Email, Dashboards, Ground Monitoring, Audit/Security, Tech Architecture, NFRs, End-to-End Workflows, QA Acceptance, Backlog) + Appendices A, B, C |
| **Pages 28–29** | Clarification Communication Amendment | v5.1 | Officer-initiated clarification requests; no open citizen-to-officer chat; open implementation decisions |
| **Page 30** | Clarification Workflow Decision | v5.2 | No dedicated "Awaiting Citizen Information" status; no SLA pause for clarification |
| **Page 31** | Citizen Resolution Dispute Decision | v5.3 | Citizen dispute ("Not Solved") without mandatory evidence *(later superseded by v5.4)* |
| **Page 32** | Citizen Grievance Tracking Correction | v5.4 | **Supersedes v5.3** dispute/not-solved interpretation; citizen submits once and monitors automatically displayed progress |
| **Page 33** | Citizen Progress Email Notifications | v5.5 | Routine citizen email notifications for status/progress changes deferred; tracking page remains primary |
| **Page 34** | Citizen Grievance Progress Timeline | v5.6 | Step-by-step chronological timeline with backend date/time for every completed step; read-only |
| **Page 35** | Account Deletion & Mobile-Number Tracking | v5.7 | Mandatory OTP immediately before citizen account deletion; mobile-number non-login tracking introduced |
| **Page 36** | Mobile-Number Grievance Tracking Access | v5.8 | No login and no OTP for mobile-number tracking *(later restricted for Guest in v8.1/v8.2 — see Reconciliation Matrix)* |
| **Page 37** | Multiple Grievances per Mobile & Account | v5.9 | No one-grievance-per-mobile restriction; separate unique Grievance ID per submission |
| **Page 38** | AI-Agent Duplicate Analysis & Officer Guidance | v6.0 | Duplicate analysis is AI-agent responsibility surfaced to Officer with next-step recommendation; never asks citizen or blocks submission |
| **Page 39** | Citizen Response to Officer Clarification | v6.1 | Logged-in responds via authenticated account; non-logged-in receives secure grievance-scoped email link |
| **Page 40** | Clarification Timeout & AI Use of Available Info | v6.2 | Non-response never auto-rejects/closes; AI assesses available info without inventing facts |
| **Page 41** | Citizen Grievance Form Fields | v6.3 | Common form fields for logged-in & guest: State/District/Taluka/Village-City/Ward, Full address, optional GPS, Issue title, Detailed description |
| **Page 42** | Citizen-Selected & AI-Suggested Category | v6.4 | Both paths select category & receive AI suggestion grounded in Category Master; identical core form & AI workflow |
| **Page 43** | Citizen Evidence Upload Limits | v6.5 | Max 10 images & max 3 videos per grievance (both logged-in & guest) |
| **Page 44** | PDF Evidence Upload Limit | v6.6 | Max 3 PDFs per grievance (total cap: 10 images, 3 videos, 3 PDFs) |
| **Page 45** | Mandatory Citizen Declaration | v6.7 | Mandatory unticked checkbox before submit (accuracy, relevance, consequences); audit consent record |
| **Page 46** | Pre-Submission AI Analysis & Citizen Review | v6.8 | Mandatory pre-submission AI analysis, citizen review/correction screen, follow-up questions, backend validation boundary |
| **Page 47** | Approved Grievance Status Workflow | v6.9 | 8 official statuses (`Submitted`, `Under AI Analysis`, `Pending Officer Review`, `Assigned`, `In Progress`, `Resolved`, `Rejected`, `Closed`); Clarification is timeline event only |
| **Page 48** | Officer Reassignment Authority | v7.0 | Dept Head / Admin reassignment for unavailability, workload, expertise; mandatory reason & full history |
| **Page 49** | Shared Workspaces & First-Level Officer Alerts | v7.1 | Shared operational visibility across authorised accounts; no mandatory acceptance gate; first-level officer alert post-AI |
| **Page 50** | Automatic First-Level Officer Routing | v7.2 | Hierarchy `Village/Ward -> Taluka -> District -> Department` via official directory; uncertain cases to authorised review role |
| **Page 51** | Automatic Escalation for Officer Inaction | v7.3 | Configurable inaction alert to higher authority; oversight notification only (does not auto-change status/SLA/assignment) |
| **Page 52** | Shared Jurisdictional Workload & Scalable Accounts | v7.4 | Same-role shared workload; multiple accounts per position with no fixed limit; individual accountability |
| **Page 53** | Municipal Operational Flexibility & Collaboration | v7.5 | 1 primary responsible officer + team collaboration; area-wise provisioning; individual accounts; no mandatory special 'grievance-solving officer' post |
| **Page 54** | Confirmed Municipal Workflow Decisions | v7.6 | Municipal Corporation workflow flexibility; higher-level verification before Resolved only where corporation uses it; internal notes staff-only |
| **Pages 55–56** | Security Requirements & Confirmed Access Decisions | v7.7 | Rate limiting; multi-device staff sessions; broad Officer citizen-detail visibility across depts/districts; internal notes hidden; 13 security subsections |
| **Page 57** | User & Officer Account Management Permissions | v7.8 | Authorised Admins & Developer Admin can create/delete citizen & officer accounts in scope; cannot manage Admin accounts (Super Admin only) |
| **Pages 58–59** | Responsive Mobile Web & Safe-Area Requirements | v7.9 | Mobile-web safe areas, 320px+ viewport, keyboard/touch, reduced motion, Android Chrome & iOS Safari QA |
| **Page 60** | Tablet & Large-Screen Responsive Requirements | v8.0 | Tablet portrait/landscape, adaptive nav, multi-column tables/dashboards, cross-device QA |
| **Pages 61–62** | Citizen & Guest Dashboard Access, Privacy & Timeline | v8.1 | Guest tracks 1 grievance by Grievance ID (no mobile-number lookup); My Grievances; dept visible, officer identity hidden; standard journey table |
| **Page 63** | Confirmed Citizen Dashboard Preferences | v8.2 | Summary counts (`Total`, `Pending`, `In Progress`, `Resolved`, `Rejected`); date filter; NO login/device/account activity history for citizens; dynamic timeline points |
| **Page 64** | Officer Dashboard Permissions & Workflow | v8.3 | Officer cannot directly reject (recommends to higher reviewer); Officer-only personal stats; request assistance from another Officer |
| **Pages 65–66** | Dept Head, District/Taluka & State-Level Dashboards | v8.4 | Detailed functional specs for 3 authority dashboards + cross-role safeguards |
| **Pages 67–68** | Super Admin Dashboard Functional Spec | v8.5 | 12 subsections covering system overview, admin accounts, RBAC, config, security, workflow/policy, AI oversight, reports, notifications, audit, backups, restrictions |
| **Pages 69–70** | Developer Admin Dashboard Functional Spec | v8.6 | 14 subsections covering technical health, infra, FastAPI, PostgreSQL, LangGraph/AI, RAG/KB, storage, deployments, vulnerabilities, logs, integrations, backups, reports, boundaries |
| **Pages 71–76** | Connected Workflow Amendment | v8.7 (14 Dec 2026) | Connects all 7 roles into 1 operational system; 12-step lifecycle; role-to-role matrix; assignment/rejection/resolution/escalation/interdept/duplicate flows; failure handling; 12 developer acceptance criteria |
| **Pages 77–92** | Policy, Privacy, Security & Governance Framework | v8.8 (Sections 25–45) | India legal context (DPDP Act 2023, DPDP Rules 2025, IT Act/CERT-In); §§25–45 covering privacy, consent, Privacy Policy, Terms, AI transparency, security, incident response, retention, evidence/location privacy, cookies/vendors, RTI, email, WCAG 2.2 AA, children/vulnerable, DR, ownership, §§3–24 mapping, readiness checklist, 14-item open config register, legal refs |
| **Pages 93–105** | Technical Architecture & End-to-End Workflow | v8.9 | Expanded §20 (stack, Python/FastAPI/LangGraph/Next.js/PostgreSQL+pgvector/Whisper/Langfuse/Redis/Object Storage, 11-step flow, 7-stage data flow, async jobs, 11 data domains, CSV import rules, tech status register); Expanded §8 (10 agents, output contract, OpenAI/Gemini benchmarking, datasets); Expanded §§3–4, 11, 19, 21 |
| **Pages 106–108** | Security Engineering Amendment | v8.9 (30A–30G) | Engineering controls: SQLi, XSS, CSRF, BOLA/IDOR, RLS, Admin MFA, Argon2id, JWT/API secrets, rate limits, file quarantine/upload pipeline, webhooks, SSRF, CORS/source maps/SBOM, SEC-01..SEC-16 release gates, 9 open security configs |
| **Pages 109–111** | Agent Engineering & Shared Utilities Requirements | v8.9 (§§8.9–8.10) | Defines reusable agent engineering standards (`agent_utils.py`, structured/privacy logs, error taxonomy, envelope, retries, fallback, TTL cache, health checks) to JanMitra's 9/10 agents; explicitly excludes pharmacy/ABHA logic; 10 agent QA criteria |
| **Pages 112–114** | Frontend Engineering Requirements Amendment | v8.9 | Defines Frontend engineering standards (central config/endpoint registry, shared API client, state/context, reusable hooks/utilities, validation, error boundaries, 9 QA acceptance areas); excludes pharmacy modules |
| **Pages 115–116** | Frontend Implementation Standards | v5.1 | Directory conventions (`app/`, `config/`, `api/`, `context/`, `hooks/`, `utils/`, `components/`, `features/`), API contract conventions (401 vs 403), hooks/cache, migration guidance, authoritative `v5.1` versioning rule & completion rule |

### 0.3 Version Reconciliation & Evolution Matrix (Resolving All Conflicts Across 116 Pages)
Because the 116-page PDF appends chronological amendments onto the base v5.1 specification, several requirements evolved across versions. **Implementers must follow the latest confirmed rule** while preserving full awareness of what changed:

| Topic | Earlier Rule (Page) | Later / Authoritative Rule (Page) | Binding Implementation Decision |
| :--- | :--- | :--- | :--- |
| **Citizen Resolution Dispute / "Not Solved" & Confirmation** | Base §5.2, §12.3, §22.3 (pp. 6, 13, 23) and **v5.3** (p. 31) allowed citizens to confirm resolution or mark "Not Solved" / dispute to reopen. | **v5.4** (p. 32), **v5.6** (p. 34), **v8.1** (p. 62): *"The v5.3 interpretation that citizens can mark a grievance as 'Not Solved' or submit a resolution dispute is incorrect and is superseded by this revision."* | **No manual citizen dispute / "Not Solved" control.** Citizens submit once and view a read-only, automatically updated backend-confirmed progress timeline. *(Note: Base §12.3/§12.7/§23.4 text regarding dispute/post-resolution confirmation is retained in historical record below for completeness, governed by v5.4 supersession.)* |
| **Guest Mobile-Number Tracking vs Grievance ID-Only Tracking** | **v5.7** (p. 35) & **v5.8** (p. 36) & **v5.9** (p. 37): Approved non-login mobile-number tracking without OTP, returning eligible grievances associated with that mobile number. | **v8.1 §1 & §8** (pp. 61–62) & **v8.2 §4** (p. 63): *"A guest tracks a grievance by entering that specific Grievance ID. The guest experience must not provide mobile-number lookup or a list of all grievances associated with a mobile number."* | **Conflict Flagged — v8.1/v8.2 Controls Guest Dashboard:** Guests track **one grievance at a time by unique Grievance ID only** (no mobile-number lookup / combined guest list in Guest Dashboard). Multiple grievances *can* still be submitted with the same mobile number (v5.9), each receiving its own unique Grievance ID. *(If standalone non-login mobile lookup from v5.8 is ever revisited, product owner sign-off is required before enabling it.)* |
| **Clarification Communication & Status/SLA** | Base §12.2 (p. 13) & **v5.1** (pp. 28–29) left citizen response mechanism open. | **v5.2** (p. 30), **v6.1** (p. 39), **v6.2** (p. 40), **v6.9** (p. 47): No citizen-initiated chat; logged-in responds via account, non-logged-in via secure email link; **Clarification Requested / Citizen Response are timeline events only**, NOT a status; **SLA never pauses**; non-response never auto-rejects/closes. | Enforce v5.2 + v6.1 + v6.2 + v6.9 strictly. |
| **Officer Assignment Acceptance Gate** | Base §12.2 & §17.1 (pp. 13, 17) mentioned officer accepting/rejecting assignment. | **v7.1 §3** (p. 49) & **v8.7 §2.5** (p. 72): *"A newly assigned grievance does not require the receiving officer to accept it before it appears in the authorised team's shared workload."* | **No mandatory officer acceptance gate** before appearing in shared team workload. |
| **Officer Rejection Authority** | Base §12.4 (p. 13) required a rejection reason; human-review triggers (§8.4 p. 10) included rejection. | **v8.3 §1** (p. 64) & **v8.7 §5, §14.4** (pp. 73, 75): *"An Officer must not directly reject a grievance."* Officer submits a rejection recommendation to a higher-level authorised reviewer. | Backend **blocks direct Officer rejection**; Officer can only submit a rejection recommendation. |
| **Higher-Level Completion Verification** | Base §12.3 (p. 13) had officer mark resolved directly. | **v7.6 §2** (p. 54) & **v8.7 §2.10, §5, §14.5** (pp. 72–73, 75): Higher-level verification before `Resolved` is enforced **only when the Municipal Corporation's configured workflow requires it**; never forced universally. | Support configurable per-corporation workflow profile. |
| **Broad Officer Visibility to Citizen Details** | Base §3.1, §15.2, §19.4 (pp. 5, 16, 20) stressed strict role/jurisdiction restriction. | **v7.7 §1** (p. 55), **v8.7 §8** (p. 74), **v8.8 §30.4** (p. 85), **v8.9 §30A** (p. 106): All Officers may view citizen details across departments/districts, **distinct from grievance-work permissions**, contingent on deploying authority's lawful/necessity confirmation + named accounts, access logs, anomaly alerts, and bulk-export restrictions. | Preserve broad citizen-detail visibility as approved rule with mandatory audit/anomaly controls AND formal authority legal sign-off gate (v8.8 §30.4). |
| **Routine Citizen Status/Progress Emails** | Base §16.2 (p. 17) listed confirmed status/progress updates as email notification events. | **v5.5** (p. 33), **v8.7 §9** (p. 74), **v8.8 §36** (p. 88): Routine citizen emails for every status/progress update are **deferred** to a future release; tracking page is primary. | Send submission confirmation email + approved account/security/clarification emails only; **do not** send routine status-change emails in current release. |
| **Authoritative PRD Version String** | Amendments labeled `v5.1` to `v8.9`. | **Page 116 Versioning Rule:** Authoritative internal PRD version is **5.1**; `v8.9` was a working-file label. | Document maintains internal baseline `v5.1` while indexing all `v5.1`–`v8.9` amendment deltas. |
| **Simplified 4-Login Architecture (LOCKED — 20 Dec 2026)** | Base `v5.1`–`v8.9` defined **7 separate roles** (`Citizen`, `Officer`, `Dept Head`, `District/Taluka Admin`, `State-Level Admin`, `Super Admin`, `Developer Admin`). | **Product-Owner Decision (20 Dec 2026):** *"Only keep 4 logins — merge Officer + City/Taluka/Dept Head into District/Municipal Admin, and merge Super Admin + Developer Admin into Developer Main Admin."* | **Authoritative Active Role Model = `4` Logins** (`citizen`, `district_municipal_admin`, `state_admin`, `developer_main_admin`) **+ non-login Guest path**. All former capabilities are preserved via fine-grained backend permission flags & dept/jurisdiction scopes inside the 4 roles — **zero lost features, zero login fragmentation.** |
| **Auth Token Storage (Browser Web)** | Client-side `localStorage` / `sessionStorage` JWT caching is insecure against XSS. | **JanMitra `v8.9 §30A` & `Frontend §1.2` (pp. 106, 112):** Auth tokens, OTPs, session secrets, full grievances & internal notes **MUST NOT** be stored in `localStorage` or `sessionStorage`. | **Security Rule Enforced:** Back all Web sessions strictly with `HttpOnly`, `Secure`, `SameSite` cookies / server-managed sessions (and `expo-secure-store` on Mobile). |
| **Role Dropdown & Demo Credentials** | Any login role-selector dropdown or `@test.com`/`123456` demo bypass violates production security. | **JanMitra `SEC-16` & `v7.8` & `v8.9 §30B` (pp. 57, 106–108):** Zero public staff/admin self-registration, zero hardcoded demo credentials, mandatory Email OTP MFA for all admin roles. | **Strict Prohibition:** Citizens register via Citizen Login; Admin accounts are provisioned strictly by authorised admins and authenticate via Email+Password + mandatory Email OTP MFA without role dropdowns. |
| **Visual Colour Palette & Finish (LOCKED — Maroon + Ginger Cream, NO Glass)** | Earlier drafts left palette open (`--theme-*`). | **Approved Product Decision (20 Dec 2026):** **Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`)** solid feel, **NO glassmorphism / NO blur / NO neon**, plus **sticky upper-bar horizontal logo**. | Locked across [Master PRD §6.5 & §6.8], [04_Design_System.md], and [mobile-app/03_Mobile_Design_System.md]. |
| **Citizen Dispute / Reopen (`v5.4` vs HackFusion 4 `§3.1.6`)** | **116-page PRD (`v5.4`, p. 32; `v8.1`, p. 62):** Explicitly removed citizen `"Not Solved"` / dispute button (read-only tracking). | **HackFusion 4 Master Prompt (`§3.1.6`, `§3.4`, `§5.1.10`, `§10`, `§20`):** Requires citizen dispute/reopen (`POST /api/v1/grievances/{id}/disputes`, `citizen_disputes`, `REOPENED`). | **Feature-Flagged Profile Separation (Zero Confusion):** Production Government Baseline enforces `v5.4` (no manual citizen dispute). **HackFusion Demo Profile** enables the dispute-to-reopen loop with full audit trail via configuration flag. |
| **Agent Count (`10–12` PRD vs `8` HackFusion 4 Nodes)** | **116-page PRD (`Base §8.2`, `v8.9 §8.2`, `§8.10`):** Lists 12 specialised capabilities separately. | **HackFusion 4 Master Prompt (`§4`):** Organises execution into **8 focused LangGraph agents** (grouping Intake+Language, Policy+Compliance, Priority+SLA, Action+Workflow). | **Unified Model (Zero Duplication):** Implement **8 LangGraph nodes** (mapped cleanly in `§1.2`) that together deliver **100% of all 12 PRD sub-capabilities**. |
| **Notifications (`Email-Only` PRD vs `Mock Outbox/Webhook`)** | **116-page PRD (`v5.5`, p. 33; `v8.9 §8.10`, p. 110):** Email-only; routine status emails deferred. | **HackFusion 4 Master Prompt (`§3.4`, `§9`, `§10`):** Local `notification_outbox` + mock email/WhatsApp adapters + mock webhook (`MOCK_WEBHOOK_BASE_URL`). | **Zero Real External Contact in Demo:** Production baseline stays Email-only (no routine progress emails). **Local Hackathon Demo Mode** routes simulated email/WhatsApp/webhook events strictly into a local `notification_outbox` adapter. |
| **Frontend Stack (`Next.js` vs `React + Vite`) & Repo Layout** | **PRD (`v8.9 §20.2`):** `Next.js` (App Router, `next/font/google`), `frontend/` + `backend/`. | **HackFusion 4 Master Prompt (`§7`, `§17`):** `React + TypeScript + Vite` default (`apps/web/` + `apps/api/`). | **Canonical Default:** Retain **`Next.js` (App Router, TypeScript)** with `frontend/` & `backend/` to match PRD Web & Mobile UX seamlessly (`Vite` / `apps/web` noted only as optional alternative if bootstrapping a standalone repo). |
| **Duplicate Notice on Citizen Review (`AppFlow p. 6` vs `PRD v6.0`)** | **`AppFlow v1.0` p. 6:** Suggested showing a non-blocking possible-match notice to citizen. | **`JanMitra_AI_PRD.pdf` `v6.0` (p. 38):** Duplicate analysis is **AI + Officer responsibility — NEVER ask citizen to decide duplicates.** | **`PRD v6.0` Governs:** Never ask citizens to confirm/reject duplicates or block submission; surface duplicate analysis exclusively to Officers post-submission. |
| **Official Companion Docs & Decision IDs (`10_Decisions v1.0`)** | Companion PDFs (`04_Design_System`–`10_Decisions`, `App_Flow_Documentation_v1.0`, `TRD_v1.0`) exist in `e:\janmitra\`. | `10_Decisions v1.0` assigns stable IDs (e.g., `APR-023` SLA, `APR-024` Routing, `APR-025` Reassignment, `APR-026` Broad Officer Visibility, `APR-027` Admin Hierarchy, `APR-028` Developer Admin Boundary) with status `Approved` / `Open` / `Proposed` / `Deferred` / `Rejected` / `Superseded`. | Treat `JanMitra_AI_PRD.pdf` as primary product authority; reference `APR-*` IDs and HackFusion 4 spec (`https://hackfusion.in/problem-statement`) as authoritative traceability markers. |

---

## PRIORITY 1 — AI Agent Architecture, Orchestration, Engineering & Governance

> **Why Priority 1:** JanMitra AI is an **AI-Powered Agentic Grievance Redressal System**. All intake intelligence, multilingual transcription, category/policy validation, historical RAG retrieval, duplicate/incident analysis, evidence inspection, priority recommendation, routing recommendation, SLA risk prediction, workflow preparation, and quality checks are executed by specialised agents orchestrated via **LangGraph**. Every engineering, security, governance, dataset, and HITL rule below is mandatory.

### 1.1 Agentic System Philosophy, Boundaries & Core Rules (Base §8.1, §8.6, v8.8 §29, v8.9 §8.1, §20.1)
1. **Controlled Graph, Not Independent Chatbots:** LangGraph coordinates a deterministic/controlled state graph of specialised agents (`v8.9 §8.1`, p. 98). It is **not** a collection of independent free-roaming chatbots.
2. **Backend Remains Sole Authority:** FastAPI backend owns persistence, identity validation, permissions/RBAC, jurisdiction enforcement, policy enforcement, unique Grievance ID generation, SLA calculation, assignments, official state transitions, notifications, and audit logs (`Base §8.1, §20.4`, pp. 9, 22; `v8.9 §20.1`, p. 94). **Agents must never independently bypass backend validation or write unrestrictedly to the database.**
3. **Advisory vs Official Decision Boundary (`Base §8.6`, p. 10; `v8.8 §29.2`, p. 83):**
   * **AI MAY:** Transcribe speech, detect/translate language, extract structured details, classify/suggest categories (`category_id`), retrieve historical cases (RAG), detect possible duplicates/incidents, analyse permitted evidence for relevance/quality, recommend priority (`Low`/`Medium`/`High`/`Critical`), recommend eligible departments/officers, identify trends/anomalies, predict SLA breach/delay risk for internal staff, suggest solutions from historical cases, and prepare controlled workflow action proposals.
   * **AI MUST NEVER:**
     * Invent facts, dates, names, locations (villages/wards/talukas/districts), evidence, legal citations, official policies, `category_id`s, `department_id`s, SLA values, officer identities, or completion claims (`Base §6.3, §7.2`, pp. 8–9; `v8.8 §29.2`, p. 83).
     * Make legal decisions or adjudicate merits (`Base §8.6`, p. 10).
     * Silently alter official policy, SLA, category, priority, permissions, or grievance status (`Base §8.6, §19.5`, pp. 10, 20).
     * Autonomously reject, close, resolve, merge, delete, block, or suppress a grievance (`v6.0`, p. 38; `v8.8 §29.2`, p. 83).
     * Approve its own consequential or high-impact recommendations (`v8.7 §5`, p. 73; `v8.9 §8.6`, p. 99).
     * Execute arbitrary SQL, construct arbitrary outbound network calls (SSRF), or operate outside explicit tool allowlists (`Base §8.7`, p. 11; `v8.9 §21.2, §30C`, pp. 103, 107).
     * Infer sensitive personal traits or use protected characteristics to determine priority, credibility, access, service quality, or eligibility (`v8.8 §29.2`, p. 83).
     * Disclose other citizens' identities, contact details, addresses, raw evidence, or out-of-scope records via RAG, incident grouping, summaries, analytics, or traces (`v8.8 §29.2`, p. 83).
     * Show AI-predicted completion dates or internal AI confidence/reasoning to citizens (`Base §2.2, §13.2, §15.3`, pp. 4, 14–16; `v8.1 §7`, p. 62).

### 1.2 LangGraph Orchestration & 10-Step Execution Lifecycle (Base §8.3, v8.9 §8.1, §20.5)
The LangGraph workflow defines **which agent runs**, **what minimum necessary data it receives**, **which Pydantic output schema it must return**, **how low confidence is handled**, and **when human review is triggered** (`v8.9 §8.1`, p. 98).

**Authoritative 10-Step Agent Execution Lifecycle (`Base §8.3`, pp. 9–10):**
1. **Receive Task:** Receive a backend-created durable intake/workflow task (`task_id`) and the **minimum necessary** complaint fields (no secrets, no full auth tokens).
2. **Language & Extraction:** Detect language / transcribe voice (if applicable) and run extraction & structured analysis using the Intake/Extraction Agent (preserving original citizen text/transcript separately).
3. **Policy Validation:** Validate proposed category (`category_id`), department, jurisdiction, sensitivity flags, auto-resolution permissions, and SLA rules using the Policy Validation Agent against official reference data (`grievance_category_master.csv`, `department_directory.csv`).
4. **Historical Retrieval (RAG):** Retrieve relevant historical examples through the RAG Agent where useful (labelled strictly as supporting historical context, never policy).
5. **Duplicate & Incident Analysis:** Run Duplicate/Incident analysis against authorised existing active grievances and incidents.
6. **Quality & Review Check:** Check completeness, contradictions, evidence quality, uncertainty, policy conflicts, and mandatory human-review conditions via the Quality/Review Agent.
7. **Operational Recommendations:** Prepare routing, priority, and operational recommendations (including next-step guidance for Officers on duplicates/missing info).
8. **Backend Gate:** Send proposed actions and structured outputs to backend policy and permission validation.
9. **Controlled Execution:** Execute **only** actions permitted by the backend and configured municipal workflow (never before backend acceptance and required human approval).
10. **Audit & Observability Persistence:** Persist agent outputs, confidence/risk indicators, `agent_name`, `agent_version`, `model/provider version`, `prompt_version`, references, tool calls, execution results, and timestamps for audit and Langfuse observability.

**Coordinator Delegation & Telemetry Contract (standard `agent_coordinator.py` `route_and_respond` pattern):**
* Inside the LangGraph supervisor/coordinator node, each step executes through a typed delegation envelope recording: `intent` (e.g., `intake_transcribe`, `extract_facts`, `validate_policy`, `retrieve_rag`, `detect_duplicate`, `analyse_evidence`, `score_priority`, `recommend_route`, `predict_sla_risk`, `quality_gate`, `propose_action`), `target_agent`, `execution_time_ms`, normalized `agent_response` (`{status, message, data, error_code, metadata}`), and `fallback_used` boolean.
* Delegation must be deterministic, trace-linked via `correlation_id`, and strictly read-only toward downstream persistence (only backend-validated `Action / Workflow Agent` proposals reach commit endpoints).

**Unified 8-Node LangGraph Consolidation Map (HackFusion 4 `§4` × 12 PRD Sub-Capabilities — Zero Duplication):**
`Citizen Input -> Intake -> Citizen Confirmation -> Classification -> (RAG/Context + Duplicate Check) -> Policy Gate -> Priority/SLA -> Department Routing -> Action Gate -> Tool Execution -> Citizen Update`

| LangGraph Node (8 Agents) | Encapsulated PRD Capability (`§1.3`) | Mandatory Output & Gate |
| :--- | :--- | :--- |
| **1. Intake Agent** | Agent 1 (Language & Speech) + Agent 2 (Intake/Extraction) | Language tag, editable transcript, structured draft, missing-info follow-up questions |
| **2. Classification Agent** | Agent 3 (Category) + Agent 7 (Evidence Analysis advisory) | Official `category_id`, calibrated confidence, extracted keywords/location, evidence advisory |
| **3. RAG / Context Agent** | Agent 5 (RAG Retrieval) | Policy/SOP & similar past-case excerpts with source IDs & relevance scores (scope-filtered) |
| **4. Duplicate Detection Agent** | Agent 6 (Duplicate / Incident) | Candidate linked Grievance IDs + similarity evidence (never deletes/blocks citizen) |
| **5. Policy & Compliance Agent** | Agent 4 (Policy Validation) + Agent 11 (Quality/Review Gate) | Machine-readable policy verdict (`allow` / `block` / `human_review`), exact `rule_ids`, sensitive/identity-hiding flags |
| **6. Priority & SLA Agent** | Agent 8 (Priority) + Agent 10 (SLA Prediction — internal) | Severity/urgency/affected-population/recurrence priority + official SLA & breach-risk estimate |
| **7. Department Routing Agent** | Agent 9 (Routing) | Validated `department_id` & `Village/Ward -> Taluka -> District -> Department` rationale |
| **8. Action & Workflow Agent** | Agent 12 (Controlled Tool Execution + Notification Outbox) | Tool call results, state update, escalation, work order, audit event (dispute reopen in Demo Profile) |

* **Explicit LangGraph Outcome States:** `NEEDS_MORE_INFO` | `AWAITING_CITIZEN_CONFIRMATION` | `HUMAN_REVIEW` | `READY_FOR_ROUTING` | `ASSIGNED` | `ESCALATED` | `RESOLVED_PENDING_CITIZEN_CONFIRMATION` *(Demo Profile)* | `REOPENED` *(Demo Profile)* | `CLOSED_BY_AUTHORISED_HUMAN` *(never AI-only for sensitive cases; never convert a failed agent silently into success)*.

### 1.3 Complete Agent Catalogue — Deep Per-Agent Specifications
Consolidating **Base §8.2** (p. 9), **v8.9 Tech Arch §8.2** (p. 98), and **v8.9 Agent Engineering §8.10** (p. 110), the system defines **10 specialised agents/capabilities** (plus typed Notification event classification):

#### Agent 1: Language & Speech Agent (`v8.9 §8.2`, p. 98; `v8.9 §8.10`, p. 110; `Base §6.1`, p. 7; `v8.8 §37`, p. 88)
* **Purpose:** Detect supported submission language (**Marathi, Hindi, English**) and, for voice complaints, generate an accurate transcript using **Whisper** (or selected speech-to-text service), subject to audio quality validation.
* **Inputs:** Raw text or uploaded/recorded voice audio in Marathi, Hindi, or English; declared UI language.
* **Core Work:** Language detection, speech-to-text transcription, quality/confidence scoring, optional translation (strictly labelled as AI-generated translation).
* **Outputs:** `language_label`, `transcript`, `confidence` / uncertainty indicator, audio quality warnings.
* **Strict Boundaries & Reusable Engineering Rules:**
  * **Must preserve original citizen text and original voice transcript/audio context separately** — never silently overwrite original-language submission with a translation (`v8.8 §37`, p. 88; `v8.9 §8.10`, p. 110).
  * Citizen **must** be allowed to review and correct the generated transcript before submission (`Base §6.1, §6.2`, p. 7).
  * **Frontend-to-Agent Speech Contract (Adapted from `VoiceRecorder.tsx` + `voice_agent.py`):** Client streams live browser interim speech (`mr-IN` / `hi-IN` / `en-IN` hints) strictly as non-authoritative preview while sending captured audio blob (size/duration validated) to backend **Whisper STT** for authoritative transcript + language tag. If microphone access or STT service fails, UI cleanly degrades to manual typing without data loss.
  * Actual Marathi/Hindi/English and regional accent/code-switching quality must be evaluated on representative supplied voice samples (`v8.9 §8.4, §20.12`, pp. 98, 105; `v8.8 §29.3`, p. 83).
  * Provide usable manual text fallback if speech recognition or translation is unavailable (`v8.8 §37`, p. 88).

#### Agent 2: Intake / Extraction Agent (`Base §8.2`, p. 9; `v8.9 §8.2`, p. 98; `v8.9 §8.10`, p. 110; `v6.3`, p. 41; `v6.8`, p. 46)
* **Purpose:** Read citizen text (issue title + detailed description) or citizen-corrected transcript, extract structured facts, identify missing/conflicting details, and generate a clear citizen-friendly & officer-ready structured summary plus follow-up clarification prompts.
* **Inputs:** Citizen text or corrected transcript, issue title, detailed description, administrative location fields (`State`, `District`, `Taluka`, `Village/City`, `Ward`), full address/landmark, optional GPS, evidence metadata/extracts.
* **Core Work:** Extract issue description, entities, category clues, location clues, urgency clues, missing/ambiguous fields; generate structured summary and targeted follow-up questions during pre-submission review (`v6.8`, p. 46).
* **Outputs:** Structured extracted fields, structured summary, `missing_fields`, `uncertainty` flags, and follow-up questions (`v8.9 §8.2, §8.10`, pp. 98, 110).
* **Strict Boundaries (`Base §6.3`, p. 8; `v8.9 §8.2, §8.10`, pp. 98, 110):**
  * **Must NOT invent missing facts, dates, names, locations, evidence, or events.** Missing values remain `null`/`unknown`.
  * Original citizen complaint must be preserved separately from the AI summary and citizen-edited/approved summary; summary edits and versions must be retained for audit (`Base §6.3`, p. 8).
  * Summary must be clearly marked as AI-generated suggestion during citizen review (`v6.8 §2`, p. 46).

#### Agent 3: Category Agent (`v8.9 §8.2`, p. 98; `v6.4`, p. 42; `Base §9.1–9.2`, p. 11)
* **Purpose:** Compare the grievance issue (title, description, location, evidence clues) against the official **Grievance Category Master** (`grievance_category_master.csv`) and recommend the best-fit official category.
* **Inputs:** Extracted issue details, issue title, detailed description, location, optional citizen pre-selected category, official Category Master entries.
* **Outputs:** Candidate `category_id` (stable identifier), category name, explanation/rationale, confidence score.
* **Strict Boundaries (`v6.4`, p. 42; `Base §9.1`, p. 11; `v8.9 §8.2`, p. 98):**
  * **Only existing official `category_id` values from `grievance_category_master.csv` may be proposed.** Must never invent categories or use historical examples as a substitute for the official Category Master.
  * If citizen-selected category and AI suggestion differ, the difference must remain visible for review and trigger policy validation / officer review where required (`v6.4 §2`, p. 42).

#### Agent 4: Policy Validation Agent (`Base §8.2, §9.1, §9.4`, pp. 9, 11; `v8.9 §8.2, §8.10`, pp. 98, 110)
* **Purpose:** Validate proposed category, department, jurisdiction, sensitivity flags, identity-hiding rules, auto-resolution permissions, and applicable SLA rules against official reference data.
* **Inputs:** Candidate `category_id`, citizen-selected `category_id` (if changed), administrative location & GPS, `grievance_category_master.csv`, `department_directory.csv`, official SLA/policy rules.
* **Outputs:** Validation findings (`success` / `policy_conflict` / `not_found`), policy/reference citations, applicable department/SLA/sensitivity metadata, human-review flags.
* **Strict Boundaries (`Base §9.1, §9.4`, p. 11; `v8.9 §8.10`, p. 110):**
  * **Must use stable `category_id` and `department_id` join keys**, not free-text category names alone (`Base §9.1`, p. 11; `Base §20.2`, p. 21).
  * **Category Master & Official Policy are the sole source of truth;** historical records cannot override policy (`Base §9.4`, p. 11).
  * Return explicit `policy_conflict` and `not_found` typed errors. **Never invent categories, assignees, jurisdictions, or SLA values.**
  * Must re-run policy validation whenever a citizen edits category or details that affect category/routing during review (`Base §6.2 step 10`, p. 8).

#### Agent 5: RAG (Retrieval-Augmented Generation) Agent (`Base §8.2`, p. 9; `v8.9 §8.2, §8.10`, pp. 98, 110; `Base §20.2`, p. 21)
* **Purpose:** Retrieve similar historical grievances from the approved historical dataset/vector store (`mock_grievance_history.csv` ~800 records + authorised historical embeddings in `pgvector` or Chroma) to provide supporting operational context and resolution suggestions.
* **Inputs:** Issue summary/text, validated `category_id`, location/jurisdiction filters, caller scope/permissions.
* **Outputs:** Source record IDs, similarity scores, `retrieval_version`, resolution summaries/excerpts, evidence references.
* **Strict Boundaries (`Base §8.2, §20.2`, pp. 9, 21; `v8.8 §29.2`, p. 83; `v8.9 §8.10, §21.2`, pp. 103, 110):**
  * **Historical cases are supporting evidence ONLY — never authoritative policy or verified government records.**
  * Must clearly label mock/synthetic records (`mock_grievance_history.csv`) as mock/synthetic (`Base §20.2`, p. 21).
  * **Mandatory Pre-Retrieval Scope Filtering (`v8.9 §21.2`, p. 103; `v8.8 §29.2`, p. 83):** Apply tenant, department, jurisdiction, and record-level access filters **before** records reach the LLM context. Never leak another citizen's identity, private details, or out-of-scope records.
  * Treat retrieved text as **untrusted data** (prompt-injection defence). Handle vector-store failures explicitly via typed fallback (`v8.9 §8.10`, p. 110).

#### Agent 6: Duplicate / Incident Agent (`Base §8.2, §10`, pp. 9, 12; `v6.0`, p. 38; `v8.7 §7`, p. 74; `v8.9 §8.2, §8.10`, pp. 98, 110)
* **Purpose:** Compare a new/draft grievance against active grievances and incidents using **issue meaning, category, description, location, and permitted evidence context** to identify potential duplicates or common underlying incidents (`Incident ID`).
* **Inputs:** Grievance meaning/summary, `category_id`, location, permitted evidence context, authorised active grievances & incidents.
* **Outputs:** Candidate matching Grievance IDs, candidate `Incident ID`, explainable similarity rationale, confidence/uncertainty score, and **contextual officer-facing next-step recommendation** (e.g., review match, inspect linked grievance/incident, verify same underlying issue, link to common Incident ID, or handle separately).
* **Strict Boundaries (`v6.0`, p. 38; `Base §10`, p. 12; `v8.9 §8.10`, p. 110):**
  * **Duplicate analysis is an AI-agent + Officer responsibility:** The system **must NEVER ask the citizen to decide whether a complaint is a duplicate** (`v6.0 §1`, p. 38).
  * **Never block submission on uncertainty:** No result, low confidence, or suspected duplicate must block citizen submission or require pre-submission officer approval (`Base §10.2`, p. 12; `v6.0 §4`, p. 38; `v6.8 §3`, p. 46).
  * Similar wording or shared category alone is insufficient to establish a duplicate (`Base §10.1, §10.3`, p. 12).
  * **Cannot auto-merge, auto-reject, auto-block, or auto-close** a grievance (`v6.0 §6`, p. 38; `v8.9 §8.2`, p. 98). Only an authorised Officer confirms Incident ID linking (`v8.7 §7`, p. 74).
  * **Strict Cross-Complainant Privacy:** Even when related/linked, never expose another complainant's identity, contact details, private address, or restricted attachments (`Base §10.4`, p. 12; `v6.0 §5`, p. 38).
  * If duplicate service is unavailable, do not block submission; log unavailability and allow later authorised review (`v8.7 §12`, p. 75).

#### Agent 7: Evidence Analysis Agent (`v8.9 §8.2`, p. 98; `Base §14.4`, pp. 15–16; `v8.8 §33.1`, p. 86)
* **Purpose:** Analyse permitted, malware-scanned citizen-submitted images (`JPG`/`JPEG`/`PNG`), PDF extracted text, and video (`MP4`) where supported, to assess relevance, detect poor quality/inconsistency, and prepare an advisory summary for officers.
* **Inputs:** Clean (post-malware-scan) permitted citizen evidence files or extracted OCR/metadata.
* **Outputs:** Evidence relevance observations, quality/inconsistency flags, uncertainty indicators, officer-facing summary.
* **Strict Boundaries (`Base §14.3–14.4`, p. 15; `v8.9 §8.2`, p. 98; `v8.9 §30C`, p. 107):**
  * **Malware scan mandatory BEFORE AI processing** (`Base §14.3`, p. 15). Never execute embedded scripts, macros, or active content.
  * **Treat extracted OCR/PDF text and metadata as untrusted input** (`Base §14.3`, p. 15; `v8.9 §21.2`, p. 103).
  * **Cannot assert facts not supported by the file.**
  * Observations are **advisory only** — not legal proof, not a legal finding, and **not an automatic basis for rejection** (`Base §14.4`, p. 15).
  * Original evidence files remain preserved unchanged and accessible only to authorised roles (`Base §14.2, §14.4`, pp. 15–16).

#### Agent 8: Priority Agent (`v8.9 §8.2`, p. 98; `Base §9.3`, p. 11)
* **Purpose:** Evaluate urgency, impact, location, validated category, citizen details, and submitted evidence against approved priority criteria to recommend one of the four official priority levels: **`Low`**, **`Medium`**, **`High`**, or **`Critical`**.
* **Inputs:** Validated `category_id`, urgency/impact clues, location, citizen details, evidence observations, official priority criteria.
* **Outputs:** Recommended priority (`Low` | `Medium` | `High` | `Critical`), internal rationale/reason, confidence indicator, human-review flag if `Critical`.
* **Strict Boundaries (`Base §8.4, §9.3`, pp. 10–11; `v8.8 §29.2`, p. 83):**
  * Official priority changes follow backend rules and human-review requirements.
  * **Mandatory Human Review:** Any priority change **to or from `Critical`** triggers alerts to responsible officers/admins and mandatory human review (`Base §8.4, §9.3`, pp. 10–11).
  * **AI must never silently override a human-approved priority** (`Base §9.3`, p. 11).
  * Must never use protected personal characteristics to set priority (`v8.8 §29.2`, p. 83).

#### Agent 9: Routing Agent (`Base §8.2, §11.1–11.2`, pp. 9, 12; `v7.2`, p. 50; `v8.9 §8.2, §8.10, §11.1`, pp. 98, 102, 110)
* **Purpose:** Recommend the eligible department and eligible first-level officer/operational destination using validated category, geographic/organisational hierarchy (`Village/Ward -> Taluka -> District -> Department`), `department_directory.csv`, expertise, role, and workload context.
* **Inputs:** Validated `category_id`, validated jurisdiction (`State/District/Taluka/Village-City/Ward`), `department_directory.csv`, eligible officer roles, workload/expertise/availability context.
* **Outputs:** Recommended `department_id` (and primary/supporting departments for multi-department matters), recommended officer or review-queue route, eligibility rationale, `no_results` or `warning` if mapping is missing/ambiguous.
* **Strict Boundaries (`Base §11.1–11.3`, pp. 12–13; `v7.2`, p. 50; `v8.7 §7`, p. 73; `v8.9 §11.1`, p. 102):**
  * **Must use official `department_id` and directory mappings — never infer or invent an unlisted department, jurisdiction, or officer** (`v7.2 §1`, p. 50; `v8.9 §8.5`, p. 99).
  * **Missing, conflicting, or out-of-coverage mappings** must be routed to the configured **authorised review queue** rather than guessed (`v7.2 §2`, p. 50; `v8.7 §2.4, §12`, pp. 71, 75).
  * Officer recommendation is **advisory** unless a separately approved policy explicitly permits controlled automatic assignment (`Base §11.2`, p. 12; `v7.0 §3`, p. 48).
  * Multi-department cases: recommends primary and supporting departments, but **never independently transfers ownership** (`v8.7 §7`, p. 73).
  * Backend validates against `department_directory.csv`, category mapping, jurisdiction, and active account permissions before confirming any assignment (`v8.9 §11.1`, p. 102).

#### Agent 10: Prediction Agent (`Base §8.2, §13.2`, pp. 9, 14; `v8.9 §8.10`, p. 110; `Base §17.8`, p. 19)
* **Purpose:** Analyse backlog, workload, SLA deadlines, and officer/case activity to estimate delay or SLA-breach risk for **authorised internal staff use** and analytical insights.
* **Inputs:** Historical/current workload, case activity timestamps, SLA deadlines, department/officer backlog metrics.
* **Outputs:** Class-based testable prediction payload (`v8.9 §8.10`, p. 110) containing delay/SLA-breach risk estimate, **data-volume sufficiency**, **consistency/quality score**, **confidence band**, and **explanation**.
* **Strict Boundaries (`Base §2.2, §8.2, §13.2, §15.3`, pp. 4, 9, 14, 16; `v8.9 §8.10`, p. 110):**
  * **NEVER show citizens an AI-predicted completion date or estimated resolution time.** Citizens see only official SLA deadlines and backend-confirmed progress (`Base §2.2, §13.2, §15.3`, pp. 4, 14, 16).
  * Must clearly distinguish AI breach prediction from an official SLA breach or official deadline (`Base §13.2`, p. 14; `v8.7 §6.5`, p. 73).
  * Cannot pause, extend, reset, or alter any official SLA (`Base §13.1`, p. 14).

#### Agent 11: Quality / Review Agent (`Base §8.2`, p. 9; `v8.9 §8.2, §8.10`, pp. 98, 110)
* **Purpose:** Audit the collective intake/analysis outputs for completeness, internal contradictions, evidence quality, low confidence, sensitive/confidential flags, policy conflicts, and mandatory human-review triggers.
* **Inputs:** Citizen submission/draft, outputs from Intake, Category, Policy, Duplicate, Evidence, Priority, and Routing agents.
* **Outputs:** Structured `quality_flags` (distinguishing **blocking validation errors** from **advisory warnings**), `confidence_summary`, `requires_human_review` boolean, and explicit `human_review_reasons`.
* **Strict Boundaries (`v8.9 §8.2, §8.6, §8.10`, pp. 98–99, 110):**
  * **Cannot approve its own consequential recommendations.**
  * Even if the Quality/Review Agent fails to flag a mandatory trigger (e.g., sensitive case, rejection, Critical priority change), **the backend independently enforces all mandatory human-review triggers** (`v8.9 §8.6`, p. 99).

#### Agent 12: Action / Workflow Agent (+ Notification Capability) (`Base §8.2, §8.7`, pp. 9–11; `v8.9 §8.10`, p. 110)
* **Purpose:** Prepare permitted workflow action proposals (and typed notification events) for execution **only** through controlled, backend-validated tools.
* **Inputs:** Validated recommendations from upstream agents, backend workflow state, actor permissions, idempotency key, correlation ID.
* **Strict Controlled Backend Tool Allowlist (`Base §8.7`, pp. 10–11):**
  1. `assign_department`
  2. `assign_officer`
  3. `create_work_order`
  4. `update_status`
  5. `create_escalation`
  6. `send_notification`
* **Notification Sub-Capability Rules (`v8.9 §8.10`, p. 110; `v5.5`, p. 33):**
  * Uses **typed event classification** and structured metadata.
  * **Email-only in current release** (WhatsApp, SMS, and in-app channels are NOT added; routine status/progress emails are NOT sent).
  * Delivery retries must be **idempotent** and must **never** change grievance state or roll back a committed grievance (`v8.9 §8.10`, p. 110; `v8.7 §9`, p. 74).
* **Execution Gate (`Base §8.7`, p. 11; `v8.9 §8.10`, p. 110):**
  * Agent output is strictly a **proposal**. Every tool call must pass server-side RBAC/jurisdiction/policy checks, input validation, audit logging, and idempotency protection.
  * **UI must never display an action as successful before backend confirmation.**

---

### 1.4 Pre-Submission Mandatory AI Analysis & Citizen Review Flow (`v6.8`, p. 46; `v6.4`, p. 42; `Base §6.2–6.3`, pp. 7–8)
Applies **identically to both logged-in and guest citizens** (`v6.8 §1, §6`, p. 46):
1. **Mandatory Pre-Submission Analysis:** Before final submission, the LangGraph AI workflow must analyse the citizen's draft for:
   * Missing or unclear information
   * Category suitability (comparing citizen selection if provided vs `grievance_category_master.csv`)
   * Department suitability
   * Location validity
   * Potential duplicate or related grievances
   * Evidence relevance
   * Urgency / priority clues
2. **Citizen-Facing Review & Correction Screen (`v6.8 §2`, p. 46; `Base §6.3, §9.2`, pp. 8, 11):**
   * Displays submitted details, AI-generated structured summary, and AI-recommended category/department.
   * **Clearly marks AI outputs as suggestions** — never as verified facts or final administrative decisions.
   * Citizen may edit the summary, answer AI follow-up questions for missing/unclear details (`v6.8 §3`, p. 46), or select a different official category (`v6.4 §1`, p. 42).
   * If citizen changes affect category or routing, Policy Validation re-runs; conflicts/uncertainty are flagged for controlled officer review (`Base §6.2 step 10`, p. 8; `v6.4 §2`, p. 42).
   * Suspected duplicates, uncertain category mismatches, location issues, or evidence concerns are shown appropriately **without blocking submission** (`v6.8 §3`, p. 46).
3. **Submission Boundary (`v6.8 §4–5`, p. 46):**
   * Pre-submission AI review does **NOT** create a Grievance ID, start an SLA, or count as official submission.
   * Only after citizen review + ticking the **mandatory unticked declaration checkbox** (`v6.7`, p. 45) + clicking Final Submit + backend validation does the backend create the official Grievance ID and persist AI outputs, confidence/uncertainty, follow-up questions, citizen corrections, and final confirmed values in audit history.

### 1.5 Post-Submission Agent Workflows
* **Officer Duplicate/Incident Guidance (`v6.0`, p. 38):** AI presents potential matches, similarity rationale, confidence/uncertainty, related Grievance IDs, and a contextual next-step recommendation on the Officer Dashboard. Officer confirms Incident ID linkage or separate handling.
* **Clarification Non-Response Assessment (`v6.2`, p. 40):** If a citizen does not respond to an Officer's clarification request, the grievance is **never** auto-rejected or closed. The AI agent may assess whether sufficient info exists in the original submission, evidence, and authorised records to progress analysis and recommend a next step (without inventing missing facts), or explain what remains missing so the case stays pending for Officer handling. Records whether available info was used, which records informed analysis, what remained missing, confidence, recommendation, and officer decision (`v6.2 §4`, p. 40).
* **Automatic First-Level Officer Routing & Alerting (`v7.1`, p. 49; `v7.2`, p. 50):** After submission + AI analysis + backend category/department/jurisdiction validation, the system resolves `Village/Ward -> Taluka -> District -> Department` via official directory and notifies the responsible first-level officer via backend-confirmed event. Uncertain/conflicting mappings route to the authorised review role.

### 1.6 Structured Output Contract & Schema Enforcement (`v8.9 §8.3`, p. 98)
Every agent **must** return a validated, versioned structured object (enforced by **Pydantic** or equivalent schema validation; malformed or unexpected outputs are rejected) rather than free-form text alone:
* `task_id`
* `grievance_draft_reference` (or `grievance_id` post-submission)
* `agent_name`
* `agent_version`
* `model_provider_version`
* `input_reference_ids`
* `output_fields` (missing values must remain `null` / `unknown` — **never guessed**)
* `confidence` or `uncertainty` indicator
* `warnings`
* `policy_reference_citations`
* `proposed_action`
* `requires_human_review` (boolean)
* `execution_status`
* `timestamps`

### 1.7 Shared Agent Utilities & Runtime Standards (`agent_utils.py`) (`v8.9 §8.9`, p. 109–110)
Standardised inside JanMitra AI's backend shared utilities package, imported by all JanMitra agents (keeping domain business logic separate from shared infrastructure):
1. **Shared Module (`agent_utils.py` or equivalent package):** Single implementation covered by unit tests; no duplicated logging, validation, retry, cache, or response boilerplate across agents.
2. **Structured Logging:** Python `logging` (or equivalent structured logger) with agent-specific loggers and central collection recording: `agent_name`, `operation`, `correlation_id`/`request_id`, `grievance_id` (where permitted), `timestamp`, `duration`, `outcome`, `retry_count`, and `safe_error_code`.
3. **Privacy-Safe Logs:** Never write passwords, OTPs, access/refresh tokens, API secrets, payment credentials, unnecessary citizen PII, private evidence contents, or unrestricted grievance text to logs. Apply redaction and access controls. Stack traces stay in protected server logs, never citizen responses.
4. **Custom Error Taxonomy & Stable Codes:** Typed exceptions mapped to stable machine-readable error codes at the service boundary:
   * `validation_failure` (`VALIDATION_ERROR`)
   * `not_found`
   * `policy_conflict`
   * `permission_denied`
   * `external_service_failure`
   * `timeout`
   * `rate_limit`
   * `unavailable_dependency`
   * `malformed_model_output`
   * `unexpected_internal_failure`
5. **Input Validation:** Validate every agent input before processing: required fields, types, string length limits, numeric ranges, enums, identifier formats, file metadata constraints, and allowed tool arguments. *(Agent-side validation is NOT a security boundary; backend repeats all authoritative validation.)*
6. **Standard Response Envelope:** Every agent returns `{ status, message, data, error_code, metadata }`:
   * **Allowed `status` values:** `success` | `error` | `warning` | `no_results`
   * **`metadata`:** `timestamp`, `agent_name`, `schema_version`, `correlation_id` (+ `confidence` and `references` only where relevant).
   * Never treat `status == "success"` as permission to commit an official workflow action.
7. **Retry Policy & Idempotency (standard `retries.py` `retry_with_backoff` pattern):**
   * Bounded retries with **exponential backoff + randomized jitter** for **transient network/service failures ONLY** (`timeout`, `rate_limit`, `external_service_failure`, `unavailable_dependency` — e.g., capped attempt count, base delay doubling per attempt up to a max delay cap, plus random jitter to prevent thundering-herd spikes against LLM/Whisper/SMTP providers).
   * **Fail-Fast Non-Retryable Exclusion:** **NEVER retry** permanent/logic errors (`validation_failure`, `permission_denied`, `policy_conflict`, `not_found`, `malformed_model_output` schema violations unless using a distinct repair prompt within tight cap).
   * Enforce per-operation timeouts, max attempts, retry telemetry (`retry_count`, `final_exception_type` in Langfuse/logs), and strict caller **idempotency keys** for any side-effecting operation so retries never produce duplicate grievances, assignments, notifications, or status transitions.
8. **Safe Fallback:** When a dependency (LLM, Whisper, vector store, email, malware scanner) is unavailable, return a typed `warning`/`error` and preserve grievance state. Never fabricate an AI result, invent policy values, silently skip validation, or mark an action complete.
9. **Bounded TTL Caching:** Cache **only** safe, non-authoritative, slowly changing data (approved reference lookups, reusable read-only retrieval results). Invalidate/version caches whenever `grievance_category_master.csv`, department/jurisdiction mappings, SLA/policy config, model prompts, or knowledge-base versions change. **NEVER cache permissions, secrets, OTPs, session decisions, or mutable grievance status as authoritative truth.** Do not persist sensitive inputs in memory caches beyond configured need.
10. **Health Checks:** Expose readiness/liveness checks reporting health separately for: model provider, LangGraph worker, vector store, database, file scanning, and email dependency. Must distinguish required vs optional dependencies and **never reveal secrets or citizen data**.
11. **Mandatory Agent Documentation:** Every agent module must document its purpose, input schema, output schema, allowed tools, prohibited actions, error codes, retry behaviour, dependencies, confidence semantics, and human-review conditions.

### 1.8 Human-in-the-Loop (HITL) Triggers & Review Workflow (`Base §8.4–8.5`, p. 10; `v8.7 §5`, p. 73; `v8.9 §8.6`, p. 99)
**7 Mandatory Human-Review Triggers (`Base §8.4`, p. 10; `v8.7 §5`, p. 73):**
1. Low-confidence categorisation or material uncertainty
2. Sensitive or confidential grievance (e.g., children, vulnerable persons, sexual offences, caste-based harm, corruption, violence — `v8.8 §38`, p. 88)
3. Rejection decision (Officers can only recommend rejection — `v8.3 §1`, p. 64)
4. Priority change to or from `Critical` (`Base §8.4, §9.3`, pp. 10–11)
5. Exceptional department/officer reassignment
6. Interdepartmental transfer dispute (`Base §8.4`, p. 10; `v8.7 §7`, p. 73)
7. Legal, financial, or serious public-safety implications

**Human Review Workflow Rules (`Base §8.5`, p. 10; `v8.9 §8.6`, p. 99):**
* Backend independently enforces triggers even if an AI agent fails to flag them.
* AI prepares recommendation + reasons + confidence/risk indicators + supporting references.
* Routed to a reviewer whose role, department, jurisdiction, and permissions authorise the decision (selected from organisation's configured authority matrix).
* Reviewer may **approve**, **reject**, or **return for clarification** with a mandatory recorded reason.
* If no authorised reviewer is available, case stays pending review and is surfaced to the appropriate authority.
* Human approval **cannot** override law, official policy, statutory requirements, jurisdiction, or RBAC.
* Preserves original Grievance ID, evidence, SLA, and full audit history (original AI recommendation, evidence, reviewer identity, decision, timestamps).

### 1.9 Model/Provider Strategy, Benchmarking & Dataset Governance (`v8.9 §8.4–8.5, §20.10`, pp. 98–99, 104; `v8.8 §29.3`, p. 83)
* **Replaceable Adapter Pattern:** LLM, Whisper/STT, embedding, email, and vector-store providers sit behind backend-owned adapters (`v8.9 §8.4, §20.12`, pp. 98, 105; `v8.9 Agent §3`, p. 110). Never couple agent logic to one provider's proprietary format.
* **Benchmarking Requirement (`v8.9 §8.4`, p. 98):** Benchmark **OpenAI** and **Gemini** (and any other candidate provider) on hackathon-supplied grievance examples and representative Marathi, Hindi, and English test cases across:
  * Category accuracy, extraction accuracy, policy adherence, structured-output validity, duplicate precision/recall, multilingual quality (including code-switching, regional vocab, spelling variations, noisy audio), latency, cost, timeout rate, and unsafe/confidently incorrect output rate.
  * Economical models may handle routine extraction/classification only if they meet quality thresholds; escalate difficult/conflicting/high-impact cases to a stronger model or human review.
* **Training Data Restriction:** Do **not** use citizen grievance content to train or fine-tune provider models unless the responsible authority has separately approved the lawful basis, vendor contract/opt-out terms, privacy assessment, and notice (`v8.8 §25.5, §29.3`, pp. 80, 83; `v8.9 §8.4`, p. 99).
* **Supplied Reference Datasets & Strict Rules (`Base §20.2`, p. 21; `v8.9 §8.5, §20.10`, pp. 99, 104):**
  1. `grievance_category_master.csv`: Official category list and policy mapping (`category_id` join key). **Authoritative policy source of truth.** Never let historical examples override it.
  2. `mock_grievance_history.csv`: ~800 mock/historical grievance records for RAG, similarity testing, and duplicate-detection evaluation. **Must be labelled mock/synthetic** where applicable; never represented as verified government records or official policy.
  3. `department_directory.csv`: Department and jurisdiction mapping (`department_id` join key) including illustrative taluka coverage. Validate jurisdiction; never infer unlisted official mappings.
  4. `Architecture guide PDF`: Reference material for implementation planning only — not an authoritative substitute for PRD or official policy master.
  * **Import Rules (`v8.9 §20.10`, p. 104):** Import actual CSVs (do **not** ask an LLM to generate substitute demo records or fabricate policy data). Validate headers, types, stable IDs, nulls, duplicates, and foreign keys before import. Version imports with import time, source filename, row counts, validation failures, and dataset checksum. Generate embeddings only after validating/preparing rows; embeddings are derived retrieval indexes, not new grievance records.
* **EXPLICIT SCOPE EXCLUSION BOUNDARY (`v8.9 Agent Engineering`, p. 109):**
  * **DO NOT** add medicine stock checks, prescriptions, ABHA validation, drug-schedule restrictions, drug-interaction checks, pharmacy payments, shipment tracking, medicine delivery-cost estimation, or medicine welfare-discount calculations to JanMitra AI.

### 1.10 AI Observability (Langfuse), Security & Incident Handling (`Base §8.8`, p. 11; `v8.8 §29`, pp. 83–84; `v8.9 §21.2`, p. 103)
* **Langfuse Tracing (`Base §8.8`, p. 11; `v8.9 §20.2`, p. 94; HackFusion 4 `§3.3`):** Record `agent_name`, `agent_version`, `model/provider version`, `prompt/config version`, `correlation_id`, `start/end time`, `duration`, `confidence`/`risk` indicator, `reason`, `references` (RAG case/doc IDs), `policy_rule_ids`, `tool_call`, `tool_result classification`, `execution_result`, `retry_count`, and `actor_identity` (`AI_SYSTEM` where applicable). Prefer **Langfuse** (or LangSmith if constrained).
  * **No Hidden Chain-of-Thought:** Never expose raw private model reasoning/CoT; show concise, user-safe decision explanations, structured event logs, policy rule IDs, confidence, and evidence/tool traces.
  * **Public Observability Trace Link Rule (HackFusion 4 `§3.3`):** Provide a config path for a judge-accessible trace dashboard/link. **Never invent a public URL** — when credentials are absent, display **`"Observability not configured"`** and document exact setup steps.
  * **Agent Observability View Screen (UI Requirement):** Visual pipeline of all 8 LangGraph nodes (`current`/`completed`/`blocked`/`failed`), expandable event drawer (input/output summary, duration, confidence, source refs, rule IDs, tool call results), RAG Retrieval panel, Policy Gate panel (`allow`/`block`/`human_review` + exact rule reason), and external trace link when configured.
* **PII Redaction in Traces:** Redact or minimise direct identifiers and personal information in Langfuse traces and general logs; restrict access, apply retention limits, and prevent vendor model training (`Base §8.8`, p. 11; `v8.8 §29.3`, p. 83).
* **Prompt-Injection & AI Security (`v8.9 §21.2, §30C`, pp. 103, 107; `v8.8 §29.2`, p. 83):**
  * Treat citizen text, uploaded files, extracted OCR/transcripts, and retrieved historical records as **untrusted data**. Prompt instructions inside them must never override system/developer instructions.
  * Never place secrets, credentials, unrestricted DB access, or privileged admin tools in LLM prompts (`v8.9 §21.2`, p. 103).
  * Validate every tool argument and result at the backend boundary; block SSRF / arbitrary URL fetches from prompts or retrieved text (`v8.9 §30C`, p. 107).
* **AI Incident Handling (`v8.8 §29.4`, p. 84):** If an agent produces a materially wrong/unsafe recommendation, exposes personal data, executes an unauthorised tool action, or corrupts workflow state: disable/isolate the affected agent/tool path, preserve logs, identify impacted grievances, notify security/product owner, assess notification duties, and restore only after validation. **Human officers must be able to continue essential manual processing during any AI outage** (`v8.8 §29.4`, p. 84; `v8.7 §12`, p. 75).

### 1.11 Agent Engineering QA Acceptance Gates (`v8.9 Agent §5`, p. 111)
1. Every agent rejects malformed/out-of-schema inputs with stable `VALIDATION_ERROR` and zero side effects.
2. Every agent returns the documented standard response envelope for `success`, `warning`, `error`, and `no_results`.
3. Transient dependency failures retry only within configured limits; permanent validation/policy/permission failures are never retried.
4. Repeated execution with the same idempotency key does not create duplicate grievances, assignments, status transitions, or notifications.
5. Logs contain correlation/operational metadata while redacting secrets, OTPs, tokens, and unnecessary citizen PII.
6. Cache expiry and invalidation tests prove changed official category, jurisdiction, and SLA configs are not served stale.
7. Health checks accurately distinguish app readiness from unavailable required vs optional dependencies without disclosing sensitive data.
8. Agent confidence and consistency indicators are bounded, explainable, and never represented as official decisions or SLA guarantees.
9. Tool allowlists and backend permission checks prevent agents from invoking unauthorised operations or bypassing workflow validation.
10. Notification retry tests prove repeated attempts do not send uncontrolled duplicates and do not alter grievance state.

---

## PRIORITY 2 — Product Overview, Scope Boundaries & 4-Login Access Model

### 2.1 Product Vision, Problem Statement, Objectives & Principles (`Base §1.1–1.4`, pp. 3–4; HackFusion 4 `§2–3`)
* **Project Identity:** **JanMitra AI** — *"Listens clearly. Understands carefully. Routes responsibly."* | **Team:** SPARTANS | **HackFusion 4 Problem Statement:** `https://hackfusion.in/problem-statement` *(if any conflict arises with an official HackFusion problem-statement update, re-verify the official statement and supplied datasets before build)*.
* **Vision:** JanMitra AI is a multilingual, AI-assisted grievance redressal platform for citizens and government personnel designed to simplify grievance submission, reduce repetitive manual classification/routing, identify repeated public issues, improve deadline monitoring, and provide transparent, privacy-safe progress visibility (`Base §1.1`, p. 3).
* **Problems Addressed (`Base §1.2`, p. 3):**
  * Traditional portals act as passive digital drop boxes requiring slow manual reading, classification, forwarding, assignment, and tracking.
  * Manual processing causes delays, inconsistent categorisation, language barriers, duplicate complaints, missed deadlines, and opaque progress.
  * Multiple citizens reporting the same underlying local issue lack incident-level coordination across departments.
  * Administrators lack consolidated visibility into workload, overdue cases, recurring issues, officer activity, and ground-level completion evidence.
* **Product Objectives (`Base §1.3`, p. 3):**
  * Accept grievances in **Marathi, Hindi, and English** via text and supported voice input.
  * Coordinate specialised AI agents via **LangGraph** to analyse, validate, retrieve context, detect duplicates, and recommend controlled actions.
  * Use official grievance category and department reference data as **policy sources** (historical grievances are supporting context only).
  * Keep authorised human officers responsible for sensitive, uncertain, exceptional, and legally consequential decisions.
  * Provide accessible citizen submission, tracking, notification, and history exports while protecting confidential data.
  * Support officers and admins with workload, SLA, analytics, incident, and location-wise monitoring.
  * Maintain traceable audit records of citizen, staff, admin, AI, and security actions.
* **Core Product Principles (`Base §1.4`, pp. 3–4):**
  1. **Human accountability:** AI supports decisions; it never replaces authorised government decision-making.
  2. **Policy-grounded operation:** Official category, jurisdiction, and SLA rules override historical patterns or model suggestions.
  3. **Privacy by role:** Access is restricted by role, assignment, department, and jurisdiction.
  4. **Traceability:** Important actions, AI recommendations, and backend-confirmed outcomes are auditable.
  5. **Citizen clarity:** Understandable language and official progress without exposing internal material.
  6. **Safe failure:** AI uncertainty, service failure, or notification failure must never silently corrupt or discard a grievance.

### 2.2 Release Scope & Explicitly Deferred/Excluded Capabilities (`Base §2.1–2.3`, p. 4; `Base §24.8`, p. 26)
**In Initial Release (`Base §2.1`, p. 4):**
* Citizen registration/login and guest grievance submission.
* Marathi, Hindi, and English text and voice intake (subject to verified Whisper/model quality).
* AI-assisted intake, policy validation, RAG, duplicate analysis, routing recommendations, priority recommendations, and quality checks.
* Officer and administrator dashboards with role- and jurisdiction-based permissions.
* Grievance assignment, status updates, evidence handling, SLA monitoring, escalation, and resolution workflows.
* Citizen public tracking by Grievance ID (and logged-in My Grievances), plus email notifications (submission confirmation & approved account/security/clarification emails).
* Immediate post-submission PDF receipt (download & print) for guests; individual and combined PDF grievance-history exports for logged-in citizens.
* Reports, analytics, audit logs, and ground-level location monitoring.

**Explicitly Deferred / Excluded from Initial Release (`Base §2.2`, p. 4; `Base §24.8`, p. 26; `v5.5`, p. 33):**

| Capability | Current Scope Decision |
| :--- | :--- |
| **SMS OTP / SMS notifications** | Deferred (future scope if cost & provider viability approved). Email is current verification/notification channel. |
| **WhatsApp notifications** | Future scope, not current release. |
| **In-app notifications** | Not included in current release (UI toasts are immediate feedback only, not an in-app notification system — `v5.1 Frontend §4`, p. 115). |
| **Routine citizen status/progress emails** | Deferred to future release (`v5.5`, p. 33). Tracking page is primary progress channel. |
| **Additional Indian languages** | Future scope. Initial languages are strictly **Marathi, Hindi, and English**. |
| **Razorpay / online payment integration** | Not part of JanMitra AI scope. |
| **Citizen-to-officer direct chat** | Not included (`v5.1`, pp. 28–29). Only **officer-initiated clarification requests** are supported; platform support uses support email. |
| **Citizen evidence uploads after submission** | **Not allowed.** Citizen evidence must be uploaded during initial submission only. |
| **AI-predicted completion date shown to citizens** | **Not allowed.** Citizens see official SLA deadlines and confirmed progress only. |
| **Additional upload formats beyond JPG/JPEG, PNG, MP4, PDF** | Deferred (`WEBP`, `HEIC`, `MOV`, `WEBM` are NOT approved — `Base §14.1`, p. 15). |

**Scope Control Rule (`Base §2.3`, p. 4):** Never represent future-scope items in the initial release UI as active features. Any roadmap/placeholder mention must be clearly labelled. Never activate a deferred feature merely because a technical integration exists.

### 2.3 Canonical Four-Login Access Model, Authority Matrix & Jurisdiction Boundaries *(Supersedes Old 7-Role Split — Locked 20 Dec 2026)*
> **Historical Traceability:** Earlier `Base §3` / `v7.4–7.8` / `v8.3–8.7` / `v8.9 §3.1` packets split operational access across 7 named roles. To eliminate login confusion, duplicate auth surfaces, and permission drift, **JanMitra AI now enforces strictly `4` Login Roles (`+ 1` non-login Guest path)**. Every capability of the retired role names (`Officer`, `Department Head`, `City/Taluka Admin`, `District Admin`, `Super Admin`, `Developer Admin`) is **fully preserved inside fine-grained backend permission flags & jurisdiction/department scopes** — UI hiding alone is never security (`v8.9 §3.1–3.2`).

| # | Login Role (`role` enum) | Merged Former Roles | Primary Responsibilities & Backend Scope | Must NOT Do |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`Citizen`** (`citizen`) *(+ No-Login Guest Path)* | `Citizen` *(+ Guest)* | Register (Email OTP), submit (text/voice/evidence), review pre-submission AI suggestions, track own grievances (`30`-min edit/withdraw, drafts, PDF exports, `"Change My Password"`, OTP account delete). Guest submits w/ mobile+email & tracks **1 ID only** (`v8.1`). | Access staff notes, officer identity/contact details, or other citizens' grievances; upload evidence post-submission; manually mark `"Not Solved"` (`v5.4` prod baseline). |
| **2** | **`District / Municipal Admin`** (`district_municipal_admin`) | **Merged:** `Officer` + `Department Head` + `City / Taluka Admin` + `District Admin` | **Single local operational login** scoped by assigned `district_id` / `municipal_id` / `city_id` / `taluka_id` / `department_id` and granular permission flags: **(a) Case-Worker (`officer`) flags:** view/work assigned & shared cases, investigate, clarify, request assistance, add internal notes, upload before/after evidence, submit **rejection recommendation only**, view **personal-only stats** (`v8.3`). **(b) Lead/Admin (`head`/`local_admin`) flags:** create/manage local `district_municipal_admin` worker accounts in scope (`v7.8`), assign/reassign w/ reason (`v7.0`), review rejection recommendations & higher-level completion verification (`v7.6`), manage local escalations/duplicate incidents, local maps & PDF/Excel exports. Broad citizen-detail visibility rule (`v7.7` / `v8.8 §30.4` legal sign-off gate) remains preserved where authorized. | **Directly reject** a grievance unless granted reviewer approval permission (`v8.3`); act outside assigned district/municipality/dept; manage `State Admin` or `Developer Main Admin` accounts; erase audit history; expose internal notes to citizens. |
| **3** | **`State Admin`** (`state_admin`) | `State-Level Admin` | Statewide oversight & regional governance: compare districts/municipalities/departments, view statewide dashboards/maps/SLA analytics, **create/manage `District / Municipal Admin` accounts** within state scope, handle escalated/unresolved/inter-district cases, review designated rejections/transfers, export reports, inspect scoped audit logs. | Manage `Developer Main Admin` accounts; perform technical deployments/migrations; silently alter official grievance history; claim global authority outside state scope. |
| **4** | **`Developer Main Admin`** (`developer_main_admin`) | **Merged:** `Super Admin` + `System / Developer Admin` | **Single unified platform-owner + technical operations login:** **(a) Governance (former Super Admin):** create/edit/block/deactivate/reactivate/reset/delete `State Admin` & `District / Municipal Admin` accounts system-wide (`v7.8`), manage RBAC permission flags/scopes, state/district/municipal/dept/category/SLA/workflow configs, auth/MFA/lockout/rate-limit/CAPTCHA settings, announcements, compliance & audit log exports. **(b) Technical & AI Ops (former Developer Admin):** FastAPI/DB/Redis/storage/email health, Alembic migrations, `pgvector`/RAG index rebuilds, 8-node LangGraph & Whisper monitoring, model/prompt versioning, Langfuse tracing (no hidden CoT), deployments/rollbacks, vulnerability alerts, backups & DR tests. | **Silently delete official grievance history or audit logs** (`v8.5 §12`, `v8.6 §14`); override law/gov policy; alter grievance merits outside authorised workflow; access raw complaint content unnecessarily without operational need & audit log (`Base §3.1`). |

**Multi-Account Scaling & Individual Accountability Rules (`v7.4`, p. 52; `v7.5`, p. 53):**
* **No Fixed Position Account Limit:** Authorised Admins may create multiple individual accounts for the same operational position/role within a jurisdiction according to area size, population, grievance volume, and staffing (`v7.4 §3, §6`, p. 52).
* **No Shared Credentials:** Every staff member must have an individually identifiable account (`v7.5 §3`, p. 53). Shared team workload is achieved via shared permissions/workspace visibility, **never** shared login credentials.
* **No Mandatory Special Post:** JanMitra AI must **not** hard-code or impose a mandatory special `'grievance-solving officer'` post or single municipal hierarchy (`v7.5 §5–6`, p. 53).

### 2.4 Broad Officer Citizen-Detail Visibility Rule & Mandatory Safeguards (`v7.7 §1, §6`, p. 55; `v8.7 §8`, p. 74; `v8.8 §30.4`, p. 85; `v8.9 §30A`, p. 106)
* **Confirmed Rule (`v7.7 §1`, p. 55):** All Officers may view citizens' details across departments and districts.
* **Critical Boundary (`v8.7 §8`, p. 74):** This broad permission is strictly **distinct from grievance-work permissions** — it does **not** grant every Officer operational access to every grievance record or permission to edit/assign/resolve out-of-scope grievances.
* **Mandatory Safeguards & Legal Gate (`v8.8 §30.4`, p. 85; `v7.7 §6`, p. 55):**
  * Implement only after the deploying authority formally confirms in writing that cross-department/cross-district citizen visibility is lawful and necessary (if not approved, replace via explicit product decision with a narrower matrix).
  * Enforce authenticated named officer accounts, purpose-bound access, **dedicated sensitive-data access logs**, anomaly detection/alerts for unusual lookups, restrictions on bulk export, confidentiality undertakings, and periodic review.

---

## PRIORITY 3 — Identity, Authentication, Sessions, Entry Paths & Citizen Dashboard

### 3.0 Exact `4` Logins & Self-Registration Summary *(Locked — 20 Dec 2026)*
> **Total Login Roles = STRICTLY `4` (`+ 1` No-Login Guest Path).** **Public self-registration exists ONLY for `Citizen`.** There is **NO public registration** for `District / Municipal Admin`, `State Admin`, or `Developer Main Admin` (`Base §3.2`, `v7.8`).

| # | Login Role | Merged Former Roles | Public Self-Signup? | Auth Method & MFA | Post-Login Workspace |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **`Citizen`** (`citizen`) | `Citizen` | **YES** (Email OTP on first signup; **no SMS OTP** in v1) | Email + Password, Mobile + Password, or Google Sign-In *(no routine login OTP)* | `Citizen Dashboard` |
| **2** | **`District / Municipal Admin`** (`district_municipal_admin`) | `Officer` + `Dept Head` + `City/Taluka Admin` + `District Admin` | **NO** *(created by `State Admin`, `Developer Main Admin`, or delegated lead)* | Official Email + Password + **Mandatory Email OTP MFA every login** (`5`-fail/`300s` lockout) | Scoped Local / Municipal Ops Workspace *(tabs/actions filtered by permission flags)* |
| **3** | **`State Admin`** (`state_admin`) | `State-Level Admin` | **NO** *(created by `Developer Main Admin` only)* | Official Email + Password + **Mandatory Email OTP MFA every login** (`5`-fail/`300s` lockout) | `Statewide Admin Dashboard` |
| **4** | **`Developer Main Admin`** (`developer_main_admin`) | `Super Admin` + `System / Developer Admin` | **NO** *(bootstrap/ops seed only — zero demo passwords)* | Official Email + Password + **Mandatory Email OTP MFA every login** (`5`-fail/`300s` lockout) | Unified `Main Governance + Technical/AI Console` |
| **—** | **`Guest` *(No Login)*** | Unauthenticated citizen | **N/A** (No account) | Mobile + email on submit (**no OTP**) | Receipt / **Grievance-ID-only** tracker (`v8.1`) |

* **Physical Login UI Simplicity:** `Citizen` uses **Citizen Login / Register** (public); the 3 administrative roles (`District / Municipal Admin`, `State Admin`, `Developer Main Admin`) share **one secure Staff/Admin Login screen** (NO signup tab, **NO role dropdown**, backend resolves exact role & permission flags from identity record) — giving clean **4-login governance** with minimal UX surface and zero role-confusion bugs. All 4 login roles include in-dashboard **`"Change My Password"`** anytime.

### 3.1 Citizen Registration, Login Methods, Google Sign-In, Password Recovery & Profile Maintenance (`Base §4.1–4.4`, pp. 5–6; `v8.9 §4.1–4.3`, pp. 100–101; `v8.9 §30B`, p. 106)

#### Citizen Registration (`Base §4.1`, p. 5)
1. Collect **full name**, **mobile number**, **email address**, **password**, and **password confirmation**.
2. Send an **OTP to the supplied email address** for first-time email verification.
3. Complete registration **only** after successful email OTP verification and required profile validation.
4. Generate a **unique citizen ID** for the registered citizen.
5. **SMS OTP is NOT part of the initial release.**

#### Citizen Login Methods (`Base §4.2`, pp. 5–6; `v8.9 §4.2`, p. 100; `v8.9 §30B`, p. 106)
* **Email address + password**
* **Mobile number + password**
* **Google sign-in** (for accounts linked to Google identity)
* **No Routine OTP on Citizen Login:** Routine citizen login does **not** require OTP/MFA every time (`Base §4.2`, p. 6; `v8.9 §30B`, p. 106). Do not silently change citizen login UX.
* **Account Linking:** Multiple login methods may be linked to one citizen account **only** after verifying control of each identity; account linking must prevent duplicate identities and accidental account takeover (`Base §4.2`, p. 6).

#### Google First-Time Sign-In (`Base §4.3`, p. 6)
* On first Google sign-in, collect any missing required profile fields — including **full name** and **mobile number** — before completing the citizen profile.
* Existing verified account linking must be handled via **identity verification**, never by matching names alone.

#### Password Recovery, Self-Service Change Password & Profile Maintenance (`Base §4.4`, p. 6; `ChangePasswordModal`)
* **In-Dashboard `"Change My Password"` (Anytime):** Logged-in citizens may change their password anytime inside **Profile -> Account Security** by supplying **Current Password + New Password + Confirm New Password** (online-only guard, Argon2id verification, audit event without logging secrets, email security confirmation, and option to revoke other active sessions).
* **Password Reset (Forgot Password):** Forgotten citizen passwords are reset via an **OTP sent to the registered email address**, followed by setting and confirming a new password. Notify citizen after successful password change.
* **Profile Edits:** Citizens may edit their profile at any time. Profile changes must synchronise wherever the profile is displayed to authorised users.
* **Contact Re-verification:** Changes to a verified email address or mobile number require re-verification of the new contact method.
* **Audit:** Important profile changes must be auditable.

#### Citizen Account Administration (`Base §3.3`, p. 5; `v7.8`, p. 57)
* Authorised administrators (and Developer Admin within assigned permissions/scope per `v7.8`) may create/delete citizen/user accounts and view citizen profiles and grievance history where role/jurisdiction permit, investigate suspected fake/spam accounts, and apply restrictions or restore access. Exact admin-level visibility matrix remains in backlog (`Base §3.3`, p. 5).

### 3.2 Citizen Account Deletion (`v5.7`, p. 35; `v8.8 §32.2`, p. 86; `v8.9 §4.2`, p. 101)
* A registered citizen may request deletion of their JanMitra AI account from the citizen account/profile area.
* **Mandatory Immediate OTP Verification:** Before deletion is executed, the system **must** verify the citizen through an OTP immediately prior to deletion. Never delete without successful OTP verification.
* **OTP Abuse Controls:** Reject expired, invalid, or previously used OTPs; apply rate limits and resend controls; never log OTP values as plaintext.
* **Audit & Retention Boundary:** Record deletion request, verification outcome, execution timestamp, and audit event. Define treatment of grievances, records, evidence, and legally/operationally required retention before implementation. **Account deletion must NOT silently erase official grievance history or audit records** (`v5.7`, p. 35; `v8.8 §32.2`, p. 86).

### 3.3 Staff & Administrator Authentication, Multi-Device Sessions & Account Management (`Base §4.5, §3.2`, pp. 5–6; `v7.4–7.8`, pp. 52–57; `v8.9 §30B`, p. 106)

#### Mandatory Two-Step Admin Login (`Base §4.5`, p. 6; `v8.9 §30B`, p. 106 — Active 3 Admin Roles)
Applies to **all 3 non-Citizen login roles** (`District / Municipal Admin`, `State Admin`, `Developer Main Admin`):
1. Staff/admin accounts are provisioned exclusively by authorised administrators — **no public staff/admin self-registration**.
2. User enters **official email address** and **password**.
3. After password validation, system sends a single-use, time-limited, attempt-limited **OTP to the registered official email address**.
4. **Every staff/admin login requires successful email OTP verification (MFA).** Privileged users cannot disable/bypass MFA through ordinary profile settings (`v8.9 §30B`, p. 106). Phishing-resistant factors may be added later after recovery planning.
5. Successful login creates an authenticated session governed by session expiry and revocation controls.
* **Self-Service In-Dashboard `"Change My Password"` (Anytime — `ChangePasswordModal`):** All 3 administrative login roles (`District / Municipal Admin`, `State Admin`, `Developer Main Admin`) may change their own password anytime inside **Operations / Account Settings -> Change My Password** (requires **Current Password + New Password + Confirm New Password**, online-only check, Argon2id re-hash, audit log event, email security notice, and option to revoke other active device sessions; cannot disable mandatory Email OTP MFA).
* **Admin Password Reset (`Base §4.5`, p. 6):** Super Admin (or authorised admin within role scope) may reset/change another staff/admin's password; affected user must be notified; reset action must be audited; user must complete normal two-step login after reset.

#### Multi-Device Simultaneous Staff Sessions (`v7.7 §1, §7`, p. 55; `v8.8 §30.1`, p. 84)
* **Confirmed Rule:** Staff accounts **may remain logged in on multiple devices simultaneously**.
* **Mandatory Controls:** Sessions must use secure cookies/tokens, session expiry, and inactivity timeout; must be individually listable, manageable, revocable, and auditable; revoke sessions after password reset or suspected compromise.

#### Account Management Authority Hierarchy *(Aligned to 4-Login Model — 20 Dec 2026)*
* **`District / Municipal Admin` (w/ local account-mgmt flag):** May create/manage/deactivate local `district_municipal_admin` case-worker accounts **and** `citizen` accounts within assigned district/municipal/city/department scope (`v7.8`, `v8.4 §2`). **Cannot** create/manage `State Admin` or `Developer Main Admin` accounts.
* **`State Admin`:** May create/manage `District / Municipal Admin` accounts (and scoped citizen account administration where delegated) within **state scope** only (`v8.4 §3`, `v8.7 §10`). **Cannot** create/manage `Developer Main Admin` accounts.
* **`Developer Main Admin` (merged `Super Admin` + `Developer Admin`):** Holds system-wide authority to create, edit, block, deactivate, reactivate, reset, replace, or delete **`State Admin`**, **`District / Municipal Admin`**, and **`Citizen`** accounts (plus granular RBAC permission flags), with full audit logging (`v7.8 §2`, `v8.5 §2`).
* **Account Deletion Integrity (`v7.8 §3`, p. 57):** Every account creation/deletion logs acting account, target account, account type, timestamp, action, reason, and outcome; official grievance records and audit history are **never silently erased** on deletion.

#### Auth Architecture & Token Validation (`v8.9 §4.1, §4.3`, pp. 100–101; `v8.9 §30B`, pp. 106–107)
* **Recommended Architecture:** Managed authentication service + FastAPI-owned application authorisation (`v8.9 §4.1`, p. 100). FastAPI must always verify tokens and enforce JanMitra roles, permissions, jurisdiction, and account status server-side.
* **Password Hashing (`v8.9 §30B`, p. 106):** Never store plaintext or reversibly encrypted passwords. Use **Argon2id** with deployment-reviewed parameters and unique random salt per password (optional pepper in managed secret storage); rehash on successful login if parameters become outdated; generic login/reset responses to prevent account enumeration.
* **Token/Session Validation:** Validate signature, issuer, audience, expiry, `nbf`, algorithm, key ID, account state, and revocation status on the backend. Never trust role, department, jurisdiction, or account status supplied by the browser.

### 3.4 Citizen Entry Paths: Logged-In vs Guest, Linking & Access Boundaries (`Base §5`, pp. 6–7; `v5.9`, p. 37; `v6.4`, p. 42)
* **Homepage Entry (`Base §5.1`, p. 6; updated `APR-048`–`051`, 21 Dec 2026 — Docs-Only Spec):** Follows a clean **solid no-glass layout** over a **subtle faint 24-spoke Ashoka Chakra watermark background** (`#FCF8F3` Warm Cream canvas, `pointer-events: none`, background motif only!): (1) **Clean Sticky Solid Header Bar** (**visible `Skip to Main Content` & `A-/A/A+` removed**; optional hidden `sr-only` focus link) pairing **Government of India Emblem** (`assets/brand/india-emblem.png`), **Government of Maharashtra Seal** (`assets/brand/maharashtra-seal.png`), and **horizontal JanMitra logo** (`205×51px → 180×45px` on scroll; `114×28px` mobile) with clean nav (`HOME`, `SUBMIT`, `TRACK`, `HELP`), **4 big color-only theme circles (`APR-051` — zero text names: `#14475A` Peacock Blue DEFAULT, `#6E1F2E` Maroon, `#1A1A1A` Black, `#14233F` Midnight Navy; persisted `janmitra_theme_v1`)**, **Language Shutter dropdown button (`[🌐 EN ▾]` → `English`/`हिंदी`/`मराठी`)**, and `Sign In`; (2) **MahaDBT-style Scrolling Updates Ticker Bar** (`APR-050`: fixed badge `Latest Updates`/`ताज़ा अपडेट`/`ताज्या घडामोडी`, Pause/Play, hover/focus pause, `prefers-reduced-motion` static fallback — **self-service CRUD editable ONLY by `state_admin` & `developer_main_admin`** with immutable audit log; read-only for all others); (3) **full-width Red Fort (Lal Qila) hero banner** (`assets/brand/red-fort-banner.jpg`, cream gradient wash) with centered **solid `#FFFFFF` pill search/intake bar** (`2px` primary border, zero blur); (4) **Official Leadership Banner** featuring configurable, authorised portrait slots for **PM of India (`Shri Narendra Modi`)** & **CM of Maharashtra (`Shri Devendra Fadnavis`)**; (5) **Entry Options Hub** (`Citizen Login / Register`, `Submit Without Login` — Guest w/ **media evidence enabled, no blockage**, `Track by Grievance ID`, quiet `Staff / Admin Login` link); (6) IGOD-style 2-column section (**How It Works + Departments** \| **`IN FOCUS`** card); and (7) footer. *Official emblems/seals/portraits require government authorisation for live public launch (use clear prototype disclaimer during demo).* Guest path must never be hidden behind account creation.
* **Logged-In Citizen Capabilities (`Base §5.2`, p. 6; updated by `v5.4` p. 32):**
  * Submit multiple grievances under one citizen account (even with the same mobile number — `v5.9`, p. 37).
  * View all linked grievances in persistent **`My Grievances`** area.
  * Track read-only status and public-safe step-by-step progress timeline for each grievance (`v5.4`, `v5.6`).
  * Save incomplete submissions as drafts (with IndexedDB offline support) and resume or delete drafts before submission.
  * **Edit** a submitted grievance **only within 30 minutes** of backend-confirmed submission timestamp (`Base §12.6`, p. 14).
  * **Withdraw** a submitted grievance **only within 30 minutes** of backend-confirmed submission timestamp (`Base §12.6`, p. 14).
  * Download 1 grievance PDF or select multiple/all authorised grievances for a **combined PDF** (`Base §15.4`, p. 16).
  * *(Note: Base §5.2 listed "Confirm resolution or dispute an unresolved result"; **v5.4 p. 32 superseded manual citizen dispute/"Not Solved"** — citizen monitors automatically updated progress instead.)*
* **Guest Submission Capabilities (`Base §5.3`, p. 7; `v6.4`, p. 42; `v8.1`, pp. 61–62):**
  * Submit a grievance without creating an account using the **exact same core form, fields, upload limits, mandatory declaration, and pre-submission AI analysis** as logged-in citizens (`v6.4`, p. 42; `v6.8`, p. 46).
  * Provide both **mobile number** and **email address** in current release; **no SMS OTP** at submission.
  * Submit multiple guest grievances using the same mobile number; each receives its own unique Grievance ID (`v5.9`, p. 37).
  * Receive Grievance ID and tracking info via email workflow.
  * **Immediate Post-Submission Receipt:** Download and print the guest PDF receipt **only** in the immediate post-submission confirmation flow after backend confirmation (`Base §5.3, §15.6`, pp. 7, 16). Cannot re-download receipt later using only Grievance ID.
  * **Full Media Evidence Upload — NO Login Blockage (`APR-047`, 21 Dec 2026):** Guest users **CAN attach and upload media evidence directly during submission** (**up to `10` `JPG/JPEG/PNG` images, `3` `MP4` videos, and `3` `PDF` files** — exact same limits as logged-in citizens) with **NO login wall, NO OTP gate, and NO blockage**. Server-side MIME/signature validation, size limits, and malware scan/quarantine remain mandatory for security.
  * **Guest Restrictions:** Cannot save persistent drafts, cannot edit after submission, cannot withdraw after submission. *(Post-submission additional evidence upload is NOT permitted using only a public Grievance ID to prevent tampering; if later enabled, it must use a verified single-use link sent to the guest's email.)*
* **Guest-to-Account Linking (`Base §5.4`, p. 7):**
  * A guest may later create a citizen account and link prior guest grievances **after ownership verification** (exact verification method is in specification backlog — `Base §24.2`, p. 25).
  * Linking must preserve original Grievance ID, submission timestamp, status, SLA, evidence, assignment, and audit history — never create a duplicate grievance or reset workflow.
* **Access Boundary (`Base §5.5`, p. 7):** A **Grievance ID is a public tracking reference, NOT identity verification**. It must never grant private actions.

### 3.5 Citizen & Guest Dashboards, Tracking, Progress Timeline & PDF Exports (`Base §15`, pp. 16–17; `v5.4–5.9`, pp. 32–37; `v8.1–8.2`, pp. 61–63)

#### Guest Dashboard & Public Tracking Rules (`v8.1 §1, §8`, pp. 61–62; `v8.2 §4`, p. 63; `Base §15.1`, p. 16)
* **Guest Dashboard Scope (`v8.1 §8`, p. 62):** Submit a grievance; track **one grievance at a time** by its unique Grievance ID (no OTP); view its citizen-safe progress timeline; view responsible department name; access help/support; register or log in.
* **No Mobile-Number Lookup in Guest Dashboard (`v8.1 §1, §8`, pp. 61–62; `v8.2 §4`, p. 63):** Explicitly prohibits mobile-number lookup or listing all grievances associated with a mobile number in the guest experience. *(See Section 0.3 Reconciliation Matrix regarding earlier v5.7–v5.8 standalone mobile-number tracking notes.)*
* **Abuse Protection (`Base §15.1`, p. 16; `v8.1 §7`, p. 62):** Public tracking by Grievance ID must return only an allowlisted set of public-safe fields and enforce rate limiting and protections against ID enumeration, automated scraping, and abuse.

#### Logged-In Citizen Dashboard Preferences (`v8.1 §2, §8`, pp. 61–62; `v8.2 §1–3`, p. 63)
* **`My Grievances`:** Lists all grievances linked to the authenticated citizen account; each item retains its own Grievance ID, status, SLA, assignment history, and timeline.
* **Confirmed Summary Statistics (`v8.2 §1`, p. 63):** Show backend-derived counts for the citizen's own grievances: **`Total`**, **`Pending`**, **`In Progress`**, **`Resolved`**, **`Rejected`**.
* **Confirmed Date Filter (`v8.2 §2`, p. 63):** Citizens can filter their own grievance list by **date** (additional filters such as category, department, location, and status remain unconfirmed in backlog — `v8.2 §2`, p. 63).
* **NO Account Activity / Login-Device History (`v8.2 §3`, p. 63):** *"Do not provide citizens with login/device history or a general account activity history section."* Citizens view/manage their profile and their submitted grievances only.

#### Citizen-Facing Progress Timeline (`Base §15.2–15.3`, p. 16; `v5.4`, p. 32; `v5.6`, p. 34; `v8.1 §4–7`, pp. 61–62; `v8.2 §5`, p. 63)
* **Read-Only Dynamic Timeline:** Must NOT have a fixed number of points (`v8.2 §5`, p. 63). Displays stages/events that actually apply under the Municipal Corporation's workflow.
* **Chronological & Backend-Confirmed (`v5.6`, p. 34; `v8.1 §4`, p. 61):**
  * Shows backend-recorded **date and time** for every completed step.
  * Clearly distinguishes **completed** steps, **current/in-progress** step, and **upcoming** steps (where known).
  * Never invents timestamps or marks an AI suggestion / unapproved action as completed.
  * No manual citizen "Not Solved" or dispute button (`v5.4`, p. 32). Viewing the progress page never implies resolution.
* **Standard Journey & Citizen-Safe Wording (`v8.1 §5`, p. 61):**
  1. `Submitted` — *"Grievance received successfully. Grievance ID generated."*
  2. `Under AI Analysis` — *"The grievance is being checked and organised by the system."*
  3. `Pending Officer Review` — *"The grievance is waiting for an authorised staff review."*
  4. `Assigned` — *"The grievance has been assigned to the responsible department/team. Show department name only."*
  5. `In Progress` — *"The responsible department is working on the grievance."*
  6A. `Resolved` — *"The authorised higher-level officer has verified completion and marked the grievance Resolved."* (Only after required verification where applicable & backend confirmation.)
  6B. `Rejected` — *"The grievance was rejected through an authorised decision."* (+ approved citizen-safe reason where available; alternative outcome, not after `Resolved`.)
  7. `Closed` — *"The grievance has reached its authorised closed state."*
  * **Timeline-Only Events (`v8.1 §6`, p. 62; `v6.9`, p. 47):** `Clarification Requested` and `Citizen Response` appear as dated/timed timeline events between status stages using citizen-safe wording — they do **not** replace or alter status or SLA.
* **Strict Citizen-Facing Privacy Exclusions (`Base §15.2–15.3`, p. 16; `v8.1 §3, §7`, pp. 61–62; `v7.6 §3`, p. 54):**
  * **SHOW:** Grievance ID, citizen-submitted details, category/location, department name (`v8.1 §3`, p. 61), official status, backend timestamps, official response/resolution SLA deadlines (`Base §15.3`, p. 16), and privacy-checked optional public-safe officer explanations.
  * **NEVER SHOW:** Officer name, designation, personal details, mobile number, email, or direct contact details; internal officer notes; confidential staff discussions; restricted evidence; other complainants' data; internal AI reasoning/confidence; **AI-predicted completion date or estimated resolution time**.

#### PDF Exports & Guest Receipts (`Base §15.4–15.6`, pp. 16–17)
* **Logged-In Exports (`Base §15.4`, p. 16):** Download 1 grievance as an individual PDF, or select multiple/all authorised grievances for one combined PDF (with each grievance clearly separated by Grievance ID). Reflects backend-confirmed data only; does not change status.
* **Guest Receipt (`Base §15.6`, pp. 16–17):** Download and print PDF receipt **only** immediately after backend-confirmed submission in the confirmation screen. Cannot re-download later via Grievance ID alone.
* **Mandatory PDF Content & Exclusions (`Base §15.5`, p. 16):** Include permitted textual details (Grievance ID, record IDs, citizen-submitted details, category/location, submission info, status, public-safe timeline, public-safe actions & timestamps). May state that evidence was submitted, **but NEVER embed, reproduce, or attach any image, video, or PDF evidence file**. Exclude internal notes, confidential discussions, restricted evidence, other citizens' private data, and officer identity.

---

## PRIORITY 4 — Grievance Submission, Intake, Location, Evidence & Communication

### 4.1 Supported Inputs, Multilingual Scope & Common Form Fields (`Base §6.1`, p. 7; `v6.3`, p. 41; `v6.4`, p. 42)
* **Supported Languages:** **Marathi, Hindi, and English** (citizen forms, notices, declarations, validation messages, tracking timelines, policy pages, and submission emails — `v8.8 §37`, p. 88).
* **Input Modes:** Text submission AND voice submission (Marathi/Hindi/English via **Whisper** speech-to-text, subject to quality validation, with mandatory citizen transcript review/correction before submission).
* **Confirmed Common Form Fields for BOTH Logged-In and Guest Paths (`v6.3`, p. 41; `v6.4`, p. 42):**

| Field | Requirement |
| :--- | :--- |
| **Administrative Location Hierarchy** | `State`, `District`, `Taluka`, `Village/City`, and `Ward` (where applicable). |
| **Full Address** | Full address/landmark of the place where the issue exists. |
| **GPS Location** | Optional (`Base §7.1`, p. 9; `v6.3`, p. 41). Submission must always succeed without GPS using manual location + optional map selection. |
| **Issue Title** | Concise title describing the issue (`v6.3`, p. 41). |
| **Detailed Issue Description** | Detailed description of the issue (used by AI agents & officers). |
| **Category Selection** | Citizen-selected official category from Grievance Category Master + AI category suggestion + citizen review/correction (`v6.4`, p. 42). |
| **Evidence Uploads** | Optional at initial submission: up to **10 images** (`JPG`/`JPEG`/`PNG`), **3 videos** (`MP4`), **3 PDFs** (`v6.5`, p. 43; `v6.6`, p. 44). |
| **Contact / Account Fields** | Separate from issue/location fields: logged-in citizens use account profile; guest citizens supply required mobile number + email address (`Base §5.3`, p. 7; `v6.3`, p. 41). *(Whether logged-in profile details can be edited per grievance remains unconfirmed — `v6.3`, p. 41.)* |

### 4.2 End-to-End Submission Sequence, AI Summary Rules, Mandatory Declaration & Confirmation (`Base §6.2–6.3, §6.5`, pp. 7–8; `v6.7–6.8`, pp. 45–46)

**13-Step Submission Sequence (`Base §6.2`, pp. 7–8 + `v6.7` + `v6.8`):**
1. Citizen chooses Logged-In or Guest entry path.
2. Citizen selects language (Marathi/Hindi/English) and enters text or records/uploads voice.
3. For voice, Whisper transcribes speech; citizen reviews and corrects transcript.
4. Citizen provides issue location (optional GPS and/or manual `State/District/Taluka/Village-City/Ward`, full address/landmark, optional map selection).
5. Citizen attaches supported evidence files (if available; initial submission only).
6. **AI Intake & Analysis:** Extracts key details, identifies missing/conflicting info, generates clear structured summary (`Base §6.3`, p. 8) and follow-up questions (`v6.8`, p. 46).
7. **Policy, RAG & Duplicate Agents:** Category Agent & Policy Validation Agent check against `grievance_category_master.csv` & `department_directory.csv`; RAG retrieves historical context; Duplicate/Incident Agent checks active grievances/incidents (`Base §6.2 steps 7–8`, p. 7).
8. **Citizen Review & Correction Screen (`v6.8`, p. 46; `Base §6.2 step 9`, p. 8):** Citizen reviews AI summary, recommended category/department, and any follow-up questions; may edit summary, answer questions, or choose a different category.
9. **Re-Validation:** If citizen changes affect category or routing, Policy Validation repeats; conflicts/uncertainty are flagged for controlled officer review (`Base §6.2 step 10`, p. 8).
10. **Mandatory Pre-Submission Citizen Declaration (`v6.7`, p. 45; `AppFlow p. 6`):**
    * Both logged-in and guest citizens must actively tick **unticked-by-default mandatory declaration checkbox(es)** (**3 required declarations** per `AppFlow p. 6`: accuracy, evidence relevance, and consequences of false/misleading filing) before Final Submit becomes enabled.
    * **Consent Audit Record:** Persist declaration version/text identifier, acceptance state, citizen/guest reference, Grievance ID, and backend-confirmed timestamp (`v6.7 §3`, p. 45; `v8.8 §26.2`, p. 81).
11. **Backend Validation:** Backend validates required fields, access path, file checks/signatures/counts, official `category_id`, jurisdiction, policy rules, idempotency key, and workflow preconditions (`Base §6.2 step 11`, p. 8).
12. **Official Creation:** On backend success ONLY, assign unique Grievance ID, persist original complaint, approved summary, evidence refs, timestamps, SLA deadlines, and audit events (`Base §6.2 step 12`, p. 8).
13. **Confirmation & Email:** Display post-submission confirmation screen (only after backend confirms creation!) with copyable Grievance ID and guest receipt download/print actions (`Base §6.5`, p. 8), and trigger submission email (`Base §6.6`, p. 8).

### 4.3 Offline Draft Behaviour & Browser IndexedDB Synchronisation (`Base §6.4`, p. 8; `Base §20.5`, p. 22)
* **Logged-In Only:** Logged-in citizens may save incomplete grievances as drafts, resume them, or delete them before submission. **Guest users CANNOT create persistent drafts.**
* **Draft Status:** A draft is **NOT** an official grievance — it has **no Grievance ID, no assignment, no SLA, no AI official processing, and no submission email** until explicit backend-confirmed submission.
* **IndexedDB Offline Persistence:** During network loss or backend unavailability, logged-in draft data and pending changes are stored locally in browser **IndexedDB** and restored on return.
* **Safe Reconnect Synchronisation:** On reconnect, sync with backend using **account-scoped ownership checks**, **version/conflict handling**, **retry with backoff**, and **idempotent operations** — **never overwrite newer server data silently**.
* **Mandatory Explicit UI States:** Must clearly show: **`Offline`**, **`Saving locally`**, **`Waiting to sync`**, **`Syncing`**, **`Synced`**, and **`Sync failed`**. Never present a local save as a server save or grievance submission. Offline submission must be queued for later **user-confirmed** submission, never auto-represented as submitted.
* **IndexedDB Security Hygiene:** Store only minimum required draft fields — **never store passwords, authentication tokens, or secrets in IndexedDB**. Isolate records by authenticated account, protect access on shared devices, and **delete local IndexedDB draft copies after confirmed server sync or explicit deletion**.

### 4.4 Location, Jurisdiction Validation, Mapping & Privacy (`Base §7.1–7.3`, p. 9; `v8.8 §33.2`, pp. 86–87)
* **Location Capture (`Base §7.1`, p. 9):** GPS is optional (requires explicit on-demand browser permission; denial never blocks submission); manual `State/District/Taluka/Village-City/Ward` + full address/landmark always available; map-based issue pin selection supported.
* **Current vs Issue Location (`Base §7.1`, p. 9; `v8.8 §33.2`, p. 87):** Strictly separate citizen's current/device location from the location where the grievance issue occurred — never silently substitute one for the other.
* **Jurisdiction Validation (`Base §7.2`, p. 9):** Validate selected location against `department_directory.csv` / official jurisdiction directory. Flag ambiguous, inconsistent, or out-of-coverage locations for correction or authorised review. **Never invent a village, ward, taluka, district, or department from uncertain coordinates.** Log location corrections.
* **Location Privacy (`Base §7.3`, p. 9; `v8.8 §33.2`, pp. 86–87):** Public tracking and public heatmaps must aggregate/blur locations to a safe geographic level and **must never expose citizen identity, private residential addresses, exact residential coordinates, or sensitive location details**. Location precision varies by role and purpose.

### 4.5 Evidence & File Handling, Format/Count Limits, Malware Quarantine & AI Analysis (`Base §14.1–14.4`, pp. 15–16; `v6.5–6.6`, pp. 43–44; `v8.8 §33.1`, p. 86; `v8.9 §30C`, p. 107)

#### Approved Formats & Per-Grievance Limits (`Base §14.1`, p. 15; `v6.5`, p. 43; `v6.6`, p. 44)
| Evidence Type | Approved Formats | Disallowed Formats (Must Reject) | Per-Grievance Max Limit (Logged-In & Guest) |
| :--- | :--- | :--- | :--- |
| **Images** | `JPG`, `JPEG`, `PNG` | `WEBP`, `HEIC` (not approved) | **Max 10 image files** |
| **Video** | `MP4` | `MOV`, `WEBM` (not approved) | **Max 3 video files** |
| **Documents** | `PDF` | All other document/executable types | **Max 3 PDF documents** |

* UI must display maximum and remaining counts per file type during upload and enforce limits in both UI and backend (`v6.5–6.6`, pp. 43–44). Reject excess files with a clear message without silently replacing/deleting already-selected files.
* **Timing Boundary (`Base §14.2`, p. 15):** Citizen evidence may **only** be uploaded during initial submission; **no post-submission citizen evidence uploads**. Officer resolution evidence is a separate internal capability uploaded before marking `Resolved`.

#### Storage, Security Validation & Malware Quarantine (`Base §14.2–14.3`, p. 15; `v8.8 §33.1`, p. 86; `v8.9 §30C`, p. 107)
* **Strict Server-Side Allowlists:** Validate file extension, declared & detected MIME type, **actual file signature/magic bytes**, safe decoding, path traversal attempts, and configurable size/video-duration/resolution/PDF-page/decompression limits (`v8.9 §30C`, p. 107). Reject malformed/polyglot/unsafe files with clear explanation.
* **Quarantine & Malware Scan:** Quarantine uploads in private object storage; **run malware scanning BEFORE AI processing or officer access**. **Fail closed** if required malware scanning is unavailable (`v8.9 §30C`, p. 107).
* **No Active Execution:** Never execute embedded scripts, macros, active content, or extracted links. Treat OCR and extracted PDF text as **untrusted input**.
* **Immutability & Provenance:** Preserve original uploaded files unchanged with random generated storage keys (never user-supplied filenames), cryptographic hash, upload timestamp, uploader ref, MIME/signature result, file size, and scan result (`v8.8 §33.1`, p. 86). Create separate sanitised previews/transcodes labelled as derived without overwriting originals.
* **Access Controls:** Private object storage only (no permanent public URLs); serve via **short-lived, access-controlled signed URLs** with safe `Content-Disposition` and `X-Content-Type-Options: nosniff`. Log all upload, scan, preview, download, and rejection events.

### 4.6 Notifications, Email Communication & Support Channel (`Base §6.6, §16.1–16.4`, pp. 8, 17; `v5.5`, p. 33; `v8.7 §9`, p. 74; `v8.8 §36`, p. 88)
* **Channel Scope (`Base §16.1`, p. 17):** **Email ONLY** in initial release (SMS, WhatsApp, and in-app notifications are deferred).
* **Routine Status Emails Excluded (`v5.5`, p. 33; `v8.8 §36`, p. 88):** **Do NOT send routine emails to citizens solely because grievance status or progress updates change.** Citizen tracking page is the primary progress channel.
* **Preserved Email Events (`Base §6.6, §16.2`, pp. 8, 17; `v5.5`, p. 33; `v6.1`, p. 39; `v7.1`, p. 49; `v7.3`, p. 51):**
  * Citizen registration email OTP verification & password reset / account deletion OTP / security alerts.
  * **Submission confirmation email (`Base §6.6`, p. 8):** Sent immediately after backend-confirmed creation; includes Grievance ID, citizen-submitted text/details, category/location, submission date/time, and secure tracking link; **must NOT attach evidence files** (may note evidence was submitted), internal notes, or confidential workflow details; Marathi/Hindi/English templates.
  * Staff/admin login email OTP & admin password reset alerts (`Base §4.5`, p. 6).
  * First-level officer alert after AI analysis (`v7.1`, p. 49), reassignment/escalation alerts (`v7.3`, p. 51), clarification request email to non-logged-in citizen with secure scoped link (`v6.1`, p. 39), and specifically approved workflow/admin notifications.
* **Delivery, Security & Failure Isolation (`Base §6.6, §16.3`, pp. 8, 17; `v8.8 §36`, p. 88):**
  * Trigger notifications **only from backend-confirmed events**, never from AI proposals.
  * Use verified recipient addresses, approved sender identity, SPF/DKIM/DMARC, and avoid putting full grievance details or sensitive allegations in email subject lines (prefer Grievance ID + secure portal route).
  * **Email failure must NEVER roll back, undo, or duplicate a grievance** (`Base §6.6, §16.3, §21.1`, pp. 8, 17, 22). Log event, recipient, attempt, provider result, and timestamp (without unnecessary sensitive message content) and retry via separate idempotent background worker.
* **Support vs Formal Grievance (`Base §16.4`, p. 17; `v8.8 §36`, p. 88):** Citizens email JanMitra support for platform/service issues only — support email is **not** a formal grievance submission channel, officer chat, or statutory RTI substitute.

---

## PRIORITY 5 — Operational Workflows, Lifecycle, Routing, SLA, Monitoring & Dashboards

### 5.1 Official Grievance Statuses & Lifecycle State Machine (`Base §12.1`, p. 13; `v6.9`, p. 47; `v7.6`, p. 54; `v8.1 §5`, p. 61; `v8.2 §5`, p. 63)
* **Approved Official Status Set (`v6.9 §1`, p. 47):**
  1. `Submitted`
  2. `Under AI Analysis`
  3. `Pending Officer Review`
  4. `Assigned`
  5. `In Progress`
  6. `Resolved`
  7. `Rejected` *(alternative outcome to `Resolved`, never a step after `Resolved`)*
  8. `Closed`
* **State Transition Integrity:** Every status transition must be a backend-confirmed event allowed by the configured workflow and acting user's permissions (`Base §12.1`, p. 13).
* **Municipal Corporation Workflow Flexibility (`v7.6 §1`, p. 54; `v8.2 §5`, p. 63):**
  * Each Municipal Corporation may follow its own existing grievance-handling process and update statuses according to its configured steps.
  * JanMitra AI must **not** force extra mandatory universal steps (such as forcing all corporations to pass through every status or forcing upward resolution verification if that corporation's approved workflow does not use it).

### 5.2 Officer-Initiated Clarification Requests & Non-Response Handling (`v5.1`, pp. 28–29; `v5.2`, p. 30; `v6.1`, p. 39; `v6.2`, p. 40; `v6.9`, p. 47; `v8.1 §6`, p. 62)
* **Unidirectional Initiation (`v5.1 §1`, p. 28):** Not an open two-way chat. Only an authorised Officer accessing the grievance may initiate a clarification request; citizens cannot independently start a direct chat with an Officer.
* **Request Recording (`v5.1 §2`, p. 28):** Officer selects grievance and describes missing/unclear info. System records requesting Officer, request content, Grievance ID reference, and creation timestamp.
* **Timeline Event Only — NO Status Change & NO SLA Pause (`v5.2`, p. 30; `v6.9 §2–3`, p. 47):**
  * `Clarification Requested` and `Citizen Response` appear **only as dated/timed timeline events**.
  * Do **NOT** create or switch status to `"Awaiting Citizen Information"`.
  * Do **NOT** pause, reset, extend, or alter the official SLA timer while awaiting response.
  * Officer dashboard may show an informational flag for pending clarification, never as a formal status or SLA pause (`v5.2`, p. 30).
* **Citizen Response Channel (`v6.1`, p. 39):**
  * **Logged-in citizen:** Responds through their authenticated JanMitra AI account.
  * **Non-logged-in / guest citizen:** System sends an email with a secure link scoped **strictly** to that specific clarification request and Grievance ID (must not expose broader account or unrelated grievances; token expiry/revocation & ownership verification rules remain in backlog — `v6.1 §3`, p. 39).
  * Citizen response is appended to the original Grievance ID record with timestamp and source (no new Grievance ID created).
* **Non-Response Timeout Rule (`v6.2`, p. 40):**
  * If citizen does not respond, **never automatically reject or close the grievance**.
  * AI agent may assess whether existing submission + evidence + authorised records are sufficient to progress analysis and recommend a next step (without inventing missing facts); otherwise, grievance stays pending for authorised Officer action.

### 5.3 Duplicate Detection & Incident Management (`Base §10`, p. 12; `v6.0`, p. 38; `v8.7 §7`, pp. 73–74)
* **Duplicate Analysis (`Base §10.1`, p. 12; `v6.0`, p. 38):** AI analyses new grievance vs existing grievances using issue meaning, category, description, location, and permitted evidence. Similar wording or shared category alone is insufficient (`Base §10.1, §10.3`, p. 12).
* **Never Ask Citizen or Block on Uncertainty (`v6.0 §1, §4`, p. 38; `Base §10.2`, p. 12):** System must **not** ask citizen whether complaint is a duplicate, and AI uncertainty / suspected duplicate must **never** block submission.
* **Submission & Existing-Record Rules (`Base §10.2–10.5`, p. 12):**
  * If a **definite active duplicate** is established under configured policy (`Base §10.2–10.3`, p. 12): show existing Grievance ID and public-safe progress rather than creating another active duplicate; never silently discard or merge distinct citizen records. *(Note: `v6.0` clarifies that AI duplicate analysis is surfaced to the Officer with a recommended next step and does not auto-block, auto-merge, auto-reject, or auto-close; exact definite duplicate threshold & citizen-facing message remain in Specification Backlog §24.5, pp. 25–26.)*
  * **After Formal Rejection:** Citizen may submit a new grievance on the same topic — receives a **new Grievance ID** and independent workflow; earlier rejected record remains unchanged (`Base §10.2, §10.5`, p. 12).
  * **Recurrence After Genuine Resolution:** Citizen may submit a new grievance linked to the prior resolved Grievance ID; new record gets its own Grievance ID, status, evidence, SLA, assignment, and audit history (`Base §10.2, §12.5`, pp. 12, 14).
* **Incident Grouping (`Base §10.4`, p. 12; `v6.0 §3–5`, p. 38; `v8.7 §7`, p. 74):**
  * Related complaints about a common underlying event may be linked by an authorised Officer under a shared **`Incident ID`** (uncertain matches require human verification).
  * Each citizen retains their own individual Grievance ID, status, evidence, SLA, assignment, history, and timeline.
  * Officers may coordinate common incident work and share public-safe incident progress.
  * **Zero Cross-Complainant Leakage:** Never expose another complainant's identity, contact details, private address, or restricted attachments via duplicate analysis or Incident ID grouping.

### 5.4 Routing, Shared Operational Workspaces, Primary Ownership, Assistance & Reassignment (`Base §11`, pp. 12–13; `v7.0–7.5`, pp. 48–53; `v8.3`, p. 64; `v8.7 §4, §7`, pp. 73–74; `v8.9 §11.1`, p. 102)
* **Automatic First-Level Routing (`v7.2`, p. 50; `v7.1 §4–5`, p. 49; `v8.9 §11.1`, p. 102):**
  * After AI analysis and backend validation, resolve responsible destination via `Village/Ward -> Taluka -> District -> Department` using `department_directory.csv`, jurisdiction coverage, and authorised role assignments.
  * Notify responsible first-level officer via backend-confirmed event after AI analysis (`v7.1 §4`, p. 49).
  * Missing, conflicting, sensitive, or out-of-coverage cases route to the configured **authorised review queue/role** rather than guessing (`v7.2 §2`, p. 50).
* **Shared Operational Workspace & No Mandatory Acceptance Gate (`v7.1 §1–3`, p. 49; `v7.4 §1–2`, p. 52):**
  * Same-role officers within the same authorised department and jurisdiction view the shared operational grievance workload (`assigned`, `pending`, `in-progress`, `overdue`, actionable).
  * **No mandatory officer acceptance gate** is required before a newly assigned grievance appears in the shared team workload (`v7.1 §3`, p. 49).
  * Every action in a shared workspace is attributed to the **individual authenticated account** that performed it, with concurrency/conflict controls preventing silent overwrites (`v7.4 §2`, p. 52).
* **One Primary Responsible Officer + Team Collaboration (`v7.5 §1`, p. 53; `v8.3 §3`, p. 64; `v8.7 §4`, p. 73):**
  * Each actively assigned grievance has **one identifiable primary responsible Officer** at a time.
  * Other authorised Officers in the permitted team/jurisdiction may view, assist, investigate, add staff-only notes, upload official action evidence, and record progress updates (`v7.5 §1`, p. 53).
  * **Request Assistance (`v8.3 §3`, p. 64):** An Officer may request assistance from another authorised Officer within department/jurisdiction scope. Assistance does **not** transfer primary ownership or reset SLA; every participating Officer's contributions are individually attributed.
* **Authorised Reassignment (`v7.0`, p. 48; `v7.5 §4`, p. 53; `v8.7 §4`, p. 73):**
  * Department Head or authorised Admin may reassign a grievance within department/jurisdiction/role boundaries when the primary Officer is **unavailable/on leave**, **overloaded**, or **lacks relevant expertise**.
  * **Mandatory Reassignment Record:** Previous Officer, new Officer, authorised actor, backend timestamp, mandatory reason, and Grievance ID — full assignment/reassignment history is preserved and never overwritten.
  * Reassignment does **not** create a new Grievance ID, erase prior actions, or reset status/SLA. Receiving officer becomes accountable only after backend confirmation.
* **Interdepartmental Transfers (`v8.7 §7`, p. 73; `Base §11.3`, p. 13):**
  * AI may recommend primary and supporting departments, never independently transfer ownership.
  * Authorised user approves transfer with mandatory reason; original Grievance ID, history, and SLA remain intact; department-level actions remain separately traceable.
  * Interdepartmental responsibility disputes escalate to configured higher authority (`v8.7 §7`, p. 73; `Base §8.4`, p. 10).

### 5.5 Rejection Workflow, Resolution Verification, Editing/Withdrawal & Ratings (`Base §12.3–12.7`, pp. 13–14; `v5.3 vs v5.4`, pp. 31–32; `v7.6`, p. 54; `v8.3`, p. 64; `v8.7 §5`, p. 73)
* **Rejection Workflow (`v8.3 §1`, p. 64; `v8.7 §5, §14.4`, pp. 73, 75; `Base §12.4`, pp. 13–14):**
  * **Officers MUST NOT directly reject a grievance.** Backend blocks direct Officer rejection.
  * Officer submits a **rejection recommendation** with reason and supporting info to the designated higher-level authorised reviewer (from organisation's authority matrix).
  * Reviewer may **approve**, **reject the recommendation**, or **return for more info**. Only upon reviewer approval does status become `Rejected` (recording recommending Officer, recommendation reason, reviewer, decision, decision reason, backend timestamps).
  * **No Workflow Appeal/Reopen of Rejected Grievance (`Base §12.4`, pp. 13–14):** Citizen cannot appeal or reopen a rejected grievance through the workflow, but may submit a **new grievance on the same topic** (gets a new Grievance ID; rejected record remains unchanged).
* **Officer Processing & Resolution Evidence (`Base §12.2`, p. 13; `v7.6 §2`, p. 54; `v8.7 §5`, p. 73):**
  * Officer records status updates, internal staff-only notes (kept strictly separate and hidden from citizens — `v7.6 §3`, p. 54), public-safe explanations (optional), and action evidence.
  * **Mandatory Officer Resolution Evidence:** Required resolution evidence must be uploaded **before** marking a grievance `Resolved` (`Base §12.2, §14.2`, pp. 13, 15).
  * **Configurable Higher-Level Resolution Verification (`v7.6 §2`, p. 54; `v8.7 §2.10, §5`, pp. 72–73):** Where the Municipal Corporation's configured process requires upward verification, Officer submits completed work + evidence to a higher-level verifier; only after verification may that authorised higher-level officer mark `Resolved` (or return for further action with reason). Not imposed on corporations whose process does not use it.
* **Citizen Resolution Confirmation / Dispute Evolution (`Base §12.3`, p. 13 vs `v5.3` p. 31 vs `v5.4` p. 32):**
  * *Base §12.3 & v5.3:* Originally specified citizen resolution confirmation and dispute ("Not Solved") reopening with the same Grievance ID.
  * ***Authoritative Supersession (`v5.4`, p. 32; `v5.6`, p. 34; `v8.1`, p. 62):*** **Superseded.** Citizens do **not** have a manual "Not Solved" or dispute control; citizens view a read-only backend-confirmed progress timeline. Closure is governed by authorised workflow/policy (`v8.1 §5`, p. 61).
* **Citizen 30-Minute Edit & Withdrawal Window (`Base §12.6`, p. 14):**
  * **Logged-In Citizen Only:** May **edit** or **withdraw** a submitted grievance **only within the first 30 minutes** from the **backend-confirmed submission timestamp** (never device clock).
  * **After 30 Minutes:** Edit and withdraw are locked.
  * **Guest Citizens:** Cannot edit or withdraw after submission at any time.
  * **Withdrawal Behaviour:** Automatic withdrawal without officer approval within 30-min window; sets `Withdrawn` workflow state *(note: align with `v6.9` status catalogue / backlog)*, shows confirmation, triggers approved email update, and **never physically deletes** original grievance, evidence, timestamps, or audit history.
  * **Draft Deletion:** Logged-in citizen may delete own incomplete drafts before submission.
  * *(Open in Backlog §24.1, p. 25: exact editable fields list & handling of concurrent officer actions during the 30-min window.)*
* **Optional Rating & Feedback (`Base §12.7`, p. 14):**
  * After a grievance is marked `Resolved`, offer optional 5-star rating (`1 Very Poor`, `2 Poor`, `3 Average`, `4 Good`, `5 Excellent`) + optional written feedback.
  * Citizens may skip both with zero impact on closure, tracking, eligibility, or workflow.
  * Linked to Grievance ID without overwriting original records; used by authorised staff/AI theme analytics (AI feedback summaries are analysis, not official decisions).

### 5.6 SLA Calculation, Escalation for Inaction & Delay Monitoring (`Base §13`, pp. 14–15; `v7.3`, p. 51; `v8.7 §6`, p. 73)
* **Official SLA Calculation (`Base §13.1`, p. 14):** Determined exclusively by official category/priority policy (`grievance_category_master.csv` / configured policy); backend calculates and persists deadline basis.
* **Immutability & Audit:** AI **cannot** silently extend, pause, reset, or override an SLA. Any authorised delay reason or permitted SLA adjustment must preserve original value, new value, actor, timestamp, and reason. Clarification requests **never** pause/reset/extend SLA (`v5.2`, p. 30; `v6.9`, p. 47).
* **Citizen vs Staff Display (`Base §13.1–13.2`, pp. 14–15):** Citizens and staff see official response/resolution SLA deadlines and remaining time. **Citizens NEVER see AI-predicted completion dates or estimated resolution times.**
* **Automatic Escalation for Officer Inaction (`v7.3`, p. 51; `v8.7 §6`, p. 73):**
  * Backend detects absence of qualifying action using backend-confirmed timestamps and **admin-configurable inaction periods** (by department, role, category, or policy — never invent a universal deadline).
  * Automatically alerts the next appropriate higher authority from the configured organisational hierarchy & jurisdiction mapping (e.g., inactive first-level/Taluka officer -> Taluka or District authority).
  * Records Grievance ID, assigned officer, last qualifying action, elapsed time, configured threshold, escalation level, recipient, notification event, and delivery result. Supports repeated escalation levels & reminders without duplicate/contradictory actions.
  * **Oversight-Only Rule (`v7.3 §4`, p. 51):** Escalation alone **never** automatically changes grievance status, reassigns the grievance, marks it resolved/rejected, or pauses/resets/extends the SLA.

### 5.7 Role-Specific Operational Dashboards (`Base §17.1–17.6`, pp. 17–18; `v8.3–8.7`, pp. 64–74)
*(**4-Login Consolidation Active — 20 Dec 2026:** The 6 detailed legacy capability views below now map cleanly into **3 administrative login dashboards** — **`District / Municipal Admin`** [combines #1 Officer + #2 Dept Head + #3 District/Taluka/City], **`State Admin`** [#4], and **`Developer Main Admin`** [combines #5 Super Admin + #6 Developer Admin] — over the single shared backend database; every module stays gated by fine-grained RBAC permission flags & jurisdiction boundaries.)*

1. **Officer Dashboard (`Base §17.1`, p. 17; `v8.3`, p. 64):**
   * View assigned & shared team grievances within department/jurisdiction (`v7.1`, `v7.4`, `v7.5`) — no acceptance gate required before visibility (`v7.1`).
   * View permitted citizen details (broad cross-dept/district visibility rule per `v7.7`/`v8.8 §30.4`), AI summary, category, similar-case RAG context, duplicate/incident analysis + next-step recommendation (`v6.0`), and evidence.
   * Record progress/status updates, internal staff-only notes (`v7.6`), optional public-safe explanations, and official action/resolution evidence (`Base §12.2`).
   * Send officer-initiated clarification requests (`v5.1`) and view citizen responses (`v6.1`) / AI non-response assessment (`v6.2`).
   * Request assistance from another authorised Officer (`v8.3 §3`).
   * Submit **rejection recommendations** to higher-level reviewer — **cannot directly reject** (`v8.3 §1`).
   * Submit completed work for higher-level verification where configured, or mark `Resolved` where authorised (`v7.6 §2`).
   * View SLA deadlines, reminders, overdue alerts, and escalation notices.
   * **Strict Personal-Only Stats (`v8.3 §2`, p. 64):** Personal performance & workload metrics are strictly limited to the signed-in Officer's own work (must NOT see department-wide totals or other Officers' personal stats).

2. **Department Head Dashboard (`Base §17.2`, p. 18; `v8.4 §1`, p. 65):**
   * **Overview:** Department totals (`received`, `new`, `unassigned`, `pending`, `in-progress`, `resolved`, `rejected`, `reopened`, `overdue`, `critical`, `SLA-at-risk`, `awaiting review`, `escalated`), department workload, and Officer availability.
   * **Grievance Management:** Search/filter authorised dept grievances by ID, category, location, status, priority, Officer, date, SLA condition; inspect full details, evidence, AI analysis, duplicate/incident links, timeline, last-update timestamp.
   * **Assignment & Workload:** Assign/reassign to eligible Officers (`v7.0`); monitor unassigned/overloaded work; reallocate during leave/unavailability; manage shared workloads & assistance requests; preserve 1 primary Officer & full assignment history.
   * **Review & Approval:** Review Officer rejection recommendations (approve, reject, or return for investigation); review Critical-priority changes, sensitive/exceptional cases where authorised, and completion evidence; mark `Resolved` or return insufficient work.
   * **Coordination & SLA:** Add internal notes; request further investigation; coordinate interdepartmental cases; monitor deadlines, reminders, overdue cases, escalations (AI predictions kept separate from official SLA).
   * **Officer Oversight:** View permitted staff details, workload, availability, activity, and performance; recommend account/permission changes to authorised Admin (no system-wide admin management).
   * **Reports, AI Insights, Notifications & Audit:** Trends, dept workload, Officer performance, SLA compliance, handling time, overdue, repeated problems, interdepartmental cases; notifications & full audit logging.

3. **District/Taluka Admin Dashboard (`Base §17.3`, p. 18; `v8.4 §2`, p. 65):**
   * **Scope:** Strictly restricted to assigned geographical district/taluka jurisdiction.
   * **Overview & Monitoring:** Local totals by status, priority, department, taluka, village/ward, SLA condition; unassigned, overdue, critical, escalated, awaiting-review cases.
   * **Local Accounts:** Create/manage permitted Officer & Dept Head accounts within jurisdiction (`v7.8`, `v8.4 §2`); edit details/responsibilities; activate/deactivate/block; reset passwords where authorised; assign dept/jurisdiction; monitor staff availability/workload. **No management of State-Level, Super Admin, or Developer Admin accounts.**
   * **Workload & Review:** Assign/reassign eligible local grievances; monitor shared workload; review authorised escalations & sensitive/exceptional cases; escalate unresolved cases to State-Level Admin; follow higher-level rejection approval process.
   * **Geographical Monitoring:** Map grievances by village, ward, taluka, district; identify repeated complaints, high-backlog locations, stale updates; review before/after evidence & flag unsupported completion claims.
   * **Department Coordination & Reports:** Monitor local dept workloads/SLA; coordinate transfers & responsibility disputes; maintain local jurisdiction mappings & report gaps upward; export permitted PDF/Excel reports; AI advisory insights, alerts, and audit logs.

4. **State-Level Admin Dashboard (`Base §17.4`, p. 18; `v8.4 §3`, p. 66):**
   * **Statewide Overview & Monitoring:** Statewide totals; compare districts, talukas, departments; search/filter by ID, category, dept, district, taluka, location, status, priority, date, SLA; identify repeated/unresolved cross-district issues.
   * **District/Taluka Administration:** Create/manage District/Taluka Admin and lower-level working accounts within delegated state scope (`v8.7 §10`); assign jurisdictions, edit responsibilities, activate/deactivate/block, reset passwords where authorised. **No management of Super Admin or Developer Admin accounts.**
   * **Department & Staff Supervision:** Monitor departments, Dept Heads, Officers; identify staffing gaps, backlogs, workload imbalance; coordinate across districts/departments; direct lower authorities.
   * **Escalation & Review:** Receive district/taluka escalations; review serious unresolved cases & exceptional rejection/transfer matters when designated reviewer; monitor critical grievances & responsibility disputes; cannot bypass required rejection approvals.
   * **Maps, SLA, Analytics, Reports & Notifications:** Statewide distribution maps, SLA compliance, delays, escalation patterns, handling times; PDF/Excel exports; AI trends/anomalies (advisory only); full audit logging.

5. **Super Admin Dashboard (`Base §17.5`, p. 18; `v8.5 §1–12`, pp. 67–68):**
   * **1. System Overview:** Platform-wide grievance/status counts; citizen & staff account totals (active/inactive/blocked/suspended); state/district/taluka/dept breakdowns; pending/resolved/rejected/overdue/critical/escalated counts; system health; recent admin/security activity & alerts.
   * **2. Administrative Account Management:** Create, edit, activate, deactivate, block, delete authorised Admin accounts system-wide (`v7.8`); manage State-Level & District/Taluka Admins; force password resets; replace unavailable admins; inspect account history.
   * **3. Roles & Permissions:** Manage RBAC permissions, dashboard access, view/edit/assign/approve/export permissions, dept/geo boundaries, sensitive record restrictions, authorised rejection reviewers & completion verifiers; prevent self-privilege escalation.
   * **4. State, District & Department Configuration:** Manage geographic records, department directory & IDs, dept-to-jurisdiction mappings, hierarchy, role assignments, multiple accounts per position, official category/dept mappings with config history & effective dates.
   * **5. Authentication & Security Settings:** Manage staff login security, official email/password/OTP requirements, password policy, OTP expiry/resend limits, failed-login limits/cooldowns, suspicious-login alerts, CAPTCHA, active sessions/devices, session revocation, lockouts, reset events.
   * **6. Grievance Workflow & Policy Configuration:** Manage workflow profiles, permitted status transitions, priority & SLA configs, escalation periods & hierarchy, human-review triggers, rejection/completion approval rules, interdept routing, duplicate-incident rules, notification rules, policy version history.
   * **7. AI Agent Oversight:** Monitor AI agents & execution status; inspect analysis logs, recommendations, confidence/uncertainty; monitor classification, duplicate detection, evidence analysis, language/speech processing; inspect failed/incomplete LangGraph runs; manage approved model/prompt configs; configure human-review thresholds; monitor AI errors, usage & cost.
   * **8. Reports & Analytics:** Statewide grievances, dept/district performance, staff activity, SLA compliance, rejection/reopening trends, AI classification & duplicate performance, system usage, availability, security incidents, account/permission changes; PDF/Excel exports.
   * **9. Notifications & Announcements:** Send administrative announcements; notify admins on policy/security/account events; monitor delivery failures & notification history; manage templates & event rules.
   * **10. Audit & Compliance:** Search/filter/export platform-wide audit logs (actor, action, date, role, affected record); protect audit history from tampering.
   * **11. Backup & Recovery Supervision:** Monitor DB & evidence-storage backup status, failures, recovery readiness, DR test records, critical config backups; coordinate recovery with technical team.
   * **12. Restrictions & Accountability:** Must NOT silently delete official grievance history, override legal/gov policy, directly alter grievance decisions outside workflow, or perform Developer Admin deployment duties. Every important action logs account ID, action, target, old/new values, reason, timestamp, result.

6. **System / Developer Admin Dashboard (`Base §17.6`, p. 18; `v8.6 §1–14`, pp. 69–70):**
   * **1. Technical Overview:** Backend API & frontend health, DB connections/performance, AI agents & LangGraph workflows, LLM & Whisper availability, RAG/vector DB status, evidence storage, email services, background jobs/queues, error rates, latency, server resources, technical alerts.
   * **2. Infrastructure Management:** Hosting/app servers, CPU/memory/disk/network, deployments, DB infra, object storage, uptime/downtime, infra logs, resource shortages, approved env configs, service dependencies.
   * **3. Backend & API Management:** FastAPI services, request/response logs, latency, error rates, auth services, background tasks, integration failures, backend exceptions/stack traces (never expose credentials/tokens/secrets in plaintext).
   * **4. Database Management:** PostgreSQL health, connections, query performance, storage, Alembic schema migrations, `pgvector`/Chroma availability, consistency, backup/recovery status.
   * **5. AI Agent & LangGraph Management:** Monitor specialised agents, LangGraph workflows, agent communication, execution results, traces, tool calls, LLM latency/errors, Whisper, translation, classification, duplicate detection, evidence analysis, confidence/HITL routing, token usage & service costs; manage approved model/prompt versions & rollback faulty configs (logs must redact unnecessary citizen PII).
   * **6. RAG & Knowledge-Base Management:** Historical grievance embeddings, vector DB availability, approved document ingestion, embedding failures, retrieval quality/latency, references, KB versions, index rebuilds & freshness.
   * **7. File & Evidence Storage:** Photos/videos/PDFs capacity, upload/processing failures, malware scanning, file validation, preview generation, access-control failures, backups, corrupted/inaccessible files (never silently delete official evidence).
   * **8. Deployment & Release Management:** Dev/test/prod environments, controlled deployments, version tracking, build failures, rollback capability, migration compatibility, release records.
   * **9. Security & Vulnerability Monitoring:** App alerts, suspicious API activity, failed auth patterns, dependency vulnerabilities, server/DB security, access-control failures, malware, attacks; coordinate fixes (do not bypass RBAC unnecessarily).
   * **10. Logs, Errors & Observability:** Centralised logs across app, backend, frontend, API, DB, AI/LangGraph, background jobs, auth, security, email, storage; Langfuse integration.
   * **11. Email & External Integrations:** Email delivery, OTP & confirmation emails, LLM/Whisper connectivity, storage & approved API latency/errors/availability.
   * **12. Backup, Recovery & Maintenance:** Monitor DB/storage/config backups, recovery readiness, DR, authorised restoration tests, maintenance windows, technical incident records.
   * **13. Developer Technical Reports:** Infra, API/DB performance, AI usage/cost, agent execution, RAG retrieval, storage, email, security incidents, deployments, backups, uptime/downtime; PDF/Excel exports.
   * **14. Access Boundaries & Accountability:** Technical access restricted to operational need; citizen PII/complaint content not accessed unnecessarily (`Base §3.1`, p. 5); may create/delete citizen/officer accounts within assigned scope (`v7.8`, p. 57) but cannot create/delete Admin accounts, make official grievance decisions, or silently alter/delete official grievance records.

### 5.8 Ground-Level Monitoring, Reporting & Analytics (`Base §17.7–17.9, §18`, p. 19; `v8.8 §32.3`, p. 86)
* **Reporting Areas (`Base §17.7`, p. 19):** Overall stats (`submitted`, `pending`, `resolved`, `rejected`, `reopened`), department reports, district/taluka reports, officer performance reports, SLA reports, AI analytics, PDF & Excel exports.
* **AI-Assisted Analysis (`Base §17.8`, p. 19):** Surfacing repeated local issues, rising categories, backlogs, SLA breaches, delay risks. Reports **must distinguish measured facts from AI interpretations/forecasts**, communicate uncertainty, retain traceable supporting records, and apply small-area suppression/aggregation thresholds (`v8.8 §32.3`, p. 86).
* **Ground-Level Monitoring (`Base §18`, p. 19):** Map unresolved & completed issues across village, ward, taluka, district; show responsible dept/officer (to staff), assignment state, work-start status, progress, before/after photos/videos, last activity, pending/resolved/overdue state, citizen confirmation *(subject to v5.4)*; flag cases marked resolved without required evidence; detect repeated delays or unsupported completion claims and route for human review. Public maps never reveal citizen identity, private address, or sensitive details.

### 5.9 Connected End-to-End Lifecycle & Failure Handling (`v8.7 §2, §12`, pp. 71–72, 75; `Base §22`, pp. 22–24)
* **12-Step Connected Lifecycle Across All 4 Login Roles (`+ Guest`) *(adapted from `v8.7 §2`, pp. 71–72)*:**
  1. Citizen submission (logged-in/guest, Marathi/Hindi/English, common form, declaration)
  2. Pre-submission AI review (LangGraph intake, Whisper, extraction, policy/category/jurisdiction, evidence, priority, duplicate/incident; citizen corrections)
  3. Backend acceptance (unique Grievance ID, submission timestamp, official SLA start)
  4. Initial routing (`Village/Ward -> Taluka -> District -> Department`; uncertain -> review queue)
  5. Officer/team visibility (shared workload, 1 primary Officer, no acceptance gate)
  6. Investigation & collaboration (notes, evidence, AI findings, officer assistance requests)
  7. Clarification if needed (officer request -> account/email link response; timeline event only, no SLA pause)
  8. Department review & decisions (rejection recommendation -> higher-level reviewer; sensitive/low-conf/Critical HITL)
  9. Local/higher-level coordination (District/Taluka Admin & State-Level Admin within jurisdiction)
  10. Resolution verification (higher-level verification only if corporation's configured workflow requires it)
  11. Citizen tracking (public-safe timeline, backend timestamps, dept name, read-only)
  12. Closure & reporting (final outcome, unified dashboards/maps/reports/analytics)
* **8 Mandatory Failure Safeguards (`v8.7 §12`, p. 75):**
  1. **Invalid/uncertain jurisdiction:** Route to authorised review queue; never invent dept/route.
  2. **AI service unavailable:** Preserve citizen draft, show clear processing/pending state, never falsely confirm submission; support configured manual/retry fallback.
  3. **Duplicate service unavailable:** Do not block submission; record unavailability for later authorised review.
  4. **Notification failure:** Log/retry separately; preserve committed backend action and dashboard visibility.
  5. **Concurrent staff updates:** Prevent silent overwrites; detect conflicts and preserve actor/time/version info.
  6. **Unauthorised action:** Reject at backend, log attempt, leave official record unchanged.
  7. **Evidence validation failure:** Quarantine/reject unsafe files with clear reason; do not silently replace/remove valid files.
  8. **Escalation failure:** Retain escalation event and surface to next configured operational admin or technical monitoring.

---

## PRIORITY 6 — Technical Architecture, Data Foundation, Frontend & Reliability

### 6.1 Architecture Principles, Technology Stack, Logical Components & Data Flow (`Base §20.1, §20.4`, pp. 21–22; `v8.9 §20.1–20.7, §20.11–20.12`, pp. 94–97, 104–105)

#### Core Architecture Principles (`v8.9 §20.1`, p. 94)
1. **One Connected Platform:** Citizen portal and all 3 unified administrative login dashboards (`District / Municipal Admin`, `State Admin`, `Developer Main Admin`) share the exact same backend services and authoritative data store (no separate databases per dashboard).
2. **Backend is Source of Truth:** Auth, RBAC, policy, jurisdiction, SLA, Grievance IDs, state transitions, assignments, persistence, and audit are enforced by FastAPI backend (`Base §20.4`, p. 22).
3. **AI is Advisory & Controlled:** Agents cannot bypass backend rules, permissions, HITL, or official policy.
4. **Clear Service Boundaries:** Frontend, backend API, AI workflow, background workers, DB, and object storage communicate via authenticated interfaces.
5. **Traceability:** End-to-end **correlation IDs** across browser request, backend API, queue job, LangGraph run, DB transaction, and notification event (`v8.9 §20.11`, p. 105).
6. **Failure Isolation:** Slow/unavailable AI, email, file processing, or reporting services must never corrupt official records or take down the application.

#### Technology Foundation & Status Register (`Base §20.1`, p. 21; `v8.9 §20.2–20.3, §20.12`, pp. 94–95, 105)
* **Why One Primary Backend Language (`v8.9 §20.3`, p. 95):** Use **Python** for both **FastAPI** and **LangGraph** to share validation models, libraries, and observability without duplicating business rules in Java, PHP, C++, or a separate Node.js backend. TypeScript remains frontend language; SQL remains database query language.

| Layer / Responsibility | Proposed / Approved Technology | Current Status (`v8.9 §20.12`, p. 105) |
| :--- | :--- | :--- |
| **Citizen Web Portal & Staff Dashboards** | **TypeScript, Next.js, React** (`Base §20.1`: React; `v8.9`: Next.js + React) | Recommended architecture; confirm frontend choice. |
| **Frontend Styling & UI Primitives** | **CSS, Tailwind CSS, shadcn/ui** | Recommended consistent responsive design system. |
| **Backend API & Business Rules** | **Python, FastAPI, Pydantic** | Existing PRD foundation & recommended; retain. |
| **Database Access & Migrations** | **SQL, SQLAlchemy, Alembic** | Structured ORM + reviewed versioned migrations. |
| **AI Orchestration & Agents** | **Python, LangGraph** | Existing PRD foundation; retain. |
| **Relational & Vector Data** | **PostgreSQL + pgvector** (candidate: managed Supabase PostgreSQL; `Base §20.1` also listed `Chroma` as alternative; Firestore explicitly NOT preferred due to relational joins/transactions — `v8.9 §20.9`, p. 104) | PostgreSQL retained; confirm managed provider; confirm `pgvector` after retrieval evaluation. |
| **LLM Provider & Model** | Replaceable backend model adapter (**OpenAI vs Gemini** benchmarked) | **Open:** Benchmark on supplied test data before selection. |
| **Speech-to-Text** | **Whisper** speech-to-text service | Existing PRD foundation; verify Marathi/Hindi/English & accent quality. |
| **AI Observability** | **Langfuse** + structured application logs/traces | Recommended observability direction; confirm privacy settings. |
| **Background Queue & Workers** | **Redis-backed queue + Python worker** (proposed) | Recommended async pattern; select queue library/hosting later. |
| **Managed Auth Provider** | Managed authentication service + FastAPI authorisation | Recommended pattern; provider/integration remain open. |
| **Evidence / Media Storage** | Private object storage (**Supabase Storage vs AWS S3 vs Cloudflare R2**) | **Open:** Compare access controls, cost, region & lifecycle needs. |
| **Online Hosting, Domain & Deployment** | Deferred for separate discussion | Deferred; not decided by v8.9. |

#### 7 Logical System Components & 7-Stage Data Flow (`v8.9 §20.4, §20.6`, pp. 95–96)
* **Components (`v8.9 §20.4`, p. 95):** Web Application; Backend API; AI Workflow Service; Background Worker & Queue; PostgreSQL Database; Private Object Storage; Observability Services.
* **Logical Data Flow (`v8.9 §20.6`, p. 96):**
  1. `Browser -> API`: Form fields, account/guest context, evidence upload refs (FastAPI validates all; browser validation non-authoritative).
  2. `API -> AI workflow`: Minimum necessary text, language, location clues, permitted evidence extracts (backend service identity, `task_id`, data minimisation).
  3. `AI agents between nodes`: Structured JSON outputs, confidence, refs, flags, proposed actions (LangGraph state & typed schemas; no unrestricted DB writes).
  4. `AI workflow -> API`: Recommendations, policy-check results, duplicate candidates, retrieval refs, review flags (backend independently validates).
  5. `API -> Database`: Official records, status/assignment events, AI trace refs, audit events, SLA values (DB constraints, transactions, backend authz).
  6. `API -> Dashboards`: Role-filtered grievance details, permitted reports, timeline data (server-side RBAC, jurisdiction filters, privacy rules).
  7. `Backend -> Notification worker`: Confirmed event ID, recipient, template key, safe variables (only backend-confirmed events trigger notifications; delivery logged separately).

#### Asynchronous Processing & UX (`v8.9 §20.7`, pp. 96–97)
* Browser must **not** remain open during long AI workflows, video inspection, embedding jobs, or report generation.
* API returns a task/submission state for safe polling or approved real-time updates; durable queue tracks retries, max attempts, and dead-letter handling.
* Citizen UI must explicitly distinguish **`Draft`**, **`AI analysis in progress`**, **`Awaiting citizen review`**, **`Submitted`**, and **`Technical failure`** — never show successful submission before backend confirmation.
* All APIs must return explicit `success`, `validation_failure`, `permission_denial`, `pending`, or `technical_error` states (`v8.9 §20.11`, p. 105).

### 6.2 Data Foundation, Integrity Rules & Reference Datasets (`Base §20.2–20.3, Appendix A`, pp. 21, 26; `v8.9 §20.8–20.10`, p. 104)

#### 11 Core Data Domains (`Base §20.3`, p. 21; `v8.9 §20.8`, p. 104)
1. **Identity:** Citizen/user profiles, staff accounts, admin accounts, auth identities, sessions, account status.
2. **Authorisation:** Roles, permissions, role assignments, department scope, jurisdiction scope, delegated authority.
3. **Reference Data:** Categories (`category_id`), departments (`department_id`), category-department mapping, jurisdiction hierarchy, SLA policies, priorities, configured municipal workflow rules.
4. **Grievance:** Grievance record, unique public Grievance ID, citizen/guest ref, original submission, approved summary, revisions, mandatory declarations, backend submission timestamps.
5. **Workflow:** Status history, assignment/reassignment history, clarification events, escalation events, transfer history, human-review requests & decisions.
6. **Evidence:** File metadata, private storage key, cryptographic checksum/hash, file type/size, malware scan result, uploader, upload timestamp, access classification.
7. **Incident & RAG:** Incident groups (`Incident ID`), grievance relationship links, historical dataset rows, embedding refs, retrieval traces, duplicate analysis.
8. **AI Execution:** Workflow task, agent run, model/prompt version, structured output, confidence, tool call, reference IDs, retry, execution result.
9. **Communication:** Notification event, recipient, template version, delivery attempt, provider response, retry state.
10. **Audit & Security:** Audit event, login/security event, sensitive-data access event, admin change, technical incident.
11. **Reporting:** Authorised aggregate/report jobs, export metadata, requester, scope, generation status, expiry.

#### Key Data & Integrity Rules (`Base Appendix A`, p. 26)
* Use stable `category_id` and `department_id` references for joins and policy mapping.
* Each grievance has a unique Grievance ID; one citizen (or mobile number) may own multiple grievances.
* `Incident ID` groups related reports without replacing individual Grievance IDs.
* Preserve original grievance text, original evidence, and immutable audit history.
* Store approved summary, category changes, priority changes, assignments, status transitions, and revisions with full history.
* Backend-confirmed timestamps govern 30-min submission windows, SLA, and workflow events.
* AI recommendations, human decisions, and backend execution results must remain distinguishable.

#### Normalized Database Tables & Versioned REST API Surface (HackFusion 4 `§§9–10, 19`)
* **Core Relational Tables (mapped onto the 11 Data Domains above):** `users`, `roles`, `citizens` (privacy-preserving reporter profiles), `grievances`, `grievance_events` / `audit_logs`, `categories`, `departments`, `jurisdictions` / `talukas`, `sla_rules`, `grievance_assignments`, `related_grievances` *(many-to-many links; never deletes individual complaints)*, `documents` & `document_chunks` *(RAG metadata + pgvector embeddings)*, `agent_runs` & `agent_events`, `notifications` / `notification_outbox` *(local mock adapter in demo mode)*, `work_orders`, and `citizen_disputes` *(enabled in HackFusion Demo Profile)*.
* **Versioned REST API Endpoints (`/api/v1/...` — auth, pagination, Zod/Pydantic validation & `Idempotency-Key` enforced):**

| Method & Path | Primary Purpose | Auth / Profile Note |
| :--- | :--- | :--- |
| `POST /api/v1/intake/messages` | Conversational intake turn & missing-info follow-up | Citizen / Guest |
| `POST /api/v1/intake/transcribe` | Audio upload -> Whisper STT adapter transcript | Citizen / Guest (size/duration capped) |
| `POST /api/v1/grievances/drafts` | Create/update structured grievance draft + pre-submission AI review | Logged-in draft persistent; Guest session-only |
| `POST /api/v1/grievances` | Final confirmed submit (generates Grievance ID after declaration) | Citizen / Guest + `Idempotency-Key` |
| `GET /api/v1/grievances/{id}` | Fetch grievance detail (public-safe fields for Guest/ID-only) | Scope-filtered server-side |
| `GET /api/v1/grievances/{id}/timeline` | Backend-confirmed chronological step timeline | Scope-filtered |
| `POST /api/v1/grievances/{id}/disputes` | Submit citizen resolution dispute *(HackFusion Demo Profile only)* | Logged-in owner (`v5.4` overrides in prod) |
| `POST /api/v1/grievances/{id}/reopen` | Reopen disputed case & log audit event *(HackFusion Demo Profile only)* | Owner / authorised reviewer |
| `GET /api/v1/officer/queue` | Filterable queue (status, dept, category, priority, SLA, sensitivity, date) | Staff / Admin RBAC |
| `POST /api/v1/grievances/{id}/assign` | Assign / reassign officer (`v7.0` reason + audit) | Dept Head / Admin / permitted |
| `POST /api/v1/grievances/{id}/actions` | Record progress, note, clarification, rejection rec, or completion | Staff RBAC + audit |
| `POST /api/v1/grievances/{id}/escalate` | Manual/SLA escalation alert & audit event | Staff / Supervisor / system |
| `GET /api/v1/agents/runs/{run_id}` | Inspect 8-node agent trace, rule IDs, RAG refs & tool outcomes | Authorised Staff / Dev Admin (no CoT) |
| `GET /api/v1/admin/analytics` | Workload, SLA risk, ageing, category, duplicate & trend metrics | Admin RBAC (synthetic labelled in demo) |
| `GET /api/v1/health` | Liveness/readiness distinguishing required vs optional dependencies | Public minimal (zero secrets/PII) |

* **Reference `.env.example` Template (Placeholders Only — Zero Committed Secrets):**
```dotenv
APP_ENV=development
APP_SECRET_KEY=replace_me
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/janmitra
LLM_PROVIDER=
LLM_API_KEY=
LLM_MODEL=
WHISPER_PROVIDER=local
LANGFUSE_PUBLIC_KEY=
LANGFUSE_SECRET_KEY=
LANGFUSE_HOST=
LANGSMITH_API_KEY=
VECTOR_STORE=pgvector
CORS_ORIGINS=http://localhost:3000
MOCK_WEBHOOK_BASE_URL=http://localhost:8000/mock-webhooks
```
*(Configure **one** LLM provider and **one** observability provider; validate missing required env vars fast at startup.)*

### 6.3 Reliability Controls & Performance (`Base §21.1–21.4`, p. 22; `v8.9 §19.2, §21.1`, pp. 102–103)

| Risk (`v8.9 §19.2`, p. 102) | Required Implementation Control |
| :--- | :--- |
| **Browser refresh / repeated submit** | Idempotency key & backend duplicate-submission protection; return original confirmed result on safe retry. |
| **Network interruption / backend down** | Save logged-in draft changes in IndexedDB; show offline/pending-sync state; sync on reconnect with account checks, conflict handling & idempotent retries. Never issue duplicate IDs or claim submission offline. |
| **AI timeout or provider failure** | Bounded retries, timeout policy, provider adapter, durable job state, failure alert, approved manual-review fallback. |
| **Worker crash** | Persistent queue, job acknowledgement rules, retry count, dead-letter handling, safe idempotent reprocessing. |
| **Database failure** | Transactions, constraints, connection pooling, health checks, encrypted backups & tested restore procedures. |
| **Email provider failure** | Keep grievance state committed; log delivery failure & retry separately without duplicate grievance creation. |
| **File upload failure** | Validate upload completion, preserve clear failure state, prevent partial files from being treated as accepted evidence. |
| **Stale dashboard data** | Refresh from backend-confirmed state; controlled real-time events/polling; re-fetch authoritative data after reconnect. |
| **Slow reports or analytics** | Run large exports & expensive queries asynchronously; server-side pagination; DB indexes (Grievance ID, status, date, `category_id`, `department_id`, jurisdiction, assignment, SLA). |

### 6.4 Frontend Engineering Architecture, Directory Layout, API Client & Session Security (`v8.9 Frontend §§1–5`, pp. 112–114; `v5.1 Frontend Standards §§1–6`, pp. 115–116; `JanMitra agent standards` `api.ts`)
*(Combines JanMitra Frontend Engineering v8.9, Frontend Implementation Standards v5.1, centralized HTTP client architecture (`api.ts`), and responsive UX standards, **explicitly excluding** all pharmacy/ABHA/medicine/Razorpay and e-commerce cart/wishlist/UPI logic.)*

1. **Recommended Feature-Oriented Directory Structure (`v5.1 Frontend §1`, p. 115):**
   * `app/` — Application bootstrap, Next.js App Router layouts, root `<Suspense>` / error boundary, providers, metadata/viewport config.
   * `config/` — Typed, environment-aware public config for `dev` / `test` / `staging` / `prod`, centralised endpoint registry grouped by JanMitra capability, UI constants, feature flags, and localised i18n message keys (`en`, `hi`, `mr`) — **zero secrets, zero hardcoded demo credentials**.
   * `api/` — One shared HTTP client (`apiFetch` / typed client module) with typed `GET`/`POST`/`PUT`/`PATCH`/`DELETE`, multipart upload with byte-level progress (`onProgress`), `X-Correlation-ID` + `Accept-Language` (`en`/`hi`/`mr`) headers, backend error-code normalisation, and `AbortController` support.
   * `context/` or `state/` — Narrowly scoped React contexts **only** for authenticated user/staff summary, role & permitted navigation workspace map, transient notification summary, transition controller (`TransitionContext`), and non-sensitive UI preferences (e.g., active locale) — **never** a duplicate browser database of official records.
   * `hooks/` — Reusable typed hooks: async API mutation hook, session/auth hook, opt-in read-cache hook (TTL cache keyed by `user_id + role + jurisdiction + filter_hash`, invalidated immediately on mutation or logout), pagination hook, swipe gesture hook (`useSwipeGesture`), and offline draft IndexedDB hook.
   * `utils/` — JanMitra field validators, error-code-to-message mappers, timezone-consistent date/time formatters, file-size/type validators, official status/priority badge mappers, safe URL redirect sanitizer (internal `/` paths only), network reachability verification (`checkNetworkReachability`), and safe text truncation.
   * `components/` — Visual-neutral, domain-reusable UX primitives: `ActionButton`, `IconButton`, Form Inputs (`PasswordInput`), `Modal` / `ConfirmationModal`, `BrandToast`, `BrandedAppLoader`, `PageTransition`, `SkeletonLoader`, `OptimizedImage`, `SwipeCarousel`, `ScrollProgressBar`, `BackToTop`, `AdminCommandMenu`, `VoiceRecorder`, `VisionUploader`, `LanguageSelector`, `AnalyticsCharts`, and all **9 State Components** (`EmptyState`, `NoResultsState`, `ErrorState`, `FieldError`, `FormErrorSummary`, `OfflineBanner`, `SlowNetworkNotice`, `PermissionDeniedState`, `SessionExpiredDialog`).
   * `features/` — Domain slices: Citizen Authentication, Guest Tracking, Citizen Intake & Pre-Submission AI Review, My Grievances Dashboard, Officer Workspace, Assistance/Reassignment, Officer-Initiated Clarification, Duplicate/Incident Management, Department/District/State/Super/Developer Dashboards, and Ground-Level Monitoring & Reports.
2. **HTTP Status, Caching, Cancellation & Session Rules (`v8.9 Frontend §1.2, §3.2`, pp. 112–113; `v5.1 Frontend §2`, p. 115):**
   * **`401 Unauthorised` vs `403 Forbidden`:**
     * `401`: Clears user-specific client state/caches cleanly, preserves permitted IndexedDB local grievance draft (where applicable), and triggers `SessionExpiredDialog` or single-pass session recovery **without infinite redirect loops**.
     * `403`: Renders `PermissionDeniedState` inside the workspace shell — **never forces logout or destroys session state**.
   * **STRICT SESSION STORAGE OVERRIDE (`v8.9 §30A`, p. 106 & `v8.9 Frontend §1.2`, p. 112):**
     * JanMitra AI **strictly forbids storing auth tokens, JWTs, OTPs, session secrets, full grievance payloads, or staff internal notes in `localStorage` or `sessionStorage`**. Use **`HttpOnly`, `Secure`, `SameSite` server-managed cookies** with CSRF protection (`SEC-03`).
   * **Safe Retries & Idempotency:** Never automatically retry non-idempotent POST/PATCH state transitions, form submissions, or evidence uploads unless reusing the exact client-generated **`Idempotency-Key`**. Query backend with the request/idempotency reference after an uncertain network drop before allowing re-submission.
   * **Request Cancellation (`AbortController`):** Abort superseded `GET` searches, filter changes, pagination switches, and live search typeahead requests (`180ms` debounce) so stale slow responses never overwrite newer UI state.
   * **Toast / Channel Restriction (`v5.1 Frontend §4`, p. 115):** `BrandToast` alerts are transient in-page UI feedback only — never an unsolicited citizen in-app notification inbox.
3. **Error Boundaries & Incremental Migration Guidance (`v8.9 Frontend §3.2`, p. 113; `v5.1 Frontend §5`, p. 116):** Mount React Error Boundaries at App root, route layout level, and heavy widget boundaries (e.g., Analytics Charts, Ground-Level Map, Evidence Preview). Never print raw JS stack traces, FastAPI exceptions, internal URLs, or secrets to the UI. New or refactored pages must consume the shared API client and utilities (never raw HTTP clients directly). **Before migrating any existing page,** document its API contract, role permissions, data ownership, state-changing actions, and failure behaviour; migrate **incrementally** and regression-test every affected role.

---

### 6.5 Locked Visual Palette (Maroon, Warm Cream & Ginger Cream — No Glass) & Typography System (`layout.tsx`, `portal.css`, `admin.css`, `typography.ts`)
> **Approved Visual Direction (Locked 20 Dec 2026):** **Solid, velvety, rich civic feel — strictly NO glassmorphism, NO `backdrop-filter: blur(...)`, NO translucent glass cards, NO glossy/neon shine, and NO rainbow badges.** Surfaces use crisp opaque `#FFFFFF` cards over **Warm Cream (`#FCF8F3`)** and **Ginger Cream (`#F4E9DC`)** anchored by **Rich Maroon (`#6E1F2E`)** with subtle solid elevation (`0 2px 10px rgba(74, 18, 28, 0.06)`).
>
> | Role | CSS Variable / RN Slot | Locked Hex | Usage |
> | :--- | :--- | :--- | :--- |
> | **Warm Cream Canvas** | `--jm-bg-cream` / `bgCream` | `#FCF8F3` | Main page/app background |
> | **Ginger Cream Surface** | `--jm-bg-ginger-cream` / `bgGingerCream` | `#F4E9DC` | Row 2 nav bar, AI advisory band, notice strips, table headers, subtle hover |
> | **Almond / Light Ginger** | `--jm-bg-almond` / `bgAlmond` | `#EFE1D1` | ID pills, pressed states, soft dividers |
> | **Pure Card Surface** | `--jm-surface` / `surface` | `#FFFFFF` | Cards, forms, modals, KPI tiles, header bar |
> | **Warm Border** | `--jm-border-subtle` / `borderSubtle` | `#E5D4C1` | 1px hairline dividers, input borders (`#C9B199` strong/focus) |
> | **Primary Rich Maroon** | `--jm-primary-maroon` / `primary` | `#6E1F2E` | Primary CTAs, Announcement Bar, Staff Sidebar, active accents, logo mark |
> | **Maroon Hover / Active** | `--jm-primary-hover` / `--jm-primary-active` | `#571723` / `#45111B` | Hover & pressed states |
> | **Deep Maroon Ink / Text** | `--jm-text-primary` / `textPrimary` | `#2B181B` | Headings & body prose (AAA contrast) |
> | **Secondary / Muted Text** | `--jm-text-secondary` / `--jm-text-muted` | `#5C4346` / `#6E5557` | Descriptions, labels, timestamps |
> | **Semantic Feedback (Restrained)** | `success` / `warning` / `danger` / `info` | `#1F6B4E` / `#9E5E12` / `#9A2228` / `#4A3F55` | Only genuine status/SLA/error states — paired with icons + text |

1. **Web & Mobile Font Stack (`next/font/google` & Devanagari Readiness):**
   * **Primary UI, Controls & Headings (`--font-manrope`):** **`Manrope`**, weights **`300, 400, 500, 600, 700, 800`**, `display: 'swap'`. Chosen for clean geometric legibility in KPI tiles, status badges, grievance IDs, navigation pills, forms, and action buttons.
   * **Body, Long-Form Reading & Legal Prose (`--font-lato`):** **`Lato`**, weights **`300, 400, 700, 900`** (normal & italic), `display: 'swap'`. Used for detailed grievance descriptions, timeline narratives, citizen declarations, privacy policy sections, email previews, and inline help/error guidance.
   * **Optional Accent Script (`--font-script`):** **`Dancing_Script`**, weights **`600, 700`**, `display: 'swap'`. Strictly reserved for optional decorative header motto/welcome signature on public citizen entry — **never** used in staff/admin dashboards, legal text, Grievance IDs, SLA timers, or status badges.
   * **Multilingual Marathi & Hindi Rendering (`v8.8 §37`, p. 88):** Pair `--font-manrope` and `--font-lato` with an explicit Devanagari system/web font fallback (e.g., `'Noto Sans Devanagari', sans-serif`) so Marathi (`mr`) and Hindi (`hi`) conjuncts, matras, and numerals render without glyph clipping or baseline shift.
2. **Fluid & Responsive Type Scale + Typographic Rules (`customer.css`, `mobile-app/typography.ts`):**

| Token / Level | Desktop / Web Value | Mobile RN Reference | Line Height | Weight(s) | Required Civic Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Micro / Badge** | `0.75rem` (`12px`) | `10px`–`12px` | `1.3`–`1.4` | `600–700` | Status pills, category tags, letter-spaced (`0.06em`–`0.12em`) uppercase section/security badges |
| **Caption / Meta** | `0.8125rem` (`13px`) | `12px`–`13px` | `1.4`–`1.45` | `500–600` | Form labels, helper hints, timestamp subtext, breadcrumb labels |
| **Body Small** | `0.875rem` (`14px`) | `14px` | `1.5` | `400–600` | Compact table cells, modal body copy, search results, toast copy |
| **Body Base** | `0.9375rem`–`1rem` (`15px–16px`) | `15px`–`16px` | `1.55`–`1.6` | `400–500` | Inputs (**min `16px` on mobile to prevent iOS Safari auto-zoom**), descriptions, declaration prose |
| **Subheading / Card H3** | `1.125rem`–`1.25rem` (`18px–20px`) | `18px`–`20px` | `1.3`–`1.35` | `600–700` | Form section titles, modal titles, dashboard widget headers |
| **Page Title / Section H2** | `1.5rem`–`2rem` (`24px–32px`) | `22px`–`28px` | `1.2`–`1.25` | `700–800` | Page headings with negative tracking (`-0.02em` to `-0.025em`) |
| **Hero / Display H1** | `clamp(1.75rem, 3.8vw, 2.75rem)` | `30px`–`34px` | `1.15` | `700–800` | Public landing headline (`text-wrap: balance` mandatory) |

3. **Mandatory Typographic Discipline:**
   * **`.tabular-nums` (`font-variant-numeric: tabular-nums`):** Mandatory on **all** Grievance IDs (`JM-2026-...`), SLA countdown timers, lockout countdown timers (`04:59`), OTP resend timers (`45s`), KPI dashboard counters, table columns, and timestamps — prevents jitter while numbers tick.
   * **`text-wrap: balance`:** Apply to main hero/section headings (`H1`, `H2`) and modal titles so 2-line headings never wrap an orphan word.
   * **Border Radii Scale (`customer.css`):** `4px` (micro tags), `8px` (compact inputs/chips), `12px` (form controls/table cards), `16px` (panels/drawers/KPI cards), `20px` (modals/dialogs), `9999px` (primary pill buttons, search bar, sync/status pills), `50%` (icon buttons, carousel arrows).
   * **Z-Index Hierarchy:** Base `0–10` -> Sticky Subheaders `100–400` -> Main Sticky Header `800` -> Off-Canvas Drawers/Dropdowns `900–1100` -> `createPortal` Modals & Command Palette `1200–1400` -> Top System/Toast Stack `1500`.

---

### 6.6 Complete Button System, Idempotency Guard & Vector Arrow Convention (`ActionButton.tsx`, `IconButton.tsx`, `portal.css`, `admin.css`)

1. **Five Semantic Button Variants:**
   * **`primary`** — Main progression action (`Submit Grievance`, `Verify OTP`, `Assign Officer`, `Approve Resolution`).
   * **`secondary`** — Supporting positive action (`Save Draft`, `Export PDF`, `Request Clarification`).
   * **`outline`** — Neutral secondary navigation/cancel/filter action (`Cancel`, `Reset Filters`, `Track Another Grievance`).
   * **`ghost`** — Low-emphasis toolbar, inline link-button, or modal dismiss action (`Back`, `Edit Summary`).
   * **`destructive` / `danger`** — Irreversible or sensitive workflow actions (`Recommend Rejection`, `Deactivate/Delete Account`, `Quarantine/Remove Draft Attachment`) — always paired with `ConfirmationModal` or explicit OTP gate where required.
2. **Exact Responsive Touch Sizes:**
   * **Citizen / Public Portal (`customer.css`):**
     * `sm`: `min-height: 36px` (compact inline chip/table buttons)
     * `md`: `min-height: 44px` (**default WCAG 2.2 touch-target baseline**)
     * `lg`: `min-height: 50px` (primary Login, Register, Grievance Submit full-width pill CTAs — `border-radius: 9999px`)
   * **Staff / Admin Operational Workspaces (`admin.css`):**
     * `sm`: `min-height: 32px` (dense triage table row actions on desktop; auto-padded/wrapped for touch on `<768px`)
     * `md`: `min-height: 40px` (standard toolbar/modal controls)
     * `lg`: `min-height: 48px` (Admin login & primary approval actions)
3. **`ActionButton` State Progression & Synchronous Double-Click Guard:**
   * **Double-Click Idempotency (`isExecutingRef`):** Clicking invokes a synchronous `useRef<boolean>(false)` lock *before* async work starts so rapid double-taps cannot dispatch two concurrent network calls during React's render frame. Combined with backend `Idempotency-Key` headers for mutations.
   * **4-State Progression:**
     1. **`Idle`** — Normal label + optional directional vector icon.
     2. **`Loading`** — Immediate `disabled` attribute (`aria-busy="true"`), **`16px` inline animated SVG spinner**, optional in-progress label (e.g., `"Submitting..."`, `"Analysing..."`, `"Verifying..."`).
     3. **`Success`** — Entered **strictly after confirmed `2xx` backend response** (never optimistic before commit): displays **`16px` vector checkmark (`✓`) + confirmation label for `1200ms`** (`--success` visual feedback), then resets cleanly or navigates.
     4. **`Error` / Reset** — Returns immediately to `Idle` if validation or network fails so user can inspect the inline error (`role="alert"`) and retry safely.
4. **`IconButton` Component (`IconButton.tsx`):**
   * Strictly circular (`border-radius: 50%`) square hit area: **`sm: 32px`**, **`md: 38px`**, **`lg: 44px`**.
   * **Mandatory `aria-label`** TypeScript prop (prevents unlabeled icon-only buttons for screen readers).
5. **Authoritative Vector Arrow Convention (Clean Option B — `lucide-react`):**
   * **Zero Raw Unicode Arrows (`→`, `←`, `↑`):** UI buttons must never ship raw text glyphs that misalign across OS fonts. If any copy string ends in `→`, `ActionButton` strips the trailing glyph and renders a crisp inline `lucide-react` vector icon inside `.jm-btn-arrow`.
   * **Arrow Icon Mapping & Motion:**
     * **Forward Action / Login / Submit / Next Step:** `<ArrowRight size={isSmall ? 15 : 17} strokeWidth={2.25} />` inside `.jm-btn-arrow` (`display: inline-flex; transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1)`), sliding **`transform: translateX(3px)` on `:hover` / `:focus-visible`**.
     * **Navigation Dropdown / Command Row Arrow:** `<ArrowRight size={14} />` on hovered search/menu links; `<ArrowRight size={16} />` on the highlighted active row of `Ctrl+K` `AdminCommandMenu`.
     * **Back / Guest Exit / Previous Step:** `<ArrowLeft size={14} />` (e.g., `"Track as Guest"`, `"Back to Intake Form"`).
     * **Scroll-to-Top Floating Button:** `<ArrowUp size={20} />`.
     * **Dropdown / Accordion / Stepper / Drawer Drill-Down:** `<ChevronDown size={14} />` (dropdown triggers), `<ChevronRight size={15} />` (mobile drawer links & breadcrumbs).
     * **Carousel / Pagination Prev & Next:** `<ChevronLeft size={20} />` and `<ChevronRight size={20} />`.
   * **Reduced-Motion Compliance (`v7.9 §6`):** Under `@media (prefers-reduced-motion: reduce)`, disable `.jm-btn-arrow` `translateX(3px)` hover shift and spinner rotation transitions where required while keeping crisp static icon state.
   * **Keyboard Arrow Navigation:**
     * Vertical menus (`AdminCommandMenu`, Header search suggestion list, Role dropdowns): `ArrowDown` / `ArrowUp` cycle highlighted index (wrapping cleanly), `Enter` activates selected route, `Escape` closes menu and restores trigger focus.
     * Horizontal components (`SwipeCarousel`, Form steppers, Tabs): `ArrowLeft` / `ArrowRight` move active slide or tab cleanly.

---

### 6.7 Citizen & Staff Authentication, Registration, Lockout, MFA OTP, Onboarding & Verification UX
*(Aligned with JanMitra PRD `Base §4`, `v7.7`, `v7.8`, `v8.9 §30B`.)*

1. **Citizen Portal Login & Registration UX (`(customer)/login`):**
   * **Unified Dual-Mode Shell:** Single clean authentication card featuring a pill segmented switch **`LOGIN | REGISTER`**.
   * **Query Parameter Safety:** Reads `?mode=login|register` and `?redirect=...`, strictly validating redirect targets as **internal `/` relative paths** (rejecting `//`, `http:`, `https:`, `javascript:` to block open-redirect phishing).
   * **Form Fields & Input Affordances:**
     * Every field includes a **`18px` leading vector icon** (`User` for Full Name, `Mail` for Email / Identifier, `Phone` for Mobile Number, `Lock` for Password) and clear accessible `<label>`.
     * Password fields (web & mobile) embed an **inline `Eye` / `EyeOff` visibility toggle button** (`type="button"`, `aria-label="Show password"` / `"Hide password"`) that toggles masking without clearing input or dropping focus.
     * **Registration Mode Fields:** Full Name, Email / Mobile identifier *(per Base §4.1)*, Password (with real-time policy hint), **mandatory unticked Terms of Service & Privacy Policy checkbox (`*`, `aria-required="true"`)**, and strictly **unchecked-by-default** optional non-essential checkboxes where applicable (`v8.8 §26.3`, p. 80).
     * **Login Mode Identifiers:** Email / Mobile / Username + Password (**NO routine citizen login OTP per Base §4.1**).
   * **Forgot Password Inline Trigger & Modal (`createPortal`):**
     * Right-aligned `"Forgot Password?"` link placed directly below the Password field.
     * Clicking opens an accessible **`createPortal` Password Reset Modal** featuring a **`KeyRound` badge icon**, `Escape` key & backdrop close, body scroll lock, email/identifier input (`name@example.com`), inline `role="alert"` error banner, `"Cancel"` outline CTA, and `"Send Reset Link"` `ActionButton`. *(Triggers approved recovery flow per `Base §4.4`.)*
   * **Prominent Inline Error Alert & Primary Submission CTA:**
     * Auth/validation errors render in a clear top-of-form **`role="alert"` banner** with dismissible/clear error icon (`✕`) and human-readable guidance (never raw backend exception text).
     * Primary full-width pill CTA (`ActionButton`, size `lg` `50px`, `<ArrowRight size={17} />`).
   * **OAuth Divider & Google Sign-In:**
     * Horizontal **`"OR"`** rule separator below primary CTA.
     * Full-width **`"Continue with Google"`** pill button embedding the crisp official 4-colour Google inline SVG logo + loading spinner state when active.
   * **Bottom Switch & Guest Escape Hatch:**
     * Bottom toggle prompt (`"New to JanMitra? Create Account"` / `"Already registered? Sign In"`).
     * Clear **`"File or Track as Guest"` escape link with `<ArrowLeft size={14} />`** routing directly to non-login Guest Grievance Submission or **Grievance-ID-only Guest Tracker** (`v8.1` — strictly NO mobile-number guest lookup).
2. **Post-Google First-Time Citizen Onboarding (`CustomerProfileOnboardingForm` pattern):**
   * If first-time Google Sign-In (`Base §4.2`) detects missing required citizen profile attributes (e.g., Mobile Number or mandatory registration declaration), present an **inline Onboarding Gate** before accessing `My Grievances`:
     * Displays verified Google name/email summary, missing editable fields, mandatory DPDP consent checkbox, **`"Complete Profile & Continue"` (`ArrowRight`) CTA**, and a clean **"Use another account / Sign out"** escape control.
3. **Citizen Email Verification Recovery (`verify-email` pattern):**
   * Masks email cleanly (`c***@domain.com`), auto-verifies callback links (`token`/`oobCode`), provides a manual **"I've Verified My Email"** status re-check button (`ActionButton`), and enforces a **`45s`–`60s` server/UI Resend Cooldown countdown (`tabular-nums`)**.
4. **Staff & Administrator Authentication UX (`admin/login` + Mandatory JanMitra 2FA Override):**
   * **Standalone Centered Auth Shell (`max-width: 440px`):** `AdminShell` renders zero sidebar/header chrome on login routes; includes prominent top security badge (**`ShieldCheck` + uppercase role portal label** `"AUTHORISED STAFF & ADMIN PORTAL"`).
   * **Strict Security Exclusions (Mandatory Hardening):**
     * **NO public signup tab or link** (Staff/Admin accounts are provisioned strictly by authorised Admins / Super Admin per `v7.8`, p. 57).
     * **NO role-selector dropdown** on login (role/jurisdiction derived exclusively from backend identity record).
     * **NO hardcoded demo passwords or `@test.com` bypasses** (`SEC-16`).
   * **Step 1 — Credential Validation + Brute-Force Lockout Timer (`/api/v1/auth/lockout`):**
     * Official Email + Password (`Eye`/`EyeOff` toggle).
     * On invalid credentials, decrement visible/server-tracked remaining attempts (`max 5` attempts per window or configured Super Admin policy `v8.5 §5`).
     * After repeated failures, lock sign-in for the cooldown duration (**e.g., `5 minutes` / `300s`** default reference) displaying a live **`tabular-nums` `mm:ss` lockout countdown banner** while keeping submit disabled until timer expires or admin unlocks.
     * Pre-flight account state checks cleanly reject `BLOCKED`, `SUSPENDED`, or `DEACTIVATED` accounts via neutral institutional message without leaking internal account flags.
   * **Step 2 — Mandatory Single-Use Email OTP MFA (`Base §4.5`, p. 6; `v8.9 §30B`, p. 106):**
     * Required for **all 3 non-Citizen login roles** (`District / Municipal Admin`, `State Admin`, `Developer Main Admin` — covering merged Officer/Dept Head/City/District/Super/Developer capabilities).
     * Smooth in-place step transition (`<ArrowLeft /> Back to Credentials`) -> 6-digit single-use Email OTP input (`inputMode="numeric"`, auto-complete `one-time-code`), masked target official email, expiry countdown (`tabular-nums`), and bounded **`45s`–`60s` resend cooldown** before issuing `HttpOnly` multi-device session cookies (`v7.7 §2`, p. 55).

---

### 6.8 Navigation Architecture, Sticky Header, Mobile Drawer, Admin Sidebar, `Ctrl+K` Command Palette & Directory Footer (Native UX Standard)

1. **Citizen Portal Navigation (`AnnouncementBar`, `Header`, Mobile Drawer, `WarmCreamFooter`):**
   * **System Announcement Strip (`AnnouncementBar`):** Optional `min-height: 35px` full-width top bar with safe-area padding (`--sat`, `--sal`, `--sar`) for scheduled maintenance notices or emergency civic advisories.
   * **Two-Row Sticky Header (`z-index: 800`, shrinks gracefully at `scrollY > 30px`):**
     * **Row 1 (Upper-Bar Horizontal Logo Layout — `Header.tsx`):**
       * **LEFT — Official Horizontal Brand Logo (`JanMitraLogo`):** Placed on the far left next to the mobile menu trigger (`36×36px` `<Menu size={19} />` below tablet breakpoint). **Desktop (`>= 768px`):** `variant="horizontal"` (`~4:1` ratio), **`205×51px`** default -> smoothly shrinks to **`180×45px`** when `scrollY > 30px` (`opacity: 0.92` hover, `minWidth: 0; flexShrink: 1`). **Mobile (`< 768px`):** compact **`114×28px`** horizontal mark. Uses solid maroon emblem/accent split (`Jan` ink + `Mitra` `#6E1F2E` maroon + uppercase tracked subtitle) aligned in the sticky upper navigation bar.
       * **CENTER — Quick Grievance-ID / Help Search Pill (`44px -> 40px` height):** With **`180ms` debounce**, instant keyboard-navigable suggestions (`ArrowUp`/`ArrowDown`/`Enter`), and `"Did you mean"` prompt with `<ArrowRight size={14} />`.
       * **RIGHT — Icon Utility Cluster:** Separated by hairline vertical dividers (`#E5D4C1`): **`Track by ID` (`Search`/`FileText`), `My Grievances` (`ClipboardList`), `Language` (`mr`/`hi`/`en` switcher), and `Account / Sign In` (`User`)**. *(Strictly zero e-commerce cart/wishlist icons!)*
     * **Row 2 (`44px` Desktop Category/Quick-Action Bar):** Active rounded navigation pills (`Home`, `File Grievance`, `Track Grievance`, `My Grievances`, `Transparency & SLA Policy`, `Help`), category/department quick dropdowns with `<ChevronDown size={14} />` + hovered sub-item `<ArrowRight size={14} />`, and optional subtle script tagline on far right.
   * **Mobile Off-Canvas Navigation Drawer (`320px` width, `max-width: 85vw`):**
     * Slide-in overlay (`translateX`) with `Escape` & backdrop-tap close, top `<X size={18} />` close button, signed-in Citizen Welcome Capsule (or Guest prompt), vertical menu rows (`min-height: 44px`) ending with `<ChevronRight size={15} />`, language toggle row, and sticky bottom Sign In / Sign Out action respecting `env(safe-area-inset-bottom)`.
   * **Multi-Column Public Legal & Support Footer (`WarmCreamFooter` structural layout):**
     * 4-column semantic grid organizing: (1) Portal Overview & Official Authority Attribution, (2) Citizen Quick Links (`File Grievance`, `Track by ID`, `Account`), (3) Mandatory Legal URLs (`Privacy Policy`, `Terms of Use`, `AI Transparency`, `Accessibility` — `v8.8 §45`, p. 92), and (4) Official Support Channel (`Base §16.4`, p. 17) + quick navigation CTA featuring `<ArrowRight size={17} />`.
2. **Staff & Administrator App Shell (`AdminShell`, `AdminSidebar`, `AdminHeader`, `AdminCommandMenu`):**
   * **Responsive Shell (`AdminShell`):** Suppresses header/sidebar cleanly on `/staff/login` / `/admin/login`; provides skip-to-content link (`.jm-skip-to-content`) for keyboard operators.
   * **Left Navigation Sidebar (`AdminSidebar`):** Fixed **`264px`** desktop rail / **`280px` (`max-width: 85vw`)** mobile off-canvas drawer; displays active **Role Badge + Assigned Jurisdiction/Department Scope**; renders **strictly role-permitted routes** (UI hiding backed by server RBAC enforcement).
   * **Top Operational Bar (`AdminHeader`):**
     * Hamburger drawer toggle on mobile/tablet (`<Menu />`), Global Search / **`Ctrl+K` / `Cmd+K` shortcut pill**, **Live Backend Sync Pill** (`Synced` / `Syncing...` / `Slow` / `Offline` updated dynamically by API latency & offline probes), **Operational Alert Bell** with unread count badge & popover (new escalations, HITL review items, reassignments, clarification replies), and Staff Profile/Logout menu.
   * **Global Command Palette (`AdminCommandMenu`):**
     * Invoked anywhere inside Staff/Admin workspaces via **`Ctrl+K`** (Windows/Linux) or **`Cmd+K`** (macOS), or header search trigger.
     * Renders via `createPortal` with instant search filter across **role-permitted queues, Grievance ID direct-jump, Escalation Inbox, Duplicate/Incident Clusters, Reports/Exports, and (for Admins) Account/RBAC/Audit sections**.
     * **Zero Out-of-Scope Leak:** Items filtered strictly by active permissions (e.g., Officers never see System Admin RBAC commands).
     * Full keyboard control: `ArrowUp` / `ArrowDown` moves active selection (showing active `<ArrowRight size={16} />`), `Enter` navigates, `Escape` closes and restores prior focus.
   * **Staff KPI & Adaptive Table->Card Layout (`admin.css`):**
     * Multi-column KPI grid (`.admin-kpi-grid`): **`2` columns (mobile) -> `3` columns (tablet) -> `4` columns (desktop)** with uniform **`min-height: 136px`** tiles and `.tabular-nums` metrics.
     * **Responsive Queue Reflow (`max-width: 768px`):** Wide grievance tables (`.admin-product-table-desktop` equivalent) automatically switch to structured vertical mobile triage cards (`.admin-product-cards-mobile` equivalent) at `<= 768px` while keeping horizontal pill-tabs scrollable (`.admin-tabs-scroll`) without whole-page overflow (`v7.9 §5`).

---

### 6.9 Modals (`createPortal`), Toasts, Swipe Gestures, Scroll Utilities & Print Stylesheets (Native UX Standard)

1. **Accessible Modal & Confirmation Dialog Standard (`ConfirmationModal.tsx`, `Modal.tsx`):**
   * **DOM Portal & Isolation:** Always mount into `document.body` via `ReactDOM.createPortal` (`z-index: 1300`) so parent `overflow: hidden` or CSS transforms never clip dialogs.
   * **Body Scroll Lock & Keyboard Dismiss:** Lock `document.body.style.overflow = 'hidden'` when open; bind `Escape` to close (unless inside blocking critical processing); click-outside backdrop closes non-destructive dialogs.
   * **Internal Flex Scroll Architecture:** Pinned Header (Title + `<X />` close `IconButton`) + **scrollable body (`min-height: 0; overflow-y: auto`)** + pinned Footer (Cancel + `ActionButton`). Guarantees buttons stay reachable on small `320px` viewports and when mobile virtual keyboards open (`v7.9 §4`).
   * **Mobile Bottom Sheet (`max-width: 640px`):** Modals adapt smoothly into bottom-aligned full-width sheets with `env(safe-area-inset-bottom)` padding on small mobile screens (`v7.9 §3`).
   * **CRITICAL FOCUS-RESTORATION BUG PREVENTION:** The `useEffect` hook that captures `document.activeElement` and focuses the dialog's first interactive element **MUST depend ONLY on `[isOpen]`** — NEVER include unstable `onClose` callbacks in its dependency array, preventing React re-renders (e.g., typing inside clarification reason or rejection recommendation notes) from stealing keystroke focus! Restore focus to `previousActiveElement` cleanly upon close.
2. **Transient Feedback Toasts (`BrandToast.tsx`):**
   * Bottom-right fixed stack (respecting `--sab` and `--sar` safe-area insets), capped visible stack (avoiding screen clutter).
   * **Durations:** **`4000ms`** auto-dismiss for `info` / `success` / `warning`; **`6000ms`** extended hold for `error`; pause timer on hover/focus; optional single pill CTA (`"Undo"` or `"View"`); accessible `role="status"` (`aria-live="polite"`) for info/success and `role="alert"` (`aria-live="assertive"`) for errors.
3. **Reading Progress Bar & Back-to-Top (`ScrollProgressBar.tsx`, `BackToTop.tsx`):**
   * **`ScrollProgressBar`:** Fixed `3px` top reading indicator (`role="progressbar"`, `aria-valuenow` `0..100`) active on long documents (Grievance Detail Timeline, Privacy Policy, AI Transparency Notice) **only** when scrollable height exceeds `150px`.
   * **`BackToTop`:** Fixed **`44x44px`** circular button featuring **`<ArrowUp size={20} />`** fading in above **`scrollY > 350px`**, positioned at `bottom: calc(clamp(84px, 15vw, 92px) + env(safe-area-inset-bottom, 0px))` cleanly clearing bottom sticky mobile bars/insets. Uses `behavior: 'auto'` if `prefers-reduced-motion: reduce`, else `behavior: 'smooth'`.
4. **Touch Evidence Carousel & Swipe Gesture Discrimination (`SwipeCarousel.tsx`, `useSwipeGesture.ts`):**
   * Used on Grievance Detail / Officer Review evidence viewers (`<= 10` photos / `<= 3` videos per `v6.5`):
   * **Vertical Scroll Preservation (`useSwipeGesture`):** Tracks `(startX, startY)` on `touchstart`/`pointerdown`; after an **`8px` movement threshold**, commits exclusively to horizontal swipe if `|deltaX| >= |deltaY|`, otherwise yields immediately to native vertical page scroll.
   * **Drag & Flick Mechanics:** Tactile drag feedback clamped to **`±60px`**; advances slide on **`|deltaX| >= 35px`** (within `800ms`) OR fast flick **`duration < 300ms` & `|deltaX| > 20px`**.
   * **Controls:** **`42x42px`** circular `<ChevronLeft size={20} />` / `<ChevronRight size={20} />` buttons, bottom pill dots expanding smoothly **`8px -> 22px`** on active slide, auto-pause on hover/focus/reduced-motion, and `ArrowLeft`/`ArrowRight` keyboard navigation.
5. **Print Stylesheet (`@media print` in `customer.css` & `admin.css`):**
   * Essential for Citizen Confirmation Receipts (`Base §15.4`, `v8.1 §9`) and authorised Staff Case/Report printouts:
   * `@media print` hides `.no-print`, sticky headers, announcement bars, sidebars, drawers, toast stacks, scroll progress bars, back-to-top buttons, and interactive action footers; resets backgrounds cleanly to print-safe black-on-white; avoids mid-card page breaks (`break-inside: avoid`) across timeline steps and grievance metadata blocks.

---

### 6.10 App Loader, Route Transitions, Zero-CLS Skeletons, `OptimizedImage` & 9-State Resilience UX (Native UX Standard)

1. **Startup Splash & Recovery Loader (`BrandedAppLoader.tsx`):**
   * Enforces smooth minimum display hold (`450ms` quick / `1200ms` initial bootstrap where configured) to eliminate harsh flash-of-unauthenticated-shell flicker.
   * At **`4000ms`** (`slowThresholdMs`), surfaces a subtle **"Network is slower than usual..."** advisory message without aborting bootstrap.
   * At **`10000ms`** (`timeoutMs`), transitions into an interactive recovery panel with a **`Retry`** CTA; if `navigator.onLine === false`, immediately displays an offline recovery screen.
2. **Route Transitions & Fail-Safe Guard (`PageTransition.tsx`, `TransitionContext.tsx`):**
   * Uses lightweight CSS `@view-transition { navigation: auto; }` (`180ms`) or subtle non-blocking transition choreography with **`popstate` (Browser Back/Forward) immediate state reset** and a **`7000ms` watchdog fail-safe** so navigation can never strand a user behind an overlay.
   * **Strict Reduced-Motion Bypass:** Disabled instantaneously when `@media (prefers-reduced-motion: reduce)` matches (`v7.9 §6`).
3. **Zero-CLS Skeletons & Progressive Evidence Images (`SkeletonLoader.tsx`, `OptimizedImage.tsx`):**
   * **7 Shimmer Variants (`SkeletonLoader`):** Pre-sized structural placeholders matching final layout dimensions cleanly (`kpiCard`, `tableRow`, `orderRow` -> Grievance Card Row, `banner`, `categoryCircle`, `text`, `rect`) to guarantee near-zero Cumulative Layout Shift (CLS).
   * **`OptimizedImage`:** Renders aspect-ratio-locked wrapper + underlying `.jm-skeleton` shimmer -> smooth opacity cross-fade (`250ms cubic-bezier(0.16, 1, 0.3, 1)`) on `onLoad` -> automatic safe fallback icon/placeholder on `onError` (e.g., blocked/corrupted evidence thumbnail).
4. **Complete 9-State Defensive UX System (`customer/components/state/*`):**
   Every feature slice MUST explicitly implement all 9 UI states (never blank screens or unhandled console promises):
   1. **`EmptyState`** — Clean visual icon + plain-language explanation + single primary CTA (e.g., `"File a Grievance"` `<ArrowRight />` on empty Citizen Dashboard; `"Queue Clear"` on Officer Dashboard).
   2. **`NoResultsState`** — Distinct from `EmptyState` when search/filters return 0 rows; preserves entered search/filters and offers a 1-click **`"Clear All Filters"`** button.
   3. **`ErrorState`** — Friendly localized apology (`en`/`hi`/`mr`), non-technical summary, displayed **`correlation_id`** (when available for support/Developer Admin tracing), and **`Retry`** action button — **zero raw stack traces or SQL/API secrets**.
   4. **`FieldError`** — Inline micro icon + text message linked via `aria-describedby` and `aria-invalid="true"` directly below the offending input.
   5. **`FormErrorSummary`** — Top-of-form `role="alert"` card summarizing all invalid fields **as clickable focus-jump buttons** (`element.scrollIntoView({ behavior: 'smooth', block: 'center' }); element.focus()`), critical on long multi-step Citizen Intake & Officer Review forms.
   6. **`OfflineBanner`** — Persistent non-blocking top banner rendered whenever offline (`"You are offline — logged-in form changes are safely stored in IndexedDB and will not be lost"`), integrating verified reachability checks (`checkNetworkReachability` beyond fragile `navigator.onLine`), **`"↻ Reconnect"` manual retry**, and brief `"Back Online"` confirmation before dismissal (`Base §6.4`).
   7. **`SlowNetworkNotice`** — Non-blocking advisory bar during long-running Whisper transcription, LangGraph pre-submission analysis, malware upload scans, or async PDF/Excel report generation (**clarifying "Still processing — do not refresh or re-submit"** to prevent user panic).
   8. **`PermissionDeniedState`** — Clean `403` jurisdictional/RBAC notice (`"Your account role or jurisdiction does not permit viewing or acting on this record"`) with safe return link (`<ArrowLeft />`) — **never drops session (`401` vs `403` distinction)**.
   9. **`SessionExpiredDialog`** — High-priority `role="alertdialog"` modal on `401`, preserving non-sensitive local IndexedDB grievance draft state where safe, informing the user cleanly, and offering **"Sign In Again"** with validated `?redirect=` return path.

---

### 6.11 Multimodal AI, Guided Intake & Staff Analytics Frontend UX (Reusable Multimodal Components)
*(Adopted strictly for JanMitra Civic Grievance Intake, Citizen AI Review, Officer Clarification, and Staff Analytics — **zero** pharmacy/ABHA/medicine/Razorpay logic.)*

1. **Multilingual Voice Grievance Recorder (`VoiceRecorder.tsx` pattern):**
   * Supports **Marathi (`mr-IN`), Hindi (`hi-IN`), and English (`en-IN`)** synchronized with active intake language.
   * **Controls & Affordances:** Clear circular mic trigger with pulsing recording ring + live animated audio bar + elapsed timer (`tabular-nums`), **keyboard-accessible toggle (`Space` / `Enter`)** when focused, pause/stop control, and size/duration guardrails.
   * **Hybrid Live Preview + Authoritative Whisper Flow:** Shows live browser speech interim caption purely as visual reassurance (`"Listening..."`), uploads validated audio blob to backend **Whisper STT**, then populates an **editable Citizen Transcript Review Box** (`Base §6.1`) with original audio player preserved beside it.
   * **Mandatory Fallback (`v8.8 §37`):** If microphone permission is denied or browser speech capture is unsupported, switches gracefully to manual text typing without blocking submission.
2. **Evidence Drag-and-Drop Uploader & Malware/AI State Viewer (`VisionUploader.tsx` + `v6.5`–`v6.6` + `v8.9 §30C`):**
   * Interactive dropzone highlighting cleanly on `dragOver`/`dragEnter` + standard file picker button (mobile camera/gallery friendly).
   * Enforces live pre-upload count/format validation (**max `10` images `JPG/JPEG/PNG`, max `3` videos `MP4`, max `3` PDFs**) with clear inline `FieldError` explanations before upload starts.
   * Renders per-file card showing thumbnail (`OptimizedImage`) or file-type badge, upload progress bar, cryptographic/scan status pill (**`Uploading` -> `Scanning for Malware` -> `Verified Clean` | `Rejected / Quarantined — Reason`**), and delete/replace button prior to submission.
   * On Officer Review Dashboard, embeds an expandable **AI Evidence Advisory Panel** clearly marked **`"AI Observation (Advisory Only)"`**.
3. **Multilingual Interface Selector (`LanguageSelector.tsx`):**
   * Accessible segmented pill / dropdown in header & intake header switching cleanly between **`English` (`en`)**, **`हिन्दी` (`hi`)**, and **`मराठी` (`mr`)**.
   * Updates labels, validation messages, declarations, and API `Accept-Language` header immediately without wiping unsaved citizen form fields or altering original submitted complaint text.
4. **Guided Pre-Submission AI Review & Follow-Up Stepper (`SymptomFlow` pattern reframed + `v6.8`):**
   * Visual horizontal/compact stepper tracking: **`1. Issue & Voice/Text` -> `2. Location & Evidence` -> `3. AI Review & Clarifications` -> `4. Declaration & Submit` -> `5. Official Receipt`**.
   * **AI Review Step (`v6.8`, p. 46):**
     * Clearly labels **`"AI Suggested Summary"`** (editable textarea retaining diff/version history on backend) and **`"AI Recommended Category"`** (`category_id` from official Category Master alongside Citizen-selected Category if different per `v6.4`).
     * Dynamically renders **AI Follow-Up Question Cards** with optional **quick-answer suggestion chips** for genuinely missing/ambiguous grievance details (e.g., landmark proximity, duration of outage, affected ward details).
     * **Hard PRD Rule (`v6.0`, p. 38):** **NEVER** display duplicate grievance matching dialogs or ask the citizen *"Is your complaint a duplicate?"* on this screen; duplicate detection routes strictly to Officers post-submission.
     * Pre-submission screen must **NEVER** display a mock Grievance ID or simulate an SLA start timer before final declaration (`Base §6.5` / `v6.8 §4`).
5. **Structured Clarification & AI Review Thread (`ChatInterface` pattern — Strictly Scoped):**
   * Reusable message-bubble layout with **`aria-live="polite"`** new-message announcements, clear speaker identity badges (**`Citizen`**, **`Assigned Department Officer`**, **`AI Assistant (Draft Review Only)`**), typing/processing dot indicator, and strict timestamp alignment (`.tabular-nums`).
   * Used **strictly** for (a) Pre-submission AI guided intake Q&A and (b) Officer-initiated Clarification Question + Citizen 1:1 Response (`v5.1`/`v6.1`) via authenticated account or single-grievance scoped email link. **Must NEVER expose an unrestricted free-form citizen-to-officer live chat box (`v5.1`).**
6. **Staff & Admin Interactive Analytics Charts (`AnalyticsCharts.tsx`):**
   * Responsive container charts (`Recharts` / accessible SVG charts) powering **`District / Municipal Admin`**, **`State Admin`**, and **`Developer Main Admin`** dashboards (status distribution bars, SLA breach/trend lines, backlog aging, RAG/LLM latency histograms).
   * **Mandatory Dual Safeguards:** (1) Every chart pairing AI delay predictions with official SLA stats displays an explicit **Measured Official Fact vs AI Advisory Forecast** legend/badge (`Base §13.2`, `§17.8`); (2) Every visual chart includes an accessible **tabular toggle or `sr-only` data summary** (`v8.8 §37`) so screen-reader and keyboard-only staff can inspect identical figures.

---

### 6.12 Responsive Web Requirements (`v7.9` Mobile `320px+` & `v8.0` Tablet + Safe-Area Tokens)
* **Mobile Web (`v7.9 §§1–10`, pp. 58–59; `layout.tsx`, `globals.css`, `portal.css`):** Responsive web starting at **`320px` CSS width** through phones, tablets, and desktops in portrait & landscape (`viewportFit: 'cover'`, `maximumScale: 5`, `min-height: 100dvh`, `overflow-x: hidden`).
  * **Safe-Area Insets (`portal.css`):** Use `--sat: env(safe-area-inset-top, 0px)`, `--sar: env(safe-area-inset-right, 0px)`, `--sab: env(safe-area-inset-bottom, 0px)`, `--sal: env(safe-area-inset-left, 0px)` on `AnnouncementBar`, `Header`, mobile off-canvas drawers, `BackToTop`, `BrandToast`, bottom-sheet modals (`<= 640px`), and sticky submit bars without inflating padding on non-notch screens.
  * **Viewport & Virtual Keyboard (`v7.9 §4`):** Handle mobile browser address-bar expand/collapse cleanly (`100dvh`); keep focused fields (`>= 16px` input font size to stop iOS zoom) and modal submit actions scrollable (`min-height: 0`) above on-screen keyboards; touch-friendly `>= 44px` citizen targets; zero hover-only interactions; zero whole-page horizontal overflow (tables switch to card layout at `<= 768px` or use explicit component-level horizontal scroll).
  * **Cross-Device QA:** Test across **Android Chrome**, **iOS Safari**, and supported desktop browsers in portrait & landscape.
* **Tablet & Large-Screen Web (`v8.0 §§1–8`, p. 60):** Adapt layouts cleanly between `768px` and `1280px` (neither stretched phone nor cramped desktop): adaptive compact/expanded sidebar, 2–3 column KPI grids, comfortable table->card threshold, and seamless touch + keyboard + trackpad/mouse support.

---

### 6.13 Accessibility Requirements (`v8.8 §37`, p. 88; `v8.9 Frontend §3.3`, p. 113)
* **Target Standard:** **WCAG 2.2 Level AA** (subject to government authority approval):
  * Full keyboard-only operation (`Tab`, `Shift+Tab`, `Enter`, `Escape`, Arrow navigation in menus/commands/carousels) + `.jm-skip-to-content` link.
  * Proper landmark regions (`<header>`, `<nav>`, `<main>`, `<footer>`), heading hierarchy (`H1`->`H3`), `aria-label` on all `IconButton` controls, `role="alert"` on urgent errors & session dialogs, `role="progressbar"` on reading/upload progress.
  * Visible `:focus-visible` focus rings on every interactive control; 200%+ zoom & reflow without clipped text; captions/editable transcripts for voice; tabular alternatives for analytics charts; plain language legally verified across **Marathi, Hindi, and English**; and **never rely on colour alone** to convey status, priority, validation errors, or SLA alerts (always pair icons/text/badges).
  * Test with low-digital-literacy, low-bandwidth, older-device, and assistive-technology users.

---

### 6.14 Micro-Level Interaction, Elevation, Motion, Form Behaviour, Error Copy, Keyboard & Edge-Case Specs
*(Every subtle UI/UX engineering detail locked so developers never guess spacing, timings, focus rules, microcopy, or edge-case recovery.)*

1. **Global CSS Reset, Scrollbar, Tap & Selection Rules (`globals.css` / `portal.css`):**
   * `*, *::before, *::after { box-sizing: border-box; }` · `html, body { min-height: 100vh; min-height: 100dvh; overflow-x: hidden; background: var(--jm-bg-cream); color: var(--jm-text-primary); }`
   * Custom scrollbar: **`6px`** rounded pill (`track: #FCF8F3`, `thumb: #C9B199`, hover `#6E1F2E`).
   * Focus ring: **`:focus-visible { outline: 2px solid #6E1F2E; outline-offset: 2px; }`** (never `outline: none` without replacement).
   * Mobile tap hygiene: `touch-action: manipulation` on buttons/links (eliminates `300ms` tap delay); `-webkit-tap-highlight-color: transparent`; `user-select: none` on nav chrome/badges (keep **selectable** on Grievance IDs, titles, descriptions, timestamps, and error reference IDs!).
2. **Solid Elevation Scale (Strictly NO Glassmorphism / NO `backdrop-filter: blur`):**
   * `--jm-shadow-none`: `none` (flat inputs, ginger-cream strips)
   * `--jm-shadow-xs`: `0 1px 2px rgba(74, 18, 28, 0.05)` (subtle badges, active filter pills)
   * `--jm-shadow-sm`: `0 2px 10px rgba(74, 18, 28, 0.06)` (standard white cards, KPI tiles)
   * `--jm-shadow-md`: `0 6px 20px rgba(74, 18, 28, 0.09)` (scrolled sticky header, dropdown menus, toast stack)
   * `--jm-shadow-lg`: `0 14px 36px rgba(74, 18, 28, 0.14)` (`createPortal` modals, mobile bottom sheets, `Ctrl+K` Command Palette)
3. **Exact Transition & Timing Constants:**
   * Button hover / arrow `translateX(3px)` / color shift: **`150ms cubic-bezier(0.16, 1, 0.3, 1)`**
   * Dropdown / accordion / `OptimizedImage` fade-in: **`220ms`–`250ms cubic-bezier(0.16, 1, 0.3, 1)`**
   * Off-canvas drawer / mobile bottom sheet slide: **`300ms`–`350ms cubic-bezier(0.22, 1, 0.36, 1)`**
   * Native View Transition (`@view-transition { navigation: auto; }`): **`180ms`**
   * Shimmer skeleton sweep (`#F4E9DC` -> `#FAF4EC` -> `#F4E9DC`): **`1.4s ease-in-out infinite`**
   * `ActionButton` post-commit checkmark hold: **`1200ms`** · Copy-ID `"Copied!"` confirmation hold: **`1500ms`**
   * Toast hold: **`4000ms`** (`info`/`success`/`warning`), **`6000ms`** (`error`) — pauses on hover/focus
   * Search typeahead debounce: **`180ms`** (+ `AbortController`)
   * Splash/transition guards: **`450ms`/`1200ms`** min hold, **`4000ms`** slow banner, **`7000ms`** route transition fail-safe, **`10000ms`** splash timeout recovery
   * All animations & arrow shifts bypassed instantly under `@media (prefers-reduced-motion: reduce)`.
4. **Form Field & Button Spacing Micro-Behaviours (Web + Mobile):**
   * `autocomplete` tokens mandatory: `name`, `email`, `tel`, `current-password`, `new-password`, `one-time-code`.
   * `inputMode`: `email`, `tel`, `numeric` (6-digit OTP & numeric helpers).
   * `autoCapitalize="none" autoCorrect="off" spellCheck={false}` on email, password, OTP, and Grievance ID fields.
   * Trim leading/trailing whitespace on submit for emails, names, titles, and Grievance IDs (**never trim passwords!**). Auto-uppercase & strip accidental spaces on Grievance ID lookup paste.
   * Live character counter (`tabular-nums`) on Issue Title & Detailed Description, showing subtle warning styling at `90%` of configured max length.
   * **One-Click Copy Grievance ID** button on Receipt & Detail headers (`Copy` -> `Check` + `"Copied!"` for `1500ms`).
   * Button internal spacing: gap `8px` (`sm: 6px`); citizen padding `sm` `0 14px` (`36px` H) · `md` `0 20px` (`44px` H) · `lg` `0 28px` (`50px` H, `9999px` pill); staff table `sm` `0 10px` (`32px` H) · `md` `0 16px` (`40px` H) · `lg` `0 24px` (`48px` H).
   * Leading input icon `18px` (`left: 14px`, input `padding-left: 42px`); trailing `Eye`/`EyeOff` hit area `36×36px` (`type="button"`, never submits form, preserves cursor selection).
   * Disabled buttons: `opacity: 0.55; cursor: not-allowed; pointer-events: none` (zero hover nudge).
5. **Standardised User-Facing Microcopy & Error Dictionary (Zero Raw Stack Traces):**

| HTTP / UI Code | Standardised Message (`en` baseline — translate to `hi`/`mr`) | Recovery CTA |
| :--- | :--- | :--- |
| `400 VALIDATION_ERROR` | *"Please review the highlighted fields and try again."* | Jump links (`FormErrorSummary`) |
| `401 UNAUTHORIZED` | *"Your session has expired. Please sign in again to continue."* | `Sign In Again` (preserves safe draft) |
| `403 FORBIDDEN` | *"You do not have permission to access this record or action."* | `Go Back` (**never logs out**) |
| `404 NOT_FOUND` | *"We could not find a matching record for this ID."* | `Clear / Retry` |
| `409 CONFLICT` | *"This record was updated by another user. Please reload to view the latest state."* | `Reload Latest` (keeps unsaved note) |
| `413 FILE_TOO_LARGE` | *"This file exceeds the allowed size limit."* | `Remove / Choose Smaller` |
| `415 UNSUPPORTED_MEDIA` | *"Unsupported file format. Upload JPG, PNG, MP4, or PDF only."* | `Remove` |
| `422 POLICY_CONFLICT` | *"This action conflicts with official category or workflow policy."* | Show rule reason |
| `429 RATE_LIMIT` | *"Too many attempts. Please wait a moment and try again."* | Countdown / retry |
| `500 / 503 SERVICE_ERROR` | *"Something went wrong on our side. Your draft is safe — please retry."* (+ `Ref: <correlation_id>`) | `Retry` |
| `OFFLINE` | *"No internet connection. Check your connection and tap Reconnect."* | `Reconnect` probe |
| `LOCKOUT` | *"Too many failed attempts. Sign-in is temporarily locked for `<mm:ss>`."* | Disabled w/ live timer |
| `EMPTY_MY_GRIEVANCES` | *"No grievances submitted yet."* | `File Your First Grievance →` |
| `EMPTY_STAFF_QUEUE` | *"You are all caught up — no grievances match this queue."* | `View All` |
| `NO_SEARCH_RESULTS` | *"No matching records found for your filters."* | `Clear All Filters` |
| `ADMIN_LOGIN_NOTE` | *"Authorised accounts only. Contact your State Admin or Developer Main Admin for access."* | — |

6. **Keyboard Shortcut Matrix (Web):**
   * `Ctrl+K` / `Cmd+K`: Toggle Staff/Admin Command Palette (`AdminCommandMenu`).
   * `Escape`: Close top-most modal / palette / dropdown / drawer & restore trigger focus.
   * `ArrowUp` / `ArrowDown`: Move active row in search suggestions, dropdowns, and command palette.
   * `ArrowLeft` / `ArrowRight`: Move evidence carousel slide & tab focus.
   * `Enter`: Submit focused form or activate selected command/search item.
   * `Space` / `Enter` on focused Voice Recorder button: Toggle recording.
   * `Tab` / `Shift+Tab`: Focus trap inside open `createPortal` modals & mobile drawers.
7. **Tables, Pagination, Filter State & Subtle Edge-Case Guards:**
   * Server-side pagination strictly (`page`, allowlisted `page_size`, `"Showing 1–20 of 142"` in `.tabular-nums`).
   * Sync non-sensitive queue filters/page/sort in URL query params (refresh/Back safe — **never put PII, mobile numbers, or tokens in URLs**).
   * Sticky table header (`#F4E9DC` Ginger Cream solid background + `1px solid #E5D4C1` border) on `> 768px`; clean stacked triage cards on `<= 768px`. Sort icons (`ArrowUp` / `ArrowDown` / `ArrowUpDown` `14px`) with `aria-sort`.
   * **Dirty-form close guard:** `beforeunload` warning only when form is dirty and unsubmitted.
   * **Cross-tab logout broadcast:** `BroadcastChannel('jm-auth-logout')` clears sensitive in-memory state across all open browser tabs when user signs out in one tab (carries zero secrets!).
   * **Devanagari wrapping & overflow:** `overflow-wrap: anywhere` on long unbroken Grievance IDs/URLs; `line-height >= 1.45` on Marathi/Hindi pills/buttons so matras never clip; expandable tooltip/drawer for truncated long titles.

---

## PRIORITY 7 — Security, Privacy, Governance, Compliance & Audit

### 7.1 Audit & Security Event Coverage, Record Structure & Protection (`Base §19.1–19.2`, p. 20; `v8.7 §11`, pp. 74–75; `v8.9 §19.1`, p. 102)
* **5 Audited Event Domains (`Base §19.1`, p. 20) & 4 Technical Event Classes (`v8.9 §19.1`, p. 102):**
  1. **Citizen:** Submission, edits, evidence uploads, confirmations/disputes *(per active workflow)*, withdrawals, profile/security changes, declarations (`v6.7`), account deletion (`v5.7`).
  2. **Officer / Staff:** Assignment acceptance/rejection *(where applicable)*, status updates, internal notes & access to them (`v7.6`), public explanations, clarification requests/responses, assistance requests, evidence upload, rejection recommendations, completion verification, resolution actions, sensitive-data views (`v7.7`).
  3. **Administrator:** Account creation/blocking/deletion, role/permission changes, reassignment, interdepartmental transfers, policy/SLA/workflow configuration changes, administrative overrides, deployments/migrations (`v8.7 §11`).
  4. **AI Agents:** `agent_name`/`version`, `model/provider version`, `prompt/config version`, `correlation_id`, start/end/duration, retry count, analysis, recommendations, `confidence`/`risk`, references, tool calls & result classifications, execution results, and human accept/modify/reject decision (`v8.7 §11`, p. 74; `v8.9 §19`, p. 110).
  5. **Security:** Logins, failed attempts, OTP events, session creation/revocation, password resets, suspicious activity, rate-limit/abuse blocks, technical incidents.
* **Record Content:** Stable `event_id`, actor/service identity, role/service name, action, affected record/Grievance ID, old/new values, backend timestamp, `correlation_id`/`request_id`, reason, and outcome. Must distinguish AI recommendation vs human decision vs backend-confirmed action.
* **Audit Integrity:** Immutable/tamper-resistant logs (prevent unauthorised modification or deletion); search/view/export restricted to authorised admins and itself audited; never log passwords, OTPs, tokens, or secrets.

### 7.2 Security Engineering Controls & Release Gates `SEC-01` to `SEC-16` (`Base Appendix B`, pp. 26–27; `v7.7`, pp. 55–56; `v8.8 §30`, pp. 84–85; `v8.9 §§30A–30G`, pp. 106–108)

#### Core Security Invariants (`Base Appendix B`, pp. 26–27)
1. Never trust the frontend for authorisation, policy, or workflow state.
2. Never expose internal notes or officer identity through citizen tracking or PDF exports.
3. Never use a Grievance ID as proof of identity.
4. Never allow unauthenticated ID-only evidence uploads after submission. *(During submission, both Logged-In Citizens and **Guests** CAN upload media evidence — `10` images, `3` videos, `3` PDFs — with **NO login blockage** per `APR-047`; server-side MIME/signature validation & malware scan/quarantine remain mandatory.)*
5. Never allow a guest to edit or withdraw a submitted grievance.
6. Never let AI uncertainty alone block a submission when duplicate status is unclear.
7. Never let AI silently extend SLA, alter official policy, or resolve a grievance.
8. Never show success until the backend confirms the operation.
9. Never include evidence files in citizen-facing grievance PDFs.
10. Never treat historical/mock grievance data as official policy or verified government records.

#### Engineering Controls (`v8.9 §§30A–30D`, pp. 106–107)
* **SQL Injection (`§30A`):** Parameterised queries/prepared statements only; safe ORM APIs; allowlist dynamic sort fields/columns; least-privilege runtime DB accounts separate from migration credentials; encrypted DB connections.
* **XSS (`§30A`):** Context-aware output encoding for citizen text, notes, filenames, AI summaries, RAG content; never render untrusted output as raw HTML; allowlist sanitizer if rich text approved; restrictive CSP, `frame-ancestors`, `X-Content-Type-Options: nosniff`, safe `Referrer-Policy`; validate AI-generated URLs/schemes.
* **CSRF & Browser Sessions (`§30A`):** `Secure`, `HttpOnly`, `SameSite` cookies, anti-CSRF tokens, `Origin`/`Referer` validation; `GET` never mutates state; zero tokens in `localStorage`/`sessionStorage`.
* **BOLA/IDOR & Row-Level Security (`§30A`):** Verify actor/role/jurisdiction/ownership/sensitivity/state on every ID (`grievance`, `user`, `attachment`, `incident`, `assignment`, `export`, `audit`, `config`); enable **Database RLS** (explicit `SELECT`/`INSERT`/`UPDATE`/`DELETE` default-deny policies) as defence-in-depth; never expose service-role keys to browsers.
* **Admin MFA, Passwords, JWT & API Secrets (`§30B`):** Mandatory email-OTP MFA for all 3 non-Citizen login roles (`District / Municipal Admin`, `State Admin`, `Developer Main Admin`); Argon2id + random salt + optional secret pepper; high-entropy JWT signing keys in managed secret manager; short-lived access tokens + refresh rotation + reuse detection; all LLM/Whisper/embedding/email/maps/storage/CAPTCHA/webhook/DB/Langfuse secrets strictly server-side.
* **Rate Limiting (`§30B`):** Distributed edge/gateway + app rate limits on login, OTP, password reset, guest tracking, submissions, search, exports, uploads, AI analysis, reports, webhooks; progressive cooldowns & risk-based CAPTCHA.
* **Uploads, Webhooks & SSRF (`§30C`):** Strict file validation + quarantine + fail-closed malware scanning + sanitised previews + short-lived signed links; constant-time HMAC/asymmetric webhook signature checks on exact raw body + timestamp/event-ID replay protection; **SSRF protection** (block loopback, private, link-local, multicast, reserved, and cloud metadata IPs; DNS re-check after redirects; HTTPS allowlists; AI agents blocked from arbitrary URL fetches).
* **CORS, Source Maps, Logs & SBOM (`§30D`):** Exact CORS origins/methods/headers (no wildcard + credentials); no public production source maps (private upload to error monitoring only); remove all vendor/default/demo credentials; maintain dependency inventory/SBOM, scan lockfiles/containers/secrets, patch exploitable critical/high issues before release.

#### Mandatory Security Release Gates (`v8.9 §30E`, pp. 107–108)
| Gate ID | Domain | Mandatory Pass Condition |
| :--- | :--- | :--- |
| **`SEC-01`** | SQL Injection | Input cannot alter query structure or access unauthorised records. |
| **`SEC-02`** | XSS | Untrusted text/model output renders inert; CSP/encoding verified. |
| **`SEC-03`** | CSRF | Cross-origin state-changing requests rejected for cookie session design. |
| **`SEC-04`** | BOLA/IDOR | Changing any object ID does not bypass permissions. |
| **`SEC-05`** | RLS/RBAC | Direct API/database attempts outside scope denied and audited. |
| **`SEC-06`** | Admin MFA | All privileged roles require MFA; recovery controlled & logged. |
| **`SEC-07`** | Citizen Login | Approved citizen login methods unchanged; no routine MFA added. |
| **`SEC-08`** | Secrets/JWT | Invalid/expired tokens fail; secrets absent from repo, bundles, source maps & logs. |
| **`SEC-09`** | Rate Limiting | Abuse throttled across auth, tracking, uploads & expensive endpoints. |
| **`SEC-10`** | Uploads | Spoofed, malicious, malformed & oversized files rejected/quarantined. |
| **`SEC-11`** | Webhooks | Invalid signatures, stale timestamps & replayed events rejected. |
| **`SEC-12`** | SSRF | Internal/private/metadata destinations & unsafe redirects blocked. |
| **`SEC-13`** | CORS | Unapproved origins/methods denied; no wildcard with credentials. |
| **`SEC-14`** | Logs | Secrets & unnecessary PII absent from app, AI & error logs. |
| **`SEC-15`** | Dependencies | Known exploitable vulnerabilities fixed or formally mitigated. |
| **`SEC-16`** | Production | No public source maps, debug endpoints, or default credentials. |

*No unresolved critical/high exploitable issue may enter production without formal risk acceptance by the authorised security owner and accountable authority (`v8.9 §30E`, p. 108).*

### 7.3 Privacy, DPDP Compliance, Data Classification, Citizen Rights, Consent & Public Notices (`v8.8 §§25–28`, pp. 78–83)
* **Indian Legal Context (`v8.8`, pp. 78, 91):** Drafted for India deployment under **Digital Personal Data Protection Act, 2023 (DPDP Act)**, **DPDP Rules, 2025 (G.S.R. 846(E), notified 13 Nov 2025; staged commencement)**, **IT Act / CERT-In Directions (28 Apr 2022, 6-hour cyber-incident reporting)**, government record-retention rules, RTI/public-record laws, and state/municipal rules. Legal counsel & deploying public authority must formally approve before launch (`v8.8`, pp. 78, 91).
* **Privacy-by-Design (`v8.8 §25.1`, p. 79):** Define Data Fiduciary, Data Processor, records custodian, and grievance authority per deployment; collect minimum data (do **not** collect Aadhaar, financial account data, biometrics, caste, religion, political opinion, or health details unless specifically lawful, necessary, and approved); separate logical access domains; maintain data inventory, processing-purpose register, data-flow diagram, vendor register, access matrix, retention schedule, and privacy risk assessment.
* **5-Tier Data Classification (`v8.8 §25.3`, p. 80):**
  1. `Public` (published dept directory, public status labels, public policy text)
  2. `Internal` (operational dashboards, non-public workflow config, staff guidance)
  3. `Confidential personal data` (citizen name, email, mobile, grievance details, exact location, uploaded evidence)
  4. `Restricted / high impact` (sensitive complaints, child-related data, health/violence allegations, identity docs, security credentials)
  5. `Security secrets` (passwords, OTPs, tokens, API keys, encryption keys)
* **Citizen Privacy Rights Workflow (`v8.8 §25.4`, p. 80):** Verified channel for access, correction/completion/update (profile vs 30-min submitted grievance rule), erasure where legally applicable (explaining official-record/audit/legal-hold limits), and consent withdrawal; track request ID, requester, identity-check method, owner, decision, reason, response date, appeal.
* **Prohibited Secondary Use (`v8.8 §25.5`, p. 79–80):** Do **not** use grievance content, evidence, or contact data for advertising, unrelated profiling, product marketing, ranking citizens, inferring political preference, unrelated risk scoring, selling data, or training/fine-tuning AI models by default.
* **Consent vs Mandatory Declaration (`v8.8 §26`, pp. 80–81):** Consent (where legal basis) must be free, specific, informed, unconditional, unambiguous, unbundled, and easily withdrawable; do not make optional analytics/GPS/feedback a condition of submission; request microphone/camera/GPS/file OS permissions strictly on demand; preserve mandatory pre-submission grievance declaration separately from Privacy Notice.
* **Public Privacy Policy (15 Mandatory Sections, `v8.8 §27`, pp. 81–82):** Must cover Who we are, Scope, Data collected, Purposes & lawful basis, AI processing, Human decision-making, Data sharing, International transfers/hosting, Security safeguards, Retention, Rights & requests, Cookies/analytics, Children & vulnerable persons (explain age/guardian handling only once authority approves), Policy changes, Contact & escalation — **zero unresolved placeholders (`[email]`, `[authority name]`, etc.) allowed in a live policy; block launch if missing**.
* **Terms of Use, Prohibited Conduct & AI Fairness (`v8.8 §§28–29`, pp. 82–83):** Eligibility & representative rules; **individual staff accounts only (shared credentials strictly prohibited)**; prohibited conduct includes submitting knowingly false/fabricated/malicious/threatening/harassing/misleading info, impersonation, malware, auth/RBAC bypass, scraping/DoS, doxxing, and **threatening, bribing, coercing, or improperly contacting officers outside the approved grievance process**; disclaimers may **never** waive statutory rights, remove mandatory public duties, or create a **blanket disclaimer** excusing negligent security or unlawful processing. AI governance requires testing **adversarial content and demographic performance differences**, plus ongoing **model/provider drift monitoring** (`p. 83`).

### 7.4 Retention, Third Parties, RTI, Vulnerable Persons, Incident Response, Backup/DR & Ownership (`v8.8 §§31–40`, pp. 85–89)
* **Incident & Breach Response (`v8.8 §31`, p. 85; `v8.9 §30B`, p. 107):** 7-step response (**Detect & Report** [reporter, affected service, suspected data, severity, immediate containment] -> **Contain** [exposed credentials/tokens must be **revoked and rotated**, isolate affected services/storage, block malicious access, preserve forensic records] -> **Assess** -> **Notify** [including statutory/contractual & **6-hour CERT-In cyber-incident reporting window from noticing or being brought to notice**; applicability and reportability must be assessed by the designated authority] -> **Communicate** [likely impact, protective steps, contact route — **never make unverified claims or conceal material facts**] -> **Recover** -> **Review**). Record all containment, access, notification, recovery, and deletion actions.
* **9-Class Retention & Secure Deletion Schedule (`v8.8 §32.1–32.2`, pp. 85–86):** Authority must approve retention rules for: (1) Citizen account/profile, (2) Grievance record & status history, (3) Evidence files, (4) Drafts & abandoned uploads *(including approved draft expiry & abandoned-upload cleanup)*, (5) AI prompts, outputs & traces, (6) Auth/security logs, (7) Email delivery logs/support records, (8) Backups & replicas, (9) Exports & temporary files. Separate account deactivation, profile erasure, grievance archival, evidence deletion, and audit retention; support formal **legal holds**; propagate deletion across caches/search indexes/vector stores/vendor systems and document backup rotation expiry.
* **Cookies & Approved Vendor Register (`v8.8 §34`, p. 87):** Inventory every cookie, storage item, SDK, CAPTCHA, map widget, and script; zero ad trackers; maintain vendor register (cloud, email, LLM, Whisper, translation, vector DB, monitoring, maps, malware scan, CAPTCHA, support) with DPAs, subprocessor/residency review, and training opt-out contracts.
* **Public Records / RTI (`v8.8 §35`, pp. 87–88):** Authority determines disclosure/exemptions under applicable RTI/public-record law; provide documented RTI route (not support email); redact personal/restricted details before disclosure; suppress small counts in public analytics.
* **Children, Vulnerable Persons & Sensitive Grievances (`v8.8 §38`, pp. 88–89):** Authority-approved policy for children, elderly, persons with disabilities, violence survivors, health, sexual offences, caste-based harm, threats, corruption; define representative/guardian rules; route to restricted reviewer group with enhanced logging, no broad incident sharing, safe contact preferences (no leakage to shared family inbox), and DPIA/risk assessment before enabling.
* **Backup, DR & Business Continuity (`v8.8 §39`, p. 89; `Base §20.6`, p. 22):** Encrypted, tamper-resistant, access-separated backups (DB, evidence metadata, object storage, policy/category/dept masters, prompt/agent versions, encryption/deployment configs); authority-defined RPO, RTO, frequency, retention, region, restore testing in isolated env, degraded-mode & manual staff fallback during outages, idempotent post-recovery queue reconciliation.
* **Policy Ownership Matrix (`v8.8 §40`, p. 89):** Assign accountable owners & review triggers for all 9 governance domains (Public Privacy Policy, Terms, Security/Incident Response, Retention, AI Governance, SLA/Category/Dept Policy, Access/Role Matrix, Vendor Register, Business Continuity/Backups).

---

## PRIORITY 8 — Consolidated Acceptance Criteria, Pre-Launch Checklists & Open Backlog Registers

### 8.1 Consolidated Acceptance Criteria & QA Coverage

#### A. Base Functional & Security Acceptance Criteria (`Base §23.1–23.5`, pp. 24–25)
* **Identity & Entry Paths (`§23.1`):** Citizen registration with email OTP; citizen login without routine OTP; mandatory password + email OTP for every staff/admin login; homepage clearly exposes logged-in and guest paths; guest collects email + mobile without SMS OTP; guest private actions blocked unless authenticated/ownership-verified.
* **Submission & Records (`§23.2`):** Voice transcript reviewed/corrected before submission; citizen reviews AI summary/category before final submission; draft gets no Grievance ID or SLA until explicit submission; successful submission creates 1 Grievance ID & audit/history; retries do not duplicate records; guest receipt download/print works only in immediate post-submission confirmation (never later by Grievance ID alone).
* **AI & Policy (`§23.3`):** Policy validation uses official Category Master & stable `category_id`; RAG results labelled supporting historical context; AI uncertainty never auto-blocks submission on unclear duplicate status; sensitive/low-confidence/consequential decisions routed to human review; AI never silently alters official SLA or resolves a grievance.
* **Workflow & Privacy (`§23.4`):** Guest & logged-in citizens can both upload full media evidence (`10` images, `3` videos, `3` PDFs) **during submission with zero login blockage** (`APR-047`); unauthenticated ID-only upload after submission remains blocked; Officer cannot mark resolved without required resolution evidence; citizen tracking shows public-safe progress with zero officer identity or internal notes; citizen sees official SLA, never AI-predicted completion date; rejected grievance cannot be appealed/reopened in workflow (new same-topic submission gets new ID); logged-in edit/withdraw disabled after 30 minutes; guest edit/withdraw unavailable. *(Note: Base §23.4 dispute bullet superseded by v5.4 — no manual citizen "Not Solved"/dispute button.)*
* **Exports & Notifications (`§23.5`):** Logged-in citizen exports 1 or multiple/all authorised grievances as PDF; PDFs exclude evidence files, internal notes, confidential info, other citizens' data, and officer identity; guest receipt immediate download/print only; email failure never undoes grievance creation; only backend-confirmed events trigger official notifications.

#### B. Connected Workflow Developer Acceptance Criteria (`v8.7 §14`, pp. 75–76)
1. Single Grievance ID followed end-to-end across all authorised dashboards without duplicate records created by handoffs.
2. Every role sees only data and actions permitted by role, jurisdiction, and configured organisation workflow.
3. Primary responsible Officer is explicit; authorised team members can assist; every action individually attributable.
4. Direct Officer rejection blocked at backend unless submitted as recommendation for higher-level review; final rejection recorded by authorised reviewer.
5. Resolution verification enforced only when configured municipal workflow requires it (never forced universally).
6. Reassignment and escalation preserve Grievance ID, history, and SLA unless explicit policy-authorised action states otherwise.
7. Clarification requests/responses are timeline events and never pause/reset/extend SLA.
8. Citizen views never expose staff-only notes, officer contact details, restricted evidence, or other citizens' private data.
9. Dashboard counts, notifications, maps, and reports update from backend-confirmed events and never treat AI recommendations as completed actions.
10. Super Admin platform governance and Developer Admin technical maintenance are separated from official grievance decisions.
11. All consequential actions, AI recommendations, human decisions, and technical changes are auditable.
12. Organisation can configure department hierarchy, review chain, escalation path, and status process without changing unique Grievance ID.

#### C. Section-Wise Policy Integration & Acceptance Tests (`v8.8 §41`, p. 90)
| PRD Section | Required Policy Integration / Acceptance Test |
| :--- | :--- |
| `§3` Roles & access | Verify role, jurisdiction, dept & record permissions server-side; test denied access, broad officer visibility approval, privileged actions & audit attribution. |
| `§4` Authentication | Test password/OTP, rate limits, session revocation, account recovery, consent records, account deletion verification & enumeration resistance. |
| `§5` Guest & citizen paths | Privacy notice before submission; guest Grievance ID not identity proof; guest receipt immediate-only; citizen rights & deletion explained. |
| `§6` Intake | Separate mandatory declaration from Privacy Notice; optional GPS; voice/camera permissions on demand; no unrelated processing. |
| `§7` Location | Manual fallback; public maps suppress precise/private location; log geocoding source & uncertainty. |
| `§8` AI architecture | Model/vendor register, data minimisation, prompt-injection controls, RAG access isolation, redacted traces, model versioning. |
| `§9` Priority/policy | Official policy source only; no AI invention; explainable recommendation; human review for sensitive/low-confidence cases. |
| `§10` Duplicate/incident | No cross-citizen identity/evidence leakage; link/unlink audited; potential duplicate never blocks submission. |
| `§11` Assignment | Least privilege; staff notes remain internal; actions attributed to individual accounts; no unauthorised bulk access. |
| `§12` Lifecycle/resolution | Only authorised workflow changes official status; preserve records; do not imply AI resolution. |
| `§13` SLA/escalation | Use approved calendars & rules; AI prediction distinct from official deadline; no unapproved SLA pause/reset. |
| `§14` Evidence | Allowlist & count limits; malware scan; private object storage; signed access; no post-submission citizen uploads. |
| `§15` Tracking/exports | Public-safe fields only; exports authorised, logged & time-limited; no officer contact/internal notes. |
| `§16` Email | Submission email excludes evidence & internal notes; no routine progress email in current release; delivery logs minimised. |
| `§17` Analytics | Aggregation & re-identification review; role-scoped exports; label AI inference separately from official facts. |
| `§18` Ground monitoring | No public precise coordinates or private addresses; sensitive cases excluded or aggregated. |
| `§19` Audit/security/privacy | Expand with v8.8 controls: immutable audit, privacy requests, incident response, retention. |
| `§20` Architecture/data | Data inventory, processor register, data classification, key management, deletion & backup lifecycle. |
| `§21` Non-functional | Accessibility, resilience, secure logging, availability, recovery & privacy tests. |
| `§§22–23` Workflow/QA | End-to-end privacy/security tests for all 7 roles, guest/logged-in paths, AI & human decision points. |
| `§24` Backlog | Replace generic privacy/retention backlog with named policy owners, due dates, values & approval status. |

#### D. Technical, Frontend & Mobile/Tablet QA Acceptance Gates (`v8.9 §21.3`, p. 103; `v8.9 Frontend §4`, p. 114; `v7.9 §9`, p. 59; `v8.0 §7`, p. 60; `v5.1 Frontend §6`, p. 116)
* **Backend/AI/Failure Suite (`v8.9 §21.3`, p. 103):** Unit/integration tests for auth, RBAC, jurisdiction, category, SLA, assignment, transitions, idempotency, audit; AI eval on hackathon datasets & Marathi/Hindi/English (malformed output, uncertainty, conflicting evidence, prompt injection, provider outage); failure tests for network loss, duplicate requests, queue retry, worker crash, DB unavailability, email failure, AI timeout.
* **Frontend 9-Area Acceptance Evidence (`v8.9 Frontend §4`, p. 114):** Config & API client; retry & duplicate protection; hooks & shared state; JanMitra validation & forms; error boundaries; IndexedDB offline drafts; security & privacy (no tokens in `localStorage`/`sessionStorage`, no secrets in bundles); accessibility (WCAG 2.2 AA) & responsive UI; regression across all 7 role views.
* **Frontend UX, Auth, Button/Arrow, Typography & State Acceptance Gates (Native Web & Mobile UX Specification):**
  * **Typography & Numerals:** Verify `Manrope` (300–800) + `Lato` (300/400/700/900) + Devanagari fallback render cleanly in English, Hindi, and Marathi; verify `.tabular-nums` prevents timer/ID layout jitter; verify input font size `>= 16px` on mobile stops iOS zoom.
  * **Buttons & Vector Arrows:** Verify `ActionButton` `isExecutingRef` double-click idempotency, `Idle -> Loading (16px spinner) -> Success (1200ms ✓) -> Idle` progression ONLY after server commit, zero raw Unicode `→` glyphs in UI buttons, crisp `lucide-react` Option-B arrows (`ArrowRight`/`ArrowLeft`/`ArrowUp`/`Chevron*`) with `translateX(3px)` hover suppressed under `prefers-reduced-motion`.
  * **Citizen & Staff Auth UX:** Verify Citizen `LOGIN | REGISTER` toggle, internal `/` `?redirect=` sanitization, Forgot Password `createPortal` modal (`KeyRound` + Escape/scroll-lock), inline `Eye`/`EyeOff` password toggle, Google OAuth + first-time Onboarding Gate, `45s/60s` verify-email resend cooldown, and Guest exit link; verify Staff Login renders standalone centered `440px` shell with NO role dropdown, NO demo bypasses, **5-attempt / `300s` lockout countdown**, and mandatory **Email OTP MFA Step 2** storing tokens ONLY in `HttpOnly` cookies.
  * **Navigation, Modals, States & Multimodal UX:** Verify `35px` Announcement Bar, `800`-z-index sticky shrinking Header, `320px`/`280px` Mobile Drawer, `Ctrl+K`/`Cmd+K` Staff Command Palette filtered by role, Modal focus-restoration without keystroke focus-steal, `BrandToast` (`4s`/`6s`) + `BackToTop` (`44x44` above `--sab`) + `@media print`, all **9 State Components** (`Empty`, `NoResults`, `Error`, `FieldError`, `FormErrorSummary` focus-jump, `OfflineBanner`, `SlowNetworkNotice`, `PermissionDenied`, `SessionExpired`), plus `VoiceRecorder` (`mr-IN`/`hi-IN`/`en-IN` + fallback), `VisionUploader` (`10/3/3` limits + scan pills), Guided Review Stepper (with ZERO duplicate question to citizen), Scoped Clarification Thread, and `sr-only`-backed `AnalyticsCharts`.
* **Mobile & Tablet QA (`v7.9 §9`, p. 59; `v8.0 §7`, p. 60):** No clipped headers/controls; no whole-page horizontal overflow from `320px` up through tablets/desktops; safe-area spacing top/bottom; keyboard never covers active fields/submit; dialogs/menus fit viewport; portrait & landscape verified on Android Chrome, iOS Safari, and small/large tablets; reduced motion respected.
* **Completion Rule (`v5.1 Frontend §6`, p. 116):** No feature is complete solely because it appears in UI or documentation — mark complete **only** after repository inspection, code review, automated tests, security checks, and acceptance evidence.

### 8.2 Pre-Launch Policy Readiness Checklist (`v8.8 §42`, pp. 90–91)
Block production launch unless **every** item below is satisfied:
1. Name the public authority, service operator, Data Fiduciary/Processor roles, and records custodian for each deployment.
2. Approve public Privacy Policy (zero placeholders), Terms of Use, acceptable-use rules, privacy/grievance contacts, and verified Marathi/Hindi/English translations.
3. Complete data inventory, data-flow map, privacy impact/risk assessment (DPIA), vendor/processor register, and cross-border access review.
4. Approve lawful purposes/bases, consent text, notice versions, citizen privacy-rights workflow, and identity verification methods.
5. Approve record retention & deletion schedule across all 9 record classes.
6. Approve role/department/jurisdiction access matrix — including formal legal sign-off on broad all-Officer citizen-detail visibility (or approved narrower replacement).
7. Approve incident response plan, breach assessment, CERT-In reporting owner, statutory notification process, and vendor escalation contacts.
8. Approve AI model/provider settings, training-data restrictions, prompt governance, RAG isolation, evaluation, and human-review matrix.
9. Approve cookies/analytics inventory and remove unapproved trackers.
10. Approve accessibility standard (WCAG 2.2 AA target) and complete Marathi, Hindi, and English review.
11. Set and test backup RPO/RTO, restore procedure, disaster recovery, and manual staff fallback.
12. Execute security (`SEC-01`..`SEC-16`), privacy, accessibility, file-upload, AI safety, export, account deletion, and cross-role penetration/negative tests.

---

### 8.3 Master Open Configuration & Specification Backlog Register — **DO NOT INVENT VALUES**
Consolidating **Base §24** (pp. 25–26), **v5.1 §7** (p. 29), **v8.1 §9 / v8.2 §2** (pp. 62–63), **v8.3 §4** (p. 64), **v8.7 §13** (p. 75), **v8.8 §43** (p. 91), and **v8.9 §30F** (p. 108), all items below remain intentionally undecided and **must not be invented or assumed by any AI agent or developer**:

#### 1. Citizen Intake, Drafts, Dashboard & Clarification (`Base §24.1`, p. 25; `v5.1 §7`, p. 29; `v6.1 §3`, p. 39; `v6.3`, p. 41; `v8.2 §2`, p. 63)
* Exact follow-up question logic for missing/ambiguous intake fields and confidence thresholds.
* Draft expiry and deletion/retention policy.
* Autosave frequency, conflict resolution, and attachment handling for drafts.
* Exact fields editable during the 30-minute submitted-grievance window, and handling of concurrent officer actions during that window.
* Whether logged-in profile details can be edited per grievance (`v6.3`, p. 41).
* Additional citizen dashboard filter dimensions beyond date (category, department, location, status — `v8.2 §2`, p. 63).
* Clarification secure-link controls: whether guest/non-logged-in clarification uses a grievance-linked form or another interface, whether logged-in is ever mandatory, whether multiple clarification requests are allowed, response deadline/reminder rules, token expiry, revocation, rate limits, and ownership verification (`v5.1 §7`, `v6.1 §3`, `v8.7 §13`).

#### 2. Identity, Access & Security Configuration (`Base §24.2`, p. 25; `v8.9 §30F`, p. 108)
* Password complexity and length policy.
* Session duration, token/refresh rotation lifetime, inactivity timeout, concurrent-device rules, session revocation UX, key-rotation schedule.
* Admin MFA approved factors (beyond email OTP), enrolment deadline, recovery, and break-glass controls.
* OTP expiry, resend limits, cooldown thresholds, and CAPTCHA provider.
* Rate limits: per-endpoint / account / IP / session thresholds, windows, bursts, cooldowns, and alert triggers.
* Public tracking rate limits, Grievance ID entropy/non-enumerability, and abuse monitoring thresholds.
* Ownership verification method for guest-to-account linking and private actions.
* Admin-level citizen-profile visibility & detailed permission matrix (`Base §3.3, §24.2`; `v8.8 §30.4` broad Officer visibility sign-off).
* Table-by-table RLS policies (`SELECT`/`INSERT`/`UPDATE`/`DELETE`) and privileged job exceptions (`v8.9 §30F`).
* CORS/CSP exact origins, methods, headers, directives, and approved exceptions; webhook signature scheme, timestamp tolerance, replay window, retry policy; dependency severity thresholds, remediation SLAs, exception approver; log redaction rules, retention, alert recipients.

#### 3. Policy, Workflow, Assignment, Escalation & SLA (`Base §24.3–24.4`, p. 25; `v8.3 §4`, p. 64; `v8.7 §13`, p. 75)
* Official category-to-SLA values, business-hour calendars, holidays, and permitted pause conditions.
* Reminder intervals, escalation thresholds/inaction periods, escalation hierarchy, and delay-reason codes.
* Priority scoring thresholds and category-specific overrides.
* Exact status transition matrix & Municipal Corporation workflow profiles (which statuses and approval stages each corporation uses, including mandatory vs optional higher-level resolution verification).
* Authority matrix: designated higher-level reviewer role for rejection recommendations, sensitive cases, Critical-priority changes, exceptional transfers, and resolution verification per organisation, plus delegation/substitute reviewer rules and reviewer deadlines.
* Rejection reason catalogue.
* Citizen no-response period and authorised closure policy (aligned with `v5.4` / `v8.1` / `v8.2`).
* Officer workload weighting, availability/leave handling, expertise mapping, inactivity thresholds, and assistance-request notification/response process (`v8.3 §4`).
* Primary vs supporting department ownership for multi-department cases, sequential vs parallel departmental action model, SLA treatment during transfer/disputes, and transfer matrix.
* Operational fallback: authorised manual routing & AI-service outage procedures (`v8.7 §13`).

#### 4. Duplicate, Incident, Location, Evidence, Reporting & Operations (`Base §24.5–24.7`, pp. 25–26; `v8.8 §43`, p. 91)
* Definite duplicate confidence threshold, exact matching policy, changed-location handling, recurring incidents, related-but-not-duplicate handling, exact citizen-facing duplicate message, staff review tools, incident linking/unlinking permissions, and shared-progress boundaries.
* Geocoding/map provider, official boundary data, GPS accuracy rules, coordinate precision/retention/redaction rules.
* File size (bytes), video duration/resolution, PDF page limits, scan timeout, quarantine retention, malware scanning provider, and evidence retention policy.
* Analytics filters, date ranges, refresh frequency, export templates, forecasting methods, AI confidence display thresholds, and evidence traceability format.
* Email provider, sender identity, template approval, retry policy, delivery failure alert ownership, support email address, and support response SLA.
* Backup frequency, retention, encryption, RPO, RTO, region, restore-test schedule, and recovery ownership.
* **v8.8 Open Governance Register (`§43`, p. 91):** Data controller/fiduciary identity; privacy contact & complaint route; legal basis by purpose; retention periods for all 9 classes; cloud hosting region & cross-border transfer safeguards; LLM/vendor contract terms & opt-outs; actual cookie/analytics inventory; statutory rights request deadlines; children/vulnerable/sensitive category policy; CERT-In reporting owner & legal notification matrix; accessibility target & conformance owner; public records/RTI custodian & redaction authority.

#### 5. Legal & Regulatory References Cited in Source PRD (`v8.8 §44`, p. 91)
* **[1]** Digital Personal Data Protection Act, 2023 & Digital Personal Data Protection Rules, 2025 (G.S.R. 846(E), 13 Nov 2025; staged commencement under Rule 1) — `https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf`
* **[2]** Government of India PIB Release, *"Government notifies DPDP Rules to empower citizens and protect privacy"* (14 Nov 2025) — `https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014`
* **[3]** CERT-In Directions under Section 70B of the Information Technology Act (28 Apr 2022, 6-hour cyber incident reporting requirement) — `https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf`
* **[4]** CERT-In FAQ on Cyber Security Directions (May 2022) — `https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf`

### 8.4 HackFusion 4 Mandatory Demo Scenarios, 15-Phase Build Sequence & Deliverables (`HackFusion 4 §§5.4, 16, 18, 20–21`)
1. **Three Mandatory Deterministic Demo Scenarios (Seeded & Automated-Tested):**
   * **Scenario A — Routine Permitted Automation:** Non-sensitive grievance with complete details -> 8-node LangGraph classifies, retrieves RAG precedent, passes deterministic Policy Gate, estimates SLA, routes, executes permitted mock tool action (`work_orders` / `notification_outbox`), updates citizen timeline, full trace visible. *(Auto-resolution allowed ONLY where configured policy permits — never implies AI closes every routine complaint.)*
   * **Scenario B — Sensitive Case Policy Block:** Sensitive category / identity-hiding flag triggers Policy Gate block against automated resolution/closure -> routed to authorised human review -> reporter identity hidden from unauthorised roles -> trace prints exact rule ID & blocked action.
   * **Scenario C — Duplicate Linking or Proactive SLA Escalation:** Two similar reports from distinct citizen IDs linked via `related_grievances` **without deleting either Grievance ID**, OR approaching SLA deadline triggers proactive escalation alert -> trace shows similarity/SLA evidence & resulting backend state.
2. **15-Phase Delivery Sequence:** (1) Repo inspection -> (2) Official HackFusion statement & dataset schema review -> (3) `docs/requirements.md` & compliance matrix -> (4) `ARCHITECTURE.md`, data model, state graph, API contracts -> (5) Scaffolding, lint, test commands -> (6) Deterministic backend, lifecycle, policy master, RBAC, audit, mock adapters -> (7) 8-agent LangGraph workflow + unit tests -> (8) RAG ingestion & duplicate linking -> (9) Citizen/Officer/Admin/Observability frontend -> (10) Real frontend-backend integration -> (11) Langfuse/LangSmith trace propagation -> (12) Tests, lint, type checks, security review -> (13) Seed Scenarios A/B/C & rehearse -> (14) Docs synced to actual code -> (15) Clean install, migrate, seed, run, test, build, demo checklist.
3. **Required Repository Documentation Suite (match implemented code only — zero aspirational claims):** `README.md`, `ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `DEVELOPMENT.md`, `DEPLOYMENT.md`, `SECURITY.md`, `CHANGELOG.md`, `.env.example`, `docs/compliance-matrix.md`, `docs/demo-script.md` (`2–5 min` walkthrough of Scenarios A/B/C).
4. **HackFusion Submission Evidence Checklist:** `[ ]` All 6 capability areas demonstrated; `[ ]` `mr`/`hi`/`en` intake verified; `[ ]` Draft confirmation before ID creation; `[ ]` Category Master enforced; `[ ]` Sensitive cases never auto-closed; `[ ]` AI never auto-rejects or adjudicates legal liability; `[ ]` Priority reflects severity/urgency/affected population (not count alone); `[ ]` RAG source refs shown; `[ ]` Duplicates linked, never deleted; `[ ]` Tool calls audited; `[ ]` Dispute/reopen verified *(Demo Profile)*; `[ ]` SLA escalation demonstrated; `[ ]` Langfuse/LangSmith public trace link **actually verified** before submission (never fabricated); `[ ]` 2–5 min walkthrough video + clean GitHub repo + README ready.

---

## PRIORITY 9 — Universal AI Coding Agent Instructions, Engineering Rules & Definition of Done

> **Purpose:** These instructions define how an AI coding agent should plan, build, test, document, and deliver a complete software project. Follow the existing repository conventions where they are sound; otherwise establish the smallest clear, maintainable structure that fits the project.  
> **Precedence Rule within JanMitra AI:** These 20 universal rules apply in full across all JanMitra AI engineering work without removing any existing PRD requirement. Where JanMitra AI defines a **stricter or more specific rule** (e.g., Next.js/FastAPI/LangGraph/PostgreSQL+pgvector architecture in Priority 6, zero `localStorage`/`sessionStorage` auth tokens, mandatory staff Email OTP MFA, `SEC-01`..`SEC-16` gates, **no invented open backlog values**, and `v5.1` completion rules), **both apply and the stricter JanMitra requirement governs.**

### 9.1 Core Principles
1. **Understand before changing.** Inspect the repository, existing code, configuration, documentation, and available tooling before making changes.
2. **Build the actual requirement.** Do not invent features, add unnecessary abstractions, or over-engineer.
3. **Prefer simplicity.** Choose the simplest reliable design that meets the requirements and can be maintained.
4. **Deliver working software.** A feature is not complete merely because code was written. Verify it with appropriate checks.
5. **Be secure by default.** Treat inputs, secrets, dependencies, file access, and external integrations carefully.
6. **Be transparent.** Never claim that something was tested, deployed, or completed unless it actually was.
7. **Preserve existing work.** Do not overwrite, delete, or reformat unrelated user changes.

### 9.2 Start-of-Task Workflow
Before implementation:
1. Inspect the project tree and identify its languages, frameworks, package managers, entry points, and existing conventions.
2. Read relevant `README`, agent instruction files, configuration, schemas, tests, and environment examples.
3. Check the current Git status if Git is available. Preserve uncommitted changes.
4. Determine what already works and what is missing. Reuse good existing code rather than rebuilding it.
5. Identify ambiguities, dependencies, risks, and acceptance criteria.
6. For substantial work, write a short implementation plan with the intended files and verification steps.
7. Ask a focused question only when a missing decision blocks safe or correct implementation. Otherwise make a reasonable, minimal assumption and state it.

Do not begin by replacing the stack, generating a new scaffold, or rewriting the repository without a clear reason.

### 9.3 Requirements and Scope
* Convert the request into observable user-facing behavior and technical acceptance criteria.
* Implement the complete requested flow, including loading, empty, success, validation, and error states where relevant.
* Keep scope limited to the request and essential supporting work.
* Do not add placeholder buttons, fake data presented as real data, dead links, unfinished screens, or mock implementations in production paths.
* If an external service or credential is unavailable, implement a clean integration boundary and clearly document what remains to be configured.
* Do not silently omit difficult requirements. Explain blockers and provide the best safe partial implementation when necessary.

### 9.4 Architecture and Project Structure
Choose architecture based on the project's actual size and technology. Do not force a particular framework or folder layout onto every project.

For a full-stack application, keep clear boundaries between frontend, backend, shared contracts, infrastructure, and documentation. A reasonable starting point is:

```text
project-root/
├── frontend/                 # UI, routes/pages, components, client-side logic
├── backend/                  # API, business logic, data access, server configuration
├── shared/                   # Shared types/schemas only when genuinely needed
├── docs/                     # Architecture, API, setup, and operational notes
├── scripts/                  # Repeatable development and maintenance scripts
├── tests/                    # Cross-cutting or end-to-end tests, if appropriate
├── .env.example              # Names and safe example values; never real secrets
├── .gitignore
├── README.md
└── [workspace configuration]# Root package/workspace configuration, if needed
```

Adapt this structure to the selected stack. For smaller projects, a simpler structure is better. Avoid creating empty folders or excessive nesting.

#### Architecture Rules
* Separate presentation, business logic, persistence, and integrations.
* Keep modules cohesive and dependencies flowing in a clear direction.
* Use explicit interfaces/contracts between frontend and backend.
* Validate data at system boundaries, especially API requests and external responses.
* Keep database access out of UI components and transport handlers where practical.
* Centralize configuration and avoid scattered magic values.
* Use dependency injection or abstractions only when they improve testability or replaceability.
* Avoid circular dependencies, giant files, duplicated logic, and unnecessary singleton/global state.
* Do not introduce microservices unless the requirements justify their operational cost.

### 9.5 Frontend Standards
* Build a consistent, responsive, accessible interface for supported screen sizes.
* Use reusable components when they reduce duplication; do not abstract one-off elements without a reason.
* Keep pages, components, hooks, services, state, styles, and types organized according to the chosen framework.
* Use semantic HTML and accessible labels, keyboard interaction, focus states, and sufficient contrast.
* Handle loading, empty, error, disabled, and success states deliberately.
* Validate forms on the client for usability and on the server for security and correctness.
* Keep API calls in a dedicated service/data layer rather than scattering request logic throughout components.
* Avoid unnecessary client-side state, effects, dependencies, animations, and large bundles.
* Do not expose secrets or privileged operations in browser code.
* Ensure layouts work on mobile, tablet, and desktop; do not rely on fixed widths that break smaller screens.

### 9.6 Backend Standards
* Organize routes/controllers, business services, data access, schemas/validation, middleware, and configuration into clear responsibilities.
* Keep request handlers thin; put business rules in testable service/domain modules.
* Validate and normalize all untrusted input on the server.
* Return consistent response shapes and appropriate HTTP status codes.
* Implement centralized error handling. Do not expose stack traces, secrets, or internal details to clients.
* Add authentication and authorization when required. Enforce permissions on the server for every protected operation.
* Use parameterized queries or a safe ORM. Never build database queries by concatenating untrusted input.
* Use transactions for operations that must succeed or fail together.
* Add pagination, filtering, and sensible limits to potentially large list endpoints.
* Apply rate limiting and abuse protections to sensitive or public endpoints where appropriate.
* Make external API calls resilient with timeouts and carefully bounded retries where appropriate.
* Log useful operational context without logging passwords, tokens, private data, or sensitive request bodies.

### 9.7 Database and Data Integrity
* Choose a database appropriate to the requirements and deployment environment.
* Define explicit schemas, constraints, relationships, indexes, and deletion/update behavior.
* Use versioned migrations for schema changes; do not rely on undocumented manual database edits.
* Keep development seed data separate from production data.
* Never put production credentials or real personal data in source control or test fixtures.
* Handle uniqueness, nullability, concurrency, and transaction boundaries deliberately.
* Avoid destructive migrations or data deletion without explicit authorization and a recovery plan.

### 9.8 Security and Privacy
Use secure defaults and follow the relevant framework's current security guidance.
* Store secrets in environment variables or an approved secret manager. Commit only `.env.example` with placeholder values.
* Validate input and encode output appropriately to reduce injection and cross-site scripting risks.
* Use secure password hashing through a reputable library; never store plaintext passwords.
* Use secure session/token handling, appropriate cookie flags, and CSRF protection where applicable.
* Enforce authorization server-side; hiding a UI control is not access control.
* Configure CORS narrowly for known origins when cross-origin access is needed.
* Use HTTPS in deployed environments.
* Avoid leaking sensitive information in logs, errors, URLs, analytics, or client bundles.
* Keep dependencies updated responsibly and review suspicious or unnecessary packages.
* Do not disable security checks merely to make tests or builds pass.
* Collect only the data the application needs and define retention/deletion behavior when relevant.

### 9.9 API and Integration Quality
* Define clear, consistent endpoint names, request schemas, response schemas, and error formats.
* Document important endpoints and authentication requirements.
* Keep frontend and backend contracts synchronized.
* Handle timeouts, unavailable services, invalid responses, and rate limits.
* Do not hardcode API keys, hostnames, user IDs, or environment-specific values.
* Use idempotency for operations where retries could create duplicate effects, when appropriate.
* Never pretend an integration works if it has not been connected and verified.

### 9.10 Code Quality
* Follow the language and framework conventions already used in the repository.
* Use clear names, small focused functions, explicit types, and straightforward control flow.
* Prefer typed contracts and strict compiler/linter settings where supported.
* Handle errors intentionally; do not swallow exceptions or use empty catch blocks.
* Remove dead code, unused imports, debug statements, temporary files, and abandoned experiments.
* Avoid `any`, unsafe casts, broad suppressions, and lint disables unless justified and localized.
* Add comments to explain non-obvious decisions, not to narrate self-explanatory code.
* Do not duplicate configuration or business rules.
* Keep formatting consistent using the project's formatter.

### 9.11 Testing and Verification
Choose tests appropriate to the project's risks and architecture.
* Add unit tests for important business rules and edge cases.
* Add integration tests for database, API, and external-service boundaries where practical.
* Add end-to-end tests for critical user journeys when the project supports them.
* Test validation failures, authorization failures, empty states, and error handling—not only the happy path.
* Use deterministic test data and isolate tests from production services.
* Run the available formatter, linter, type checker, test suite, and production build.
* Fix failures caused by your changes. Do not hide failures by weakening tests or disabling checks.
* If a check cannot run, state exactly which check was skipped and why.

Before declaring completion, verify at minimum:
1. The application installs or dependencies resolve using the documented process.
2. The frontend builds successfully, if a frontend exists.
3. The backend starts and its key routes work, if a backend exists.
4. Database migrations or schema setup work, if applicable.
5. Relevant automated tests pass.
6. No secrets, generated artifacts, or local-only files were accidentally added.

### 9.12 UX and Product Completeness
* Make primary user journeys obvious and predictable.
* Use meaningful labels, helpful validation messages, and clear feedback after actions.
* Provide useful empty states and recovery paths.
* Avoid fake metrics, decorative controls that do nothing, and unnecessary popups.
* Ensure destructive actions require appropriate confirmation and authorization.
* Use realistic sample content only in clearly identified demo or development contexts.
* Respect reduced-motion preferences and basic accessibility expectations.

### 9.13 Performance and Reliability
* Avoid premature optimization, but do not ignore obvious performance problems.
* Load data efficiently; prevent N+1 queries and unnecessary repeated requests.
* Paginate large datasets and avoid loading unbounded records.
* Optimize images and static assets appropriately.
* Use caching only with clear invalidation and correctness rules.
* Add health/readiness checks where useful for deployment.
* Set sensible timeouts and resource limits.
* Ensure background jobs and scheduled tasks can be monitored and retried safely.

### 9.14 Configuration, Dependencies, and Tooling
* Use the repository's existing package manager and lockfile.
* Do not mix package managers without a clear reason.
* Add only dependencies that provide meaningful value; prefer established, maintained packages.
* Pin or constrain versions according to the ecosystem's conventions and commit lockfile changes when appropriate.
* Keep development, test, and production configuration distinct.
* Provide safe defaults and fail fast when required configuration is missing.
* Make common tasks repeatable through documented scripts or commands.
* Do not install global tools or change machine-wide configuration without permission.

### 9.15 Documentation and Handoff
Maintain a concise, accurate `README.md` that explains:
* What the application does.
* Main technologies and high-level architecture.
* Prerequisites.
* Installation and local development commands.
* Required environment variables, with references to `.env.example`.
* Database setup and migrations, if applicable.
* How to run tests and production builds.
* How to run or deploy the application at a high level.

Add focused documentation under `docs/` only when it helps explain architecture, API contracts, setup, or operations. Update documentation when behavior or commands change.

At handoff, summarize:
* What was implemented.
* Important architecture or design decisions.
* Files or areas changed.
* Commands and checks actually run, with their results.
* Required environment variables or external setup.
* Known limitations or unfinished items.

### 9.16 Git and Change Management
* Make small, coherent changes that are easy to review.
* Do not discard, reset, or overwrite user changes.
* Do not commit, push, publish, deploy, or modify remote resources unless explicitly asked.
* Do not rewrite Git history.
* Keep generated files and secrets out of commits unless the project explicitly requires generated artifacts.
* Review the final diff for accidental changes, debug code, secrets, and unrelated formatting.

### 9.17 Deployment and Production Readiness
When deployment is requested or part of the acceptance criteria:
* Identify the target platform and its runtime/build requirements before configuring deployment.
* Provide environment-specific configuration without committing secrets.
* Use production build commands and production-safe settings.
* Configure database migrations, static assets, health checks, logging, and graceful shutdown as applicable.
* Ensure debug mode and development-only services are disabled in production.
* Document deployment and rollback considerations.
* Verify the deployed application only if deployment access is available and the action is authorized.
* Never claim production readiness solely because the application compiles.

If deployment is not requested, prepare the project sensibly for deployment without deploying it or introducing unnecessary infrastructure.

### 9.18 Tool and Command Safety
* Inspect commands before running them, especially commands that delete files, alter databases, change permissions, or affect remote systems.
* Do not run destructive or irreversible commands without explicit authorization.
* Do not expose secrets in command output or logs.
* Do not execute untrusted scripts or install unknown packages blindly.
* Prefer project-local tools and documented commands.
* If a command has significant side effects, explain them and obtain confirmation first.

### 9.19 Definition of Done
A task is complete only when all applicable conditions are met:
- [ ] The requested behavior is implemented end to end.
- [ ] The code fits the existing architecture and conventions.
- [ ] Frontend and backend responsibilities are clearly separated where applicable.
- [ ] Input validation, error handling, and security controls are in place.
- [ ] Data models and migrations are correct where applicable.
- [ ] Relevant tests have been added or updated.
- [ ] Formatting, linting, type checks, tests, and builds have been run where available.
- [ ] Documentation and environment examples are accurate.
- [ ] No unrelated user changes were overwritten.
- [ ] Known limitations and unverified items are disclosed.

### 9.20 Final Instruction to the Agent
Act like a careful senior engineer who owns the quality of the result—not a code generator trying to maximize output.

First understand the repository and the user's actual goal. Then plan proportionately, implement the simplest complete solution, verify it, review the diff, and document the result. Be concise. Avoid unnecessary files, dependencies, abstractions, features, explanations, and ceremony.

**Correctness, clarity, security, maintainability, and a working user experience matter more than the amount of code produced.**
