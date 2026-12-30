# JANMITRA AI — Mobile Shared Schema & API Contract (`04_Mobile_Shared_Schema_and_API.md`)

**Package:** `frontend/shared` (`@janmitra/shared`) — consumed identically by `web-app` & `mobile-app`  
**Companion Docs:** [Root Schema](../JanMitra_AI_05_Schema_v1.0.md) · [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Master PRD](../JanMitra_AI_Complete_Consolidated_PRD.md)  
**Rule:** PostgreSQL (`+ pgvector`) behind FastAPI is the single source of truth. **Zero Firebase/Firestore collections.**

---

## 1. Shared TypeScript Package Exports (`@janmitra/shared/src/`)

### `constants.ts`
- `OFFICIAL_GRIEVANCE_STATUSES`: `'Submitted' | 'Under AI Analysis' | 'Pending Officer Review' | 'Assigned' | 'In Progress' | 'Resolved' | 'Rejected' | 'Closed'`
- `DEMO_ONLY_STATUSES`: `'RESOLVED_PENDING_CITIZEN_CONFIRMATION' | 'REOPENED'` *(gated by `APP_PROFILE === 'hackfusion_demo'`)*
- `PRIORITY_LEVELS`: `'Low' | 'Medium' | 'High' | 'Critical'`
- `OPERATIONAL_ROLES`: `'citizen' | 'district_municipal_admin' | 'state_admin' | 'developer_main_admin'` *(4-Login Model: `district_municipal_admin` merges Officer + Dept Head + City/Taluka/District Admin; `developer_main_admin` merges Super Admin + Developer Admin — fine-grained capability flags live in `permissions[]`)*
- `SUPPORTED_LOCALES`: `[{ code: 'en', bcp47: 'en-IN', label: 'English' }, { code: 'hi', bcp47: 'hi-IN', label: 'हिन्दी' }, { code: 'mr', bcp47: 'mr-IN', label: 'मराठी' }]`
- `EVIDENCE_LIMITS`: `{ maxImages: 10, imageExts: ['jpg','jpeg','png'], maxVideos: 3, videoExts: ['mp4'], maxPdfs: 3, pdfExts: ['pdf'] }`
- `CITIZEN_EDIT_WINDOW_MINUTES = 30`
- `LOCKOUT_DEFAULTS`: `{ maxAttempts: 5, cooldownSeconds: 300 }` *(server-authoritative — UI renders server countdown)*
- `OTP_RESEND_COOLDOWN_SECONDS`: `45`–`60` *(configurable via backend response)*

### `types.ts` (Mirrors FastAPI Pydantic Models)
- `ApiEnvelope<T>`: `{ status: 'success' | 'error' | 'warning' | 'no_results'; message: string; data: T | null; error_code: string | null; metadata: { timestamp: string; correlation_id: string; schema_version?: string; confidence?: number; references?: string[] } }`
- `AuthUser`: `{ id: string; role: OperationalRole; fullName: string; email: string; mobile?: string; departmentId?: string; jurisdiction?: JurisdictionScope; status: 'ACTIVE' | 'BLOCKED' | 'SUSPENDED' | 'DEACTIVATED'; mfaVerified: boolean }`
- `ActiveSession`: `{ sessionId: string; deviceLabel: string; lastActiveAt: string; isCurrent: boolean }`
- `GrievanceSummary`: `{ grievanceId: string; title: string; categoryId: string; categoryName: string; status: GrievanceStatus; priority: PriorityLevel; departmentName: string; submittedAt: string; slaDeadline?: string; isSensitive?: boolean; isIdentityHidden?: boolean }`
- `GrievanceDetail`: extends summary + `originalText`, `originalTranscript?`, `aiSummary?`, `approvedSummary?`, `location`, `evidence[]`, `timeline[]`, `clarifications[]`, `assignedOfficer?` *(staff-only!)*, `internalNotes[]` *(staff-only!)*, `relatedGrievanceIds[]` *(staff-only!)*, `policyGateResult?` *(staff-only!)*, `canEditOrWithdraw: boolean`, `editWindowExpiresAt?: string`
- `EvidenceItem`: `{ id: string; kind: 'image' | 'video' | 'pdf'; fileName: string; mimeType: string; sizeBytes: number; scanStatus: 'uploading' | 'scanning' | 'clean' | 'quarantined'; quarantineReason?: string; signedUrl?: string }`
- `AgentRunTrace`: `{ runId: string; grievanceId?: string; nodes: AgentNodeState[]; policyRuleIds: string[]; ragSources: RagSourceRef[]; langfuseUrl?: string | null; observabilityConfigured: boolean }`
- `OfflineDraft`: `{ localId: string; citizenId: string; locale: LocaleCode; title: string; description: string; location: Partial<LocationFields>; selectedCategoryId?: string; updatedAt: string; idempotencyKey: string }` *(NEVER includes passwords, OTPs, tokens, or staff notes!)*

