# JANMITRA AI — Mobile Component Library (`08_Mobile_Component_Library.md`)

**Source Mapping:** 1:1 reusable component parity with `JanMitra UX` `frontend/mobile-app/src/components/*` (excluding e-commerce `CatalogOpsModals`/`GrowthOpsModals`/`JanMitraLogo`) + Root [09_ComponentLibrary_v1.0.md](../JanMitra_AI_09_ComponentLibrary_v1.0.md) + `JanMitra agent standards` multimodal UX.

---

## 1. Layout & Shell Components
| Component | Source Pattern | Props / Key Behaviour |
| :--- | :--- | :--- |
| `ScreenContainer` | `ScreenContainer.tsx` | `SafeAreaView`, `StatusBar`, iOS `KeyboardAvoidingView`, phone `16dp` pad / tablet `>= 768dp` `maxWidth: 900` centered |
| `FormScreenContainer` | `FormScreenContainer.tsx` | Header + scrollable body (`keyboardShouldPersistTaps="handled"`) + **pinned bottom action bar** (`Cancel` + Submit spinner) |
| `AppTopHeader` | `AdminTopHeader.tsx` | `JanMitraLogo`, active tab title, interactive **`Sync Active` / `Offline` probe pill**, Staff-only **Notification Bell + unread badge** |
| `JanMitraLogo` | Official brand emblem | `variant: 'compact' | 'horizontal' | 'icon'`, vector/PNG unclipped scaling |

## 2. Inputs, Buttons & Arrows
| Component | Key Contract |
| :--- | :--- |
| `ActionButton` | 5 variants (`primary`, `secondary`, `outline`, `ghost`, `destructive`), heights `36/44/50dp`, gap `8dp` (`sm: 6dp`), disabled `opacity: 0.55`, **`isExecutingRef` double-tap guard**, `Idle -> Loading -> Success (1200ms check, server-confirmed only) -> Idle`, Option-B `Feather` **`arrow-right`** (zero raw Unicode `→`) |
| `IconButton` | Circular hit target `>= 44dp` (via `hitSlop`), required `accessibilityLabel` |
| `PasswordInput` | `PasswordInput.tsx`: `autoCapitalize="none"`, `autoCorrect={false}`, `textContentType`, masked input (**never trimmed!**) + inline `Feather` `eye`/`eye-off` toggle (`>= 44dp` `hitSlop`) preserving cursor/text |
| `CopyableIdPill` | Displays `.tabular-nums` Grievance ID (`#EFE1D1` Almond tint, `#6E1F2E` maroon ink) + one-tap copy switching `copy` → `check` (`"Copied!"` for `1500ms`) |
| `CharCounterInput` | Title/Description field with live `tabular-nums` counter turning `#9E5E12` warning at `90%` of configured max length; Devanagari `lineHeight >= 1.45×` |
| `LanguagePill` | `en` (`English`), `hi` (`हिन्दी`), `mr` (`मराठी`) — updates locale & `Accept-Language` without wiping unsaved form drafts |
| `VoiceRecorderNative` | Native voice capture component: `expo-av` recording pulse, `mr-IN`/`hi-IN`/`en-IN`, upload to Whisper, editable transcript box, instant manual typing fallback |
| `EvidencePickerNative` | Native evidence uploader component: camera/gallery/PDF picker enforcing `10/3/3` limits, per-file progress bar, scan badge (`Uploading`/`Scanning`/`Clean`/`Quarantined`), delete before submit |
| `EvidenceSwipeCarousel` | Horizontal swipe viewer for Citizen/Officer images/videos (`SwipeCarousel` pattern, `chevron-left`/`chevron-right`, dot indicator) |

