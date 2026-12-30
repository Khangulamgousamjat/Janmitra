# JanMitra Agentic AI Architecture (v2)

JanMitra runs an **8-node deterministic state pipeline** (`janmitra-8node-state-pipeline-v2`, implemented in `backend/app/agents/pipeline.py`) that transforms a submit-and-wait grievance portal into an intelligent, policy-grounded redressal ecosystem across the **Shared FastAPI Backend**, the **Web Portal (Citizen + Staff/Admin)**, and the **100% Citizen-Only Mobile App (Expo / React Native)**.

> **Honest implementation note:** The pipeline is a clean, auditable Python state runner (`janmitra-8node-state-pipeline-v2`) with structured JSON outputs (`AgentOutputEnvelope`) and zero hidden chain-of-thought. It does not import the external `langgraph` package.

---

## Platform Separation (Shared Backend & Database)

| Surface | Audience | Capabilities | Session Security |
| --- | --- | --- | --- |
| **Mobile App (`frontend/mobile-app`, Android APK)** | **Citizens & Guests ONLY** | Guest submit (10/3/3 media), **Chat Assistant (`EN | हिंदी | मराठी | Hinglish`)** with voice note + inline tracking (Guest & Signed-In), Citizen dashboard, 30-min edit/withdraw, Before/After evidence viewer, Confirm/Dispute auto-reopen loop, Public Redacted Live AI Traces modal (`GET /api/v1/public/traces`). **Zero admin/staff screens, push handlers, or `/api/v1/admin/*` `/api/v1/officer/*` clients are bundled.** | Persistent **365-day** citizen sessions (**zero** idle timeout), optional local Biometric App Lock. |
| **Web Portal (`frontend/web-app`)** | **Citizens, Guests, Public Judges & Officials** | Full citizen portal + `/chat` (`EN | हिंदी | मराठी | Hinglish`), public redacted **`/traces`** dashboard, plus secure Staff/Admin portals (`/staff/login`, `/admin/local`, `/admin/state`, `/admin/main`, `/admin/observability`) displaying **all** complaints submitted from both Web and Mobile. | Citizens: persistent 365-day sessions. **Staff/Admin: 30-min inactivity auto-logout (`staff_idle_timeout_minutes=30`), unauthenticated `/admin/*` redirects to `/staff/login?next=...`.** |
| **FastAPI Backend (`backend/`)** | Single Source of Truth | Serves Web & Citizen Mobile App from shared Neon Postgres (`grievance_category_master`, `mock_grievance_history`, `department_directory`), enforces RBAC doors (`door: "citizen"` blocks officials), runs the 8-node pipeline, logs `AI_SYSTEM` audits, dispatches HMAC-signed n8n/Zapier webhooks & simulates WhatsApp/Email. | Fail-closed auth, Door separation, CSRF/CORS hardening, `X-Skip-Idle-Refresh: 1`. |

---

## 8 Pipeline Nodes

