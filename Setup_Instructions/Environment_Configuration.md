# JanMitra AI — Environment Configuration Reference

> **Security Rule #1:** Never commit real `.env` or `.env.local` files to GitHub, and **never** put secret keys inside `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` variables (those are visible to browsers and mobile apps!).

---

## 1. Backend Environment (`backend/.env`)

Copy `backend/.env.example` → `backend/.env`. All settings are validated at startup by `backend/app/core/config.py` (Pydantic Settings).

### 1.1 Core App & CORS

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `APP_ENV` | `development` \| `test` \| `staging` \| `production` | `development` | Yes | Runtime environment mode (disables debug docs in prod). |
| `APP_PROFILE` | `hackfusion_demo` \| `production` | `hackfusion_demo` | Yes | Enables dispute/reopen demo actions in `hackfusion_demo`; strict rules in `production`. |
| `APP_SECRET_KEY` | String (64-hex random) | dev placeholder | **Yes (prod)** | Signs session cookie hashes & CSRF double-submit tokens. Generate via `python -c "import secrets; print(secrets.token_hex(32))"`. |
| `CORS_ORIGINS` | Comma-separated origins | `http://localhost:3000` | **Yes** | Exact allowed web origins (no trailing slash). Example: `https://janmitra-gk.vercel.app`. |

### 1.2 Database (PostgreSQL + `pgvector`)

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `DATABASE_URL` | SQLAlchemy URL | `""` | **Yes** | PostgreSQL connection string (Supabase / Neon / local). Example: `postgresql+psycopg://USER:PASS@HOST:5432/janmitra`. |
| `DB_SCHEMA` | String | `public` | No | Target Postgres schema name. |

### 1.3 Authentication, Cookies, Lockout & Idle Timeout

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `COOKIE_SECURE` | `true` \| `false` | `false` | **Yes (prod)** | Must be `true` on HTTPS production deployments. |
| `COOKIE_SAMESITE` | `lax` \| `strict` \| `none` | `lax` | **Yes (prod)** | Set `none` (with `COOKIE_SECURE=true`) when Web & API live on different domains (Vercel ↔ Render). |
| `AUTH_LOCKOUT_MAX_ATTEMPTS` | Integer | `5` | No | Failed attempts before temporary login lockout. |
| `AUTH_LOCKOUT_SECONDS` | Integer | `120` *(example: `300`)* | No | Duration of temporary lockout after repeated failures. |
| `STAFF_IDLE_TIMEOUT_MINUTES` | Integer | `30` | No | Server-enforced idle expiry for staff/admin sessions (citizens stay logged in persistently). |
| `OTP_EXPIRY_SECONDS` | Integer | `600` | No | Validity window for Email OTP codes (10 min default). |
| `OTP_RESEND_COOLDOWN_SECONDS` | Integer | `60` | No | Wait time before requesting a new OTP email. |

### 1.4 Email Delivery (Staff OTP MFA & Alerts)

> **Render Free Note:** Outbound SMTP port `587` is blocked on Render Free. Set `EMAIL_PROVIDER=brevo` or `resend` to send emails reliably over HTTPS port `443`.

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `EMAIL_PROVIDER` | `smtp` \| `brevo` \| `resend` \| `mock_outbox` | `smtp` | Yes | Active email transport backend. |
| `EMAIL_FROM_ADDRESS` | Email string | `""` | Yes (live) | Verified sender email address. |
| `EMAIL_FROM_NAME` | String | `JanMitra AI` | No | Sender display name shown in inbox. |
| `BREVO_API_KEY` | Secret string | `""` | If `brevo` | Brevo HTTPS transactional email API key. |
| `RESEND_API_KEY` | Secret string | `""` | If `resend` | Resend HTTPS transactional email API key. |
| `SMTP_HOST` | Hostname | `""` | If `smtp` | SMTP relay host (e.g., `smtp.gmail.com`). |
| `SMTP_PORT` | Integer | `587` | If `smtp` | SMTP port (`587` TLS or `465` SSL). |
| `SMTP_USERNAME` | String | `""` | If `smtp` | SMTP account username. |
| `SMTP_PASSWORD` | Secret string | `""` | If `smtp` | SMTP app password. |
| `SMTP_USE_TLS` | `true` \| `false` | `true` | If `smtp` | Enables STARTTLS encryption. |

### 1.5 AI Models, Talking Voice Chat, STT & Embeddings

