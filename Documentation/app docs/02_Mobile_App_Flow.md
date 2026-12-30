# JANMITRA AI — Mobile Application Flow Documentation (`02_Mobile_App_Flow.md`)

**Companion Docs:** [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Root App Flow](../JanMitra_AI_App_Flow_Documentation_v1.0.md) · [Master PRD](../JanMitra_AI_Complete_Consolidated_PRD.md)  
**Notation:** `[Screen]` · `(Decision)` · `{Backend / AI / Device Action}` · `→` next step · `[Exception]` fallback/error

---

## 1. Boot, Entry & Exact Login Routing (`2` Login Doors + `1` Guest Path)

```text
[App Launch]
  → {useAppFonts: load Manrope + Lato TTFs (fallback-safe)}
  → {Hydrate token from expo-secure-store + validateSession()}
  → (Splash: BrandedTransitionLoader logoSize=86)
  ├── Valid Active Session → (Optional Biometric Unlock) → Role-Resolved Tabs
  ├── Revoked / Expired    → [SessionExpiredDialog] → Clear store → [Welcome / Login]
  └── No Session           → [Public Welcome]
                               ├── Door 1: [Citizen Login / Register]
                               ├── Door 2: [Staff & Admin Login] (NO Signup! Mandatory Email OTP)
                               └── Path 3: [Submit as Guest] / [Track by Grievance ID]
```

- **Exact Auth Rules:**
  - **Door 1 (Citizen):** Public self-signup allowed (Full Name, Mobile, Email, Password + Confirm → first-time Email OTP; **no SMS OTP**). Login via Email+Password, Mobile+Password, or Google Sign-In (+ inline Profile Onboarding Gate if profile incomplete). Routine login has **no OTP**.
  - **Door 2 (All 3 Administrative Roles — `District / Municipal Admin`, `State Admin`, `Developer Main Admin`):** Merges old `Officer` + `Department Head` + `City/Taluka Admin` + `District Admin` into **`District / Municipal Admin`**, and `Super Admin` + `System/Developer Admin` into **`Developer Main Admin`**. **ZERO public registration.** **NO role-selector dropdown.** **NO demo passwords.** `Official Email + Password` (w/ `5`-attempt / `300s` server lockout countdown) → **mandatory single-use Email OTP on every login** → backend resolves exact role & permission flags → scoped 5-tab workspace.
  - **Welcome Screen (`APR-048`–`051` — Docs-Only Spec):** Faint **24-spoke Ashoka Chakra watermark background** → clean sticky header (**visible `Skip`/`A-/A/A+` removed**) w/ compact **GoI Emblem + Government of Maharashtra Seal** + JanMitra logo (`32dp` mark) + **4 big color-only theme circles (`#14475A` Peacock Blue DEFAULT · `#6E1F2E` · `#1A1A1A` · `#14233F`; `janmitra_theme_v1`)** + **Language Shutter dropdown (`[🌐 EN ▾]` → `English`/`हिंदी`/`मराठी`)** → **scrolling Updates Ticker strip** (fixed left badge + Pause/Play + reduced-motion static fallback; **editable ONLY by `state_admin` & `developer_main_admin`!**) → compact **Red Fort (Lal Qila)** hero header w/ centered solid pill Track/Describe bar → **Official Leadership Strip** (**PM of India — `Shri Narendra Modi`** & **CM of Maharashtra — `Shri Devendra Fadnavis`**, authorised assets only) → Entry Options (`Citizen Login / Register`, `Submit Without Login — Media Evidence Enabled`, `Track by Grievance ID`, subtle `Staff / Admin Login` link) → Help / `IN FOCUS` highlights.
  - **Path 3 (Guest):** Zero account/login/OTP. Mobile + email on submission + **full media evidence upload (`10` images, `3` videos, `3` PDFs) with NO login blockage (`APR-047`; server MIME & malware scan still enforced)** → receipt PDF/ID → track **1 grievance by Grievance ID only** (`v8.1` — NO mobile lookup).

## 2. In-Dashboard `"Change My Password"` Flow (All 4 Login Roles)
```text
[Citizen Profile / Staff Operations]
  → Tap "Change My Password"
  → [ChangePasswordModal]
      (Displays Name + Email card; Current Password, New Password, Confirm Password — Eye/EyeOff toggles)
  → Tap "UPDATE PASSWORD"
  → {NetworkService.requireOnline()} → [Exception: OfflineToast if offline]
  → {POST /api/v1/auth/change-password + Idempotency-Key}
  → (Server verifies Current Password Argon2id, enforces policy, updates hash, logs PASSWORD_CHANGED audit, sends email alert)
  → Clear password states → [BrandToast success] → Optional prompt to revoke other active sessions → Close Modal
```

## 3. Android Predictive Hardware Back Stack (`BackHandler` — 5 Tiers)
1. Close open `NotificationCenterModal` / bottom sheet.
2. Close open `Manual`, `Tutorial`, `ChangePasswordModal`, `ConfirmationModal`, or Detail modal.
3. Close active Grievance Intake Wizard *(if dirty/unsaved, show `ConfirmationModal`: `"Discard unsaved changes?"` before closing!)*.
4. Switch any secondary tab (`activeTab !== 0`) back to root tab `0` (`Home` / `Dashboard`).
5. On root tab `0`: double-press within **`2000ms`** (`ToastAndroid: "Press back again to exit JanMitra AI"`) to exit cleanly.

