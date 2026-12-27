# JanMitra Agentic AI Architecture (v2)

JanMitra runs an **8-node deterministic state pipeline** (`janmitra-8node-state-pipeline-v2`, implemented in `backend/app/agents/pipeline.py`) that transforms a submit-and-wait grievance portal into an intelligent, policy-grounded redressal ecosystem across **Web (Next.js)** and **Mobile (Expo/React Native)**.

> **Honest implementation note:** The pipeline is a clean, auditable Python state runner (`janmitra-8node-state-pipeline-v2`) with structured JSON outputs (`AgentOutputEnvelope`) and zero hidden chain-of-thought. It does not import the external `langgraph` package.

---

## 8 Pipeline Nodes

| # | Node | Module | Behavior |
| --- | --- | --- | --- |
| 1 | `intake` | `pipeline.py` | Sanitizes untrusted complaint text, detects EN/HI/MR script, flags prompt-injection patterns and short descriptions. |
| 2 | `classification` | `pipeline.py` + `llm_service.py` | Gemini primary (OpenAI fallback) structured JSON classification against active DB categories, with deterministic keyword fallback when offline/unconfigured or on prompt-injection detection. |
| 3 | `rag_context` | `pipeline.py` + `embedding_service.py` | **Cross-language semantic RAG**: generates vector embeddings (`text-embedding-004` primary / `text-embedding-3-small` fallback) and scores `HistoricalCaseEmbedding` rows by cosine similarity so Marathi/Hindi/English queries match equivalent past cases. Gracefully falls back to Jaccard lexical overlap when embeddings are unconfigured or unindexed. |
| 4 | `duplicate_detection` | `pipeline.py` + `embedding_service.py` | Staff-only duplicate clustering combining semantic/lexical similarity (`0.60`), **GPS Haversine distance radius** (`<= 500m` → `1.0`, `<= 2km` → `0.75`, same jurisdiction → `0.65`, else `0.20`, weight `0.25`), and temporal recency (`0.15`). Never deletes Grievance IDs; hidden from citizens. |
| 5 | `policy_gate` | `pipeline.py` | Reads `sensitive`, `identity_hiding`, `auto_resolution_allowed`, and `CRITICAL` priority **strictly from DB** (`CategoryPolicyVersion`). Prompt-injection flags, missing policy rows, or LLM outages **always force `human_review_required = true`**. |
| 6 | `priority_sla` | `pipeline.py` | **Workload-aware delay prediction**: computes `breach_probability` (`0.05–0.95`), `breach_risk_forecast` (`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`), `estimated_delay_days`, and `pre_breach_warning_at` (75% of SLA window) from live department open queue depth, active local admin count, historical category average resolution hours, and historical breach rate. |
| 7 | `department_routing` | `pipeline.py` | Deterministic mapping from classified category to official `Department` and `Jurisdiction`. Ambiguous mappings escalate to mandatory human review. |
| 8 | `action_workflow` | `pipeline.py` | **Safe autonomous backend execution**: when `AI_AUTONOMOUS_ACTIONS_ENABLED=true`, Policy Gate clears (`human_review_required=false`), real LLM succeeded with `confidence >= 0.85`, department is unambiguous, and the case is still `SUBMITTED` with no primary assignee — autonomously routes `department_id`, assigns the least-loaded active `district_municipal_admin`, bumps optimistic lock `version`, logs `GrievanceStatusHistory` + `AuditEvent` (`actor_type=AI_SYSTEM`), creates a `Notification` outbox row, sends best-effort officer email, and records `outcome=EXECUTED_SAFE`. Otherwise leaves official grievance state untouched and records `outcome=PROPOSED_SAFE`. |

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
