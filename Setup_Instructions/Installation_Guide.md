# JanMitra AI — Complete Installation & Deployment Guide

> Follow this step-by-step guide to run **JanMitra AI** locally (Backend API, Next.js Web App, and React Native Mobile App), run all automated tests, and deploy to production.

---

## 1. Prerequisites

| Tool | Recommended Version | Check Command |
| :--- | :--- | :--- |
| **Git** | `2.40+` | `git --version` |
| **Python** | `3.12` or `3.13` (64-bit) | `python --version` (or `py -3 --version` on Windows) |
| **Node.js & npm** | `20 LTS` / `22 LTS` / `24 LTS` | `node --version` and `npm --version` |
| **PostgreSQL + pgvector** | `15` or `16` (Supabase / Neon / Docker) | Optional if using cloud DB URL |
| **Expo Go** *(mobile only)* | Latest on Android / iOS | Install from Play Store / App Store |

> **Windows PowerShell tip:** If `npm` is blocked by execution policy (`npm.ps1 cannot be loaded`), run `npm.cmd` instead of `npm` (and `npx.cmd` instead of `npx`).

---

## 2. Clone the Repository

```bash
git clone https://github.com/Khangulamgousamjat/Janmitra.git
cd Janmitra
```

Key folders:
```text
Janmitra/
├── backend/                  # FastAPI API, SQLAlchemy models, 8-step AI pipeline & pytest
├── frontend/
│   ├── shared/               # @janmitra/shared TypeScript API types, tokens & i18n
│   ├── web-app/              # Next.js 15 App Router web portal (41 routes)
│   └── mobile-app/           # React Native / Expo mobile app
├── Test Cases/
│   ├── Test_Cases.pdf        # Full QA & test case reference
│   └── Sample_Test_Data/     # Seed CSVs + Ext 01 V2/V3/V4 + invalid_V3 packs
├── Documentation/            # Project_Overview.pdf, Architecture_Diagram.png, video, web/app docs
├── Presentation/             # Project_Presentation.pptx (8-slide pitch deck)
└── Setup_Instructions/       # Installation_Guide.md, Requirements.txt, Environment_Configuration.md
```

---

## 3. Backend Setup (FastAPI API — Port `8000`)

### 3.1 Create & Activate Virtual Environment

**Windows (PowerShell):**
```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
```

### 3.2 Install Python Dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

*(Optional dev/test tools: `pip install pytest ruff`)*

### 3.3 Configure Environment Variables

Copy the example file and fill in your values (see [`Environment_Configuration.md`](./Environment_Configuration.md) for every field):

```bash
cp .env.example .env
```

Generate a strong 64-character secret key:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Paste it into `APP_SECRET_KEY` inside `backend/.env` and set `DATABASE_URL` to your PostgreSQL + `pgvector` database.

### 3.4 Seed Official Reference Data & Bootstrap Admin Account

All seed CSVs live in `Test Cases/Sample_Test_Data/` (no duplicate `mock data/` folder):

```bash
# Inside backend/ with .venv active
python -m app.db.seed.seed_runner
```

This idempotently loads:
- Government departments (`department_directory.csv`)
- Category master, SLA days, sensitivity & privacy locks (`grievance_category_master.csv`)
- Historical resolved grievances for RAG & delay forecasting (`mock_grievance_history.csv`)
- Roles & permissions (`citizen`, `district_municipal_admin`, `state_admin`, `developer_main_admin`)
- Optional initial Developer Main Admin **only** if `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, and `BOOTSTRAP_ADMIN_PASSWORD` are set in `.env`.

### 3.5 Run the FastAPI Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Verify health in your browser or terminal:
```bash
curl http://localhost:8000/api/v1/health
```
Interactive OpenAPI docs (development mode): `http://localhost:8000/docs`

---

## 4. Web App Setup (Next.js 15 — Port `3000`)

Open a **new terminal** window:

```bash
cd frontend/web-app
npm install
```

Create `.env.local` from the example:
```bash
cp .env.example .env.local
```

Ensure `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` points to your running backend.

### Start Development Server

```bash
npm run dev
```

Open **`http://localhost:3000`** in your browser.

### Production Build & Quality Checks

```bash
npm run typecheck     # Strict TypeScript check (tsc --noEmit)
npm run lint          # ESLint check
npm test              # 16 Vitest suites
npm run build         # Full production Next.js build
npm run start         # Serve production build on port 3000
```

---

## 5. Mobile App Setup (React Native / Expo)

Open a **new terminal** window:

