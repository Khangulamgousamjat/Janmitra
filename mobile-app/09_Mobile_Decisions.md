# JANMITRA AI — Mobile Decision Register (`09_Mobile_Decisions.md`)

**Companion Docs:** [Mobile PRD](JanMitra_AI_Mobile_App_PRD.md) · [Root Decisions](../JanMitra_AI_10_Decisions_v1.0.md) · [Master PRD](../JanMitra_AI_Complete_Consolidated_PRD.md)

| ID | Decision Topic | Status | Binding Choice / Rationale |
| :--- | :--- | :--- | :--- |
| `MOB-APR-001` | Mobile Framework | **Approved** | **React Native (`0.74.5`) + Expo (`~51.0.28`) + TypeScript**, standard Expo React Native cross-platform architecture. |
| `MOB-APR-002` | Shared Data Layer | **Approved** | Monorepo **`frontend/shared` (`@janmitra/shared`)** with zero DOM/RN imports shared across Web & Mobile (`types`, `constants`, `adapters`, `validators`). |
| `MOB-APR-003` | Backend Database Override | **Approved** | **FastAPI + PostgreSQL (`+ pgvector`) ONLY.** Firebase/Firestore is **explicitly excluded**. |
| `MOB-APR-004` | Token Storage Override | **Approved** | **`expo-secure-store`** (Android Keystore / iOS Keychain) for all auth tokens. Plaintext `AsyncStorage` is restricted to non-sensitive UI prefs & text drafts only. |
| `MOB-APR-005` | Canonical 4-Login Architecture | **Approved (20 Dec 2026)** | **`4` Login Roles:** `Citizen` (public signup allowed) · **`District / Municipal Admin`** (merges Officer + Dept Head + City/Taluka/District Admin) · **`State Admin`** · **`Developer Main Admin`** (merges Super Admin + Developer Admin) — **NO public registration** for any of the 3 admin roles, **no role dropdown**, **mandatory Email OTP MFA** — plus non-login `Guest` ID-only path. |
| `MOB-APR-006` | Self-Service Password Change | **Approved** | **`Change My Password`** anytime inside both Citizen `Profile` & Staff `Operations` tabs (Native `ChangePasswordModal`). |
| `MOB-APR-007` | Typography, Palette, Buttons & Arrows | **Approved (20 Dec 2026)** | Bundled offline **`Manrope` + `Lato` + Devanagari fallback**, `ActionButton` 4-state + `isExecutingRef`, `Feather` Option-B arrows; **LOCKED palette: Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`), NO glassmorphism/blur**. |
| `MOB-APR-008` | Staff Push vs Citizen Push | **Approved** | `expo-notifications` enabled **for Staff operational alerts only**; routine citizen status pushes remain deferred (`v5.5`). |
| `MOB-APR-009` | Biometric App Lock | **Approved** | Optional `expo-local-authentication` protects returning active sessions; **never bypasses** server password + Email OTP MFA on new login/expiry. |
| `MOB-APR-010` | Duplicate Rule & Demo Toggle | **Approved** | `PRD v6.0` (no citizen duplicate question) enforced. HackFusion `dispute/reopen` & mock webhook outbox isolated to `hackfusion_demo` profile. |
| `MOB-OPEN-001` | Bundle ID / Package / EAS ID | **Open** | Must be supplied by project owner before store/EAS builds (`Do Not Invent`). |
| `MOB-OPEN-002` | Push Provider Keys (FCM / APNs) | **Open** | Configure credentials & deep-link domain before production push testing. |
| `MOB-OPEN-003` | Exact Limits & Lifetimes | **Open** | Max audio duration, file byte caps, PDF page limits, JWT/refresh TTL, OTP expiry, biometric auto-lock minutes, and draft retention. |
| `MOB-OPEN-004` | Final Visual Brand Palette | **Locked (20 Dec 2026)** | **`Royal Maroon (#6E1F2E) + Warm Cream (#FCF8F3) + Ginger Cream (#F4E9DC)`**, solid no-glass feel — applied in `03_Mobile_Design_System.md`. |
| `MOB-OPEN-005` | Authority Legal Sign-Offs | **Open** | Broad Officer visibility, Privacy Policy/Terms (`mr`/`hi`/`en`), retention schedule, CERT-In owner. |