All AI providers are replaceable with deterministic fallbacks if unset or offline.

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `LLM_PROVIDER` | `gemini` \| `openai` \| `groq` \| `""` | `""` | Optional | Preferred primary LLM provider (auto-picks configured key if blank). |
| `GEMINI_API_KEY` | Secret string | `""` | Optional | Google Gemini API key for 8-step classification & embeddings. |
| `GEMINI_MODEL` | String | `""` | Optional | Overrides default Gemini model (e.g., `gemini-2.5-flash`). |
| `OPENAI_API_KEY` | Secret string | `""` | Optional | OpenAI fallback LLM & embedding key. |
| `OPENAI_MODEL` | String | `""` | Optional | Overrides default OpenAI model (e.g., `gpt-4o-mini`). |
| `GROQ_API_KEY` | Secret string | `""` | Optional | Groq key for ultra-fast conversational chat (`llama-3.1-8b-instant`) & Whisper STT. |
| `WHISPER_PROVIDER` | `groq` \| `api` \| `local` | `api` | Optional | Speech-to-text transcription adapter. |
| `GROQ_WHISPER_MODEL` | String | `whisper-large-v3-turbo` | Optional | Groq Whisper STT model name. |
| `EMBEDDING_PROVIDER` | `gemini` \| `openai` \| `""` | `""` | Optional | Semantic RAG embedding provider (falls back to lexical Jaccard if unset). |
| `EMBEDDING_MODEL` | String | `""` | Optional | Custom embedding model override. |
| `AI_AUTONOMOUS_ACTIONS_ENABLED` | `true` \| `false` | `true` | No | Allows safe routing/assignment ONLY when policy-cleared & above confidence threshold. |
| `AI_AUTONOMOUS_MIN_CONFIDENCE` | Float (`0.0–1.0`) | `0.85` | No | Minimum confidence required for `EXECUTED_SAFE` auto-routing. |

### 1.6 AI Observability (Langfuse Cloud — OpenTelemetry)

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `LANGFUSE_PUBLIC_KEY` | `pk-lf-...` | `""` | Optional | Langfuse project public key. |
| `LANGFUSE_SECRET_KEY` | `sk-lf-...` | `""` | Optional | Langfuse project secret key (never commit!). |
| `LANGFUSE_HOST` | URL | `""` | Optional | e.g., `https://cloud.langfuse.com` (EU) or `https://us.cloud.langfuse.com` (US). |

When unset, the app gracefully reports `"Observability not configured"`.

### 1.7 Google OAuth Sign-In (Citizens)

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `GOOGLE_CLIENT_ID` | OAuth Client ID | `""` | Optional | Verified server-side via Google tokeninfo HTTPS for Citizen Google Sign-In. |

### 1.8 Evidence Storage & Malware Scanning

| Variable | Type / Values | Default | Required | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `STORAGE_BACKEND` | `local_private` \| `s3` | `local_private` | Yes | Local private disk for dev; `s3` for persistent cloud media (S3 / R2 / Neon Object Storage). |
| `STORAGE_LOCAL_ROOT` | Path | `./private_uploads` | If local | Folder for encrypted/private local evidence files. |
| `STORAGE_BUCKET` | Bucket name | `""` | If `s3` | Target S3 bucket name. |
| `AWS_ENDPOINT_URL_S3` | URL | `""` | If custom S3 | Custom S3-compatible endpoint URL (leave empty for AWS S3). |
| `AWS_ACCESS_KEY_ID` | Secret string | `""` | If `s3` | Object storage access key ID. |
| `AWS_SECRET_ACCESS_KEY` | Secret string | `""` | If `s3` | Object storage secret key. |
| `AWS_REGION` | Region string | `ap-southeast-1` | If `s3` | Storage bucket region. |
| `MALWARE_SCAN_MODE` | `fail_closed` \| `clamav` \| `mock_dev` | `fail_closed` | No | Controls upload malware quarantine behavior. |

### 1.9 Security Layers: WAF, Rate Limiting & Turnstile CAPTCHA

| Variable | Type / Values | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `WAF_ENABLED` | `true` \| `false` | `true` | Blocks SQLi / XSS / path-traversal / unsafe payloads. |
| `WAF_MAX_BODY_BYTES` | Bytes | `2097152` (2 MB) | Max JSON request payload size. |
| `WAF_MAX_UPLOAD_BODY_BYTES` | Bytes | `57671680` (55 MB) | Max upload body size for photos/MP4/PDF/audio. |
| `RATE_LIMIT_ENABLED` | `true` \| `false` | `true` | Enables per-IP & route sliding rate limiting (`429 Retry-After`). |
| `RATE_LIMIT_GLOBAL_PER_MINUTE` | Integer | `120` | General requests per minute per IP. |
| `RATE_LIMIT_AUTH_PER_MINUTE` | Integer | `15` | Auth endpoint limit per minute. |
| `RATE_LIMIT_SUBMIT_PER_MINUTE` | Integer | `10` | Grievance submission limit per minute. |
| `RATE_LIMIT_UPLOADS_PER_MINUTE` | Integer | `25` | File upload limit per minute. |
| `RATE_LIMIT_TRACKER_PER_MINUTE` | Integer | `30` | Public `/track` lookup limit per minute. |
| `CAPTCHA_ENABLED` | `true` \| `false` | `false` | Enables Cloudflare Turnstile bot verification. |
| `CAPTCHA_PROVIDER` | `turnstile` | `turnstile` | CAPTCHA provider identifier. |
| `TURNSTILE_SITE_KEY` | Public key | `""` | Public Turnstile site key synced to clients via `/security-config`. |
| `TURNSTILE_SECRET_KEY` | Secret key | `""` | Server-side Turnstile verification secret. |
| `TURNSTILE_VERIFY_URL` | URL | Cloudflare siteverify URL | Server-side verification endpoint. |
| `TRUSTED_PROXY_HOPS` | Integer | `1` | Trusted reverse-proxy hops (set `1` on Render/Vercel). |

