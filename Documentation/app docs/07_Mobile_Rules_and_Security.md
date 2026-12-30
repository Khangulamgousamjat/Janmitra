# JANMITRA AI — Mobile Rules & Security Specification (`07_Mobile_Rules_and_Security.md`)

**Companion Docs:** [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Root Rules](../JanMitra_AI_08_Rules_v1.0.md) · [Master PRD `PRIORITY 7 & 9`](../JanMitra_AI_Complete_Consolidated_PRD.md)

---

## 1. Identity, Login & Account Rules
- **MOB-R01 (`4` Login Roles + `1` Guest Path):** **`Citizen`** (public signup w/ Email OTP, no SMS OTP, no routine login OTP) · **`District / Municipal Admin`** (merges Officer + Dept Head + City/Taluka/District Admin) · **`State Admin`** · **`Developer Main Admin`** (merges Super Admin + Developer Admin) · **`Guest`** (no account, ID-only tracking).
- **MOB-R02 (Zero Staff/Admin Self-Registration):** Never render a signup tab, link, or role-selector dropdown on Door 2. Provisioning happens strictly through authorised Admins / Super Admin (`v7.8`).
- **MOB-R03 (Mandatory Staff MFA Every Login):** Official Email + Password → single-use Email OTP required on **every** staff/admin login (`Base §4.5`).
- **MOB-R04 (No Demo Credentials):** Zero `@test.com` / `123456` / default password bypasses (`SEC-16`).
- **MOB-R05 (In-Dashboard `"Change My Password"`):** Available anytime inside Citizen `Profile` and Staff `Operations` (requires Current Password + New + Confirm, `NetworkService.requireOnline()`, Argon2id re-hash, audit event, email confirmation, session revocation option).
- **MOB-R06 (Biometrics Supplement, Never Replace):** `expo-local-authentication` only gates returning to an existing valid session — never bypasses password + MFA login or expired tokens.
- **MOB-R07 (Citizen Account Deletion):** Requires **immediate Email OTP verification** right before confirmation (`v5.7`); never silently erases official grievance/audit history.

## 2. Token, Storage & Network Security Rules
- **MOB-S01 (Hardware-Backed Token Store):** Session/refresh tokens live **strictly in `expo-secure-store`** (Android Keystore / iOS Keychain). **NEVER** store tokens, OTPs, passwords, API secrets, or internal staff notes in `AsyncStorage`.
- **MOB-S02 (`401` vs `403`):** `401` wipes session & shows `SessionExpiredDialog` (preserving safe non-sensitive draft); `403` renders `PermissionDeniedState` (**never logs user out**).
- **MOB-S03 (Server Authority):** Hiding a React Native tab or button is UX only. Backend re-validates RBAC, jurisdiction, department, assignment, and account state (`ACTIVE` vs `BLOCKED`/`DEACTIVATED`) on every API call.
- **MOB-S04 (No Firebase/Firestore Client Access):** Mobile talks **only** to FastAPI over HTTPS in deployed environments.
- **MOB-S05 (Zero Embedded Secrets):** `app.config.js` loads only public `EXPO_PUBLIC_*` vars. Exposed credentials must be **revoked and rotated** (`v8.9 §30B`).
- **MOB-S06 (Privacy-Safe Logs & Traces):** Redact tokens, OTPs, passwords, citizen PII, raw audio, and evidence bytes from console logs, crash reports, and error banners.
- **MOB-S07 (Safe Redirects & Deep Links):** Validate push/deep-link routes strictly against internal allowlisted screen keys.