| # | Node | Module | Behavior |
| --- | --- | --- | --- |
| 0 | `conversational_intake` | `intake_service.py` + `POST /api/v1/intake/structure` | Accepts messy EN/HI/MR voice or text complaints (`POST /api/v1/intake/transcribe` returns `detected_language`) and extracts structured `category`, `title`, `description`, `extracted_location` (w/ 16 Nanded Devanagari aliases), `advisory_urgency`, and `missing_details` behind a citizen confirmation gate. |
| 1 | `intake` | `pipeline.py` | Sanitizes untrusted complaint text, detects EN/HI/MR script (disambiguating shared `कृपया`), flags prompt-injection patterns and short descriptions. |
| 2 | `classification` | `pipeline.py` + `llm_service.py` | Gemini primary (OpenAI fallback) structured JSON classification against active DB categories, with deterministic keyword fallback when offline/unconfigured or on prompt-injection detection. |
| 3 | `rag_context` | `pipeline.py` + `embedding_service.py` | **Full-800 Case Memory RAG**: persists inbound complaint vectors (`live_grievances`), retrieves **top-5** similar precedents across `mock_grievance_history` (cosine similarity w/ Jaccard fallback), synthesizes `precedent_synthesis` + past `resolution_text` + `evidence_rationale` (*supporting evidence only*). |
| 4 | `duplicate_detection` | `pipeline.py` + `local_admin.py` | Batch-loads cached `live_grievances` peer vectors + GPS Haversine radius + temporal window. Staff leads link pairs into root **`IncidentGroup`** records (`INC-2026-...`), keeping every `GRV-...` ID active and fanning out individual notifications (`INCIDENT_GROUP_LINKED`, `INCIDENT_BROADCAST_UPDATE`, `INCIDENT_SIBLING_UPDATED`). |
| 5 | `policy_gate` | `pipeline.py` + `workflow_service.py` + `main_admin.py` | **Category Master Gatekeeper**: enforces `sensitive`, `identity_hiding`, `auto_resolution_allowed`, persisted `grv.sensitive` / `grv.identity_hiding` (blocks LLM reclassification), **confidence threshold (`POL-LOW-CONFIDENCE-HITL`)**, prompt-injection & outage guards. Sensitive cases can **NEVER** be auto-closed (`SENSITIVE_AUTO_CLOSE_BLOCKED`). |
| 6 | `priority_sla` | `pipeline.py` + `workflow_service.py` | **Predictive Intelligence**: analyzes `800`-row `DemoHistoricalGrievance` resolution durations vs configured SLAs, detects **chronic recurrence** (category + taluka), predicts `breach_probability` & `estimated_delay_days`, raises `PREDICTIVE_HIGH_RISK` (40% / immediate critical+chronic) + `PRE_BREACH_75` + `SLA_BREACH` alerts w/ supervisor emails, and serves bottleneck insights (`/admin/state/bottlenecks`, `/officer/bottlenecks`). |
| 7 | `department_routing` | `pipeline.py` | Deterministic mapping from classified category to official `Department` and `Jurisdiction`. Ambiguous mappings escalate to mandatory human review. |
| 8 | `action_workflow` | `pipeline.py` + `tool_dispatch_service.py` | **Real-World Tool Execution**: strictly on policy-cleared, non-sensitive, high-confidence LLM runs (`EXECUTED_SAFE`) — (1) updates DB & assigns least-loaded officer, (2) dispatches `WorkOrder` + optional live n8n/Zapier webhook (`WORKFLOW_WEBHOOK_URL` + HMAC `WEBHOOK_SIGNING_SECRET`, or honest `MOCK-WEBHOOK-D0XX` simulation), (3) queues simulated **WhatsApp** (`SIMULATED_SENT`) + **Email** status updates. Sensitive/uncertain runs stay `PROPOSED_SAFE`. |

---

## Proactive SLA Escalation Automation

- `workflow_service.run_idempotent_sla_escalations()` runs idempotently across all `ACTIVE` SLA records:
  - **`PRE_BREACH_75` warning** at `>= 75%` of SLA window elapsed (before breach!) → creates at most one `Escalation`, `Notification`, and `AuditEvent`.
  - **`SLA_BREACH` escalation** once past `resolution_due_at` → marks SLA `BREACHED` and creates at most one `Escalation`, `Notification`, and `AuditEvent`.
- **Two scheduler modes:**
  1. **External Cron (Recommended on Render Free):** GitHub Actions workflow `.github/workflows/sla-escalation.yml` runs hourly against `POST /api/v1/internal/cron/sla-escalations` with fail-closed `X-Cron-Secret` matching `CRON_SECRET`.
  2. **Optional in-process daemon:** Set `AUTO_ESCALATION_INTERVAL_MINUTES=60` (`0` = disabled by default).

---

## Vector Indexing Endpoint

- `POST /api/v1/admin/main/tech/vector-reindex` (`developer_main_admin` only) runs `sync_historical_embeddings()`, generating and persisting derived vectors into `historical_case_embeddings` (idempotent by `source_record_id` + `embedding_version="v2"`).