### 1.10 Webhooks, Cron Scheduler & Initial Bootstrap Admin

| Variable | Type / Values | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `CRON_SECRET` | Secret string | `""` | Shared secret checked in `X-Cron-Secret` header by `/api/v1/internal/cron/sla-escalations` (fail-closed if empty). |
| `AUTO_ESCALATION_INTERVAL_MINUTES` | Integer | `0` | Optional in-process SLA sweep interval (`0` = disabled; prefer GitHub Actions cron). |
| `MOCK_WEBHOOK_BASE_URL` | URL | `http://localhost:8000/mock-webhooks` | Local mock webhook target for `hackfusion_demo`. |
| `WORKFLOW_WEBHOOK_URL` | URL | `""` | Optional real external webhook (n8n / Zapier). Empty = simulated mock outbox. |
| `WEBHOOK_SIGNING_SECRET` | Secret string | `""` | HMAC signature secret for outbound workflow webhooks. |
| `BOOTSTRAP_ADMIN_EMAIL` | Email | `""` | CLI seed only — provisions initial Developer Main Admin. |
| `BOOTSTRAP_ADMIN_NAME` | String | `""` | Display name for initial Developer Main Admin. |
| `BOOTSTRAP_ADMIN_PASSWORD` | Secret string | `""` | Initial password (change immediately after first login!). |

---

## 2. Web App Environment (`frontend/web-app/.env.local`)

Copy `frontend/web-app/.env.example` → `frontend/web-app/.env.local`:

| Variable | Example | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` *(prod: `https://janmitra-gzz8.onrender.com`)* | Base URL of the FastAPI backend (no trailing slash). |
| `NEXT_PUBLIC_APP_PROFILE` | `hackfusion_demo` *(or `production`)* | Matches backend `APP_PROFILE`. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | *(optional)* | Public Google OAuth Web Client ID for Citizen Sign-In. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | *(optional)* | Public Cloudflare Turnstile Site Key (never put secret key here!). |

---

## 3. Mobile App Environment (`frontend/mobile-app/.env`)

Copy `frontend/mobile-app/.env.example` → `frontend/mobile-app/.env`:

| Variable | Example | Purpose |
| :--- | :--- | :--- |
| `EXPO_PUBLIC_API_BASE_URL` | `https://janmitra-gzz8.onrender.com` *(emulator: `http://10.0.2.2:8000`)* | FastAPI backend URL reachable from device/emulator. |
| `EXPO_PUBLIC_APP_PROFILE` | `hackfusion_demo` *(or `production`)* | Matches backend `APP_PROFILE`. |
| `EXPO_PUBLIC_TURNSTILE_SITE_KEY` | *(optional)* | Public Turnstile Site Key (never secret!). |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID` | *(optional)* | Public Google OAuth Client ID (never Client Secret!). |
| `EXPO_PUBLIC_SENTRY_DSN` | *(optional)* | Optional public Sentry DSN for mobile crash reporting. |

---

## 4. Security Checklist Before Going Live

1. Generate fresh random values for `APP_SECRET_KEY`, `CRON_SECRET`, and `WEBHOOK_SIGNING_SECRET`.
2. Set `APP_ENV=production`, `COOKIE_SECURE=true`, and `COOKIE_SAMESITE=none` (cross-origin Web ↔ API).
3. Restrict `CORS_ORIGINS` strictly to your deployed frontend origin(s).
4. Keep `backend/.env`, `frontend/web-app/.env.local`, and `frontend/mobile-app/.env` listed in `.gitignore`.
5. Use HTTPS-based email (`brevo` or `resend`) on Render Free and persistent `STORAGE_BACKEND=s3` for media evidence.
6. Remove `BOOTSTRAP_ADMIN_PASSWORD` after initial seeding and rotate the password inside the portal via **My Password & Security**.
