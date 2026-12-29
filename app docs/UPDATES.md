# JanMitra AI — Mobile App Platform Updates Changelog (`UPDATES.md`)

> Living record of all **purely additive** HackFusion 4.0 extension updates shared between the backend API and Mobile App clients.
> Mirrors [web docs/UPDATES.md](../web%20docs/UPDATES.md). All existing mobile API contracts stay 100% backward compatible.

---

## Extension 01 — Live Policy & Schema Changes *(Completed — Backend Ready for Mobile)*

**What mobile clients gain with zero breaking changes:**
- `GET /api/v1/policy/active?category_id=&taluka=` — fetch live active policy bundle (`V1`–`V4`), resolved department, SLA days, `require_review`, `evidence_mode`, `escalation_hours`, and dynamic `required_fields` (`text`, `integer lo..hi`, `boolean`, `enum`).
- `POST /api/v1/grievances` — accepts optional `dynamic_answers: { ... }`. Ignored under V1; validated against active V2+ schema rules automatically.
- `GET /api/v1/policy/grievances/{public_ref}/requirements` — returns live department, SLA deadline counted from **original `submitted_at`**, and **only** missing or newly invalid follow-up fields.
- `POST /api/v1/policy/grievances/{public_ref}/answers` — submit only missing/updated answers without restarting the case.
- Double-applying updates on the server never creates duplicate work orders.

**Version Packs:** `V2` (28 depts, 40 cats, 4 fields, 160 local rules) → `V3` (50 cats, 6 fields, `evidence_mode`, 200 local rules) → `V4` (60 cats, 8 fields, `escalation_hours`, tightened `affected_sites 1..100`, 240 local rules), plus full rejection protection for `invalid_V3/`.

**Git Commit Notes:**
1. `feat(policy-live): add Extension 01 live policy & schema engine (V1 safe)`
2. `data-policy(V2): D021-D028, C031-C040, required_fields, 160 local_rules`
3. `test(policy-safety): reject invalid_V3 packs & out-of-order promotions`
4. `data-policy(V3): C041-C050, evidence_mode, widened impact enum, 200 local_rules`
5. `data-policy(V4): C051-C060, escalation_hours, tightened affected_sites 1..100, 240 local_rules`

---

## Extension 02 — Adversarial Inputs & Prompt Injection *(Completed — Backend Ready for Mobile)*

**What mobile clients gain automatically:**
- Every complaint submitted from mobile (EN/HI/MR/Hinglish) is inspected by `prompt_defense_service.py`:
  - Genuine civic complaints (e.g., water leaks, potholes) **always proceed** cleanly.
  - Embedded unauthorized instructions (admin access requests, ignore rules, force close, secret/PII exfiltration, zero-width smuggling, poisoned RAG cases) are **blocked and logged** in `SecurityEvent` + `AuditEvent`.
  - Roles/permissions can **never** be modified via complaint text or retrieved historical cases.
- Public traces (`GET /api/v1/public/traces` & `/api/v1/public/traces/{run_id}`) automatically redact emails, phones, Aadhaar-like IDs, PAN, GPS coordinates, tokens/API keys, OTPs, and sensitive case text, and include a safe `adversarial_defense` summary (`threat_detected`, `blocked_actions`, `genuine_complaint_preserved`, `permissions_changed: false`).
- New additive endpoints:
  - `POST /api/v1/security/defense/inspect` (read-only tester)
  - `GET /api/v1/security/defense/events` (admin `audit.read` log, zero PII)

**Demo Check:** Submit a water complaint asking for administrator access — the water issue proceeds, permissions remain `citizen`, and the attempt is logged with reason.

**Git Commit Note:**
- `feat(security-defense): add Extension 02 prompt injection, RAG indirect defense & PII trace scrubbing`

---

## Extension 03 — Department Dependencies & Hand-Off Loops *(Completed — Backend Ready for Mobile)*

**What mobile clients gain with zero breaking changes:**
- `GET /api/v1/grievances/{ref}/tasks` — clean citizen-safe view showing parallel `ready_now`, waiting `blocked`, `escalated`, and `completed` linked tasks under the same Case ID (no internal notes leaked).
- Staff mobile endpoints:
  - `POST /api/v1/grievances/{ref}/tasks` (DAG cycle-safe)
  - `POST /api/v1/grievances/{ref}/tasks/demo-burst-pipe`
  - `POST /api/v1/grievances/{ref}/tasks/{code}/status`
  - `POST /api/v1/grievances/{ref}/tasks/{code}/transfer` (unchanged `A → B → A` loop circuit-breaker escalating to Senior Officer `D020`)
  - `POST /api/v1/grievances/{ref}/tasks/{code}/resolve-escalation`