```bash
cd frontend/mobile-app
npm install
cp .env.example .env
```

Set `EXPO_PUBLIC_API_BASE_URL` in `frontend/mobile-app/.env` based on how you test:
- **Android Emulator:** `http://10.0.2.2:8000`
- **Physical Phone (same Wi-Fi):** `http://<YOUR_PC_LAN_IP>:8000` (check via `ipconfig` / `ifconfig`)
- **Live Cloud Backend (recommended for demos):** `https://janmitra-gzz8.onrender.com`

Start Expo:
```bash
npx expo start
```
Scan the QR code in **Expo Go** (or press `a` for Android Emulator / `i` for iOS Simulator).

Optional Android APK preview build via EAS:
```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```

---

## 6. Running Automated Tests (All 59 Suites)

| Layer | Command | Suites |
| :--- | :--- | :--- |
| **Backend (FastAPI)** | `cd backend && pytest -q` | **34 pytest suites** (core, auth, intake, AI pipeline, workflow, admin & Ext 01–07) |
| **Web App (Next.js)** | `cd frontend/web-app && npm test` | **16 Vitest suites** |
| **Mobile App (Expo)** | `cd frontend/mobile-app && npm test` | **9 Vitest / Jest suites** |

*(Also run `cd backend && ruff check .` to verify Python formatting & lint rules.)*

---

## 7. Production Deployment Summary

### Backend API → Render (Web Service)
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/v1/health`
- **Important Env Settings:**
  - `APP_ENV=production`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAMESITE=none` *(required for cross-origin Vercel ↔ Render cookies!)*
  - `CORS_ORIGINS=https://your-web-app.vercel.app`
  - `EMAIL_PROVIDER=brevo` or `resend` *(Render Free blocks outbound SMTP port 587 — HTTPS 443 works!)*
  - `STORAGE_BACKEND=s3` *(recommended for persistent media uploads across redeploys)*

### Web App → Vercel
- **Root Directory:** `frontend/web-app`
- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
- **Environment Variables:**
  - `NEXT_PUBLIC_API_BASE_URL=https://your-api.onrender.com`
  - `NEXT_PUBLIC_APP_PROFILE=hackfusion_demo` *(or `production`)*
  - Optional: `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`

### Proactive Hourly SLA Escalation Cron → GitHub Actions
- Workflow file: `.github/workflows/sla-escalation.yml`
- Calls `POST /api/v1/internal/cron/sla-escalations` with header `X-Cron-Secret: <CRON_SECRET>`
- Set `CRON_SECRET` identically in both Render env vars and GitHub Repository Secrets.

### Live Production URLs
- **Web Portal:** https://janmitra-gk.vercel.app
- **Backend API:** https://janmitra-gzz8.onrender.com
- **Health Check:** https://janmitra-gzz8.onrender.com/api/v1/health

---

## 8. Common Troubleshooting

| Issue | Fix |
| :--- | :--- |
| **`npm.ps1 cannot be loaded` on Windows** | Use `npm.cmd` and `npx.cmd` in PowerShell, or switch terminal to Command Prompt. |
| **`ModuleNotFoundError: No module named 'argon2'`** | Activate the virtual environment (`.\.venv\Scripts\Activate.ps1`) and run `pip install -r requirements.txt`. |
| **Staff OTP emails fail on Render Free** | Render Free blocks SMTP port `587`. Switch `EMAIL_PROVIDER` to `brevo` or `resend` with the corresponding API key (uses HTTPS `443`). |
| **Login cookie not saved across Vercel ↔ Render** | Confirm `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`, and exact frontend origin in `CORS_ORIGINS` (no trailing slash). |
| **CORS blocked error in browser** | Ensure `CORS_ORIGINS` includes `http://localhost:3000` locally or your exact Vercel domain in production. |
| **Slow first API call on Render Free** | Render Free sleeps after idle periods; the very first wake-up takes a few seconds, then cached & batched responses are fast. |
| **Seed / policy files not found** | Dataset moved to `Test Cases/Sample_Test_Data/` (no `mock data/` folder). Ensure you pulled the latest `main` branch. |
| **Uploaded media disappears on Render redeploy** | Local disk is ephemeral on free hosts. Configure `STORAGE_BACKEND=s3` with S3-compatible storage (e.g., Neon Object Storage / AWS S3 / R2). |
| **AI/Langfuse shows "not configured"** | Intentional safe fallback! Add `GROQ_API_KEY` / `GEMINI_API_KEY` / `LANGFUSE_*` keys to enable live AI & tracing. |
