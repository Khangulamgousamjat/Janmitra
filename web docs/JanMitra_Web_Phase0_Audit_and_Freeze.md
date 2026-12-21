# JANMITRA AI — Web Phase 0 Deep Audit & Freeze Record

> **Phase:** **Phase 0 ONLY** (Pre-Build Audit, Decisions Freeze, Environment Check & Asset Checklist)  
> **Scope:** **Website Only** (`frontend/web-app/` + `backend/` + optional `frontend/shared/`). Mobile app (`app docs/`) stays separate for later.  
> **Status:** **Phase 0 Audit Completed — Ready for Phase 1 Approval** *(zero application code or scaffolding generated yet!)*  
> **Date:** 21 December 2026

---

## 1. Locked Phase 0 Architecture Decisions (Confirmed by Project Owner)

| Decision Area | Locked Choice for Website Build | Reference IDs |
| :--- | :--- | :--- |
| **Frontend Framework** | **Fresh Next.js (App Router + TypeScript)** at `frontend/web-app/` *(legacy preview folder retired after preserving `favicon.svg`, voice-wave/ripple keyframes & Ashoka Chakra SVG geometry)* | `TEC-001` · `TEC-021` (**Approved**) |
| **UI System & Theme** | Tailwind CSS + accessible components, **solid no-glass design**, **4-color circular theme switcher** (**`#14475A` Peacock Blue DEFAULT**, `#6E1F2E` Maroon, `#1A1A1A` Black, `#14233F` Midnight Navy — zero text names, persisted `janmitra_theme_v1`), Language Shutter (`[🌐 EN ▾]`), faint **24-spoke Ashoka Chakra backdrop**, **Updates Ticker** (`state_admin` & `developer_main_admin` editable only), **Red Fort hero + GoI Emblem + MH Seal + PM & CM leadership strip**, **100% mobile-responsive standalone web** | `TEC-002` · `APR-044`–`052` (**Approved**) |
| **Backend Framework** | **Python + FastAPI + Pydantic + SQLAlchemy 2.x + Alembic** at `backend/` | `TEC-003` (**Approved**) |
| **Database & Vector Store** | **PostgreSQL + `pgvector`** behind replaceable `DATABASE_URL` in `.env` — **hosting/provider NOT finalized yet** (works seamlessly with **Supabase** or local/managed PostgreSQL later without rewriting code) | `TEC-004` · `TEC-005` (**Adapter Locked / Hosting Open**) |
| **Default `APP_PROFILE`** | **`hackfusion_demo`** during build & demo testing *(enables feature-flagged citizen dispute/reopen + local mock `notification_outbox` / webhooks; `production` profile stays env-switchable enforcing `v5.4` read-only timeline & email-only)* | `APR-033` · `APR-035` (**Approved**) |
| **AI Orchestration** | **LangGraph — 8 deterministic nodes** encapsulating all 12 PRD sub-capabilities with typed Pydantic envelopes, `retry_with_backoff`, and deterministic Policy Gate | `TEC-006` · `APR-034` (**Approved**) |
| **LLM Provider Strategy** | **Replaceable adapter supporting BOTH Google Gemini & OpenAI** (no vendor lock-in!) — benchmark both on Marathi, Hindi, and English cases from `mock_grievance_history.csv` before choosing the production default. **No proprietary vendor hardcoded.** | `TEC-007` (**Adapter Locked / Benchmark Next**) |
| **Speech-to-Text (STT)** | **Whisper** behind replaceable adapter (`WHISPER_PROVIDER=local \| api`) supporting `mr-IN`, `hi-IN`, `en-IN` | `TEC-008` (**Approved**) |
| **Embeddings** | Derived `pgvector` index from `mock_grievance_history.csv` + approved policy docs (model benchmarked on multilingual retrieval) | `TEC-009` (**Open Benchmark**) |
| **AI Observability** | **Langfuse** (preferred per PRD & HackFusion Guide p. 3; **zero hidden chain-of-thought**; graceful `"Observability not configured"` fallback until keys are supplied) | `TEC-013` · `APR-043` (**Approved**) |
| **Email / OTP Provider** | **Real SMTP / transactional email provider** configured via `.env` placeholders *(project owner will supply real credentials locally — **zero real secrets committed to Git**)* | `TEC-018` (**Env-Configured**) |
| **Auth & Login Model** | **4 canonical login roles** (`citizen`, `district_municipal_admin`, `state_admin`, `developer_main_admin`) + **non-login Guest path** (full `10/3/3` media evidence upload with **zero login blockage** per `APR-047`); Web uses **`HttpOnly`, `Secure`, `SameSite` cookies + CSRF** (**zero auth tokens in `localStorage`/`sessionStorage`**); `Change My Password` anytime for all 4 roles | `APR-036` · `APR-037` · `APR-045` · `APR-047` (**Approved**) |
| **Online Hosting / Deploy** | **Deferred** (Vercel / Cloud Run / Render / Supabase discussed after core build passes) | `TEC-014` · `TEC-015` (**Deferred**) |