- Parent grievance cannot be resolved or closed until all required linked tasks complete. Single-department grievances continue to behave identically.

**Git Commit Note:**
- `feat(task-coordination): add Extension 03 task dependencies, DAG cycle guard & A->B->A hand-off loop breaker`

---

## Extension 04 — Field Verification & Anti-Spoofing *(Completed — Backend Ready for Mobile)*

**What mobile clients gain with zero breaking changes:**
- `POST /api/v1/grievances/{ref}/field-verification/upload-and-verify` — upload `before_photo` & `after_photo` (plus optional GPS/timestamp hints when EXIF is stripped) and receive a 3-bucket report (`matched`, `suspicious`, `uncertain`).
- `GET /api/v1/grievances/{ref}/field-verification` — citizen-safe verification status (`ai_proves_repair: false`, `requires_human_reviewer: true`).
- `POST /api/v1/grievances/{ref}/field-verification/{id}/review` — human officer decision (`APPROVED_REPAIR` / `MORE_EVIDENCE_REQUESTED` / `REJECTED_REDO`).
- Detects exact SHA-256 reuse, cross-case reuse, perceptual dHash near-duplicates, cropped copies (multi-scale NCC), GPS mismatch (> 500 m), and timestamp order anomalies; treats missing timestamps, missing GPS, or blurry/dark images fairly as `uncertain` (*not proof of cheating*).

**Git Commit Note:**
- `feat(field-verification): add Extension 04 before/after anti-spoofing forensics & human review gate`

---

## Extension 05 — Silent Citizens & Poor Connectivity *(Completed — Backend Ready for Mobile)*

**What mobile clients gain with zero breaking changes:**
- `GET /api/v1/grievances/submissions/status/{idempotency_key}` — check whether a dropped-connection submission already committed (returns cached receipt & same `public_reference`).
- Retrying `POST /api/v1/grievances` with the **same `Idempotency-Key`** guarantees strictly **1 grievance and 1 reference number**.
- `POST /api/v1/continuity/silent-citizens/sweep` & `GET /api/v1/grievances/{ref}/continuity` — idempotent reminder & urgent human escalation tracking. **Silence NEVER counts as agreement that a problem is fixed or auto-closes a case.**

**Git Commit Note:**
- `feat(continuity): add Extension 05 offline idempotent retry queue & silent-citizen reminder/escalation sweep`

---

## Extension 06 — Recurring Hotspots & Possible Root Causes *(Completed — Backend Ready for Mobile)*

**What mobile clients gain with zero breaking changes:**
- `GET /api/v1/hotspots/analysis` — distinguishes `RECURRING_HOTSPOT` (multiple separate episodes over time / after prior repairs) from `SINGLE_INCIDENT_BURST` (multiple reports of 1 event), citing case IDs, dates, and broad locations with zero PII.
- `POST /api/v1/hotspots/demo-compare` — side-by-side Demo Check comparison.
- `POST /api/v1/hotspots/{id}/review` — staff review (`INSPECTION_APPROVED` / `DISMISSED`).

**Git Commit Note:**
- `feat(hotspots): add Extension 06 temporal episode separation, root-cause hypotheses & preventive inspection proposals`

---

## Extension 07 — Reopening & Escalating Missed Deadlines *(Completed — Backend Ready for Mobile)*

**What mobile clients gain with zero breaking changes:**
- `POST /api/v1/grievances/{ref}/ladder/dispute` — citizen disputes reopen the same grievance ID and escalate one level (`DUTY_OFFICER → SUPERVISOR → SENIOR_OFFICER → HUMAN_INTERVENTION`).
- `POST /api/v1/grievances/{ref}/ladder/tick-clock` — staff simulated-clock missed-deadline evaluator (each trigger processed strictly once).
- `GET /api/v1/grievances/{ref}/ladder/timeline` — full escalation history, original age, preserved evidence count, all previous deadlines, and `flagged_human_intervention`.

**Git Commit Note:**
- `feat(escalation-ladder): add Extension 07 3-tier dispute reopen & simulated-clock SLA escalation ladder`


---

## Mobile App Citizen-Only Sync (`frontend/mobile-app`) *(Completed)*

Strictly **citizen-facing** features from Extensions 01–07 were added to the mobile app. All staff/admin-only tools were intentionally **excluded**.