---

## New Environment Variables (Optional / Defaults Safe)

| Variable | Default | Purpose |
| --- | --- | --- |
| `AI_AUTONOMOUS_ACTIONS_ENABLED` | `true` | Enable safe `EXECUTED_SAFE` autonomous routing/assignment on policy-cleared high-confidence LLM runs. |
| `AI_AUTONOMOUS_MIN_CONFIDENCE` | `0.85` | Minimum LLM classification confidence required for autonomous dispatch. |
| `EMBEDDING_PROVIDER` | `""` | Preferred embedding provider (`gemini` or `openai`; auto-detects from available API keys). |
| `EMBEDDING_MODEL` | `""` | Override embedding model (defaults: `text-embedding-004` / `text-embedding-3-small`). |
| `CRON_SECRET` | `""` | Required secret header (`X-Cron-Secret`) for `POST /api/v1/internal/cron/sla-escalations` (fails closed `403` when unset). |
| `AUTO_ESCALATION_INTERVAL_MINUTES` | `0` | Opt-in in-process background escalation loop interval (`0` disables thread). |

---

## Compliance Modules (Parts B–F & Recent Hardening)

- **Staff Session Security (`f1a06d3`):** Staff/admin sessions expire after `staff_idle_timeout_minutes=30` (`IDLE_TIMEOUT_30M`), unauthenticated `/admin/*` pages redirect cleanly to `/staff/login?next=...`, and citizen sessions remain persistent (`CITIZEN_SESSION_TTL_DAYS=365`, zero idle timeout).
- **Part B — Mock Data-Asset APIs & Mandatory `AI_SYSTEM` Actor Logging (`8ad3abb`):** `/api/v1/officer/categories`, `/api/v1/officer/departments`, `/api/v1/agents/data-assets`, and unconditional `AuditEvent(actor_type=AI_SYSTEM)` logging formatted as `{ actor, model, confidence, timestamp, reasoning }`.
- **Part C — Per-Span Langfuse Observability & Public `/traces` (`ed524d5`):** Batched `trace-create` + 8 nested `span-create` spans, 5-stage `pipeline_flow`, 6-step `handoff_chain`, and zero-PII redacted `GET /api/v1/public/traces` / `/traces/{run_id}` (exposed on Web `/traces` and Mobile `PublicTracesModal`).
- **Parts D & E — Chat-Only Hinglish, Dispute Auto-Reopen & GIS (`e38d67b`):** `EN | हिंदी | मराठी | Hinglish` strictly inside Chat (`CitizenChatPortal` / `CitizenChatScreen`, now open to Guests too!), officer before/after evidence upload, citizen confirm (`CLOSED`) or dispute (auto-reopens to `REOPENED` + WorkOrder webhook + notification), 16-taluka Nanded GIS hotspot map, and enriched officer queue filters.
- **Section F — Human Oversight & Responsible AI (`4b56481`):** Enforces Rules 01–04 — AI never auto-rejects, determines legal liability, or auto-closes sensitive cases (`403` + `AI_ETHICS_ACTION_BLOCKED`); holistic priority uses 40% severity / 35% urgency / 25% affected population / **0% raw submission volume**; all AI summaries/scores/precedents carry explicit advisory-only (`is_verified_fact: false`) labels.
- **Proactive `PRE_BREACH_75` Webhook:** `workflow_service.run_idempotent_sla_escalations()` dispatches `SLA_PRE_BREACH_75` via `dispatch_workflow_webhook()` alongside `SLA_PREDICTIVE_ESCALATION` and `SLA_BREACH`.

---

## Citizen-Only APK Security Note

- Mobile `app.json` (`extra.googleClientId` and `extra.turnstileSiteKey`) ships empty defaults; Turnstile syncs dynamically from `/api/v1/public/security-config`, while native Google Sign-In requires `EXPO_PUBLIC_GOOGLE_CLIENT_ID` configured in EAS build secrets if enabled.
