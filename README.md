<div align="center">

# JanMitra AI

### *Listens clearly. Understands carefully. Routes responsibly.*

**AI-Powered, Multilingual, Agentic Public Grievance Redressal Ecosystem**  
**Team SPARTANS · HackFusion 4**

[![Status](https://img.shields.io/badge/Status-Web%20%2B%20Mobile%20Live%20%7C%20Agentic%20AI%20v2-14475A?style=flat-square)](#current-repository-status)
[![Languages](https://img.shields.io/badge/Languages-Marathi%20%7C%20Hindi%20%7C%20English-F4E9DC?style=flat-square&labelColor=2B181B)](#key-capabilities)
[![Logins](https://img.shields.io/badge/Auth%20Model-4%20Logins%20%2B%20Guest%20ID-14475A?style=flat-square)](#canonical-4-login-architecture)
[![Security](https://img.shields.io/badge/Security-Email%20OTP%20MFA%20%7C%20HttpOnly%20%7C%20DPDP-1F6B4E?style=flat-square)](#security-privacy--governance)
[![Design](https://img.shields.io/badge/Palette-4%20Themes%20(Peacock%20Default%20%C2%B7%20No%20Glass)-14475A?style=flat-square)](#visual-identity--design-tokens)

</div>

---

## Overview

Traditional grievance portals act as passive digital drop boxes where staff manually read, translate, classify, check duplicates, route, and track every complaint. **JanMitra AI** transforms that workflow into an **observable, policy-grounded, multi-agent grievance coordination system**.

Citizens submit complaints in **Marathi, Hindi, or English** via text or voice, attach supporting evidence (`JPG`/`JPEG`/`PNG`, `MP4`, `PDF`), review an AI-structured draft, accept three mandatory unticked declarations, and receive a unique backend-confirmed **Grievance ID**. **LangGraph** coordinates eight specialised agents against authoritative government policy data (`grievance_category_master.csv`, `department_directory.csv`) while keeping authorised humans accountable for sensitive, uncertain, critical, or legally consequential decisions.

> **Official Problem Statement:** https://hackfusion.in/problem-statement

---

## Current Repository Status

| Area | Status | Location |
| :--- | :--- | :--- |
| **Web Specification Suite (`12` docs)** | **Complete & Synced (`v3.4` + Phases 0–14)** | [`web docs/`](./web%20docs) |
| **React Native + `@janmitra/shared` Mobile App (`Phases M0–M11`)** | **Implemented & Verified (`tsc --noEmit`, `vitest` `12/12` files / `45/45` tests, EAS preview APK)** | [`frontend/mobile-app/`](./frontend/mobile-app) |
| **Agentic AI v2 Pipeline (`web docs/AGENTIC_AI_ARCHITECTURE.md`)** | **Semantic RAG (cosine + lexical fallback), GPS Haversine duplicates, workload-aware delay forecast, safe autonomous dispatch (`EXECUTED_SAFE`), 75% pre-breach + overdue SLA cron** | [`web docs/AGENTIC_AI_ARCHITECTURE.md`](./web%20docs/AGENTIC_AI_ARCHITECTURE.md) |
| **FastAPI Backend (`83` OpenAPI paths, `61` SQLAlchemy tables)** | **Implemented & Verified (`ruff` clean, `pytest` `46/46` passed)** | [`backend/`](./backend) |
| **Shared TS Contract (`@janmitra/shared`)** | **Implemented & Verified (`tsc --noEmit`)** | [`frontend/shared/`](./frontend/shared) |
| **Next.js `15.5.31` Web App (`33` routes)** | **Implemented & Verified (`typecheck`, `lint`, `vitest` `10/10` files / `32/32` tests, `next build` `33/33`)** | [`frontend/web-app/`](./frontend/web-app) |
| **Playwright Browser E2E & Cloud Hosting / External Keys** | **Deferred** *(API-level Scenarios A/B/C verified via `TestClient`; PostgreSQL, SMTP, OAuth, ClamAV, KMS, LLM/Whisper & Langfuse keys configured per environment)* | [Deferred Items](#deferred-items--known-limits) |

*This README documents strictly what is implemented and verified in this repository today — no live external integrations or unexecuted tests are claimed as complete.*

---

## Key Capabilities

1. **Multilingual Voice & Text Intake:** Marathi (`mr-IN`), Hindi (`hi-IN`), and English (`en-IN`) text + Whisper STT voice capture with editable transcripts and manual fallback.
2. **Pre-Submission AI Review & 3 Unticked Declarations:** Editable AI summary, official category suggestion (`category_id`), follow-up questions for missing info, and mandatory consent record before creating a Grievance ID.
3. **Policy & Compliance Gate:** Deterministic enforcement of official Category Master, sensitivity, identity-hiding rules, and human-review triggers — AI never auto-rejects, auto-closes sensitive cases, or adjudicates legal liability.
4. **RAG Precedent & Context Retrieval:** Scope-filtered `pgvector` retrieval referencing approved policies and historical cases (labelled as supporting evidence, never policy).
5. **Duplicate & Incident Linking:** Meaning/location/time similarity clustering (`related_grievances`) surfaced strictly to Officers/Admins — **never asks citizens to judge duplicates** and **never deletes individual Grievance IDs**.
6. **Priority & SLA Intelligence:** Urgency, severity, affected population, age, and recurrence scoring; automatic oversight escalation on inaction without silently pausing official SLAs.
7. **Controlled Backend Tool Execution & Observability:** Typed allowlist proposals validated by FastAPI with `Idempotency-Key`, immutable audit logs, and **Langfuse** tracing (**zero hidden chain-of-thought**; graceful `"Observability not configured"` fallback).
8. **Evidence Pipeline:** Up to **10 images, 3 videos, and 3 PDFs** per grievance with server MIME/signature validation, malware quarantine, and signed private access.

---

## Agentic Workflow (`janmitra-8node-state-pipeline-v2`)

Full technical breakdown: [`web docs/AGENTIC_AI_ARCHITECTURE.md`](./web%20docs/AGENTIC_AI_ARCHITECTURE.md).

- **Node 1 (`intake`):** EN/HI/MR normalization, prompt-injection & short-text flagging.
- **Node 2 (`classification`):** Gemini primary (OpenAI fallback) structured JSON classification against active DB categories.
- **Node 3 (`rag_context`):** Cross-language **semantic embedding RAG** (`text-embedding-004` / `text-embedding-3-small`, cosine similarity) with automatic Jaccard lexical fallback.
- **Node 4 (`duplicate_detection`):** Staff-only clustering combining semantic/lexical similarity, **GPS Haversine distance (`<= 500m` / `<= 2km`)**, and temporal recency. Never deletes Grievance IDs.
- **Node 5 (`policy_gate`):** Deterministic DB-backed sensitivity, identity-hiding, critical-priority, prompt-injection, and outage guard forcing mandatory human review.
- **Node 6 (`priority_sla`):** **Workload-aware delay prediction** (`breach_probability`, `estimated_delay_days`, `pre_breach_warning_at` at 75% elapsed) from live open queue depth, active staff count, historical resolution hours, and breach rate.
- **Node 7 (`department_routing`):** Deterministic `Category` → `Department` + `Jurisdiction` mapping.
- **Node 8 (`action_workflow`):** Safe autonomous execution (`EXECUTED_SAFE`: route, assign least-loaded officer, append `GrievanceStatusHistory` + `AuditEvent`, queue `Notification` + officer email) strictly for policy-cleared, high-confidence LLM runs; all sensitive/uncertain/injection/outage runs remain `PROPOSED_SAFE` (`HUMAN_REVIEW_REQUIRED`).

*Implemented as a clean, auditable Python state pipeline (zero hidden chain-of-thought; does not import external `langgraph`). Proactive hourly `PRE_BREACH_75` + `SLA_BREACH` sweeps run via `.github/workflows/sla-escalation.yml` (`POST /api/v1/internal/cron/sla-escalations` with `X-Cron-Secret`) or optional `AUTO_ESCALATION_INTERVAL_MINUTES`.*

---

## Canonical 4-Login Architecture

To keep authentication secure, simple, and free of role-confusion bugs, JanMitra AI enforces **strictly `4` login roles** plus **1 non-login Guest path**:

| # | Role (`role` enum) | Merged Capabilities | Public Self-Signup? | Auth & MFA |
| :-: | :--- | :--- | :-: | :--- |
| **1** | **`Citizen`** (`citizen`) | Submit, track, `30`-min edit/withdraw, drafts, PDF exports, OTP account deletion | **Yes** (Email OTP on signup) | Email/Mobile + Password or Google Sign-In *(no routine login OTP)* |
| **2** | **`District / Municipal Admin`** (`district_municipal_admin`) | Merges *Officer + Dept Head + City/Taluka + District Admin* via granular permission flags | **No** | Official Email + Password + **Mandatory Email OTP MFA** (`5`-fail / `300s` lockout) |
| **3** | **`State Admin`** (`state_admin`) | Statewide oversight, escalations, managing District/Municipal accounts in scope | **No** | Official Email + Password + **Mandatory Email OTP MFA** (`5`-fail / `300s` lockout) |
| **4** | **`Developer Main Admin`** (`developer_main_admin`) | Merges *Super Admin + System/Developer Admin* (governance + infra/AI/Langfuse) | **No** | Official Email + Password + **Mandatory Email OTP MFA** (`5`-fail / `300s` lockout) |
| — | **`Guest`** *(No Login)* | Submit w/ mobile + email + **full media evidence (`10` images, `3` videos, `3` PDFs — no login blockage)**; track **1 grievance by Grievance ID only** | N/A | No account, no OTP, no mobile-number lookup |

- **Public Main Page (`CIT-01` — `APR-048`–`052`):** Faint **24-spoke Ashoka Chakra watermark background** → clean sticky solid header (**visible `Skip`/`A-/A/A+` removed**) w/ **GoI Emblem** + **Government of Maharashtra Seal** + **horizontal JanMitra logo** (`205×51→180×45` desktop) + nav + **4 big color-only theme circles (`#14475A` Peacock Blue DEFAULT · `#6E1F2E` Maroon · `#1A1A1A` Black · `#14233F` Midnight Navy)** + **Language Shutter dropdown (`[🌐 EN ▾]`)** + `Sign In` → **MahaDBT-style scrolling updates ticker** (**self-service editable ONLY by `state_admin` & `developer_main_admin`**) → **full-width Red Fort (Lal Qila) hero banner** w/ centered solid pill search/intake bar → **Official Leadership Banner** (**PM of India — `Shri Narendra Modi`** & **CM of Maharashtra — `Shri Devendra Fadnavis`**) → **Entry Options** (`Citizen Login / Register`, `Submit Without Login` w/ full media evidence enabled, `Track by Grievance ID`, subtle `Staff / Admin Login`) → 2-col Directory + `IN FOCUS` card. **100% mobile-responsive standalone web (`320px+`) + zero-app-update live sync from FastAPI for both Web & Mobile App.** *(Authorised assets required before live launch.)*
- **Zero public registration** for any administrative role.
- **One shared Staff/Admin login screen** (no role dropdown, no demo passwords — backend resolves role & permissions automatically).
- **In-dashboard `"Change My Password"` anytime** across **all 4 login roles** (`Current + New + Confirm`, online-only, Argon2id, audit log, email notice, optional other-session revoke).

---

## Visual Identity & Design Tokens

**Solid, velvety civic feel — strictly NO glassmorphism, NO `backdrop-filter: blur`, NO neon shine, and NO rainbow badges.**

| Role | Token | Hex | Preview / Usage |
| :--- | :--- | :--- | :--- |
| **Warm Cream Canvas** | `--jm-bg-cream` | `#FCF8F3` | Primary page & app background |
| **Ginger Cream Surface** | `--jm-bg-ginger-cream` | `#F4E9DC` | Secondary nav bar, AI advisory bands, table headers |
| **Almond Tint** | `--jm-bg-almond` | `#EFE1D1` | Grievance ID pills & subtle pressed states |
| **Pure Card Surface** | `--jm-surface` | `#FFFFFF` | Solid opaque cards, header & modals |
| **Warm Hairline Border** | `--jm-border-subtle` | `#E5D4C1` | Subtle `1px` dividers (`#C9B199` focus/strong) |
| **Primary Rich Maroon** | `--jm-primary-maroon` | `#6E1F2E` | Primary CTAs, Announcement Strip, Sidebar, Logo accent |
| **Deep Maroon Ink** | `--jm-text-primary` | `#2B181B` | High-contrast headings & body text (`AAA`) |
| **Semantic (Restrained)** | `ok` / `warn` / `danger` / `info` | `#1F6B4E` · `#9E5E12` · `#9A2228` · `#4A3F55` | Always paired with vector icon + text |

- **Typography:** `Manrope` (`300–800`) + `Lato` (`300, 400, 700, 900` + italic) + `Noto Sans Devanagari` fallback (`line-height >= 1.45` for Marathi/Hindi) + `.tabular-nums` on IDs, SLA timers, lockouts & KPIs.
- **Sticky Upper-Bar Horizontal Logo:** Desktop `205×51px → 180×45px` on scroll; Mobile `114×28px` beside hamburger menu; Mobile app header `32×32dp` emblem + wordmark split.
- **Interaction Discipline:** `ActionButton` 4-state (`Idle → Loading → 1200ms ✓ → Idle`, server-confirmed only) with synchronous double-click guard, Option-B vector arrows (`lucide-react` / `Feather`), `9` defensive UI states, `CopyableIdPill` (`1500ms`), `CharCounterInput` (`90%` warning), `beforeunload` dirty guard, `409` conflict reload, and `BroadcastChannel('jm-auth-logout')`.

---

## Quick Start (Verified Local Web + API Workspace)

**Prerequisites:** Node.js (`v24` verified, use `npm.cmd` on Windows PowerShell if `npm.ps1` is blocked) and Python `3.13` (`py -3` launcher).

### Backend — FastAPI (`backend/`)

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
Copy-Item .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### Frontend — Next.js (`frontend/web-app/`)

```powershell
cd frontend/web-app
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev          # http://localhost:3000
npm.cmd run typecheck    # TypeScript check
npm.cmd run test         # Vitest unit tests
npm.cmd run lint         # ESLint check
npm.cmd run build        # Production build
```

*(Note: Previous prototype preview folders were retired after preserving `favicon.svg`, voice-wave/ripple keyframes, and Ashoka Chakra wheel SVG geometry into `frontend/web-app/` and `web docs/JanMitra Design_System.md`.)*

---

## Repository Structure

```text
Janmitra/
├── README.md                                   # Project overview & workable quick start
├── LICENSE                                     # Repository license
├── .gitignore                                  # Protects secrets, node_modules, builds & caches
├── backend/                                    # FastAPI skeleton, envelope, security middleware & tests
├── frontend/
│   ├── shared/                                 # @janmitra/shared contracts (zero DOM/RN deps)
│   └── web-app/                                # Next.js App Router + TypeScript + apiClient (Phase 1)
├── mock data/                                  # Synthetic HackFusion 4 CSV pack (20/30/800 rows) + guide
├── web docs/                                   # Complete web specs + Phase 0 freeze + step-by-step build plan
└── app docs/                                   # Complete mobile app specs + step-by-step build plan
```

---

### Implemented Web Routes (`33` Next.js App Router Routes)

- **Public & Info:** `/`, `/help`, `/privacy`, `/terms`, `/rti`, `/accessibility`, `/track`
- **Auth & Security:** `/login`, `/register`, `/staff/login`, `/profile/security`
- **Intake & Citizen Portal:** `/submit`, `/submit/guest`, `/citizen`, `/citizen/drafts`, `/citizen/grievances`, `/citizen/grievances/[id]`, `/citizen/profile`
- **District / Municipal Admin:** `/admin/local`, `/admin/local/queue`, `/admin/local/grievances/[id]`, `/admin/local/insights`
- **State Admin & Updates Ticker (`APR-050`):** `/admin/state`, `/admin/state/announcements`, `/admin/state/admins`
- **Developer Main Admin (`SA-01`–`05`, `DEV-01`–`06`) & AI Trace (`ADM-09`):** `/admin/main`, `/admin/main/users`, `/admin/main/rbac`, `/admin/main/config`, `/admin/main/audit`, `/admin/main/ops`, `/admin/observability`

### Deferred Items & Known Limits

- **Playwright browser E2E:** Not installed in `frontend/web-app/package.json`; end-to-end Scenarios A, B, and C are automated at the API layer (`backend/tests/test_phase13_e2e_scenarios.py`) alongside `vitest`/jsdom component tests.
- **External production services (env-gated):** Live PostgreSQL `DATABASE_URL` + `pgvector`, SMTP transactional email, Google OAuth, ClamAV daemon, KMS AES-256-GCM envelope encryption (local demo uses placeholder prefix), Whisper/LLM API keys, and Langfuse keys (gracefully shows `"Observability not configured"`).
- **Mobile app (`app docs/`):** Documented and planned separately; React Native app code has not been scaffolded yet.
- **Cloud hosting / domain / DNS / SSL:** Deferred until explicitly requested.

---

## Complete Documentation Index

### Web Specification Suite (`12` Documents — [`web docs/`](./web%20docs))
- [PRD](./web%20docs/JanMitra%20PRD.md) · [TRD](./web%20docs/JanMitra%20TRD.md) · [App Flow](./web%20docs/JanMitra%20App%20Flow.md) · [Design System](./web%20docs/JanMitra%20Design_System.md)
- [Schema](./web%20docs/JanMitra%20Schema.md) · [Implementation Plan](./web%20docs/JanMitra%20ImplementationPlan.md) · [Tracker](./web%20docs/JanMitra%20Tracker.md) · [Rules](./web%20docs/JanMitra%20Rules.md)
- [Component Library](./web%20docs/JanMitra%20ComponentLibrary.md) · [Decisions](./web%20docs/JanMitra%20Decisions.md) · [Phase 0 Audit & Freeze](./web%20docs/JanMitra_Web_Phase0_Audit_and_Freeze.md) · [Web Step-by-Step Build Plan](./web%20docs/JanMitra_Web_StepByStep_Build_Plan.md)

### Mobile App Specification Suite (`11` Documents — [`app docs/`](./app%20docs))
- [Mobile App PRD](./app%20docs/JanMitra_AI_Mobile_App_PRD.md) · [01 TRD](./app%20docs/01_Mobile_TRD.md) · [02 App Flow](./app%20docs/02_Mobile_App_Flow.md) · [03 Design System](./app%20docs/03_Mobile_Design_System.md) · [04 Shared Schema & API](./app%20docs/04_Mobile_Shared_Schema_and_API.md)
- [05 Implementation Plan](./app%20docs/05_Mobile_Implementation_Plan.md) · [06 Tracker](./app%20docs/06_Mobile_Tracker.md) · [07 Rules & Security](./app%20docs/07_Mobile_Rules_and_Security.md) · [08 Component Library](./app%20docs/08_Mobile_Component_Library.md) · [09 Decisions](./app%20docs/09_Mobile_Decisions.md) · [Mobile Step-by-Step Build Plan](./app%20docs/JanMitra_MobileApp_StepByStep_Build_Plan.md)

---

## Planned Backend Environment Variables (`.env.example` Reference)

When scaffolding the FastAPI backend, provide placeholders only — **never commit real secrets**:

```dotenv
APP_ENV=development
APP_PROFILE=hackfusion_demo          # production | hackfusion_demo
APP_SECRET_KEY=replace_me
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/janmitra
LLM_PROVIDER=                        # openai | gemini (pick one)
LLM_API_KEY=
LLM_MODEL=
WHISPER_PROVIDER=local               # local | api
LANGFUSE_PUBLIC_KEY=
LANGFUSE_SECRET_KEY=
LANGFUSE_HOST=
VECTOR_STORE=pgvector
CORS_ORIGINS=http://localhost:3000
MOCK_WEBHOOK_BASE_URL=http://localhost:8000/mock-webhooks
```

---

## Security, Privacy & Governance

- **Session & Token Storage:** Web uses `HttpOnly`, `Secure`, `SameSite` cookies + CSRF protection (**zero auth tokens in `localStorage`/`sessionStorage`**); Mobile uses hardware-backed **`expo-secure-store`**.
- **Password & Abuse Protection:** `Argon2id` hashing (never trim passwords), `5`-attempt / `300s` lockout countdown, rate limiting, and mandatory Email OTP MFA for all 3 admin roles.
- **Injection & Prompt Defence:** Parameterised ORM queries, untrusted-input treatment for citizen text/OCR/RAG documents, SSRF blocking, strict CORS, and fail-closed malware scanning before AI processing.
- **Compliance Alignment:** Designed around India **DPDP Act 2023 / DPDP Rules 2025**, **CERT-In 6-hour cyber-incident assessment**, **WCAG 2.2 AA**, immutable audit logs, and exposed-credential **revoke + rotate** policy.
- **Dual-Profile Separation:** `production` enforces `v5.4` read-only tracking and Email-only notifications; `hackfusion_demo` enables the feature-flagged citizen dispute/reopen loop and local mock `notification_outbox` / webhook adapters.

---

## License

This project is licensed under the terms of the [LICENSE](./LICENSE) file included in this repository.

---

<p align="center">
  <strong>Made by Gous Khan</strong>
</p>
