# JanMitra AI — Documentation Hub (`Documentation/`)

> **Listens clearly. Understands carefully. Routes responsibly.**  
> Team **SPARTANS** · HackFusion 4 · Multilingual, Policy-Grounded, Agentic Public Grievance Redressal Ecosystem

---

## Folder Contents

| File / Folder | Purpose |
| :--- | :--- |
| **[`README.md`](./README.md)** | Master documentation index (this file) |
| **[`Project_Overview.pdf`](./Project_Overview.pdf)** | 6-page executive project overview PDF (problem, solution, architecture, 8-step AI pipeline, Extensions 01–07 incl. Multi-Dept Job Scheduling & Clash Handling, security, performance, and judge demo flow) |
| **[`Architecture_Diagram.png`](./Architecture_Diagram.png)** | High-resolution (`3200×1800`) system architecture diagram covering clients, security gateway, FastAPI backend, 8-node AI pipeline, data/AI/Langfuse layer, and Extensions 01–07 |
| **[`JanMitra_AI_Architecture_And_Working video .mp4`](./JanMitra_AI_Architecture_And_Working%20video%20.mp4)** | Full cinematic animated explainer movie (`1280×720`, `24fps`, ~6 min 50 sec, `24.6 MB`) with **17 animated scenes**, smooth Ken Burns camera pans/zooms across real `Demo/` app screenshots & Indian civic photos, browser & smartphone frames, animated 8-step AI pipeline pulse, Hack Shield laser scan, live **sliding Gantt Job Scheduler (Ext 03)**, synced cinema subtitles, softer ambient soundtrack, and warm Indian male **`en-IN-PrabhatNeural`** narration |
| **[`web docs/`](./web%20docs/)** | Complete **Web App** specification suite (**14 documents**: PRD, TRD, Schema, Design System, Component Library, App Flow, Rules, Decisions, Implementation Plan, Tracker, Agentic AI Architecture, Phase 0 Audit, Build Plan, Updates) |
| **[`app docs/`](./app%20docs/)** | Complete **Mobile App** specification suite (**14 documents**: Mobile TRD, App Flow, Design System, Shared Schema & API, Implementation Plan, Tracker, Rules & Security, Component Library, Decisions, Mobile PRD, Build Plan, M0 Audit, M11 QA Report, Updates) |

---

## Live Deployments & Links

| Service | URL |
| :--- | :--- |
| **Web Portal (Vercel)** | https://janmitra-gk.vercel.app |
| **Backend API (Render)** | https://janmitra-gzz8.onrender.com |
| **API Health Check** | https://janmitra-gzz8.onrender.com/api/v1/health |
| **Staff AI Trace Explorer** | https://janmitra-gk.vercel.app/traces |
| **8-Node AI Pipeline Trace** | https://janmitra-gk.vercel.app/admin/observability |
| **Requirements Traceability Matrix** | [`../TRACEABILITY_MATRIX.md`](../TRACEABILITY_MATRIX.md) |
| **Job Schedule & Clashes Board** | https://janmitra-gk.vercel.app/admin/local/schedule |
| **Source Code Repository (Primary)** | https://github.com/Khangulamgousamjat/Janmitra |
| **Judges Evaluation Repository** | https://github.com/Khangulamgousamjat/Team-Spartans |

---

## Quick Map to Web Documentation (`web docs/`)

- `AGENTIC_AI_ARCHITECTURE.md` — 8-node AI pipeline v2, semantic RAG, GPS duplicates, delay forecast, safe dispatch & Langfuse tracing
- `JanMitra PRD.md` — Full product requirements & user stories
- `JanMitra TRD.md` — Technical requirements, API contracts, security & deployment
- `JanMitra Schema.md` — Relational database schema & enums
- `JanMitra Design_System.md` — Locked civic color palette (Peacock Blue default + 3 themes), typography & spacing
- `JanMitra ComponentLibrary.md` — Reusable UI components (`ShutterSelect`, `StateComboBox`, `ThemedAudioPlayer`, `ThemedVideoPlayer`, `ActionButton`, etc.)
- `JanMitra App Flow.md` — Complete screen flows for Citizen, Guest, Local Admin, State Admin & Developer Main Admin
- `JanMitra Rules.md` & `JanMitra Decisions.md` — Governance rules, ethics guardrails & architecture decisions
- `JanMitra ImplementationPlan.md`, `JanMitra Tracker.md`, `JanMitra_Web_StepByStep_Build_Plan.md`, `JanMitra_Web_Phase0_Audit_and_Freeze.md`, `UPDATES.md`

---

## Quick Map to Mobile App Documentation (`app docs/`)

- `01_Mobile_TRD.md` — React Native / Expo technical architecture
- `02_Mobile_App_Flow.md` — Navigation & citizen/guest intake flows
- `03_Mobile_Design_System.md` — Shared tokens & native accessibility rules
- `04_Mobile_Shared_Schema_and_API.md` — `@janmitra/shared` contract with FastAPI
- `05_Mobile_Implementation_Plan.md` & `06_Mobile_Tracker.md` — Phase M0–M11 progress
- `07_Mobile_Rules_and_Security.md` — Secure storage, Bearer auth & validation
- `08_Mobile_Component_Library.md` & `09_Mobile_Decisions.md` — Native inputs, voice recorder, evidence picker & decisions
- `JanMitra_AI_Mobile_App_PRD.md`, `JanMitra_MobileApp_StepByStep_Build_Plan.md`, `M0_Contract_Audit_and_Open_Config.md`, `M11_QA_and_Release_Readiness_Report.md`, `UPDATES.md`

---

## Latest Verified Project Snapshot

- **Web Frontend (`frontend/web-app/`):** Next.js 15 (`42` routes, including `/admin/local/schedule` Job Schedule & Clashes Gantt board), `127/127` `.ts`/`.tsx` files pass strict TypeScript check (`strict: true`, `noUncheckedIndexedAccess: true`), `0` native `<select>` elements, `0` broken internal links, `0` hover/scrollbar conflicts, unified JanMitra shutter dropdowns, direct PNG + PDF mobile-friendly receipts, custom audio/video players, and live EN / HI / MR / Hinglish talking AI voice call.
- **Backend API (`backend/app/`):** FastAPI (`84/84` Python files clean, `9` Alembic migrations `0001..0009`), deterministic 5-clash Job Scheduler (`task_scheduler_service.py`: Sequence, Site/GPS 150m, Anti-Re-Digging, Safety Hazard, Crew/Equipment Cap + Anti-Starvation Guard), batched `IN(...)` queries across `/officer/queue`, `/agents/runs`, `/public/traces`, duplicate candidates & incident groups, single-query scalar `COUNT(*)` overviews, threadpool + 60s TTL cache on public reference routes, 30s static role-permission cache, `GZipMiddleware`, WAF, rate limiting, Email OTP MFA for staff, and OTel OTLP Langfuse tracing.
- **Mobile App (`frontend/mobile-app/`):** React Native + Expo (`@janmitra/shared` tokens & API types), voice note capture, native evidence picker, theme swatches, language shutter, and EAS preview build config.

---

*Note: `web docs/` and `app docs/` are mirrored inside `Documentation/` so evaluators and readers can browse the complete documentation package in one place.*