## 3. Feedback, Loaders & All 9 Defensive State Components
| Component | Role / Trigger |
| :--- | :--- |
| `BrandedTransitionLoader` | Splash (`86dp`) / transition (`64dp`) loader, `accessibilityRole="progressbar"`, **`4000ms`** slow message & **`10000ms`** timeout `Retry` card |
| `BrandToast` / `BrandToastHost` | 5 types (`success`, `error`, `warning`, `offline`, `info`), `Feather` icons (zero emojis), `4500ms` error/offline hold, `getFriendlyErrorMessage()` |
| `EmptyState` | Valid empty list (e.g., no grievances yet) + single constructive CTA (`arrow-right`) |
| `NoResultsState` | Zero search/filter matches + `"Clear Filters"` CTA preserving context |
| `ErrorState` | Friendly message + `correlation_id` + `Retry` button (zero raw stack traces) |
| `FieldError` | Inline icon + validation text under field (`accessibilityLiveRegion`) |
| `FormErrorSummary` | Top-of-form alert listing errors as **tap-to-scroll/focus jump links** |
| `OfflineBanner` | Live `NetInfo` offline bar + **`Retry`** probe + `"Back Online"` toast |
| `SlowNetworkNotice` | Non-blocking bar for slow Whisper/LangGraph/upload jobs (*"Still processing — do not re-submit"*) |
| `PermissionDeniedState` | `403` RBAC/jurisdiction refusal screen — **never triggers logout** |
| `SessionExpiredDialog` | `401` modal preserving safe local draft, routing cleanly to Login |
| `SkeletonCard` & `LoadingSkeleton` | Zero-CLS shimmer placeholders for KPI tiles, grievance rows, and detail views |
| `FeedbackNotice` | Inline info/warning/AI-suggestion callout banner (`"AI Suggestion — Please Review"`) |

## 4. Operational, Account & Help Modals
| Component | Source Pattern | Purpose |
| :--- | :--- | :--- |
| `ChangePasswordModal` | `GovernanceOpsModals.tsx` | **In-dashboard `"Change My Password"` anytime** for **all 4 login roles** (`Citizen`, `District / Municipal Admin`, `State Admin`, `Developer Main Admin`) (`Current + New + Confirm`, `requireOnline()`, audit, email alert) |
| `ForgotPasswordModal` | Web/Citizen Auth UX | Logged-out Email OTP password reset (`45s–60s` resend cooldown) |
| `ConfirmationModal` | `ConfirmationModal.tsx` | Destructive / consequential action confirmation (Withdraw, Reassign, Reject Rec, Logout, Delete Draft) |
| `NotificationCenterModal` | `NotificationCenterModal.tsx` | **Staff-only** operational alert feed (assignments, escalations, HITL, clarification replies) with unread badge & deep-link tap |
| `ActiveSessionsModal` | New (`v7.7 §7`) | List & revoke simultaneous Staff device sessions |
| `AgentTraceModal` | HackFusion 4 Observability | 8-node LangGraph status, RAG refs, Policy rule IDs, tool results — no hidden CoT; `"Observability not configured"` fallback |
| `JanMitraManualModal` | `AdminMobileManualModal.tsx` | Searchable quick-reference operational guide |
| `JanMitraTutorialModal` | `AdminMobileTutorialModal.tsx` | Single-time first-launch walkthrough (flag saved in `AsyncStorage`) |
| `ScopedClarificationThread` | `JanMitra agent standards` `ChatInterface` (scoped) | Officer-initiated Clarification Q&A only (`Citizen` / `Officer` role badges — **never free chat!**) |
| `AshokaChakraBackdrop` | New (`APR-049`) | Faint thin-line **24-spoke Ashoka Chakra wheel** SVG watermark over `#FCF8F3` cream (`pointerEvents="none"`, `accessible={false}`, background only!) |
| `UpdatesTickerBar` | New (`APR-050`) | Horizontal scrolling updates strip below header (`Latest Updates`/`ताज़ा अपडेट`/`ताज्या घडामोडी`), Pause/Play toggle, `isReduceMotionEnabled` static fallback |
| `AnnouncementsManagerModal` | New (`APR-050`) | Self-service CRUD modal for ticker/portal announcements (**`state_admin` & `developer_main_admin` ONLY**, `en`/`hi`/`mr`, safe links, audited!) |
| `ThemeSwatchPicker` | New (`APR-051`) | **4 big color-only circular swatches (NO visible names)**: `#14475A` (default), `#6E1F2E`, `#1A1A1A`, `#14233F` (`32dp` w/ `44dp` `hitSlop`, active ring + white gap, persisted `janmitra_theme_v1`) |
| `LanguageShutterButton` | New (`APR-051`) | Single compact button (`[🌐 EN ▾]`) opening smooth dropdown/shutter for `English`, `हिंदी`, `मराठी` (preserves unsaved drafts) |