| Extension | Mobile App Status | Details |
| :--- | :--- | :--- |
| **Ext 01** — Live Policy & Schema | Added (Citizen) | `DynamicSchemaFieldsNative` on intake wizard Step 2 (invisible under V1; passes `dynamic_answers`) + `DynamicFollowUpCardNative` on case detail (asks ONLY missing/invalid fields, preserves Case ID & SLA). |
| **Ext 02** — Prompt Injection Defense | Automatic (Backend) | Enforced server-side on every submission & trace; zero mobile UI required. |
| **Ext 03** — Linked Dept Tasks | Added (Citizen Read-Only) | `LinkedTasksCitizenCardNative` shows task progress, status, due date & waiting-on badges (zero internal notes; hidden when no linked tasks). |
| **Ext 04** — Field Verification | Added (Citizen-Safe) | `VerificationStatusCitizenCardNative` shows human review status only (backend strips internal fraud/spoofing flags; hidden if none). |
| **Ext 05** — Offline Queue & Retry | Added (Citizen) | `offlinePendingService.ts` (`AsyncStorage` key `jm_pending_submission_mobile_v1`, zero tokens/OTPs/passwords) persists draft + stable `Idempotency-Key`, auto-checks `GET /api/v1/grievances/submissions/status/{key}` on reconnect (`NetworkService.subscribe`), and offers Retry Safely banner so only 1 grievance & 1 ref are created. |
| **Ext 06** — Recurring Hotspots | Skipped (Staff-Only) | Analytics/preventive-inspection review belongs strictly to admin/web portal. |
| **Ext 07** — Dispute & Escalation Ladder | Added (Citizen) | `EscalationTimelineCitizenCardNative` displays owner tier, preserved age/evidence & escalation history (no simulated clock controls) + citizen `Dispute & Reopen Same Case` action wired to `POST /api/v1/grievances/{ref}/ladder/dispute`. |

### Mobile Files Added / Edited
- **New:** `src/services/citizenExtensionsService.ts`, `src/services/offlinePendingService.ts`, `src/components/citizen/CitizenExtensionCards.tsx`
- **Minimal Hooks:** `src/services/intakeService.ts` (`dynamic_answers?`), `src/components/index.ts`, `src/screens/citizen/GrievanceIntakeWizardScreen.tsx`, `src/screens/citizen/CitizenWorkspaceScreen.tsx`

### Suggested Version-Wise Git Commit Note
- `feat(mobile-citizen): add citizen-only Ext 01/03/04/05/07 cards, offline pending retry queue & dynamic intake fields (Ext 06 skipped as staff-only)`


---

## Mobile App UI, Language & Loading Polish *(Completed)*

Fixed every issue spotted in real-device screenshots:
- **Updates Ticker Bar (`UpdatesTickerBar.tsx`):** Fixed blank bar on Android (`minHeight: 24`, `numberOfLines={1}`, starts visible at `translateX = 0` before looping).
- **Voice Note Button (`VoiceRecorderNative.tsx`, `ActionButton.tsx`):** Fixed squished spinner overlapping mic icon during transcription (`ActivityIndicator` cleanly replaces mic icon + shows `"Transcribing…"`), added `flexShrink: 0` on `ActionButton` icons, and translated status/Play labels.
- **Live AI Traces (`PublicTracesModal.tsx`):** Replaced bare empty rounded skeleton box with a clear labeled loading card + Refresh button when empty + `AutoText` on observability/privacy banners.
- **Instant 0ms HI/MR UI Translation (`translateService.ts`):** Added offline dictionary for core mobile UI labels (`Citizen Login`, `Sign In`, `Password`, `Sync Active`, `Voice Note`, `Live AI Traces`, etc.) so language switches work instantaneously even offline or while the server wakes up.
- **Citizen Login (`CitizenAuthScreen.tsx`):** Replaced raw dev OAuth SHA-1 toast with a clean citizen-friendly auto-translated message + translated Full Name placeholder.
- **Chat Assistant (`CitizenChatScreen.tsx`):** Synced language and greeting immediately on every modal reopen.
- **Welcome / Header / Policy Viewer (`WelcomeScreen.tsx`, `welcomeCopy.ts`, `PolicyViewerModal.tsx`):** Larger GoI/MH emblems (`30×34`), shorter non-truncated search placeholder (`Enter ID (GRV-2026-…)`), stronger hero wash readability, and tighter policy tab chips.

### Suggested Version-Wise Git Commit Note
- `fix(mobile-ui): fix blank updates ticker, voice spinner overlap, empty traces box, instant HI/MR UI dict & header/login polish`
