# JANMITRA AI — 05 · Database Schema (v1.0)

**AI-Powered Agentic Grievance Redressal System**  
**Logical data model, relational entities, keys, constraints, indexes, security boundaries and migration guidance**  
**Tagline:** *"Listens clearly. Understands carefully. Routes responsibly."*  
**Team:** SPARTANS | **Hackathon Target:** HackFusion 4 ([Problem Statement](https://hackfusion.in/problem-statement))  
**Version:** 1.0 | **Document series:** `05_Schema`  
**Companion documents:** [JanMitra_AI_Complete_Consolidated_PRD.md](file:///e:/janmitra/JanMitra_AI_Complete_Consolidated_PRD.md) *(PRD v8.9 working label / `v5.1` authoritative internal baseline)* · [JanMitra_AI_TRD_v1.0.md](file:///e:/janmitra/JanMitra_AI_TRD_v1.0.md) · [JanMitra_AI_Mobile_App_PRD.md](file:///e:/janmitra/mobile-app/JanMitra_AI_Mobile_App_PRD.md) · Application Flow Documentation v1.0 · 04_DesignSystem v1.0  
**Audience:** Backend engineering, database engineering, AI engineering, mobile/web engineering, security, QA, and technical review  
**Decision status:** This is a provider-neutral logical schema proposal, expressed in PostgreSQL-compatible terms. The database provider, authentication provider, hosting, and final deployment remain unapproved until the technology-stack discussion is completed.

> **[v2 Sync Note — Source Preservation & Alignment Scope]**  
> This Markdown edition preserves **100%** of every table, column, data type, key, foreign key, index, constraint, SQL snippet, enum, RLS note, dataset rule, API mapping, open decision, and checklist item from the original 13-page `JanMitra_AI_05_Schema_v1.0.pdf`. Clearly marked **`[v2 Sync Note]`** blocks align the schema with:
> 1. **HackFusion 4 normalized tables** (`related_grievances`, `documents`/`document_chunks`, `agent_runs`/`agent_events`, `notification_outbox`, `work_orders`, and feature-flagged `citizen_disputes`).
> 2. **Dual-profile separation** (`APP_PROFILE=production` enforcing `v5.4` & Email-only vs `APP_PROFILE=hackfusion_demo`).
> 3. **Updated auth/session/device security** (multi-device `sessions` list/revoke, `"Change My Password"` `PASSWORD_CHANGED` audit action, hashed OTP challenges, mobile `staff_devices` push tokens, zero Firebase/Firestore client writes!).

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


## Document Control and Implementation Rules

| Item | Definition |
| :--- | :--- |
| **Purpose** | Define the durable data model for citizen identity, grievances, assignments, workflow, AI outputs, policy, evidence, communications, analytics, and audit. |
| **Schema style** | Relational PostgreSQL-compatible design. UUID primary keys for internal entities; human-readable grievance reference stored separately. |
| **Source alignment** | Must preserve approved PRD business rules and application flows. This document does not introduce new citizen or officer permissions. |
| **Data sources** | Hackathon CSV files are imported as supplied reference/demo data. Preserve source IDs and distinguish synthetic records from live submissions. |
| **Status** | Detailed baseline proposal. Table names, columns, constraints, and indexes require engineering review before migrations are applied. |
| **Not included** | No production credentials, actual personal data, live government integrations, or real department contact execution. |

### Non-Negotiable Data Integrity Rules
* Every grievance has its own immutable grievance reference, current status, status history, and SLA record.
* AI suggestions, model confidence, and retrieved historical cases are not official decisions.
* Category Master is the policy source of truth; historical grievances are supporting evidence only.
* No AI process may automatically reject a grievance, determine legal liability, or close a sensitive grievance.
* Potential duplicates are linked through incident records (`incident_grievance_links` / `related_grievances`) only after an authorised decision. Never delete or merge individual grievances.
* Every state-changing action records actor, timestamp, action, reason, and affected entity.
* Public tracking uses a restricted read model. It must not expose citizen identity, private address, staff contact details, or internal notes.

---

## 1. Architecture and Schema Boundaries

```text
Browser / Mobile Web / React Native (Expo 0.74.5)
     |
     v
Application API (FastAPI /api/v1/*)  ---- Authentication / Identity Provider
     |                                    (Web: HttpOnly cookies | Mobile: expo-secure-store)
     +---- Authorisation service (RBAC + jurisdiction scope)
     |
     +---- Transactional PostgreSQL database
     |          |-- operational records
     |          |-- policy/reference tables
     |          |-- audit and workflow events
     |          |-- pgvector extension (if selected)
     |
     +---- Private object storage (evidence files)
     |
     +---- Background job queue / AI workers
                |-- LangGraph run metadata (8-node workflow)
                |-- model and tool-call records
                |-- RAG retrieval references
                |-- notification outbox / mock adapter jobs
                |-- SLA / escalation jobs
```

The browser *(and mobile app `[v2 Sync Note]`)* never connects directly to privileged database tables. **Zero Firebase/Firestore client writes.** All writes pass through authenticated backend services, which validate role, scope, business rules, and permitted state transitions before committing changes.

### 1.1 Logical Schema Domains

| Domain | Purpose | Core Entities |
| :--- | :--- | :--- |
| **Identity & access** | People, login identities, staff roles, and scoped access | `users`, `auth_identities`, `staff_profiles`, `roles`, `permissions`, `role_permissions`, `user_role_assignments`, `jurisdiction_scopes`, `department_memberships`, `sessions` *(+ `[v2 Sync Note]` `staff_devices`, `email_otp_challenges`)* |
| **Reference & policy** | Approved category, department, and jurisdiction data | `categories`, `departments`, `jurisdictions`, `jurisdiction_aliases`, `department_jurisdictions`, `department_channels`, `category_policy_versions`, `sla_policies` |
| **Grievance lifecycle** | Submission, status, ownership, SLA, and resolution | `grievances`, `guest_contacts`, `grievance_locations`, `grievance_status_history`, `assignments`, `sla_instances`, `resolution_records` *(+ `[v2 Sync Note]` `citizen_disputes` feature-flagged Demo Profile only)* |
| **AI & evidence** | Analysis, model runs, retrieval, duplicate candidates, and files | `ai_runs`, `ai_agent_steps`, `ai_recommendations`, `rag_retrievals`, `ai_action_executions`, `historical_case_embeddings`, `duplicate_candidates`, `evidence_files` *(+ `[v2 Sync Note]` `documents`, `document_chunks`)* |
| **Workflow & communication** | Clarifications, notifications, work orders, and escalations | `clarification_requests`, `clarification_responses`, `notifications` *(outbox)*, `notification_attempts`, `work_orders`, `escalations` |
| **Governance & reporting** | Auditing, consent, retention, and operational events | `audit_events`, `declarations`, `data_access_events`, `report_jobs`, `retention_jobs`, `incident_groups`, `incident_grievance_links` |

---

## 2. Entity Relationship Overview

### Original Text Notation (Preserved Verbatim)

```text
users 1---N grievances
users 1---N user_role_assignments N---1 roles
roles N---N permissions
user_role_assignments 1---N jurisdiction_scopes
grievances N---1 categories
grievances N---1 departments
grievances 1---N grievance_status_history
grievances 1---N assignments
grievances 1---N evidence_files
grievances 1---N ai_runs
grievances 1---N clarification_requests
grievances 1---N notifications
grievances 1---N audit_events
grievances 1---N sla_instances
incident_groups 1---N incident_grievance_links N---1 grievances
ai_runs 1---N ai_agent_steps
ai_runs 1---N ai_recommendations
ai_runs 1---N rag_retrievals
departments 1---N work_orders
categories 1---N category_policy_versions
```

A user may be a citizen and may also hold one or more authorised staff roles if the product policy permits it. Role assignment and jurisdiction scope are separate records so access can be delegated and audited without duplicating user accounts.

### Core Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o{ grievances : "submits (registered)"
    users ||--o{ auth_identities : "links"
    users ||--o| staff_profiles : "has (staff only)"
    users ||--o{ sessions : "holds multi-device"
    users ||--o{ user_role_assignments : "assigned"
    roles ||--o{ user_role_assignments : "grants"
    roles ||--o{ role_permissions : "maps"
    permissions ||--o{ role_permissions : "included_in"
    user_role_assignments ||--o{ jurisdiction_scopes : "scoped_to"

    categories ||--o{ category_policy_versions : "versioned_by"
    categories ||--o{ grievances : "classifies"
    departments ||--o{ grievances : "handles"
    departments ||--o{ work_orders : "executes"
    guest_contacts ||--o{ grievances : "contacts (guest)"

    grievances ||--o| grievance_locations : "located_at"
    grievances ||--o{ grievance_status_history : "logs_status"
    grievances ||--o{ assignments : "assigned_via"
    grievances ||--o{ sla_instances : "tracks_sla"
    grievances ||--o{ resolution_records : "resolved_by"
    grievances ||--o{ evidence_files : "attaches"
    grievances ||--o{ clarification_requests : "requests"
    clarification_requests ||--o{ clarification_responses : "receives"
    grievances ||--o{ notifications : "emits_outbox"
    grievances ||--o{ work_orders : "triggers"
    grievances ||--o{ escalations : "escalates"
    grievances ||--o{ audit_events : "audited_in"
    grievances ||--o{ citizen_disputes : "disputed_in (demo flag)"

    incident_groups ||--o{ incident_grievance_links : "groups"
    grievances ||--o{ incident_grievance_links : "linked_in"
    grievances ||--o{ duplicate_candidates : "source_or_candidate"

    grievances ||--o{ ai_runs : "analysed_by"
    ai_runs ||--o{ ai_agent_steps : "executes_8_nodes"
    ai_runs ||--o{ ai_recommendations : "proposes"
    ai_runs ||--o{ rag_retrievals : "retrieves"
    ai_runs ||--o{ ai_action_executions : "invokes_tools"
```

---

## 3. Naming, Keys and Common Column Conventions

| Convention | Rule |
| :--- | :--- |
| **Primary key** | Use `UUID` for internal tables. Use source-provided IDs unchanged in dedicated `source_id` columns for imported reference datasets. |
| **Grievance reference** | Use a unique, non-sequential public reference such as a securely generated identifier (`public_reference`). Do not expose the internal UUID. |
| **Timestamps** | Store UTC `timestamptz`. Convert to local display time at the UI/API boundary; preserve original event timestamp. |
| **Actor** | Use `actor_type` plus `actor_id`. Supported actor types include `CITIZEN`, `OFFICER`, `DEPARTMENT_HEAD`, `DISTRICT_TALUKA_ADMIN`, `STATE_ADMIN`, `ADMIN`, `SUPER_ADMIN`, `DEVELOPER_ADMIN`, `AI_SYSTEM`, and `SYSTEM`. |
| **Soft deletion** | Use `deleted_at` only where policy permits. Never hard-delete official grievance history or audit events through ordinary application flows. |
| **JSONB** | Reserve for variable model payloads, provider metadata, and structured snapshots. Keep searchable and relational business fields in typed columns. |
| **Versioning** | Policy/category/SLA changes should be versioned and effective-dated. Existing grievance decisions retain the policy version used at decision time. |
| **Tenant / scope** | Use jurisdiction and department relationships plus backend policy checks. Do not rely on a client-supplied scope value. |

---

## 4. Identity and Access Tables

### 4.1 `users`

| Column | Type | Rule / Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PK` | Internal identity key. |
| `display_name` | `varchar(160)` | Required display name. |
| `email_normalized` | `citext` / `varchar(254)` | Unique when present; verified state stored separately. |
| `mobile_e164` | `varchar(20)` | Unique when present after normalisation; do not assume every country uses one format. |
| `email_verified_at` | `timestamptz nullable` | Set only after successful verification. |
| `mobile_verified_at` | `timestamptz nullable` | Set only after approved verification process. |
| `account_status` | `enum` | `ACTIVE`, `PENDING_VERIFICATION`, `BLOCKED`, `DEACTIVATED`, `DELETION_PENDING`. |
| `preferred_language` | `varchar(10)` | `mr`, `hi`, `en` initially. |
| `created_at` / `updated_at` | `timestamptz` | Backend-managed timestamps. |
| `deleted_at` | `timestamptz nullable` | Only after approved deletion/retention workflow. |

### 4.2 `auth_identities`
Stores links to authentication-provider identities. Do not store raw passwords in the application database when using a managed identity provider. *(If local credential hashing is used instead of a managed provider, store **Argon2id** hashes with unique random salt only — never plaintext or reversible encryption `[v2 Sync Note]`.)*

| Column | Type | Rule / Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PK` | Identity link. |
| `user_id` | `uuid FK users` | Owner account. |
| `provider` | `varchar(40)` | `EMAIL_PASSWORD`, `GOOGLE`, or future approved provider. |
| `provider_subject` | `varchar(255)` | Unique provider-side subject identifier. |
| `created_at` | `timestamptz` | Link creation time. |
| `last_used_at` | `timestamptz nullable` | Last successful use. |

### 4.3 `staff_profiles`, `roles`, `permissions` and Assignments

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`staff_profiles`** | `user_id PK/FK`, `employee_code`, `department_id`, `designation`, `active_from`, `active_to` | Staff-specific profile; no shared accounts. |
| **`roles`** | `id`, `code UNIQUE`, `name`, `description`, `is_system_role` | Citizen, Officer, Department Head, District/Taluka Admin, State-Level Admin, Super Admin, Developer Admin. |
| **`permissions`** | `id`, `code UNIQUE`, `description`, `resource`, `action` | Fine-grained capabilities such as `grievance.read`, `grievance.assign`, `policy.manage`, `audit.read`. |
| **`role_permissions`** | `role_id FK`, `permission_id FK`, `UNIQUE(role_id, permission_id)` | Role-to-permission mapping. |
| **`user_role_assignments`** | `id`, `user_id`, `role_id`, `assigned_by`, `valid_from`, `valid_until`, `status` | Time-bounded role grants with provenance. |
| **`jurisdiction_scopes`** | `id`, `role_assignment_id`, `jurisdiction_id`, `scope_type`, `include_descendants` | Limits local admin and state-level roles to authorised geography. |
| **`department_memberships`** | `id`, `user_id`, `department_id`, `membership_role`, `valid_from`, `valid_until` | Department membership and acting responsibility. |

All Officers have broad grievance visibility *(citizen details)* as explicitly established in the product requirements. That broad read permission must still be authenticated, audited, and monitored *(and gated on deploying authority legal sign-off per `v8.8 §30.4` `[v2 Sync Note]`)*. State/Taluka/District administration actions remain restricted to their assigned jurisdiction.

### 4.4 `sessions` and Security Events
* Authentication provider owns password hashing, credential reset, and provider session issuance.
* Application stores session references or security events only where required. **Never store raw OTP values, passwords, or bearer tokens.**
* Record login success/failure, OTP challenge result, session revocation, password reset, **`PASSWORD_CHANGED` (in-dashboard `"Change My Password"` anytime — Citizen + all 6 Staff/Admin roles)** `[v2 Sync Note]`, and suspicious activity in a protected security event stream.
* Enforce admin password plus email OTP at every admin login through the selected identity design; exact provider implementation remains a technology decision.

> **[v2 Sync Note — Supporting Auth Tables for Multi-Device Sessions, Hashed OTP & Mobile Push]**
>
> | Table | Key Columns | Security / Purpose |
> | :--- | :--- | :--- |
> | **`sessions`** *(expanded)* | `id uuid PK`, `user_id FK`, `device_label varchar(120)`, `client_type (WEB_COOKIE \| MOBILE_SECURE_STORE)`, `refresh_token_hash char(64) nullable`, `issued_at`, `last_active_at`, `expires_at`, `revoked_at nullable`, `revoked_reason nullable` | Powers `GET/DELETE /api/v1/auth/sessions` multi-device listing, individual revocation, and `"Sign out other devices"` after `"Change My Password"`. Token lifetime remains open config. |
> | **`email_otp_challenges`** | `id uuid PK`, `user_id FK`, `purpose (SIGNUP \| STAFF_LOGIN_MFA \| PASSWORD_RESET \| CONTACT_CHANGE \| ACCOUNT_DELETE)`, `otp_hash varchar(255)`, `attempt_count int`, `expires_at`, `consumed_at nullable`, `created_at` | Stores **hashed single-use OTP only** (never raw OTP!). Expiry/resend/attempt caps remain open config. |
> | **`staff_devices`** | `id uuid PK`, `user_id FK`, `platform (ANDROID \| IOS)`, `push_token_encrypted text`, `app_version varchar(40)`, `active bool`, `registered_at`, `last_seen_at` | Mobile Staff operational push notifications only (`POST /api/v1/staff/devices`); cleared on sign-out. **Zero citizen routine progress push.** |

---

## 5. Reference, Policy and Jurisdiction Tables

### 5.1 `categories` and `category_policy_versions`

#### `categories`

| Column | Type | Rule / Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PK` | Internal row key. |
| `source_category_id` | `varchar(80) UNIQUE` | Preserve CSV `category_id` exactly. |
| `category_name` | `text` | Official/demo category label. |
| `subcategory_name` | `text nullable` | Subcategory. |
| `responsible_department_id` | `uuid FK departments` | Policy-linked department. |
| `default_assignee_source` | `text nullable` | Imported default assignee label; resolve to a real staff user only when valid. |
| `active` | `boolean` | Whether available for new classification. |
| `source_dataset_version` | `text` | Import provenance. |

#### `category_policy_versions`

| Policy Field | Type | Meaning |
| :--- | :--- | :--- |
| `sla_days` | `integer` | Configured demonstration or approved SLA value. |
| `sensitive` | `boolean` | Mandatory human-review policy flag. |
| `identity_hiding` | `boolean` | Restricts identity exposure and public output. |
| `default_priority` | `priority enum` | Default recommendation input, not an immutable final priority. |
| `auto_resolution_allowed` | `boolean` | Policy gate input. Does not bypass sensitive-case prohibition or product-level human review. |
| `effective_from` / `effective_to` | `timestamptz` | Version validity. |
| `policy_version` | `integer` | Immutable version used by a decision. |

### 5.2 `departments` and `jurisdictions`

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`departments`** | `id`, `source_department_id`, `name`, `service_scope`, `active` | Preserve `department_directory.department_id` and source label. |
| **`department_jurisdictions`** | `department_id`, `jurisdiction_id`, `coverage_type` | Maps department service area. |
| **`jurisdictions`** | `id`, `source_code`, `name`, `type`, `parent_id`, `boundary_ref`, `active` | `State > District > Taluka > Village/City > Ward` hierarchy where applicable. |
| **`jurisdiction_aliases`** | `id`, `jurisdiction_id`, `alias`, `language_code` | Supports local spelling and multilingual matching. |
| **`department_channels`** | `id`, `department_id`, `channel_type`, `endpoint_ref`, `is_mock`, `active` | Stores safe reference to mock/approved channels; secrets stored outside DB. |

Hackathon directory contact emails and webhook IDs are synthetic placeholders. Keep them marked as mock (`is_mock = TRUE`) and **never send real email, SMS, WhatsApp, or webhook traffic to them**.

---

## 6. Grievance Core Tables

### 6.1 `grievances`

| Column | Type | Rule / Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PK` | Internal primary key. |
| `public_reference` | `varchar(40) UNIQUE` | Citizen-facing grievance ID; generated by backend. |
| `submission_mode` | `enum` | `REGISTERED_CITIZEN` or `GUEST`. |
| `citizen_user_id` | `uuid FK users nullable` | Null for guest until verified account linking. |
| `guest_contact_id` | `uuid FK guest_contacts nullable` | Protected contact record; never included in public response. |
| `title` | `varchar(240)` | Citizen-confirmed title. |
| `description_original` | `text` | Original citizen text; immutable submission snapshot. |
| `description_language` | `varchar(10)` | `mr`, `hi`, or `en`. |
| `description_normalized` | `text nullable` | Normalised text for search/analysis; preserve original. |
| `category_id` | `uuid FK categories nullable` | Citizen-confirmed category. |
| `department_id` | `uuid FK departments nullable` | Validated responsible department. |
| `status` | `grievance_status enum` | Current official status; updated only by backend transition service. |
| `priority` | `priority enum` | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`. |
| `priority_reason` | `text nullable` | Concise, reviewable reason; not hidden chain-of-thought. |
| `sensitive` | `boolean` | Snapshot from applicable category policy; recomputed only through versioned policy review. |
| `identity_hiding` | `boolean` | Snapshot of identity protection rule. |
| `policy_version_id` | `uuid FK category_policy_versions` | Policy version used at submission/decision. |
| `jurisdiction_id` | `uuid FK jurisdictions nullable` | Validated issue jurisdiction. |
| `submitted_at` | `timestamptz nullable` | Set only after successful final submission. |
| `created_at` / `updated_at` | `timestamptz` | Backend-managed. |
| `withdrawn_at` | `timestamptz nullable` | Only when permitted by the 30-minute registered-citizen rule. |

Guest contact information should be held in a separate protected table and referenced by an opaque key. Public tracking endpoints must not return guest email/mobile, even if the caller knows the grievance reference.

### 6.2 `guest_contacts` and `grievance_locations`

| Table | Columns | Security / Behaviour |
| :--- | :--- | :--- |
| **`guest_contacts`** | `id`, `email_encrypted`, `mobile_encrypted`, `email_lookup_hash`, `mobile_lookup_hash`, `verified_at`, `created_at` | Encrypt contact values at application/storage layer; use keyed hashes for controlled matching where needed. |
| **`grievance_locations`** | `id`, `grievance_id`, `state_id`, `district_id`, `taluka_id`, `locality_id`, `ward_id`, `address_encrypted`, `landmark_encrypted`, `latitude`, `longitude`, `geocode_precision`, `citizen_confirmed_at` | Private issue location; coordinate precision and access depend on policy. Public map must use aggregation. |

### 6.3 `grievance_status_history`

| Column | Type | Rule / Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PK` | History event. |
| `grievance_id` | `uuid FK` | Parent grievance. |
| `from_status` | `grievance_status nullable` | Null for first status. |
| `to_status` | `grievance_status` | New official status. |
| `actor_type` / `actor_id` | `enum` + `uuid nullable` | Human or system actor. |
| `reason_code` | `varchar(80) nullable` | Controlled reason. |
| `reason_text` | `text nullable` | Concise explanation. |
| `created_at` | `timestamptz` | Server timestamp. |
| `metadata` | `jsonb` | Limited non-sensitive transition metadata. |

### 6.4 Assignments, SLA and Resolution

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`assignments`** | `id`, `grievance_id`, `department_id`, `assignee_user_id`, `assigned_by`, `assignment_type`, `reason`, `started_at`, `ended_at`, `active` | Preserves full assignment history. At most one primary active assignee per grievance unless policy says otherwise. |
| **`sla_policies`** | `id`, `category_policy_version_id`, `priority`, `response_days`, `resolution_days`, `calendar_type`, `effective_from`, `effective_to` | Approved SLA configuration, including calendar/holiday interpretation. |
| **`sla_instances`** | `id`, `grievance_id`, `policy_id`, `started_at`, `response_due_at`, `resolution_due_at`, `state`, `breached_at`, `calculated_at` | Per-grievance SLA snapshot. **Clarification does not pause/reset/extend SLA.** |
| **`resolution_records`** | `id`, `grievance_id`, `submitted_by`, `resolution_summary`, `evidence_required`, `submitted_at`, `verified_by`, `verified_at`, `decision` | Records proposed and authorised resolution separately; do not mark `Resolved` until required verification is complete. |

Use immutable history rows and a current-state projection. Do not overwrite the only record of a previous assignee, priority, status, or SLA calculation.

> **[v2 Sync Note — Feature-Flagged `citizen_disputes` Table (HackFusion Demo Profile ONLY)]**  
> Under `APP_PROFILE=production`, `v5.4` strictly **prohibits** citizen manual dispute / `"Not Solved"` / reopen actions. Under `APP_PROFILE=hackfusion_demo` **only**, the following table backs `POST /api/v1/grievances/{id}/disputes` and `POST /api/v1/grievances/{id}/reopen`:
>
> | Table | Important Columns | Guard / Profile Rule |
> | :--- | :--- | :--- |
> | **`citizen_disputes`** | `id uuid PK`, `grievance_id FK`, `raised_by_user_id FK`, `reason_text`, `status (OPEN \| REVIEWED \| REOPENED \| CLOSED)`, `reviewed_by nullable`, `reviewed_at nullable`, `created_at` | **Feature-flag gated (`APP_PROFILE=hackfusion_demo` only).** Every dispute/reopen writes an append-only row in `grievance_status_history` and `audit_events`; never erases prior resolution history. |

---

## 7. AI, RAG and Duplicate Data

### 7.1 `ai_runs` and `ai_agent_steps`

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`ai_runs`** | `id`, `grievance_id nullable`, `trigger_type`, `workflow_version`, `provider`, `model`, `status`, `started_at`, `completed_at`, `trace_id`, `input_hash`, `output_schema_version` | One orchestration run; avoid storing unnecessary raw personal data in observability. |
| **`ai_agent_steps`** | `id`, `ai_run_id`, `step_name`, `agent_name`, `sequence_no`, `status`, `input_ref`, `output_json`, `confidence`, `started_at`, `completed_at`, `error_code` | Agent hand-offs *(8 LangGraph nodes `[v2 Sync Note]`)*, validated structured outputs, and execution results. |
| **`ai_recommendations`** | `id`, `ai_run_id`, `grievance_id`, `recommendation_type`, `proposed_value`, `confidence`, `rationale_summary`, `policy_rule_ref`, `review_state`, `created_at` | Category, priority, routing, duplicate, or other recommendations. Never treat recommendation as a committed action. |
| **`rag_retrievals`** | `id`, `ai_run_id`, `source_record_id`, `rank`, `similarity_score`, `evidence_summary`, `source_dataset`, `created_at` | Trace which historical cases were retrieved and how they were used. |
| **`ai_action_executions`** | `id`, `ai_run_id`, `action_type`, `target_type`, `target_id`, `request_hash`, `outcome`, `idempotency_key`, `executed_at`, `error_code` | Record tool execution separately from suggestions. |

### 7.2 Vector Storage
* If PostgreSQL with `pgvector` is approved, keep embeddings in a dedicated table linked to the historical source record or grievance text chunk.
* Store embedding model name, model version, vector dimensions, source text hash, chunk number, and embedding timestamp.
* **Never embed or expose direct personal identifiers, private addresses, or identity-hidden fields.**
* Rebuild embeddings when the embedding model changes; keep old index/version metadata until migration is complete.
* RAG retrieval must filter by allowed dataset and access policy before returning content to the model.

```sql
historical_case_embeddings(
  id uuid primary key,
  source_record_id varchar(100) not null,
  source_dataset varchar(80) not null,
  text_hash varchar(128) not null,
  embedding_model varchar(120) not null,
  embedding_version varchar(80) not null,
  chunk_index integer not null default 0,
  embedding vector(<approved_dimension>),
  created_at timestamptz not null,
  unique(source_dataset, source_record_id, embedding_version, chunk_index)
)
```

The vector dimension (`<approved_dimension>`) is intentionally a placeholder. Set it only after the embedding model is selected and benchmarked. If Chroma or another vector store is chosen, preserve the same logical metadata and provenance fields.

### 7.3 Incident Groups and Duplicate Candidates

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`incident_groups`** | `id`, `incident_reference`, `title`, `jurisdiction_id`, `created_by`, `status`, `created_at` | Shared incident container; does not replace individual grievances. |
| **`incident_grievance_links`** | `incident_group_id`, `grievance_id`, `linked_by`, `linked_at`, `link_reason`, `active` | Explicit authorised link. Unique active link rules should prevent accidental duplicate links. |
| **`duplicate_candidates`** | `id`, `source_grievance_id`, `candidate_grievance_id`, `ai_run_id`, `semantic_score`, `temporal_score`, `geo_score`, `combined_score`, `recommendation`, `review_state` | Candidate detection and review. **No automatic merge/reject/close.** |

### 7.4 `[v2 Sync Note]` HackFusion 4 Table Name Crosswalk (Zero Table Loss)

HackFusion 4 specifications reference concise aliases for several tables already modeled above. Use the canonical PostgreSQL names from Sections 4–9 *(or document exact views/aliases in Alembic migrations)* so Web, Mobile, Backend, and LangGraph stay 100% aligned:

| HackFusion 4 Table Name | Canonical `05_Schema v1.0` Entity / Mapping | Alignment Notes |
| :--- | :--- | :--- |
| **`related_grievances`** | `incident_grievance_links` + `duplicate_candidates` | Many-to-many link preserving both individual `public_reference` IDs; **never deletes or merges**. |
| **`documents` & `document_chunks`** | `demo_historical_grievances` / policy SOP docs + `historical_case_embeddings` | Holds RAG source metadata + `pgvector` chunks (`embedding_model`, `embedding_version`, `chunk_index`, `text_hash`). |
| **`agent_runs` & `agent_events`** | `ai_runs` + `ai_agent_steps` + `ai_action_executions` | Records 8-node LangGraph execution, `route_and_respond` telemetry (`intent`, `execution_time_ms`, `fallback_used`), `retry_count`, `policy_rule_ids`, and `trace_id` (no hidden CoT). |
| **`notification_outbox`** | `notifications` + `notification_attempts` | Transactional outbox; `APP_PROFILE=hackfusion_demo` uses local mock email/WhatsApp/`MOCK_WEBHOOK_BASE_URL` adapters; `production` is Email-only. |
| **`work_orders`** | `work_orders` *(exact match in §9)* | Mock mode flag (`mock_mode = TRUE`) enforced in Hackathon demo; never triggers real external endpoints. |
| **`citizen_disputes`** | New optional table *(§6.4 sync note)* | **Feature-flagged `APP_PROFILE=hackfusion_demo` only** (`v5.4` disables in `production`). |
| **`grievance_assignments`** | `assignments` *(§6.4)* | Preserves partial unique index `uq_primary_active_assignment`. |
| **`sla_rules`** | `sla_policies` *(§6.4)* | Never hard-code unapproved production SLA durations. |
| **`grievance_events` / `audit_logs`** | `grievance_status_history` + `audit_events` *(§6.3, §9)* | Append-only immutable history and audit log. |
| **`citizens`** | `users` (citizen role) + `guest_contacts` | Privacy-preserving separation of registered citizens vs guest contacts. |
| **`talukas`** | `jurisdictions` *(type = `TALUKA`)* | Unified `State > District > Taluka > Village/City > Ward` hierarchy. |

---

## 8. Evidence, Clarification and Communication

### 8.1 `evidence_files`

| Column | Type | Rule / Purpose |
| :--- | :--- | :--- |
| `id` | `uuid PK` | File record. |
| `grievance_id` | `uuid FK` | Parent grievance. |
| `uploaded_by_type` / `uploaded_by_id` | `actor reference` | Who uploaded. |
| `original_filename` | `varchar(255)` | Sanitised display name. |
| `storage_object_key` | `text UNIQUE` | Opaque private object key, never public URL. |
| `mime_detected` | `varchar(100)` | Server-detected MIME, not browser claim. |
| `file_kind` | `enum` | `IMAGE`, `VIDEO`, `PDF`. |
| `size_bytes` | `bigint` | Enforce configured maximum. |
| `sha256` | `char(64)` | Integrity and duplicate detection. |
| `scan_status` | `enum` | `PENDING`, `CLEAN`, `REJECTED`, `ERROR`. |
| `processing_status` | `enum` | `PENDING`, `READY`, `FAILED`. |
| `created_at` | `timestamptz` | Upload time. |
| `deleted_at` | `timestamptz nullable` | Controlled retention workflow only. |

* Per grievance limits: **10 images**, **3 videos**, and **3 PDFs**. Allowed formats: **`JPG`/`JPEG`, `PNG`, `MP4`, and `PDF`**.
* Enforce counts, file size, signature/MIME, and malware scan on the server. UI checks are convenience only.
* Evidence is private by default. Access is granted through short-lived authorised download links after backend permission checks.
* Citizen uploads after final submission are **not allowed** in the current release.

### 8.2 `clarification_requests` and `clarification_responses`

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`clarification_requests`** | `id`, `grievance_id`, `requested_by`, `question`, `secure_token_hash nullable`, `recipient_channel`, `due_at nullable`, `status`, `created_at` | Officer-initiated clarification. It is a **timeline event, not a grievance status**. |
| **`clarification_responses`** | `id`, `request_id`, `respondent_user_id nullable`, `response_text`, `language`, `submitted_at`, `source_channel`, `attachment_ref nullable` | Logged-in response or verified guest secure-link response. |

A clarification request does **not** pause, reset, or extend SLA. Non-response does **not** automatically reject or close the grievance.

### 8.3 `notifications` and `notification_attempts`

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`notifications`** | `id`, `user_id nullable`, `guest_contact_id nullable`, `grievance_id nullable`, `event_type`, `channel`, `template_version`, `payload_safe_json`, `status`, `created_at` | Outbox record created from confirmed backend event. |
| **`notification_attempts`** | `id`, `notification_id`, `provider_ref`, `attempt_no`, `attempted_at`, `outcome`, `error_code` | Retry and delivery history. Never store secrets or full sensitive payloads. |

Current release (`APP_PROFILE=production`): **email notifications only** as approved. No routine citizen progress/status email; submission confirmation email is included. SMS, WhatsApp, and in-app notifications remain future scope unless separately approved. *(Under `APP_PROFILE=hackfusion_demo`, local mock outbox simulates channels safely without external contact `[v2 Sync Note]`.)*

---

## 9. Work Orders, Escalation, Reports and Audit

| Table | Important Columns | Purpose |
| :--- | :--- | :--- |
| **`work_orders`** | `id`, `grievance_id`, `department_id`, `created_by`, `external_reference`, `mock_mode`, `payload_hash`, `status`, `created_at`, `acknowledged_at` | Mock work-order execution and result. Hackathon placeholders are never real operational endpoints. |
| **`escalations`** | `id`, `grievance_id`, `escalation_type`, `from_scope`, `to_scope`, `trigger_rule`, `detected_at`, `notified_at`, `acknowledged_at`, `status` | Inaction/SLA escalation. **Escalation does not itself reassign, change status, or alter SLA.** |
| **`audit_events`** | `id`, `actor_type`, `actor_id`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `reason`, `correlation_id`, `occurred_at`, `source_ip_hash` | Append-only record of human, AI, and system actions. Restrict read/export. |
| **`data_access_events`** | `id`, `actor_id`, `subject_type`, `subject_id`, `access_type`, `purpose_code`, `occurred_at` | Sensitive record access monitoring. |
| **`report_jobs`** | `id`, `requested_by`, `report_type`, `filters_json`, `scope_snapshot`, `status`, `file_key`, `created_at`, `expires_at` | Controlled asynchronous PDF/Excel exports. |
| **`retention_jobs`** | `id`, `entity_type`, `entity_id`, `rule_version`, `scheduled_at`, `outcome`, `completed_at` | Auditable retention, archival, and deletion execution. |

*(Also referenced in §1.1 & §15: `declarations` — storing mandatory unticked citizen declaration text/version, accepted flag, timestamp, submission reference, and `grievance_id`.)*

### 9.1 AI Audit Actor

```text
actor_type = 'AI_SYSTEM'
actor_id   = reserved system identity / service principal
model      = provider + model identifier
confidence = numeric value where applicable
timestamp  = server-generated UTC timestamp
reason     = concise decision explanation and policy references
trace_id   = observability trace correlation
```

Store concise rationale, policy rule references, inputs/outputs needed for audit, and tool execution results. Do **not** store or expose private model chain-of-thought. Provide judges/reviewers with agent hand-offs, retrieved record IDs, structured outputs, confidence, policy outcomes, and action results without exposing personal data.

---

## 10. Imported Hackathon Datasets

| Provided File | Target Table | Important Handling |
| :--- | :--- | :--- |
| **`grievance_category_master.csv`** | `categories` + `category_policy_versions` | **30 synthetic rows.** Preserve `category_id`, category/subcategory, `responsible_department_id`, `default_assignee`, `sla_days`, `sensitive`, `identity_hiding`, `default_priority`, `auto_resolution_allowed`. |
| **`mock_grievance_history.csv`** | `demo_historical_grievances` + `historical_case_embeddings` *(alias: `documents`/`document_chunks`)* | **800 synthetic rows.** Preserve `grievance_id`, `complaint_text`, `category_id`, `department_id`, broad locations, dates, status, `resolution_text`, `feedback`, `priority`, `sla_days`, `sensitive`, `identity_hiding`, `resolution_actor`, `ai_auto_closed`. |
| **`department_directory.csv`** | `departments` + `department_jurisdictions` + `department_channels` | **20 synthetic rows.** Preserve `department_id`, `department_name`, `service_scope`, `jurisdiction_type`, `jurisdiction_mapping` and mark all contact/webhook fields as mock. |

The supplied dataset guide explicitly describes these files as synthetic demonstration data, not official government records. Import them into separate source/reference tables, preserve their IDs, and visibly label them as demo data. **Do not contact placeholder channels.**

### 10.1 Import Pipeline
1. Upload CSV into a restricted staging area; calculate file checksum and import batch ID.
2. Validate required columns, data types, unique source IDs, and allowed enum values.
3. Check joins: `history.category_id` to category master; `history.department_id` to department directory; `category.responsible_department_id` to department directory.
4. Reject or quarantine malformed rows; never silently discard them.
5. Load categories, departments, and history in a transaction or resumable batch process.
6. Generate embeddings from historical complaint text only after privacy checks and model selection.
7. Record source filename, checksum, import time, row counts, rejected rows, and schema version.

---

## 11. Constraints, Indexes and Data Quality

| Area | Constraint / Index |
| :--- | :--- |
| **Unique identifiers** | Unique `public_reference`; unique source IDs within each source dataset; unique `provider_subject`. |
| **Foreign keys** | Use FK constraints for category, department, user, grievance, incident, and assignment relationships. |
| **One primary active assignment** | Partial unique index on `grievance_id` where `active = true` and `assignment_type = 'PRIMARY'`. |
| **Status history** | Index `(grievance_id, created_at DESC)`; append-only writes. |
| **Officer queue** | Indexes on `(department_id, status, priority, created_at)`, `assignee_user_id`, and SLA due timestamps. |
| **Citizen dashboard** | Index `citizen_user_id` + `submitted_at`; separate restricted guest lookup path. |
| **SLA monitor** | Partial index on `resolution_due_at` where `state = 'ACTIVE'`. |
| **AI observability** | Indexes on `trace_id`, `grievance_id`, `ai_run_id`, and `started_at`. |
| **Duplicate matching** | Indexes on incident links and source/candidate grievance IDs; vector index only after vector provider/dimension selection. |
| **Audit** | Indexes on `entity_type`/`entity_id`/`occurred_at` and `actor_type`/`actor_id`/`occurred_at`. |

### 11.1 Example PostgreSQL Constraints

```sql
-- One active primary assignment per grievance
CREATE UNIQUE INDEX uq_primary_active_assignment
ON assignments (grievance_id)
WHERE active = TRUE AND assignment_type = 'PRIMARY';

-- Fast grievance timeline
CREATE INDEX ix_status_history_grievance_time
ON grievance_status_history (grievance_id, created_at DESC);

-- Active SLA monitoring
CREATE INDEX ix_active_sla_due
ON sla_instances (resolution_due_at)
WHERE state = 'ACTIVE';

-- Public grievance reference is unique
CREATE UNIQUE INDEX uq_grievance_public_reference
ON grievances (public_reference);
```

Apply migrations through version-controlled migration files *(Alembic)*. Do not manually alter production tables from a database console without a reviewed migration and rollback plan.

---

## 12. Security, Privacy and Access-Control Model

* Apply least privilege to database users: migration role, application role, read-only analytics role, and background-worker role must be separate where feasible.
* Backend authorisation checks every record read/write using role, department, jurisdiction, relationship, and action permission.
* **Row-level security (RLS)** may provide defence in depth if the selected database supports it *(explicit `SELECT`/`INSERT`/`UPDATE`/`DELETE` default-deny policies per `SEC-05` `[v2 Sync Note]`)*. It does not replace backend authorisation tests.
* Encrypt network connections and sensitive stored contact/address fields. Manage encryption keys outside the database.
* Keep object storage private; use short-lived signed access after permission checks.
* Mask or omit personal identifiers in logs, AI prompts, traces, analytics, and public tracking.
* Restrict audit-log access and export; record access to sensitive grievance records.
* Protect public tracking with rate limits, anti-enumeration controls, and minimal response fields.
* Do not expose internal notes, staff names/contact details, or another complainant's identity in public views.
* Use backup encryption, tested restoration, retention controls, and incident response.

### 12.1 Public Tracking Read Model

```text
PublicTrackingResponse {
  public_reference,
  citizen_safe_status,
  submitted_at,
  last_public_update_at,
  responsible_department_display_name,
  citizen_safe_timeline[]
}
```

Do **not** include citizen name, email, mobile, full address, precise GPS, officer identity/contact, internal notes, evidence files, AI prompts, private policy flags, or another complainant's data.

---

## 13. State Transition and Transaction Rules

| Operation | Transaction Boundary |
| :--- | :--- |
| **Final submission** | Validate user/guest mode, declaration, category, location, and evidence references; create grievance + first status history + SLA snapshot + audit event + notification outbox record atomically. |
| **Status change** | Check role, allowed transition, human-review gates, and required reason; update current status + append history + audit + outbox event atomically. |
| **Assignment/reassignment** | Validate target department/user/scope; close prior active assignment; create new assignment; append audit; preserve SLA and grievance ID. |
| **Priority change** | Validate permission and review requirements; store old/new priority and reason; append audit. |
| **AI recommendation** | Persist run and recommendation separately; do not mutate official grievance state unless an explicitly permitted backend action passes policy checks. |
| **Incident linking** | Create/activate link after authorised review; retain every grievance record, ID, status, and SLA. |
| **Resolution** | Store proposed resolution; enforce verification where workflow requires; set `Resolved` only after authorised confirmation. |
| **Notification** | Write outbox event in same transaction as the confirmed business event; worker delivers and records attempts asynchronously. |

### 13.1 Idempotency
For submission and external action endpoints, accept an idempotency key (`Idempotency-Key`) and persist its request hash/result. Repeated network retries with the same key must return the original outcome rather than create duplicate grievances or work orders.

### 13.2 Event and Audit Consistency
Use a transactional outbox pattern: business record and outbox event are committed together; a worker publishes/delivers later. This avoids a saved grievance with a silently missing notification or a notification for an uncommitted change.

---

## 14. Retention, Deletion and Archival

* **Retention periods must be approved through the policy/legal process and configured by record class; do not hard-code guessed durations.**
* Citizen account deletion is a separate workflow requiring the approved immediate verification step (immediate Email OTP). It must not silently erase official grievance records or audit history.
* Where deletion is legally permitted, remove or anonymise personal profile/contact fields while preserving the minimum lawful record and audit evidence.
* Evidence retention and deletion must follow approved schedules, legal holds, and incident requirements.
* Every retention job records policy version, scope, outcome, and timestamp.
* Backups have their own retention and expiry policy; deletion from live storage does not imply immediate disappearance from immutable backups.

---

## 15. API-to-Schema Mapping

| API Action | Primary Tables Touched | Important Validation |
| :--- | :--- | :--- |
| **`GET` categories** | `categories`, `category_policy_versions` | Only active approved category/policy version. |
| **`GET` departments / jurisdiction** | `departments`, `jurisdictions`, `department_jurisdictions` | Return only valid reference data. |
| **`POST` grievance draft** | drafts / draft payload store (if enabled) | Registered citizen ownership; no public grievance ID yet. |
| **`POST` final grievance** | `grievances`, `guest_contacts`, `grievance_locations`, `declarations`, `evidence_files`, `grievance_status_history`, `sla_instances`, `audit_events`, `notifications` | Final validation, declaration, idempotency, and transaction. |
| **`GET` public tracking** | restricted public tracking view | Reference lookup, rate limit, strict field allowlist. |
| **`GET` citizen grievances** | `grievances`, status history projection | Authenticated ownership check. |
| **`PATCH` assignment** *(also `POST .../assign`)* | `assignments`, `audit_events`, `notifications` | Authorised actor, eligible target, preserve SLA/history. |
| **`PATCH` status** *(also `POST .../actions`)* | `grievances`, `grievance_status_history`, `resolution_records`, `audit_events`, `notifications` | Allowed transition and human approval gate. |
| **`POST` AI analysis** *(also `GET /agents/runs/{run_id}`)* | `ai_runs`, `ai_agent_steps`, `ai_recommendations`, `rag_retrievals` | Store AI outputs separately; policy validation. |
| **`GET` audit logs** | `audit_events`, `data_access_events` | Privileged role, scope, and export audit. |
| **`POST /auth/change-password`** `[v2 Sync Note]` | `auth_identities`, `sessions`, `audit_events`, `notifications` | Online-only, verify current Argon2id password, audit `PASSWORD_CHANGED` (no secrets!), optional revoke other sessions. |
| **`GET/DELETE /auth/sessions`** `[v2 Sync Note]` | `sessions`, `audit_events` | Owner-scoped multi-device list/revoke. |
| **`POST .../disputes` & `.../reopen`** `[v2 Sync Note]` | `citizen_disputes`, `grievances`, `grievance_status_history`, `audit_events` | **Enabled ONLY when `APP_PROFILE=hackfusion_demo`** (`v5.4` disables in `production`). |

Exact route names and API payloads belong in the API specification. This mapping identifies the persistence boundary and core tables, not a final endpoint contract.

---

## 16. Backup, Migration, Performance and Operations

* Use versioned schema migrations in source control *(Alembic)*; review every migration before deployment.
* Maintain separate development, test/staging, and production databases when the product moves beyond a local demo.
* Take automated backups and test restoration, not only backup creation.
* Monitor connection pool saturation, slow queries, lock waits, database size, index health, and failed jobs.
* Use pagination and indexed filters for large grievance queues. Avoid loading all grievances into browser *(or mobile)* memory.
* Use background workers for embeddings, media processing, reports, notifications, and long-running AI workflows.
* Keep transactional OLTP queries separate from heavy analytics where necessary; introduce read replicas or a warehouse only when measured demand justifies it.
* Do not run large vector similarity searches on the same unbounded request path as final grievance submission.

---

## 17. Open Decisions Before Schema Freeze (Do Not Invent Values!)

| Decision | Current Position | Required Before |
| :--- | :--- | :--- |
| **Database provider** | Not final. PostgreSQL-compatible logical design proposed. | Selecting hosting/provider. |
| **Authentication provider** | Not final. External identity provider integration model proposed. | Implementing login and OTP. |
| **Vector store** | `pgvector` is one candidate; vector dimension/model not selected. | Generating embeddings. |
| **Embedding model** | Not selected; benchmark on Marathi/Hindi/English dataset. | Embedding import pipeline. |
| **Geography master source** | Hackathon directory is synthetic; official jurisdiction boundary source not supplied. | Production routing and maps. |
| **Official SLA calendar** | Demo `sla_days` available; business hours/holidays and real policy not confirmed. | Production SLA engine. |
| **Retention schedule** | Must be legally and operationally approved. | Production data retention. |
| **File storage provider** | Private object storage logical interface defined; provider not final. | Evidence upload implementation. |
| **Exact role-permission matrix** | Roles are known; permission codes and edge cases need security review. | Production RBAC release. |
| **Sensitive-data classification** | Core flags are known; field-level access and redaction rules need final review. | Production access policies. |
| **Security & session parameters (`SEC-*`)** `[v2 Sync Note]` | JWT/session lifetimes, password rules, OTP expiry/resend, rate limits, byte size caps open. | Production auth & upload hardening. |

---

## 18. Schema Acceptance Checklist

- [ ] All entities have documented purpose, keys, and ownership.
- [ ] All CSV source IDs are preserved and import provenance is recorded.
- [ ] Category Master is separated from historical RAG evidence.
- [ ] Every grievance has immutable public reference and individual history.
- [ ] Status, assignment, priority, and SLA changes are auditable.
- [ ] AI recommendations are stored separately from committed actions.
- [ ] `AI_SYSTEM` actor and trace correlation are recorded for agent actions.
- [ ] Sensitive and identity-hiding flags are enforced server-side.
- [ ] Sensitive cases cannot be automatically closed.
- [ ] Duplicate links never erase individual grievance records.
- [ ] Guest contact and issue location are protected from public endpoints.
- [ ] Evidence files are private and validated server-side.
- [ ] Public tracking returns only allowlisted citizen-safe fields.
- [ ] Clarification events do not pause or reset SLA.
- [ ] Submission and notification use a transaction/outbox pattern.
- [ ] Idempotency prevents duplicate submissions and repeated external actions.
- [ ] Database migrations, backups, and restore tests are versioned and tested.
- [ ] `[v2 Sync Note]` Feature-flag gate cleanly isolates `citizen_disputes` / `REOPENED` to `APP_PROFILE=hackfusion_demo` (`v5.4` prod baseline enforced) and `notification_outbox` mock adapters never contact synthetic addresses.
- [ ] All open provider/legal decisions are resolved before production schema freeze.

---

## Appendix A · Recommended Enum Values

| Enum | Values |
| :--- | :--- |
| **`grievance_status`** | `SUBMITTED`, `UNDER_AI_ANALYSIS`, `PENDING_OFFICER_REVIEW`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED`, `CLOSED` *(+ `[v2 Sync Note]` Demo-Profile-only under `APP_PROFILE=hackfusion_demo`: `RESOLVED_PENDING_CITIZEN_CONFIRMATION`, `REOPENED`)* |
| **`priority`** | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| **`actor_type`** | `CITIZEN`, `OFFICER`, `DEPARTMENT_HEAD`, `DISTRICT_TALUKA_ADMIN`, `STATE_ADMIN`, `SUPER_ADMIN`, `DEVELOPER_ADMIN`, `AI_SYSTEM`, `SYSTEM` |
| **`submission_mode`** | `REGISTERED_CITIZEN`, `GUEST` |
| **`review_state`** | `NOT_REQUIRED`, `PENDING`, `APPROVED`, `REJECTED`, `RETURNED_FOR_CLARIFICATION` |
| **`file_kind`** | `IMAGE`, `VIDEO`, `PDF` |
| **`scan_status`** | `PENDING`, `CLEAN`, `REJECTED`, `ERROR` |
| **`notification_channel`** | `EMAIL`, `SMS`, `WHATSAPP`, `IN_APP` *(future channels disabled unless approved)* |

## Appendix B · Source and Alignment Notes

* Aligned to the current JanMitra AI PRD and application-flow decisions available in project context *(internal authoritative PRD baseline `v5.1`, amendment packets `v5.1`–`v8.9`, consolidated in [JanMitra_AI_Complete_Consolidated_PRD.md](file:///e:/janmitra/JanMitra_AI_Complete_Consolidated_PRD.md))*.
* Dataset field names and joins are based on `HackFusion_Dataset_Guide.pdf`. The guide identifies the three CSV datasets as synthetic demonstration data and specifies category/history/department joins.
* Where an earlier hackathon brief suggests citizen dispute/reopen or automated resolution, the later approved JanMitra product decisions (`v5.4`) take precedence in **`APP_PROFILE=production`**. This schema therefore disables citizen dispute controls in production and does not permit automated rejection or sensitive-case closure. Under **`APP_PROFILE=hackfusion_demo`**, `citizen_disputes` and `REOPENED` are explicitly isolated behind a configuration flag to support HackFusion 4 evaluation (`https://hackfusion.in/problem-statement`).
* Final SQL DDL, ER diagram in editable source form, seed scripts, and migration files should be generated after provider, authentication, and vector-store decisions are approved.

## `[v3 LOCKED]` Canonical 4-Role Schema & Web/Mobile Contract Sync (`20 Dec 2026`)
- **`roles` / `role` Enum (Active Canonical Model):** Strictly **`4` login roles**: `citizen`, `district_municipal_admin` *(merges former `officer`, `department_head`, `city_taluka_admin`, `district_admin`)*, `state_admin`, `developer_main_admin` *(merges former `super_admin`, `developer_admin`)*. Fine-grained capability flags (`can_assign`, `can_review_rejection`, `can_verify_completion`, `can_manage_local_accounts`, `can_view_citizen_pii_audit`, `personal_stats_only`, etc.) reside in `role_permissions` / `user_permission_overrides` scoped by `district_id`, `municipal_id`, `city_id`, `taluka_id`, `department_id`.
- **Self-Service Password & Multi-Device Session Columns:** `password_hash` (Argon2id only; **never trimmed** on input verification); `sessions` table supports per-device listing, `is_current`, `revoked_at`, and `PASSWORD_CHANGED` immutable audit events.
- **Optimistic Concurrency (`409 CONFLICT`):** Mutable workflow tables (`grievances`, `grievance_assignments`, `clarifications`, `config_policies`) carry `version INT NOT NULL DEFAULT 1` / `updated_at TIMESTAMPTZ` so concurrent Web/Mobile staff updates return `409 CONFLICT` instead of silently overwriting.
- **Pagination, Sort & Input Hygiene:** All list queries require explicit `page` / allowlisted `page_size` and allowlisted `sort_by` + `sort_dir` (`asc`/`desc`) — **never** concatenate untrusted SQL column names. `grievance_id` indexed upper-case canonical format matching `sanitizeGrievanceId()`.
- **Shared Cross-Client Contract (`@janmitra/shared`):** Web (`Next.js`) & Mobile (`Expo`) read identical enums, statuses, limits (`10/3/3` — **enabled for both Logged-In Citizens and Guests during submission with zero login blockage per `APR-047`**), `PAGINATION_CONTRACT`, and 16-row `error_code` keys mapped to backend Pydantic schemas.
- **Portal Brand & Leadership Asset Registry (`APR-048`):** Optional `site_settings` / `portal_assets` & `portal_leadership` config entries store configurable paths for `india-emblem.png` (GoI emblem), `maharashtra-seal.png` (Maharashtra seal), `red-fort-banner.jpg` (hero monument backdrop), and authorised leadership records (`office`, `name`, `portrait_asset_path`, `display_order`, `is_active`, `authorised_for_prod`) for **PM of India** and **CM of Maharashtra** — zero hardcoded unlicensed assets.
- **Dynamic Updates Ticker & Self-Service Announcements (`portal_announcements`, `APR-050`):** `id uuid PK`, `badge_label_en/hi/mr`, `message_en/hi/mr`, `link_url nullable` (allowlisted safe internal/HTTPS only), `scope` (`PORTAL_WIDE` | `STATE`), `state_id nullable`, `display_order int`, `is_pinned bool`, `is_active bool`, `starts_at timestamptz`, `ends_at timestamptz nullable`, `created_by FK users`, `updated_by FK users`, `version int` (`409` optimistic lock), `created_at`/`updated_at`. **Write RBAC strictly limited to `state_admin` & `developer_main_admin`** — every mutation emits an immutable `audit_events` record.

---

*End of `05 · Database Schema` (Synced v3: 4-Login RBAC, Optimistic Locking & Shared Cross-Client Schema)*