### `adapters.ts` (Runtime Safe Normalizers — Adapted from JanMitra UX `shared/src/adapters.ts`)
- `normalizeGrievanceStatus(raw)` — Validates status enum strictly; logs warning on unexpected string instead of crashing UI.
- `normalizeRole(raw)` — Defaults unknown values to least-privileged `'citizen'` (never escalates to admin!).
- `normalizeTimestamp(rawIso, locale)` — Preserves raw ISO + formats locale display safely (zero `Invalid Date`).
- `normalizeApiError(raw)` — Maps error codes (`VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `FILE_TOO_LARGE`, `UNSUPPORTED_MEDIA`, `POLICY_CONFLICT`, `RATE_LIMIT`, `TIMEOUT`, `UNAVAILABLE_DEPENDENCY`, `MALFORMED_MODEL_OUTPUT`, `UNEXPECTED_INTERNAL_FAILURE`) into the exact 16-row standardised localized copy dictionary (Master PRD `§6.14.5`, Mobile PRD `§13.4`).
- `sanitizeGrievanceId(raw)` — Trims, strips accidental spaces, and uppercases pasted Grievance IDs cleanly.
- `PAGINATION_CONTRACT`: `{ page: number; pageSize: number; total: number; items: T[]; sortBy?: string; sortDir?: 'asc' | 'desc' }` (server-enforced allowlisted sizes; never fetch unbounded lists).

### `validators.ts`
- Email, Indian 10-digit mobile, Grievance ID format, Password complexity check (matching backend policy config), Evidence count/extension check (`10/3/3`), internal-only redirect path check (blocks `//`, `http:`, `javascript:`).

## 2. Backend Database Tables Referenced by Mobile Views
Mobile interacts strictly via FastAPI with normalized PostgreSQL tables:
`users`, `roles`, `citizens`, `grievances`, `grievance_events` / `audit_logs`, `categories`, `departments`, `jurisdictions` / `talukas`, `sla_rules`, `grievance_assignments`, `related_grievances`, `documents` & `document_chunks`, `agent_runs` & `agent_events`, `notifications` / `notification_outbox`, `work_orders`, `citizen_disputes` *(Demo Profile)*.

## 3. Complete Mobile REST API Table (`/api/v1/*`)
| Endpoint | Method | Mobile Screen(s) | Auth / Guard |
| :--- | :--- | :--- | :--- |
| `/api/v1/auth/register` | `POST` | Citizen Register | Public + Email OTP |
| `/api/v1/auth/login` | `POST` | Citizen & Staff Login (Step 1) | Public + Lockout |
| `/api/v1/auth/verify-otp` | `POST` | Signup / Staff MFA Step 2 / Reset | OTP challenge |
| `/api/v1/auth/google` | `POST` | Citizen Google Sign-In | OAuth token check |
| `/api/v1/auth/forgot-password` | `POST` | Forgot Password Modal | Public + Rate limit |
| `/api/v1/auth/change-password` | `POST` | `ChangePasswordModal` (ALL roles) | Auth + Current pw + `requireOnline()` |
| `/api/v1/auth/sessions` | `GET` / `DELETE` | Staff Active Sessions | Auth (Staff) |
| `/api/v1/account` | `DELETE` | Citizen Account Deletion | Auth + Immediate OTP |
| `/api/v1/staff/devices` | `POST` / `DELETE` | Push Token Bind/Unbind | Auth (Staff only) |
| `/api/v1/intake/messages` | `POST` | Intake Wizard Q&A | Citizen / Guest |
| `/api/v1/intake/transcribe` | `POST` | `VoiceRecorderNative` | Citizen / Guest (capped) |
| `/api/v1/grievances/drafts` | `GET/POST/DELETE` | Drafts + Pre-Submit AI Review | Citizen (logged-in) / temp Guest |
| `/api/v1/grievances` | `POST` | Final Submit | Citizen / Guest + `Idempotency-Key` |
| `/api/v1/grievances/{id}` | `GET` | Detail / Guest Track / Edit (`<=30m`) | Scope-filtered |
| `/api/v1/grievances/{id}/timeline` | `GET` | Timeline View | Scope-filtered |
| `/api/v1/grievances/{id}/disputes` | `POST` | Dispute *(Demo Profile only)* | Owner |
| `/api/v1/grievances/{id}/reopen` | `POST` | Reopen *(Demo Profile only)* | Owner / Reviewer |
| `/api/v1/officer/queue` | `GET` | Staff `Queue` Tab | Staff RBAC + Pagination |
| `/api/v1/grievances/{id}/assign` | `POST` | Reassign Officer | Dept Head / Admin + Reason |
| `/api/v1/grievances/{id}/actions` | `POST` | Notes, Clarification, Rejection Rec, Resolve | Staff RBAC + Audit |
| `/api/v1/grievances/{id}/escalate` | `POST` | Escalate Case | Staff / Supervisor |
| `/api/v1/agents/runs/{run_id}` | `GET` | Agent Trace Inspector | Staff / Dev Admin (no CoT) |
| `/api/v1/admin/analytics` | `GET` | Staff `Dashboard` KPIs | Role-scoped (Officer personal-only!) |
| `/api/v1/health` | `GET` | Dev Admin + Sync Probe | Minimal public (no secrets) |
| `/api/v1/public/announcements` | `GET` | Welcome `UpdatesTickerBar` | Public read-only (`en`/`hi`/`mr` active notices) |
| `/api/v1/admin/announcements` | `GET/POST/PATCH/DELETE` | `Operations` → Updates Manager | **`state_admin` & `developer_main_admin` ONLY** (`403` others, audited) |

## 4. Non-Sensitive `AsyncStorage` Allowlist
ONLY these keys may live in `AsyncStorage`:
- `janmitra_locale_v1` (`en` | `hi` | `mr`)
- `janmitra_theme_v1` (`peacock` | `maroon` | `black` | `navy` — default: `peacock` `#14475A`, `APR-051`)
- `janmitra_tutorial_completed_v1` (`boolean`)
- `janmitra_biometric_lock_pref_v1` (`{ enabled, autoLockMinutes }`)
- `janmitra_drafts_<citizenId>_v1` (incomplete text drafts — zero tokens/OTPs/passwords!)
- `janmitra_push_device_id_v1` (sanitized push registration key)