---

## 2. Local Machine Environment Audit (Verified 21 Dec 2026)

| Tool / Check | Result | Impact & Action Needed |
| :--- | :--- | :--- |
| **Node.js** | `v24.21.0` (`C:\Program Files\nodejs\node.exe`) | Ready for Next.js (`frontend/web-app/`). |
| **npm** | Available (`C:\Program Files\nodejs\npm.ps1`) | Ready for package install & scripts. |
| **Bun** | `NOT FOUND` | Not required — use `npm` for `frontend/web-app/`. |
| **Python (`py` launcher)** | **`Python 3.13.15`** (`C:\Users\Xerox\AppData\Local\Programs\Python\Launcher\py.exe`) | Ready! **Important:** `python` currently triggers the Windows Store alias — use **`py -3 -m venv .venv`** and **`.venv\Scripts\python.exe`** in Phase 1 commands. |
| **PostgreSQL (`psql`)** | `NOT FOUND` | Needed by **Phase 2 (Migrations & Seeding)** — choose either a **Supabase PostgreSQL URL**, local Windows PostgreSQL + `pgvector`, or Docker Desktop before running Phase 2 migrations. |
| **Docker** | `NOT FOUND` | Optional — only needed if running PostgreSQL/`pgvector`/Redis locally via Docker Compose. |
| **Git** | `git version 2.55.0.windows.5` | Ready. |
| **Brand Assets Folder** | `public/assets/brand/` **does not exist yet** | User must supply authorised assets (or approve labelled placeholders) — see §5 below. |

---

## 3. Verified Hackathon Dataset Pack (`mock data/`)

Cross-checked directly against [`../mock data/HackFusion_Dataset_Guide.pdf`](../mock%20data/HackFusion_Dataset_Guide.pdf) and [`../mock data/README_dataset_notes.txt`](../mock%20data/README_dataset_notes.txt):

| File | Rows | Role in JanMitra | Join Keys & Rules |
| :--- | :---: | :--- | :--- |
| `grievance_category_master.csv` | **30** | **Authoritative category policy source of truth** | `category_id` (PK), `responsible_department_id` → `department_directory.department_id`. Contains `sensitive`, `identity_hiding`, `default_priority`, `sla_days`, `auto_resolution_allowed`. **Never hardcode policy!** |
| `department_directory.csv` | **20** | Sample department routing & mock channels | `department_id` (PK). All 20 entries use `.invalid` demo emails & `MOCK-WEBHOOK-*` IDs (`is_real_contact=False`) — **never make real outbound requests!** |
| `mock_grievance_history.csv` | **800** | Synthetic RAG retrieval, similarity & SLA analysis | `category_id` → Category Master; `department_id` → Department Directory. Tagged `data_origin=SYNTHETIC_DEMO` — **supporting evidence only, never policy!** |

**Mandatory HackFusion 4.0 Demo Safety Rules (from Dataset Guide p. 2–3):**
- Sensitive & identity-hiding cases (`C010`, `C017`, `C018`, `C026`, `C030`) MUST stay in human review and **never auto-close**.
- Never auto-reject a grievance or adjudicate legal liability via AI.
- Never silently merge duplicate complaints — preserve every individual Grievance ID.
- Never expose personal identifiers or precise locations in public dashboards/maps.
- Demo must cover **3 scenarios**: (A) routine permitted workflow, (B) sensitive human-review blocked case, (C) duplicate cluster / likely-SLA-breach alert.
- Provide a **Langfuse/LangSmith trace link config path** for judging (never fabricate a URL if unconfigured).

