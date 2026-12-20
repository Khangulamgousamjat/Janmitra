<div align="center">

# JanMitra AI

### *Listens clearly. Understands carefully. Routes responsibly.*

**AI-Powered, Multilingual, Agentic Public Grievance Redressal Ecosystem**  
**Team SPARTANS · HackFusion 4**

[![Status](https://img.shields.io/badge/Status-Specs%20Complete%20%7C%20UI%20Starter%20Included-6E1F2E?style=flat-square)](#current-repository-status)
[![Languages](https://img.shields.io/badge/Languages-Marathi%20%7C%20Hindi%20%7C%20English-F4E9DC?style=flat-square&labelColor=2B181B)](#key-capabilities)
[![Logins](https://img.shields.io/badge/Auth%20Model-4%20Logins%20%2B%20Guest%20ID-6E1F2E?style=flat-square)](#canonical-4-login-architecture)
[![Security](https://img.shields.io/badge/Security-Email%20OTP%20MFA%20%7C%20HttpOnly%20%7C%20DPDP-1F6B4E?style=flat-square)](#security-privacy--governance)
[![Design](https://img.shields.io/badge/Palette-Maroon%20%26%20Ginger%20Cream%20(No%20Glass)-6E1F2E?style=flat-square)](#visual-identity--design-tokens)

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
| **Root / Web Specification Suite (`10` docs)** | **Complete & Synced (`v3`)** | Repository root (`JanMitra_AI_*.md`) |
| **React Native + `@janmitra/shared` Mobile Suite (`10` docs)** | **Complete & Synced (`v3`)** | [`mobile-app/`](./mobile-app) |
| **Web UI Full Starter (TanStack Start + React 19 + Tailwind + shadcn/ui + Vitest)** | **Run-ready UI Starter** | [`janmitra-project ui + all/`](./janmitra-project%20ui%20+%20all) |
| **Lightweight Web UI Snapshot (TanStack Router + Vite)** | **Run-ready UI Preview** | [`janmitra only ui/`](./janmitra%20only%20ui) |
| **FastAPI Backend, LangGraph Workflow, PostgreSQL Migrations & Expo Binary** | **Planned (fully specified in TRD/Schema/PRD)** | Next implementation phase |

*This README documents strictly what exists in this repository today and what is planned — no simulated backend integrations or unexecuted tests are claimed as complete.*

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

## Agentic Workflow (8-Node LangGraph Pipeline)

```mermaid
flowchart LR
    A["Citizen Input\n(Text / Voice + Evidence)"] --> B["1. Intake Agent\n(Language, Whisper, Extract)"]
    B --> C["Citizen Review\n+ 3 Declarations"]
    C --> D["2. Classification Agent\n(Category + Evidence Adv.)"]
    D --> E["3. RAG / Context Agent\n(Approved Policy + History)"]
    D --> F["4. Duplicate Agent\n(Incident Linking — Staff Only)"]
    E --> G["5. Policy & Compliance Gate\n(Deterministic Rule IDs)"]
    F --> G
    G -->|"Sensitive / Low Conf"| H["Human Review Queue"]
    G -->|"Permitted"| I["6. Priority & SLA Agent\n(Severity / Breach Risk)"]
    I --> J["7. Department Routing\n(Ward → Taluka → District)"]
    J --> K["8. Action & Workflow Agent\n(Validated Tools + Audit)"]
    K --> L["Backend Commit\n& Progress Timeline"]
```

*Encapsulates all 12 PRD sub-capabilities cleanly inside 8 deterministic LangGraph nodes with typed Pydantic envelopes, `route_and_respond` delegation telemetry, and bounded exponential backoff + jitter (`retry_with_backoff`) for transient failures only.*

---

## Canonical 4-Login Architecture

To keep authentication secure, simple, and free of role-confusion bugs, JanMitra AI enforces **strictly `4` login roles** plus **1 non-login Guest path**:

| # | Role (`role` enum) | Merged Capabilities | Public Self-Signup? | Auth & MFA |
| :-: | :--- | :--- | :-: | :--- |
| **1** | **`Citizen`** (`citizen`) | Submit, track, `30`-min edit/withdraw, drafts, PDF exports, OTP account deletion | **Yes** (Email OTP on signup) | Email/Mobile + Password or Google Sign-In *(no routine login OTP)* |
| **2** | **`District / Municipal Admin`** (`district_municipal_admin`) | Merges *Officer + Dept Head + City/Taluka + District Admin* via granular permission flags | **No** | Official Email + Password + **Mandatory Email OTP MFA** (`5`-fail / `300s` lockout) |
| **3** | **`State Admin`** (`state_admin`) | Statewide oversight, escalations, managing District/Municipal accounts in scope | **No** | Official Email + Password + **Mandatory Email OTP MFA** (`5`-fail / `300s` lockout) |
| **4** | **`Developer Main Admin`** (`developer_main_admin`) | Merges *Super Admin + System/Developer Admin* (governance + infra/AI/Langfuse) | **No** | Official Email + Password + **Mandatory Email OTP MFA** (`5`-fail / `300s` lockout) |
| — | **`Guest`** *(No Login)* | Submit w/ mobile + email; track **1 grievance by Grievance ID only** | N/A | No account, no OTP, no mobile-number lookup |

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

## Quick Start (Workable Commands for Included UI Projects)

**Prerequisites:** Node.js (`18+` recommended) and `npm` (or `bun` for the full starter which ships `bun.lock`).

### Option 1 — Full Web UI Starter (`janmitra-project ui + all/`)
Includes **TanStack Start, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (Radix), Recharts, React Hook Form + Zod, ESLint, Prettier, and Vitest**.

```bash
git clone https://github.com/Khangulamgousamjat/Janmitra.git
cd Janmitra/"janmitra-project ui + all"
npm install
npm run dev
```

Available verified scripts in `janmitra-project ui + all/package.json`:

```bash
npm run dev         # Start local Vite dev server
npm run build       # Production build
npm run build:dev   # Development-mode build
npm run preview     # Preview built bundle locally
npm run lint        # Run ESLint
npm run format      # Format with Prettier
npm test            # Run Vitest unit tests
```

### Option 2 — Lightweight UI Preview (`janmitra only ui/`)

```bash
cd Janmitra/"janmitra only ui"
npm install
npm run dev         # Start Vite dev server
npm run build       # Production build
npm run preview     # Preview built bundle
```

---

## Repository Structure

```text
Janmitra/
├── README.md                                   # Project overview & workable quick start
├── LICENSE                                     # Repository license
├── .gitignore                                  # Protects secrets, node_modules, builds & caches
├── JanMitra_AI_Complete_Consolidated_PRD.md    # Master PRD (Priorities 1–9, Web + AI + UX + Rules)
├── JanMitra_AI_TRD.md                          # Technical Requirements Document (FastAPI, LangGraph, APIs)
├── JanMitra_AI_App_Flow_Documentation.md       # Screen-by-screen journeys & Mermaid diagrams
├── JanMitra_AI_04_Design_System.md             # Palette, typography, spacing, micro-UX & WCAG 2.2 AA
├── JanMitra_AI_05_Schema.md                    # Normalized PostgreSQL + pgvector ER schema
├── JanMitra_AI_06_ImplementationPlan.md        # Stages A–H + HackFusion 15-phase + Mobile M1–M5
├── JanMitra_AI_07_Tracker.md                   # Honest task, risk & release-gate tracker
├── JanMitra_AI_08_Rules.md                     # Business logic, security, AI & coding-agent rules
├── JanMitra_AI_09_ComponentLibrary.md          # Web, Mobile & @janmitra/shared component specs
├── JanMitra_AI_10_Decisions.md                 # Approved & open decision register (APR-001..046)
├── mobile-app/                                 # Complete 10-doc React Native (Expo) + Shared suite
│   ├── JanMitra_AI_Mobile_App_PRD.md
│   ├── 01_Mobile_TRD.md
│   ├── 02_Mobile_App_Flow.md
│   ├── 03_Mobile_Design_System.md
│   ├── 04_Mobile_Shared_Schema_and_API.md
│   ├── 05_Mobile_Implementation_Plan.md
│   ├── 06_Mobile_Tracker.md
│   ├── 07_Mobile_Rules_and_Security.md
│   ├── 08_Mobile_Component_Library.md
│   └── 09_Mobile_Decisions.md
├── janmitra-project ui + all/                  # Full TanStack Start + shadcn/ui + Vitest web UI starter
└── janmitra only ui/                           # Lightweight TanStack Router + Vite web UI snapshot
```

---

## Complete Documentation Index

### Root / Web Specification Suite (`10` Documents)
- [Master Consolidated PRD](./JanMitra_AI_Complete_Consolidated_PRD.md) — Complete Priorities `1–9` (AI Agents, Roles, Auth, Intake, Workflows, Architecture, Security/DPDP, Acceptance Gates, Universal Coding Agent Rules)
- [TRD](./JanMitra_AI_TRD.md) — Backend/API/LangGraph/Retry/Observability architecture & Mermaid diagrams
- [App Flow Documentation](./JanMitra_AI_App_Flow_Documentation.md) — `39` screen flows, 4-login routing & recovery paths
- [04 · Design System](./JanMitra_AI_04_Design_System.md) — Maroon/Cream/Ginger-Cream tokens, `Manrope`/`Lato`, no-glass scale & micro-UX
- [05 · Database Schema](./JanMitra_AI_05_Schema.md) — PostgreSQL + `pgvector` tables, optimistic locking (`409`) & RLS
- [06 · Implementation Plan](./JanMitra_AI_06_ImplementationPlan.md) — Phased execution roadmap & verification gates
- [07 · Project Tracker](./JanMitra_AI_07_Tracker.md) — Task register, risks & milestone status
- [08 · System Rules](./JanMitra_AI_08_Rules.md) — Testable rules (`GEN`, `IAM`, `RBAC`, `INT`, `FILE`, `AI`, `HUM`, `SLA`, `AUD`, `SEC`, `UX`)
- [09 · Component Library](./JanMitra_AI_09_ComponentLibrary.md) — Reusable Web, Mobile & `@janmitra/shared` components
- [10 · Decision Register](./JanMitra_AI_10_Decisions.md) — Approved decisions (`APR-001`–`APR-046`) & open config log

### Mobile App Specification Suite (`10` Documents — Expo / React Native `0.74.5` + `@janmitra/shared`)
- [Mobile App PRD](./mobile-app/JanMitra_AI_Mobile_App_PRD.md) · [01 TRD](./mobile-app/01_Mobile_TRD.md) · [02 App Flow](./mobile-app/02_Mobile_App_Flow.md) · [03 Design System](./mobile-app/03_Mobile_Design_System.md) · [04 Shared Schema & API](./mobile-app/04_Mobile_Shared_Schema_and_API.md)
- [05 Implementation Plan](./mobile-app/05_Mobile_Implementation_Plan.md) · [06 Tracker](./mobile-app/06_Mobile_Tracker.md) · [07 Rules & Security](./mobile-app/07_Mobile_Rules_and_Security.md) · [08 Component Library](./mobile-app/08_Mobile_Component_Library.md) · [09 Decisions](./mobile-app/09_Mobile_Decisions.md)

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