* **Edge-Case Recovery Flows:**
  * **One-Tap Grievance ID Copy:** Tapping copy pill on Receipt / Detail switches icon to `check` + `"Copied!"` for `1500ms`.
  * **Concurrent Edit Conflict (`409`):** Shows conflict notice with `Reload Latest` button while keeping the user's unsaved note text copyable (never silently overwrites!).
  * **Logout / `401` Wipe:** Clears `expo-secure-store`, deregisters push token, aborts in-flight `AbortController` requests, and resets `mountedTabs` to `{ 0: true }`.

## 4. Citizen Submission Journey (Logged-In & Guest — Common Core Flow)
```text
[Submit Tab / Submit Without Login]
  → [Step 1: Language (mr/hi/en) + Title + Description OR VoiceRecorderNative]
      └── {Audio Upload → POST /api/v1/intake/transcribe → Whisper transcript}
      └── Citizen reviews/edits transcript (manual fallback if mic denied)
  → [Step 2: Location + Evidence]
      ├── State / District / Taluka / Village-City / Ward + Address/Landmark + optional GPS
      └── EvidencePickerNative (max 10 images, 3 videos, 3 PDFs)
            └── {Pre-check → Upload Progress → Backend Scan: Clean | Quarantined}
  → [Step 3: Pre-Submission AI Review]
      ├── {LangGraph Intake + Classification + Policy + RAG runs — NO Grievance ID yet!}
      ├── Editable AI Summary + Official Category Suggestion (vs citizen-picked)
      ├── Dynamic follow-up Q&A for missing fields
      └── **HARD RULE (PRD v6.0):** NEVER ask citizen duplicate question or block submission!
  → [Step 4: Mandatory 3 Unticked Declarations]
      └── Accuracy · Evidence relevance · False-filing consequences (Submit disabled until ticked)
  → [Step 5: Submit → Backend Validation & Commit]
      ├── {POST /api/v1/grievances + Idempotency-Key}
      ├── [Exception: Network drop] → Preserve draft; query backend by Idempotency-Key before retry!
      └── Success → Official Unique Grievance ID + SLA Start + [Receipt Screen + PDF Print/Share]
```

## 5. Citizen Post-Submission Flows
- **`My Grievances`:** Summary counts (`Total`, `Pending`, `In Progress`, `Resolved`, `Rejected`), date filter, pull-to-refresh, multi-select PDF export. *(NO citizen login/device activity history per `v8.2`.)*
- **30-Minute Edit & Withdraw Window (Logged-In Only):** Backend timestamp check (`CITIZEN_EDIT_WINDOW_MINUTES = 30`). Allows editable update (saving before/after history) or auditable withdrawal within 30 min; locked after 30 min; excluded for Guests.
- **Timeline & Clarification Reply:** Read-only backend-timed steps, department name (**officer identity hidden**), internal notes hidden. Only when an Officer sends a Clarification Request does the scoped reply input appear (SLA never pauses; non-response never auto-rejects/closes).
- **Post-Completion 5-Star Rating:** Available where permitted once resolved/closed.
- **HackFusion Demo Profile Dispute/Reopen:** Feature-flagged button (`POST /api/v1/grievances/{id}/disputes` / `reopen`). Disabled in Production Gov Baseline (`v5.4`).
- **Citizen Account Deletion (`v5.7`):** `Profile → Delete Account` → **mandatory immediate Email OTP** → audit logged; official grievance/audit records retained per policy.

## 6. Staff & Administrator Mobile Flows (5-Tab Workspace)
- **Tab 0 `Dashboard`:** Officer = **personal-only stats** (`v8.3`); Dept Head/District/Taluka/State/Super = jurisdictional totals, SLA-at-risk, escalations; Dev Admin = API/DB/LangGraph/Whisper/Vector/Storage/Email health.
- **Tab 1 `Queue` → Detail Modal:** Inspect citizen details (broad Officer visibility per `v7.7` w/ audit logging), original complaint, evidence swipe carousel, before/after photos (`Base §18`), AI summary/confidence/rule IDs, internal notes, request clarification, request assistance (`v8.3`), reassign w/ mandatory reason (Dept Head/Admin), submit **rejection recommendation** (Officer **cannot directly reject**), submit completion for higher-level verification where configured (`v7.6`).
- **Tab 2 `Review / Incidents`:** HITL review approvals (sensitive, low-confidence, Critical priority change), Duplicate/Incident linking (`related_grievances` — never deletes Grievance IDs), rejection-recommendation review, SLA escalation inbox.
- **Tab 3 `Clarifications`:** Scoped Officer-initiated Clarification threads + AI non-response assessment (`v6.2`). Never open free chat.
- **Tab 4 `Operations`:** `Change My Password`, `Active Sessions` (list/revoke multi-device sessions `v7.7`), Biometric Lock toggle, Account Management (Admins/Dev Admin in scope per `v7.8`; Admin accounts by Super Admin only), Agent Trace Inspector (`8`-node pipeline, RAG refs, rule IDs — no CoT), Exports, Sync Probe, Manual/Tutorial modals, Sign Out.

## 7. Forgot Password, Verification & Push Deep-Link Flows
- **Logged-Out Forgot Password:** Login screen `"Forgot Password?"` → Modal (`email` → Email OTP → new password + confirm → email notice).
- **Email Verification Recovery:** Masked email + `45s–60s` resend cooldown + `"I've Verified My Email"` manual check.
- **Staff Push Deep-Link (`expo-notifications`):** Tapping `ASSIGNMENT` / `SLA_ESCALATION` opens `Queue` / `Review`; tapping `CLARIFICATION_REPLY` opens `Clarifications`. *(Routine citizen status pushes remain deferred per `v5.5`.)*