---

## 4. Planned `.env.example` Blueprint (Placeholders ONLY — Zero Real Secrets!)

### `backend/.env.example`
```dotenv
APP_ENV=development
APP_PROFILE=hackfusion_demo            # hackfusion_demo | production
APP_SECRET_KEY=replace_with_random_64_hex
CORS_ORIGINS=http://localhost:3000

# Database (PostgreSQL + pgvector — Supabase or local/managed)
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/janmitra
DB_SCHEMA=public

# Auth & Security (configure exact policy before production!)
JWT_SIGNING_KEY=replace_with_random_64_hex
COOKIE_SECURE=false                    # true in HTTPS production
COOKIE_SAMESITE=lax
AUTH_LOCKOUT_MAX_ATTEMPTS=5            # reference baseline — configurable
AUTH_LOCKOUT_SECONDS=300               # reference baseline — configurable
OTP_EXPIRY_SECONDS=600                 # placeholder — confirm before prod
OTP_RESEND_COOLDOWN_SECONDS=60         # placeholder — confirm before prod

# Real SMTP / Transactional Email (supply real credentials locally — NEVER commit!)
EMAIL_PROVIDER=smtp                    # smtp | mock_outbox
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_USE_TLS=true
EMAIL_FROM_ADDRESS=
EMAIL_FROM_NAME=JanMitra AI

# Replaceable AI Adapters (benchmark Gemini & OpenAI on mr/hi/en)
LLM_PROVIDER=                          # gemini | openai
GEMINI_API_KEY=
GEMINI_MODEL=
OPENAI_API_KEY=
OPENAI_MODEL=
WHISPER_PROVIDER=api                   # local | api
EMBEDDING_PROVIDER=                    # gemini | openai | local
EMBEDDING_MODEL=

# AI Observability (Langfuse — leave empty for graceful "Observability not configured")
LANGFUSE_PUBLIC_KEY=
LANGFUSE_SECRET_KEY=
LANGFUSE_HOST=

# Storage & Malware Scan
STORAGE_BACKEND=local_private          # local_private | s3 | supabase_storage | r2
STORAGE_BUCKET=
STORAGE_LOCAL_ROOT=./private_uploads
MALWARE_SCAN_MODE=fail_closed          # clamav | mock_dev (never skip in prod!)

# Demo Mock Webhook Outbox (used ONLY in hackfusion_demo)
MOCK_WEBHOOK_BASE_URL=http://localhost:8000/mock-webhooks

# Bootstrap Developer Main Admin (CLI seed ONLY — never hardcode in source!)
BOOTSTRAP_ADMIN_EMAIL=
BOOTSTRAP_ADMIN_NAME=
BOOTSTRAP_ADMIN_PASSWORD=
```

### `frontend/web-app/.env.example`
```dotenv
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_APP_PROFILE=hackfusion_demo
NEXT_PUBLIC_GOOGLE_CLIENT_ID=          # optional until Google OAuth configured
```

---

## 5. Open Configurable Policy Values — Do Not Invent in Code!

Confirm/finalize these before **Phase 2 / Phase 5 / Production Launch**:
- [ ] **Exact PostgreSQL target** for Phase 2 migrations (Supabase URL vs local PostgreSQL+`pgvector` vs Docker).
- [ ] **Exact SMTP credentials** (host, port, sender email, app password) placed strictly in local `backend/.env` (never committed!).
- [ ] **Exact LLM / Embedding API keys** (Gemini and/or OpenAI) for Phase 8 benchmarking.
- [ ] **Exact file size caps (bytes)** per image, MP4 video, PDF, and max voice audio duration (seconds). *(Counts are already locked: `10` images, `3` videos, `3` PDFs — including Guests with zero login blockage per `APR-047`.)*
- [ ] **Exact password complexity rule**, JWT/session TTL, inactivity timeout, and retention/deletion policy.
- [ ] **Google OAuth Client ID/Secret** (needed only for Google Sign-In flow in Phase 5).
- [ ] **Langfuse keys & judge-accessible project URL** (needed for live trace link in Phase 8/13).
- [ ] **Written authority sign-offs** before live public launch: broad Officer citizen-detail visibility (`v8.8 §30.4`), Privacy Policy/Terms (`en`/`hi`/`mr`), CERT-In 6-hr incident owner, and official government emblem/seal/portrait authorisation (`APR-048`).