## 3. Grievance, AI & Operational Business Rules
- **MOB-B01 (Pre-Submission AI Review Boundary):** No Grievance ID or SLA starts until citizen completes review, ticks all **3 unticked mandatory declarations**, taps Final Submit, and backend commits.
- **MOB-B02 (No Citizen Duplicate Prompt — `PRD v6.0`):** Never ask the citizen whether a complaint is a duplicate or block submission on duplicate uncertainty. Duplicate clusters go strictly to Officers post-submission (`related_grievances` never deletes individual IDs).
- **MOB-B03 (30-Minute Edit/Withdraw Window):** Logged-in citizens only; backend timestamps enforce exact expiry; Guests excluded.
- **MOB-B04 (Guest Privacy & Evidence Upload — `v8.1`, `APR-047`):** Guests (No Login) **CAN upload media evidence during submission** (`max 10` images, `3` videos, `3` PDFs) with **NO login/OTP blockage** (server MIME/malware scan still enforced). Post-submission tracking supports **1 grievance by Grievance ID only** — no mobile-number lookup, no officer identity, no internal notes, no later receipt download, and no unauthenticated ID-only evidence upload after submission.
- **MOB-B05 (Officer Boundaries — `v8.3`, `v7.6`, `v7.7`):** Officer KPIs are **strictly personal-only**; Officers **cannot directly reject** (rejection recommendation only); higher-level verification enforced only where corporation profile configures it; broad citizen-detail visibility requires audited authenticated session + legal sign-off gate.
- **MOB-B06 (Clarification & Non-Response — `v5.2`, `v6.1`, `v6.2`):** No open free-chat; Clarification is a timeline event only (SLA never pauses); citizen non-response never auto-rejects/closes.
- **MOB-B07 (AI Labels & No Hidden CoT):** Label all AI outputs as `"AI Suggestion"` / `"Advisory Only"`; never display AI-predicted completion dates to citizens; never expose raw chain-of-thought; show `"Observability not configured"` when Langfuse URL is unset.
- **MOB-B08 (Push & Email Discipline — `v5.5`):** Staff operational push alerts only (`expo-notifications`); **no routine citizen status/progress pushes/emails in v1**.
- **MOB-B09 (On-Demand OS Permissions — `v8.8 §26.3`):** Request Mic, Camera/Gallery, GPS, and Push strictly on user intent; always offer graceful fallback if denied.
- **MOB-B10 (Evidence Limits & Pipeline):** Max `10` images (`JPG/JPEG/PNG`), `3` videos (`MP4`), `3` PDFs; server validates MIME/signature + malware scans + quarantines before AI processing.
- **MOB-B11 (Offline Integrity):** Never issue Grievance IDs offline; never queue password changes/OTPs offline; mutations enforce `NetworkService.requireOnline()` + `Idempotency-Key`.
- **MOB-B12 (Universal Coding Agent Rules):** Follow Master PRD `PRIORITY 9` (verify before marking done, no fake data in prod paths, minimal cohesive changes, no destructive commands without authorization).
- **MOB-B13 (Form & Input Micro-Integrity):** Never trim passwords; trim emails/names/titles/IDs; auto-uppercase & strip spaces on pasted Grievance IDs; show live `90%` warning counters; confirm dirty-form close; never silently overwrite `409 CONFLICT` edits.
- **MOB-B14 (Zero PII in Deep Links & Devanagari Readability):** Never place mobile numbers, emails, OTPs, or tokens inside push deep-link URLs; enforce `lineHeight >= 1.45 × fontSize` on Marathi/Hindi UI controls so matras never clip; keep Grievance IDs and error `Ref` IDs `selectable`.
- **MOB-B15 (No-Glass Solid Styling):** Zero blur/glassmorphism overlays or neon glows across Android/iOS screens (`#6E1F2E` Maroon, `#FCF8F3` Warm Cream, `#F4E9DC` Ginger Cream, opaque `#FFFFFF` cards).
- **MOB-B16 (Ashoka Chakra Watermark Background — `APR-049`):** Faint thin-line **24-spoke Ashoka Chakra wheel** watermark over `#FCF8F3` cream behind app screens (`pointerEvents="none"`, `accessible={false}`). **Strictly background motif only** — palette stays Maroon/Cream/Ginger Cream.
- **MOB-B17 (Self-Service Updates Ticker RBAC — `APR-050`):** Scrolling announcements ticker (`Latest Updates` / `ताज़ा अपडेट` / `ताज्या घडामोडी`) includes Pause/Play & `isReduceMotionEnabled` static fallback. **ONLY `state_admin` and `developer_main_admin`** may create/edit/schedule/reorder/delete ticker items (`403` for `district_municipal_admin`, `citizen`, `guest`; safe allowlisted links only; full audit trail).
- **MOB-B18 (4-Color Theme Circles & Language Shutter — `APR-051`):** Default theme is **Peacock Blue `#14475A`**, selectable across 4 **color-only big circles (zero visible text names)**: `1. #14475A` (default), `2. #6E1F2E`, `3. #1A1A1A`, `4. #14233F` (`32dp` w/ `44dp` tap target, active outer ring + white gap). Persists non-sensitive `janmitra_theme_v1` in `AsyncStorage`. Language switcher is a **single shutter dropdown button** (`[🌐 EN ▾]` → `English`/`हिंदी`/`मराठी`). Visible `Skip` / `A-/A/A+` bar removed.