---

## 6. Brand & Official Asset Checklist (`frontend/web-app/public/assets/brand/`)

| Filename | Purpose | Current Status | Notes |
| :--- | :--- | :---: | :--- |
| `india-emblem.png` | Government of India Emblem (header left) | **Pending User File** | Uploaded earlier in chat — save locally & confirm govt. authorisation for live launch. |
| `maharashtra-seal.png` | Government of Maharashtra Seal (header left) | **Pending User File** | Uploaded earlier in chat — save locally & confirm govt. authorisation for live launch. |
| `red-fort-banner.jpg` | Red Fort (Lal Qila) hero backdrop | **Pending User File** | Uploaded earlier in chat — optimise for fast mobile/desktop LCP. |
| `leader-pm-india.jpg` | Hon'ble PM of India (`Shri Narendra Modi`) | **Pending User File** | Authorised official portrait required for live launch (clean placeholder slot until added). |
| `leader-cm-maharashtra.jpg` | Hon'ble CM of Maharashtra (`Shri Devendra Fadnavis`) | **Pending User File** | Authorised official portrait required for live launch (clean placeholder slot until added). |
| `janmitra-logo-horizontal.svg` | Horizontal sticky header logo (`205×51→180×45` desktop / `114×28` mobile) | **Pending Final Asset** | SVG/PNG horizontal lockup pairing cleanly with `#14475A`, `#6E1F2E`, `#1A1A1A`, `#14233F`. |

---

## 7. Explicit Scope Guardrails (Never Build These!)
- **NO** React Native mobile app code yet (lives separately in `../app docs/`).
- **NO** Firebase/Firestore client writes or auth tokens in `localStorage`/`sessionStorage`.
- **NO** public registration for any admin role (`district_municipal_admin`, `state_admin`, `developer_main_admin`).
- **NO** glassmorphism / `backdrop-filter: blur`, **NO** visible `Skip to Main Content` or `A-/A/A+` bar, **NO** text names under the 4 theme circles.
- **NO** citizen duplicate question/blocker (`PRD v6.0`).
- **NO** medical/pharmacy/prescription/ABHA/e-commerce logic (`PRD §1.9`).
- **NO** hardcoded demo passwords (`SEC-16`) or fake outbound calls to `.invalid` / `MOCK-WEBHOOK-*` contacts.

---

## 8. Phase 0 Exit Gate Sign-Off

- [x] Frontend framework locked (**Next.js App Router + TypeScript** at `frontend/web-app/`).
- [x] Backend stack locked (**FastAPI + SQLAlchemy 2.x + Alembic + PostgreSQL + `pgvector`**, replaceable `DATABASE_URL`).
- [x] `APP_PROFILE` locked (**`hackfusion_demo`** default for build/demo; `production` toggleable).
- [x] AI strategy locked (replaceable **Gemini + OpenAI** + **Whisper** + **Langfuse** adapters, benchmark-driven).
- [x] Email strategy locked (**Real SMTP** via local `.env` placeholders).
- [x] Local tools audited honestly (Node `v24.21.0`, `npm`, Python `3.13.15` via `py`, Git `2.55.0`; `psql`, `docker`, `bun` absent).
- [x] Official CSV pack verified (`30` categories, `20` departments, `800` synthetic history rows + join keys).
- [x] `.env.example` blueprint & open config register recorded with zero fake/invented secrets.
- [x] Brand asset checklist & scope guardrails locked.

**Next Step:** Say **"Start Phase 1"** to scaffold `backend/` (FastAPI skeleton + health/envelope/security middleware) and `frontend/web-app/` (Next.js App Router + TypeScript skeleton + API client core).
