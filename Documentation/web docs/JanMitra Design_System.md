# JANMITRA AI — 04 · Design System (v1.0 + v2 PRD Sync)

> **AI-Powered Agentic Grievance Redressal System**  
> **Visual foundations, reusable components, interaction rules and accessibility standards**

- **Version:** `1.0` *(aligned with `[v2 Sync Note]` updates from `JanMitra_AI_Complete_Consolidated_PRD.md` & `mobile-app/JanMitra_AI_Mobile_App_PRD.md`)*
- **Document series:** `04_DesignSystem`
- **Source baseline:** `JanMitra_AI_04_Design_System_v1.0.txt` (11 pages, 100% preserved)
- **Companion documents:** PRD v8.9 · TRD v1.0 · Application Flow Documentation v1.0 · `JanMitra_AI_Complete_Consolidated_PRD.md` · `mobile-app/JanMitra_AI_Mobile_App_PRD.md` · `09_ComponentLibrary v1.0`
- **Audience:** Product design, UI/UX, frontend engineering (Web & Mobile), and QA

This document establishes a consistent, accessible and implementation-ready visual system for the citizen portal (Web & React Native mobile) and role-based government workspaces. Brand identity details that have not yet been approved are explicitly marked provisional.

> **[v2 Sync Note — LOCKED Palette & No-Glass Rule (20 Dec 2026)]:** Per product-owner approval in `JanMitra_AI_Complete_Consolidated_PRD.md §0.3 & §6.5`, the **official visual palette is now LOCKED to `Royal Maroon + Warm Cream + Ginger Cream` with a solid, normal, rich feel — strictly NO glassmorphism, NO `backdrop-filter: blur(...)`, NO translucent glass shine, and NO rainbow badges.** The **upper-bar horizontal logo** follows sticky upper-bar `Header.tsx` placement (`205×51px → 180×45px` desktop, `114×28px` mobile). **Active Role Model = strictly `4` Logins** (`Citizen`, `District / Municipal Admin`, `State Admin`, `Developer Main Admin` + non-login Guest path). **JanMitra typography (`Manrope` + `Lato` + optional `Dancing_Script` + Devanagari fallback), fluid type scale, `.tabular-nums`, `text-wrap: balance`, radii scale, z-index hierarchy, safe-area tokens, button heights, Option-B vector arrow system, responsive/print/reduced-motion rules, and WCAG 2.2 AA standards** are locked alongside it.

---

## Document Control

| Item | Specification |
| :--- | :--- |
| **Purpose** | Define visual foundations, design tokens, component behaviour, page patterns, responsive rules and accessibility. |
| **Status** | Baseline design system proposal for review. Final brand palette, logo and typography require product-owner approval. *(v2 Sync Note: Typography stack and UX geometry are locked as implementation baseline per Consolidated PRD §6.5; colour palette and logo remain open for final visual approval.)* |
| **Design principle** | Citizen-first clarity with efficient, information-dense staff workspaces. |
| **Source alignment** | Must implement the approved PRD and application flows. It must not change business rules or permissions. |
| **Non-goal** | This document does not decide online hosting, domain, deployment or final production infrastructure. |

### How to Use This Document

- **Designers** should use the tokens and component rules as the source of truth for Figma libraries and prototypes.
- **Frontend developers** should implement shared components rather than recreating buttons, fields, tables or status labels per page. *(v2 Sync Note: Web (`Next.js`) and Mobile (`Expo 0.74.5`) share semantic contracts via `@janmitra/shared`.)*
- **QA** should verify visual states, keyboard behaviour, responsive layouts and accessibility against the acceptance rules.
- Any approved change to a shared token or component should be documented and applied consistently across all application surfaces.

> **Important:** The palette and font recommendations from the v1.0 PDF baseline are provisional design defaults, not confirmed brand assets. Do not invent or finalise a JanMitra logo. Replace provisional values only after approval.

---

## 1. Product Design Principles

| Principle | Application in JanMitra AI |
| :--- | :--- |
| **Clarity before decoration** | Use clear labels, short instructions and predictable page layouts. Avoid ornamental elements that compete with grievance information. |
| **Trust and neutrality** | Use a restrained civic-service visual language. Avoid visual treatments that imply political affiliation or guarantee government endorsement. |
| **Citizen-first simplicity** | Make grievance submission understandable on a phone, with one dominant next action per step. |
| **Operational efficiency** | Staff dashboards prioritise queues, due dates, workload, filters and fast access to the complete case record. |
| **Evidence and provenance** | Clearly distinguish citizen-provided content, AI suggestions, official policy data and human-confirmed actions. |
| **Accessible by default** | Support keyboard, screen readers, readable contrast, scalable text and clear error messages. |
| **Consistent interaction** | Same control should look and behave the same across citizen and staff workspaces. |
| **Privacy-aware display** | Show only the data required for the current role and task. Never rely on visual hiding as an access-control mechanism. |

---

## 2. Brand and Visual Direction

### 2.1 Proposed Visual Direction

Use a calm, modern civic-service interface. The default should feel dependable and practical rather than futuristic. Avoid excessive gradients, glass effects, glowing borders, decorative AI motifs and dense animation.

### 2.2 Provisional Colour Tokens (v1.0 Baseline — Visual-Neutral Structural Slots)

| Token | Provisional Value (v1.0) | Structural Slot `[v2 Sync Note]` | Use |
| :--- | :--- | :--- | :--- |
| **Primary / Deep Blue** | `#174A6E` | `--theme-primary` | Primary actions, selected navigation, links and key focus areas. |
| **Primary Hover** | `#103B59` | `--theme-primary-hover` | Hover and pressed state for primary actions. |
| **Accent / Teal** | `#147D83` | `--theme-accent` | Secondary emphasis, progress and supportive highlights. |
| **Canvas** | `#F5F7F9` | `--theme-canvas` | Main application background. |
| **Surface** | `#FFFFFF` | `--theme-surface` | Cards, forms, dialogs and tables. |
| **Text Primary** | `#172B3A` | `--theme-text` | Main content and headings. |
| **Text Secondary** | `#526575` | `--theme-text-muted` | Descriptions, metadata and helper text. |
| **Border** | `#D7E0E7` | `--theme-border` | Dividers, field outlines and card boundaries. |
| **Success** | `#247547` | `--theme-success` | Resolved, completed and successful actions. |
| **Warning** | `#946000` | `--theme-warning` | Due soon, needs attention and caution. |
| **Danger** | `#B42318` | `--theme-danger` | Errors, rejected state and destructive actions. |
| **Info** | `#245F9A` | `--theme-info` | Informational state and neutral notices. |

> Colour values are provisional. Confirm contrast ratios before implementation. Status must always include text or an icon plus text; colour alone must never communicate meaning.

> **[v2 Sync Note — APPROVED LOCKED PALETTE: `Royal Maroon + Warm Cream + Ginger Cream` (No Glass)]:**  
> All components MUST consume semantic CSS variables (`--jm-*`) on Web and `src/theme/colors.ts` on React Native (`mobile-app`). **Zero glassmorphism (`backdrop-filter: blur` forbidden), zero glossy reflections, zero neon glows.** Solid, opaque, velvety civic styling only (`--jm-shadow-card: 0 2px 10px rgba(74, 18, 28, 0.06)`):
> - `--jm-bg-cream`: `#FCF8F3` (Warm Cream canvas) · `--jm-bg-ginger-cream`: `#F4E9DC` (Ginger Cream nav/bands/AI strips) · `--jm-bg-almond`: `#EFE1D1` (ID pills/pressed tint)
> - `--jm-surface`: `#FFFFFF` (opaque cards/header/modals) · `--jm-border-subtle`: `#E5D4C1` (`#C9B199` strong/focus)
> - `--jm-primary-maroon`: `#6E1F2E` (CTAs, announcement strip, staff sidebar, logo accent) · `--jm-primary-hover`: `#571723` · `--jm-primary-active`: `#45111B`
> - `--jm-text-primary`: `#2B181B` · `--jm-text-secondary`: `#5C4346` · `--jm-text-muted`: `#6E5557` · `--jm-text-inverse`: `#FFFFFF`
> - Restrained semantic states (icon + text mandatory): Success `#1F6B4E` (`#ECF5F1` / `#BBD8CB`) · Warning `#9E5E12` (`#FDF4E7` / `#EBD2AE`) · Danger `#9A2228` (`#FCEEEF` / `#E8BFC2`) · Info `#4A3F55` (`#F2EFF5` / `#D7D0DE`)
> - **Upper-Bar Logo (`Header.tsx` / `JanMitraLogo` spec):** Left-aligned horizontal logo (`205×51px` desktop, shrinks to `180×45px` at `scrollY > 30px`; `114×28px` mobile beside `36×36px` menu trigger); Mobile app header uses `variant="compact"` `32×32dp` emblem + `JanMitra` wordmark split (`Jan` ink / `Mitra` `#6E1F2E` maroon). *(The v1.0 blue/teal values above remain retained strictly as historical reference.)*

### 2.3 Semantic Status Colours

| Semantic Token | Meaning | Example Label |
| :--- | :--- | :--- |
| `status-submitted` | Received and registered | Submitted |
| `status-processing` | System analysis underway | Under AI Analysis |
| `status-review` | Human action required | Pending Officer Review |
| `status-assigned` | Owner recorded | Assigned |
| `status-progress` | Work underway | In Progress |
| `status-resolved` | Authorised resolution confirmed | Resolved |
| `status-rejected` | Authorised rejection recorded | Rejected |
| `status-closed` | Authorised closure recorded | Closed |
| `priority-low / medium / high / critical` | Priority severity | Low / Medium / High / Critical |

> **[v2 Sync Note — HackFusion Demo Profile States]:** In `@janmitra/shared`, `OFFICIAL_GRIEVANCE_STATUSES` remains strictly the **8 official statuses** above. When `APP_PROFILE=hackfusion_demo` is explicitly enabled, additional visual-tagged states (`RESOLVED_PENDING_CITIZEN_CONFIRMATION`, `REOPENED`) may render behind the Demo Profile feature flag without altering the production status baseline.

### 2.4 Typography

#### 2.4.1 Original v1.0 Provisional Typography Baseline

| Role | Recommended Default (v1.0) | Rules |
| :--- | :--- | :--- |
| **Primary UI font** | Inter or a system sans-serif fallback | Use a highly legible sans-serif for interface text. |
| **Indian language fallback** | Noto Sans Devanagari and Noto Sans | Verify Marathi and Hindi glyph shaping, punctuation and line height. |
| **Page title** | 24–30 px desktop; 22–26 px mobile | One clear H1 per page. |
| **Section heading** | 18–22 px | Use consistent hierarchy. |
| **Body** | 14–16 px | Prefer 16 px for citizen-facing instructions. |
| **Table / metadata** | 12–14 px | Do not shrink critical values below readable size. |
| **Helper / caption** | 12–13 px | Use for secondary guidance, not essential warnings. |

#### 2.4.2 `[v2 Sync Note]` Locked JanMitra UX Font Stack & Fluid Type Scale

> Supersedes the provisional `Inter` recommendation for implementation (`Consolidated PRD §6.5`, `Mobile App PRD §7`). Uses `next/font/google` on Web and offline bundled `.ttf` assets via `expo-font` (`assets/fonts/`) on React Native:

| Font Slot | Family | Required Weights / Styles | CSS Variable / RN Asset | Civic Usage Rules |
| :--- | :--- | :--- | :--- | :--- |
| **Primary UI, Controls & Headings** | **`Manrope`** | `300, 400, 500, 600, 700, 800` | `--font-manrope` (`display: 'swap'`) / RN `Manrope_*` | KPI tiles, status badges, Grievance IDs, navigation pills, forms, buttons, card/page headings. |
| **Body, Long-Form & Legal Prose** | **`Lato`** | `300, 400, 700, 900` *(normal & italic)* | `--font-lato` (`display: 'swap'`) / RN `Lato_*` | Detailed grievance descriptions, timeline narratives, declarations, privacy/legal prose, email previews, inline help/error guidance. |
| **Optional Accent Script** | **`Dancing_Script`** | `600, 700` | `--font-script` (`display: 'swap'`) | **Strictly optional** decorative header motto/welcome signature on public citizen entry **only**. **NEVER** used in staff/admin dashboards, legal text, Grievance IDs, SLA timers, or status badges. |
| **Multilingual Devanagari Fallback** | **`Noto Sans Devanagari`** *(+ OS Devanagari sans)* | Regular, Medium, SemiBold, Bold | Paired after `--font-manrope` & `--font-lato` | Prevents glyph clipping, broken conjuncts/matras, and baseline shifts in Marathi (`mr`) & Hindi (`hi`). |

**Authoritative Fluid & Responsive Type Scale (`customer.css` / `mobile-app/src/theme/typography.ts`):**

| Token / Level | Desktop / Web Value | Mobile RN Reference | Line Height | Weight(s) | Required Civic Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Micro / Badge** | `0.75rem` (`12px`) | `10px–12px` | `1.3–1.4` | `600–700` | Status pills, category tags, letter-spaced (`0.06em–0.12em`) uppercase section/security badges |
| **Caption / Meta** | `0.8125rem` (`13px`) | `12px–13px` | `1.4–1.45` | `500–600` | Form labels, helper hints, timestamp subtext, breadcrumb labels |
| **Body Small** | `0.875rem` (`14px`) | `14px` | `1.5` | `400–600` | Compact table cells, modal body copy, search results, toast copy |
| **Body Base** | `0.9375rem–1rem` (`15px–16px`) | `15px–16px` | `1.55–1.6` | `400–500` | Form inputs (**mandatory `>= 16px` on mobile web to prevent iOS Safari auto-zoom**), descriptions, declaration prose |
| **Subheading / Card H3** | `1.125rem–1.25rem` (`18px–20px`) | `18px–20px` | `1.3–1.35` | `600–700` | Form section titles, modal titles, dashboard widget headers |
| **Page Title / Section H2** | `1.5rem–2rem` (`24px–32px`) | `22px–28px` | `1.2–1.25` | `700–800` | Page headings with negative tracking (`-0.02em` to `-0.025em`) |
| **Hero / Display H1** | `clamp(1.75rem, 3.8vw, 2.75rem)` | `30px–34px` | `1.15` | `700–800` | Public landing headline (`text-wrap: balance` mandatory) |

**Mandatory Typographic Discipline (`[v2 Sync Note]`):**
- **`.tabular-nums`** (`font-variant-numeric: tabular-nums` on Web; `fontVariant: ['tabular-nums']` on RN): **Mandatory** on all Grievance IDs (`JM-2026-...`), SLA countdown timers, brute-force lockout timers (`04:59`), OTP resend timers (`45s`), KPI counters, table numeric columns, and timestamps.
- **`text-wrap: balance`:** Required on main hero/section headings (`H1`, `H2`) and modal titles so 2-line headings never wrap an orphan word.
- **Mobile Input Font Floor:** All text `<input>`, `<textarea>`, and `<select>` controls on mobile viewports must render at **`>= 16px`** to prevent iOS Safari automatic viewport zoom on focus.
- **RN Graceful Fallback:** Mobile `useAppFonts` must fall back cleanly to system sans/Devanagari if font loading errors — never render a blank screen.

### 2.5 Spacing, Shape (Radii) and Z-Index Scale

#### Original v1.0 Spacing & Shape Tokens

| Token | Value | Typical Use |
| :--- | :--- | :--- |
| `space-1` | `4 px` | Icon/text gap, compact inline spacing. |
| `space-2` | `8 px` | Small control gaps. |
| `space-3` | `12 px` | Field internal spacing and compact groups. |
| `space-4` | `16 px` | Standard component gap. |
| `space-5` | `20 px` | Section spacing. |
| `space-6` | `24 px` | Card padding and content groups. |
| `space-8` | `32 px` | Large section separation. |
| `radius-sm` | `4 px` | Small tags and compact controls. |
| `radius-md` | `8 px` | Inputs, buttons and cards. |
| `radius-lg` | `12 px` | Dialogs and prominent panels. |
| `radius-pill` | `999 px` | Pills and compact status badges. |

Use a consistent spacing scale. Do not add arbitrary margins to individual screens when a shared layout token can solve the problem.

#### `[v2 Sync Note]` Extended JanMitra UX Border Radii Scale & Z-Index Hierarchy

**Complete Border Radii Scale (`customer.css`):**

| Token | Value | Primary Application |
| :--- | :--- | :--- |
| `radius-xs` / micro | `4px` | Micro tags, compact chips |
| `radius-sm` | `8px` | Compact inputs, small badges/chips |
| `radius-md` | `12px` | Form controls, table cards, compact action cards |
| `radius-lg` | `16px` | Panels, drawers, KPI cards |
| `radius-xl` | `20px` | Modals, confirmation dialogs, auth shells |
| `radius-pill` | `9999px` | Primary pill CTAs (`lg`), search pills, sync/status pills, segmented switches |
| `radius-circle` | `50%` | Circular `IconButton`, carousel arrows, mic trigger, `BackToTop` |

**Z-Index Layer Hierarchy (`customer.css` / `admin.css`):**

| Layer | Z-Index Range | Elements |
| :--- | :--- | :--- |
| **Base** | `0–10` | Page canvas, cards, inline content, skeleton layers |
| **Sticky Subheaders** | `100–400` | Sticky filter bars, table headers, step bars |
| **Main Sticky Header** | `800` | Two-row citizen sticky header, `AdminTopHeader`, `AnnouncementBar` |
| **Off-Canvas Drawers / Dropdowns** | `900–1100` | Mobile navigation drawer (`320px`), `AdminSidebar` mobile drawer (`280px`), header search dropdowns, popovers |
| **Portaled Modals & Command Palette** | `1200–1400` | `createPortal` `Modal` / `ConfirmationModal` (`1300`), `AdminCommandMenu` (`Ctrl+K`), `SessionExpiredDialog` |
| **Top System / Toast Stack** | `1500` | `BrandToast`, `ScrollProgressBar`, critical offline/system alerts |

---

## 3. Layout Foundations

### 3.1 Application Shell

```text
DESKTOP
+------------------------------------------------------------+
| Brand | Workspace / role | Search (where useful) | Profile |
+-----------+------------------------------------------------+
| Sidebar   | Breadcrumb / Page title / Primary action       |
|           +------------------------------------------------+
| Navigation| Filters / Tabs / Content                       |
|           |                                                |
|           | Main content                                   |
|           |                                                |
+-----------+------------------------------------------------+

MOBILE
+--------------------------------------+
| Brand       Notifications   Profile  |
+--------------------------------------+
| Page title / Primary action          |
| Content / Cards / Forms              |
| Bottom navigation or menu            |
+--------------------------------------+
```

> **[v2 Sync Note — Shell Dimensions & Safe-Area Tokens]:**  
> - **Citizen Portal:** Optional `AnnouncementBar` (`min-height: 35px`), two-row sticky `Header` (`z-index: 800`, shrinks at `scrollY > 30px`), mobile drawer (`320px`, `max-width: 85vw`), and 4-column legal footer (`WarmCreamFooter` structural grid).  
> - **Staff / Admin Shell:** Fixed `AdminSidebar` (`264px` desktop rail / `280px`, `max-width: 85vw` mobile drawer) + `AdminHeader` (search / `Ctrl+K` trigger, live sync pill, operational alert bell).  
> - **Safe-Area Tokens (`customer.css` & `globals.css`):** Define `--sat: env(safe-area-inset-top, 0px)`, `--sar: env(safe-area-inset-right, 0px)`, `--sab: env(safe-area-inset-bottom, 0px)`, `--sal: env(safe-area-inset-left, 0px)` with `viewportFit: 'cover'`, `maximumScale: 5`, `min-height: 100dvh`, and `overflow-x: hidden`. Apply safe-area insets to `AnnouncementBar`, `Header`, drawers, `BackToTop`, `BrandToast`, bottom-sheet modals (`<= 640px`), and sticky submit bars.  
> - **Staff Notification Bell Note:** The operational alert bell is strictly for **Staff/Admin operational roles**. Routine citizen in-app progress inbox remains deferred (`v5.1 Frontend §4` / `v5.5`).

### 3.2 Grid and Widths

| Breakpoint | Target Width | Layout Behaviour |
| :--- | :--- | :--- |
| **Small mobile** | `320–479 px` | Single column, stacked fields, full-width primary actions. |
| **Large mobile** | `480–767 px` | Single column; optional two-column compact field pairs only when usable. |
| **Tablet** | `768–1023 px` | Collapsible navigation; two-column dashboard cards where appropriate. |
| **Desktop** | `1024–1439 px` | Persistent sidebar and main content grid. |
| **Wide desktop** | `1440 px and above` | Constrain reading width; use extra width for tables and multi-panel operations, not stretched paragraphs. |

> **[v2 Sync Note — Critical Reflow Thresholds]:**  
> - **`<= 640px`:** Modals/dialogs convert to bottom-aligned full-width sheets with `--sab` padding.  
> - **`<= 768px`:** Wide staff grievance tables automatically reflow into structured vertical triage cards (`.admin-product-cards-mobile` pattern); horizontal pill-tabs scroll within `.admin-tabs-scroll` without causing whole-page horizontal overflow.  
> - **`768px–1280px` Tablet:** KPI grids display **`2` cols (mobile) → `3` cols (tablet) → `4` cols (desktop)** (`min-height: 136px` uniform tile height). React Native `ScreenContainer` centres tablet views (`width >= 768` → `maxWidth: 900`, `paddingHorizontal: 32`).  
> - **Dynamic Viewport:** Use `100dvh` (not rigid `100vh`) to handle mobile browser address-bar expansion/collapse and virtual keyboards cleanly.

### 3.3 Page Containers

- **Citizen forms:** keep a readable single-column content width; split long forms into clearly labelled sections or steps.
- **Staff workspaces:** use a wider content area for queues and case details. Keep the most important case facts visible near the top.
- **Admin dashboards:** use consistent KPI cards, filters and charts with clear date ranges and data refresh timestamps.
- **Dialogs:** use for focused confirmation or short decisions, not for large forms or complete grievance records.
- Sticky headers or action bars must not cover focused fields, validation messages or keyboard navigation targets.

---

## 4. Component Library Overview

| Component | Variants / States | Design and Behaviour Rules |
| :--- | :--- | :--- |
| **Button** | Primary, secondary, tertiary, destructive, icon-only | Clear verb-first label; one primary action per view; visible disabled/loading states. *(v2: see §5.1 for `outline`/`ghost`, exact heights & Option-B arrows.)* |
| **Text field** | Default, focused, filled, error, disabled, read-only | Persistent label, optional hint, inline error and appropriate input type. |
| **Textarea** | Default, focused, error, character guidance | Use for issue description, notes and long-form text. |
| **Select / Combobox** | Default, open, selected, error, disabled | Search long official lists; show selected value clearly. |
| **Checkbox** | Unchecked, checked, indeterminate, disabled | Use for declarations and multi-select. Required declarations are never prechecked. |
| **Radio group** | Unselected, selected, disabled | Use when one choice must be selected from a small set. |
| **Date picker** | Default, selected, range, error | Localised display; backend stores canonical date/time. |
| **File uploader** | Empty, drag-over, uploading, success, rejected, failed | Show accepted formats, limits, file size rules and per-file status. |
| **Status badge** | All official grievance statuses | Text label always present; consistent semantic colour. |
| **Priority indicator** | Low, Medium, High, Critical | Text and icon/shape; Critical should be noticeable without flashing. |
| **Card** | Default, interactive, selected | Use for summary, dashboard metrics and grouped information. |
| **Data table** | Default, sorted, filtered, loading, empty, error | Accessible headers, row actions, pagination and responsive fallback. |
| **Tabs** | Default, active, disabled | Use for peer sections within one context. |
| **Alert / Inline notice** | Info, success, warning, error | Explain what happened and what the user can do next. |
| **Dialog / Confirmation** | Default, destructive, processing | State consequence and require explicit confirmation for destructive actions. |
| **Timeline** | Completed, current, upcoming, event-only | Show backend-confirmed timestamps and citizen-safe descriptions. |
| **Map panel** | Loading, loaded, no results, error | Respect scope and location privacy; never expose precise private address publicly. |
| **Chart** | Loading, no data, loaded, error | Include title, units, date range, legend and accessible text summary. |
| **Tooltip** | Informational | Never hide essential instructions or policy reasons inside a tooltip. |

*(For full component contracts, IDs, and Web + React Native + `@janmitra/shared` cross-mappings, see [JanMitra_AI_09_ComponentLibrary_v1.0.md](file:///e:/janmitra/JanMitra_AI_09_ComponentLibrary_v1.0.md).)*

---

## 5. Component Behaviour Specifications

### 5.1 Buttons

| Variant | Use | Rules |
| :--- | :--- | :--- |
| **Primary** | Main action such as Submit grievance or Save changes | One dominant primary button per view where possible. |
| **Secondary** | Supporting action such as Back or Cancel *(v2: also Save Draft / Export PDF / Request Clarification)* | Must not visually compete with primary. |
| **Tertiary / Text** *(v2: `outline` / `ghost`)* | Low-emphasis navigation or inline action | Use for non-destructive secondary actions. |
| **Destructive** (`danger`) | Delete, withdraw, block or deactivate | Use explicit consequence copy and confirmation. |
| **Loading** | Request is being processed | Disable repeat submission; show progress label; never imply success before backend confirmation. |
| **Disabled** | Action unavailable | Provide nearby explanation when the reason is not obvious. |

> **[v2 Sync Note — Button Heights, `ActionButton` 4-State Guard & `IconButton` Dimensions]:**
> - **Citizen / Public Portal Button Heights (`customer.css`):**
>   - `sm`: `min-height: 36px` (compact inline chip/table buttons)
>   - `md`: `min-height: 44px` (default WCAG 2.2 touch-target baseline)
>   - `lg`: `min-height: 50px` (primary Login, Register, Submit full-width pill CTAs — `border-radius: 9999px`)
> - **Staff / Admin Operational Button Heights (`admin.css`):**
>   - `sm`: `min-height: 32px` (dense desktop triage table actions; auto-padded for touch on `< 768px`)
>   - `md`: `min-height: 40px` (standard toolbar/modal controls)
>   - `lg`: `min-height: 48px` (Admin login & primary approval actions)
> - **`IconButton` Sizes (strictly circular `border-radius: 50%`):** `sm: 32px`, `md: 38px`, `lg: 44px` — mandatory `aria-label` (Web) / `accessibilityLabel` (RN).
> - **Synchronous Double-Click Guard (`isExecutingRef`):** `ActionButton` locks a synchronous `useRef<boolean>(false)` before async execution to block rapid double-taps within the same render frame, paired with backend `Idempotency-Key` headers.
> - **4-State Progression:** `Idle` → `Loading` (`disabled`, `aria-busy="true"`, `16px` spinner / `ActivityIndicator`) → `Success` (**server-confirmed `2xx` only**, `16px` vector checkmark held `1200ms`) → `Idle` (errors return immediately to `Idle` with `role="alert"` inline feedback).

#### `[v2 Sync Note]` Option-B Vector Arrow Convention (Zero Raw Unicode Arrows)

- **Strictly forbidden:** Raw Unicode arrow glyphs (`→`, `←`, `↑`) in button/link labels, because glyph alignment varies across operating systems and fonts. `ActionButton` strips any trailing `→` and renders a crisp vector icon inside `.jm-btn-arrow`.
- **Web library:** `lucide-react` | **React Native library:** `@expo/vector-icons` (`Feather`).

| Interaction | Web (`lucide-react`) | Mobile (`Feather`) | Motion / Placement |
| :--- | :--- | :--- | :--- |
| **Forward CTA / Login / Submit / Next** | `<ArrowRight size={isSmall ? 15 : 17} strokeWidth={2.25} />` | `<Feather name="arrow-right" />` | Inside `.jm-btn-arrow`; `transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1)`; **`transform: translateX(3px)`** on `:hover` / `:focus-visible`. |
| **Dropdown / Command Row Arrow** | `<ArrowRight size={14} />` (menu) / `size={16}` (`Ctrl+K` active row) | `<Feather name="arrow-right" />` | Displayed on hovered or highlighted row. |
| **Back / Guest Exit / Previous Step** | `<ArrowLeft size={14} />` | `<Feather name="arrow-left" />` | Leading icon before label. |
| **Scroll-to-Top Floating Button** | `<ArrowUp size={20} />` | `<Feather name="arrow-up" />` | Centred inside `44×44px` circular button. |
| **Dropdown Trigger / Drawer Drill-Down** | `<ChevronDown size={14} />` / `<ChevronRight size={15} />` | `<Feather name="chevron-down" />` / `<Feather name="chevron-right" />` | Trailing affordance. |
| **Carousel / Pagination Prev & Next** | `<ChevronLeft size={20} />` / `<ChevronRight size={20} />` | `<Feather name="chevron-left" />` / `<Feather name="chevron-right" />` | Centred in `42×42px` circular controls. |

- **Keyboard arrow navigation:** Vertical menus (`AdminCommandMenu`, header search suggestions, role dropdowns) use `ArrowDown`/`ArrowUp` (wrap), `Enter`, `Escape` (restores focus). Horizontal steppers/tabs/carousels use `ArrowLeft`/`ArrowRight`.
- **Reduced motion:** Disable `.jm-btn-arrow` `translateX(3px)` hover shift under `@media (prefers-reduced-motion: reduce)`.

### 5.2 Form Fields

- Every field has a persistent label. Placeholder text is an example, not the only label.
- Show required/optional status consistently.
- Place validation next to the field and provide a summary for long forms. *(v2: `FormErrorSummary` renders clickable focus-jump buttons scrolling/focusing directly to invalid inputs.)*
- Preserve safe user input after network or validation failures.
- Use input masks only where they improve accuracy without blocking valid local formats.
- Do not use colour alone to indicate an invalid field.
- `[v2 Sync Note]` Password inputs embed an inline `Eye`/`EyeOff` (Web) or `Feather` `eye`/`eye-off` (RN) toggle preserving typed value and focus. Mobile web inputs enforce `font-size >= 16px`.

### 5.3 Upload Component

- Display the allowed formats: `JPG/JPEG`, `PNG`, `MP4` and `PDF`.
- Display limits: `10` images, `3` videos and `3` PDFs per grievance.
- Show count used and remaining. Reject excess files with a clear explanation.
- Show upload, scan and processing states separately where applicable. *(v2: `Uploading` → `Scanning for Malware` → `Verified Clean` | `Rejected / Quarantined — Reason`.)*
- Do not allow a submitted grievance to receive additional citizen evidence in the current release.

### 5.4 Tables and Queues

- Use clear column names, consistent alignment and readable row height.
- Keep Grievance ID, status, priority, due date and assigned department/owner easy to scan where permitted.
- Filters must be visible, removable and reflected in the result count.
- Preserve filters when opening a record and returning to the queue.
- Provide pagination or controlled virtualisation for large datasets.
- On mobile, switch to structured record cards or an intentional horizontal table pattern. *(v2: automatic table→card reflow at `<= 768px`.)*

### 5.5 Timeline

- Completed steps show backend-confirmed dates and times.
- Current and upcoming steps are visually distinct.
- Clarification requests and citizen responses appear as timeline events, not new grievance statuses.
- Do not display internal notes, private staff actions or AI chain-of-thought in citizen timelines.

---

## 6. Screen Patterns by Workspace

| Workspace | Primary Page Patterns | Visual Priority |
| :--- | :--- | :--- |
| **Public / Citizen** | Landing page, guided form, review, receipt, tracking, dashboard, grievance list and detail | Simple navigation, clear progress, low cognitive load. |
| **Officer** | Queue, case detail, review panel, work update, clarification, resolution | Fast scanning, evidence provenance, SLA and next action. *(v2: personal-only KPI metrics per `v8.3`; rejection *recommendation* only — no direct reject.)* |
| **Department Head** | Department overview, assignment panel, review queue and reports | Workload distribution, bottlenecks and accountable decisions. |
| **Taluka / District Admin** | Local dashboard, user management, map, unresolved issues and reports | Jurisdiction scope and local operational status. |
| **State-Level Admin** | State dashboard, district comparison, statewide map and delegated administration | Aggregate view with drill-down respecting state scope. |
| **Super Admin** | Admin accounts, roles, policy configuration, audit and security logs | High-risk action confirmation and audit trace. |
| **Developer Admin** | Service health, AI run monitor, integration health, data operations and incidents | Technical observability without grievance decision authority. *(v2: includes 8-node Agent Observability View.)* |

---

## 7. Key Page Design Recipes

### 7.0 Public Main Page / Landing (`CIT-01` — `APR-047` to `APR-051`, 21 Dec 2026)

Solid opaque civic layout (**NO glassmorphism, NO blur**) combining a sleek sticky upper-bar horizontal logo header, IGOD-inspired hero & directory structure, warm cream/ginger-cream surfaces, and a **4-color circular theme switcher** (`Peacock Blue #14475A` default):

1. **Clean Sticky Solid Header Bar (`#FFFFFF`, `1px solid #E5D4C1` — NO visible `Skip to Main Content` or `A-/A/A+` bar!):**
   - *(Optional keyboard-only visually hidden `sr-only` skip link remains invisible unless `Tab` is pressed.)*
   - **Left:** **Government of India Emblem** (`assets/brand/india-emblem.png`) + **Government of Maharashtra Seal** (`assets/brand/maharashtra-seal.png`) + horizontal **JanMitra logo** (`205×51px → 180×45px` desktop on scroll; `114×28px` mobile beside hamburger menu).
   - **Center / Right:** Clean pill nav (`Home`, `Submit`, `Track`, `Help`), **4-Color Circular Theme Switcher (`APR-051` — big solid color-only circles, NO visible text names!)**, **Language Shutter Dropdown button (`[🌐 EN ▾]`)** clicking open to show `English` / `हिंदी` / `मराठी` (closes on select / outside click / `Escape`), and solid `Sign In` button.
1b. **4-Color Circular Theme Switcher (`APR-051` — Web & Mobile Both):**
   - **Constant surfaces across all themes:** `#FCF8F3` Warm Cream canvas, `#F4E9DC` Ginger Cream, `#EFE1D1` Almond, `#FFFFFF` cards, `#E5D4C1` borders, semantic `ok`/`warn`/`danger`.
   - **Selectable primary/dark themes (colors ONLY shown — zero visible text labels!):**
     1. **Default:** **`#14475A`** (Peacock Blue — hover `#0F3746`, active `#0B2833`)
     2. **`#6E1F2E`** (Rich Maroon — hover `#571723`, active `#45111B`)
     3. **`#1A1A1A`** (Classic Black — hover `#0F0F0F`, active `#050505`)
     4. **`#14233F`** (Midnight Navy — hover `#0E1A30`, active `#091120`)
   - **Circle specs:** **`28px × 28px`** solid circle desktop (`36px` click target, `12px` gap); **`32dp × 32dp`** mobile (`44×44dp` tap target). Active swatch displays `2px` white inner gap + `2.5px` outer ring in that swatch's color. Invisible `aria-label` kept for screen readers.
   - **Persistence:** Non-sensitive key **`janmitra_theme_v1`** (`peacock | maroon | black | navy`) in `localStorage` (+ pre-paint `data-theme` attribute on `<html>` so reload never resets!).
2b. **Scrolling Updates Ticker Bar (`APR-050` — Directly Below Header, Above Hero/Images):**
   - Inspired by Maharashtra `MahaDBT` top ticker strip: solid `var(--jm-primary)` bar (white text) with a crisp contrasting fixed left badge (**`Latest Updates`** / **`ताज़ा अपडेट`** / **`ताज्या घडामोडी`**).
   - Smooth horizontal scrolling announcements fetched live from backend (`portal_announcements`), editable **ONLY by `state_admin` and `developer_main_admin`** directly inside their dashboards (zero code deploys!).
   - **WCAG 2.2 AA Controls:** Pause/Play toggle button, pause on mouse hover & keyboard focus, and static readable row under `prefers-reduced-motion: reduce`.
2c. **Faint 24-Spoke Ashoka Chakra Background Watermark (`APR-049` — Web & Mobile Both):**
   - Thin-line SVG geometric **24-spoke Ashoka Chakra wheel** positioned subtly in the background of the warm `#FCF8F3` cream canvas (`opacity ~0.06–0.10`, `pointer-events: none`, `aria-hidden="true"`).
   - **Preserved Reference SVG Geometry:** `viewBox="0 0 200 200"`, `fill="none"`, `stroke="currentColor"`, `strokeWidth="0.6"` — outer circle `r="98"`, inner rim `r="84"`, hub `r="16"`, 24 spokes (`y1="84"` to `y2="16"`, rotated `i * 15°` around `(100,100)`).
   - **Preserved Voice Wave & Mic Ripple Keyframes:** `jm-wave` (`scaleY(0.3) ↔ scaleY(1)`, `1.3s ease-in-out infinite`) & `jm-ripple` (`scale(1) → scale(1.9)`, `opacity 0.55 → 0`, `2.2s ease-out infinite`), both disabled under `prefers-reduced-motion: reduce`.
   - **Preserved Emblem Favicon (`frontend/web-app/public/favicon.svg`):** Rounded square (`rx="18"`) with centered dot (`r="9"`) & dual flanking listening arcs (Peacock Blue `#14475A` default fill).
   - **Background motif ONLY** — keeps the warm cream/ginger-cream canvas untouched across all 4 themes.
3. **Full-Width Red Fort (Lal Qila) Hero Banner (`assets/brand/red-fort-banner.jpg`):**
   - Full-bleed heritage monument photo (Red Fort with Indian Tricolour) — its warm sandstone & cream sky naturally matches JanMitra's palette. Apply a light warm cream gradient wash behind the overlaid bar for AAA contrast (zero `backdrop-filter: blur`).
   - Centered **solid `#FFFFFF` pill search/intake bar** (`2px solid #6E1F2E` border): `[Mic] Track Grievance ID or describe your issue [Search]`.
4. **Official Leadership Banner (`#F4E9DC` Ginger Cream band, balanced 2-card grid):**
   - **Hon'ble Prime Minister of India — Shri Narendra Modi** (`assets/brand/leader-pm-india.jpg`)
   - **Hon'ble Chief Minister of Maharashtra — Shri Devendra Fadnavis** (`assets/brand/leader-cm-maharashtra.jpg`)
   - `4:5` / `1:1` framed portraits (`object-cover object-top`, solid `#FFFFFF` card + `#E5D4C1` border). Only authorised government portraits in production; labelled placeholder frame during preview/demo mode.
5. **Portal Entry Options Hub (`#choose-access` — Directly Below Leadership Banner):**
   - **Card 1 — Citizen Login / Register:** Full account with drafts, `30`-min edit/withdraw, history & combined PDF exports.
   - **Card 2 — Submit Without Login (Guest):** Primary no-friction path explicitly badged **`Media Evidence Enabled — No Login Blockage`** (`10` images · `3` videos · `3` PDFs; mobile + email, no OTP).
   - **Card 3 — Track by Grievance ID:** Quick single-ID public-safe lookup (no OTP, no mobile-number lookup).
   - **Quiet Row — Staff / Admin Login:** Text link only (`District / Municipal Admin`, `State Admin`, `Developer Main Admin` — no signup, mandatory Email OTP MFA).
6. **Two-Column Portal Section (IGOD-Style Directory Pattern):**
   - **Left:** How It Works (3 steps) & Supported Departments directory links (Water, Roads, Sanitation, Health, Women & Child, etc.).
   - **Right:** **`IN FOCUS`** sidebar card (supported languages, SLA highlights, Helpdesk/Support info).
7. **Footer (`#2B181B` / `#6E1F2E`):** `Accessibility · Privacy · RTI · Terms · Help · Prototype / Authorisation Notice`.

> **Legal & Asset Authorisation Note:** Official use of the **State Emblem of India**, **Government of Maharashtra Seal**, and **PM/CM portraits** in a public live deployment requires official government authorisation under applicable emblem/state guidelines (e.g., *State Emblem of India (Prohibition of Improper Use) Act*). Store all 5 assets as configurable registry entries and display a clear prototype/hackathon label until authorised.

> **Mobile-Responsive Standalone Web & Zero-App-Update Sync (`APR-052`):**
> - Every section above **MUST collapse cleanly on phone/tablet browsers (`320px`, `360px`, `390px`, `430px`, `768px`, `1024px+`)** with zero horizontal overflow, `>= 44×44px` tap targets, and hamburger nav drawer (with the 4 color circles neatly visible/accessible on small screens) so citizens get a crisp mobile experience **even without downloading or updating the mobile app**.
> - Ticker notices, portal announcements, emblems, Red Fort banner, PM/CM leadership cards, departments, categories, and SLAs all load dynamically from FastAPI — updates made by `state_admin` / `developer_main_admin` appear **live on BOTH Web and Mobile App without any app update or code redeploy**.

### 7.1 Citizen Grievance Intake

1. Page title and short explanation of the current step.
2. Progress indicator with completed/current/upcoming steps.
3. Location section with structured jurisdiction selectors and optional GPS/map control.
4. Issue section with title, description and text/voice input.
5. Category selection with citizen choice and separately labelled AI suggestion.
6. Evidence uploader with formats and remaining counts.
7. Continue action and save-draft behaviour for registered citizens.

### 7.2 AI Review

1. Clearly label the section as AI analysis or AI suggestion.
2. Show summary, extracted fields, category recommendation and uncertainty.
3. Provide editable values and a clear way to correct inaccurate extraction.
4. Show possible duplicate warning without exposing another complainant's private data.
   > **[v2 Sync Note — `v6.0` Override]:** Per `Consolidated PRD §6.11`, **do NOT display duplicate grievance matching dialogs or ask the citizen *"Is your complaint a duplicate?"* on the citizen pre-submission review screen**. Duplicate detection routes strictly to authorised **Officers** post-submission.
5. Keep the final submit action separate from the AI analysis action.
6. Explain that AI review does not itself create a grievance ID. *(And never simulate an SLA start timer before final declaration submission.)*

### 7.3 Officer Case Detail

1. Case header: Grievance ID, status, priority, official SLA deadline and current assignment.
2. Citizen complaint and original language content.
3. AI summary and recommendations in a visibly separate panel.
4. Policy flags, category master mapping and review requirement.
5. Evidence viewer with access control and file metadata.
6. RAG references and duplicate candidates with confidence and provenance.
7. Action panel: work update, clarification, reassignment request or resolution, as permitted.
8. Timeline and audit history with role-appropriate visibility.

### 7.4 Admin Dashboards

- Use consistent KPI cards for total, pending, in-progress, resolved, rejected and overdue values where approved.
- Every chart must show the date range, unit, legend and data refresh timestamp.
- Provide drill-down from aggregate to authorised jurisdiction or department scope.
- Use map clusters or aggregated areas; avoid exposing precise private addresses.
- Keep AI-generated trends separate from verified operational counts.

---

## 8. Data Visualisation Standards

| Visual | Recommended Use | Rules |
| :--- | :--- | :--- |
| **KPI card** | Counts and headline operational metrics | Include label, value, date range or as-of time where relevant. *(v2: uniform `min-height: 136px`, `.tabular-nums`.)* |
| **Line chart** | Trend over time | Use for daily/weekly/monthly volume or SLA trends; label axes. |
| **Bar chart** | Department, district, category or officer comparison | Sort meaningfully; avoid misleading truncated axes. |
| **Stacked bar** | Status composition by group | Keep status order and colours consistent. |
| **Map** | Location-wise unresolved issues and hotspots | Aggregate to approved geography; include legend and privacy notice. |
| **Table** | Exact operational records | Use when users need precise values or exportable details. |

- Never infer causation from a chart that only shows correlation.
- AI forecasts must be labelled as predictions and include the relevant time horizon and uncertainty.
- Do not show a predicted completion date to citizens; show only official SLA information approved for citizen display.
- Provide an accessible text summary for charts and maps. *(v2: pair every chart with an `sr-only` data summary or tabular toggle and explicit **Measured Official Fact vs AI Advisory Forecast** legend.)*

---

## 9. Interaction States and Feedback

| State | Required Presentation |
| :--- | :--- |
| **Loading** | Skeleton or progress indicator with stable layout; avoid blank panels. *(v2: 7 zero-CLS `SkeletonLoader` variants + `BrandedAppLoader` `4000ms`/`10000ms` thresholds.)* |
| **Empty** | Explain why no records appear and provide a relevant next action if available. |
| **Filtered empty** | State that filters returned no results and offer clear-filter action. *(v2: distinct `NoResultsState`.)* |
| **Success** | Show only after backend confirmation; include reference where useful. |
| **Validation error** | Identify field, problem and correction. *(v2: `FieldError` + `FormErrorSummary` focus-jump.)* |
| **Network / service error** | Explain that the action could not be confirmed; preserve input and provide safe retry/check status. *(v2: include `correlation_id` where available; never raw stack traces.)* |
| **Permission denied** | State that access is unavailable without leaking protected record existence or details. *(v2: `403` never logs out session.)* |
| **Stale data** | Show last updated time and refresh action where appropriate. |
| **Destructive confirmation** | Explain exactly what will change and require explicit confirmation. |

> For final submission, use an idempotent request pattern. If the response times out, the UI must check whether the grievance was created before allowing a duplicate retry.

> **[v2 Sync Note — Mandatory 9-State Defensive UX Suite]:** Every feature slice must implement: (1) `EmptyState`, (2) `NoResultsState`, (3) `ErrorState`, (4) `FieldError`, (5) `FormErrorSummary`, (6) `OfflineBanner` (verified reachability probe + manual Retry), (7) `SlowNetworkNotice`, (8) `PermissionDeniedState` (`403`), and (9) `SessionExpiredDialog` (`401`, preserves safe local draft).

---

## 10. Accessibility and Inclusive Design

- Target **WCAG 2.2 AA** as the design and test baseline.
- All controls must be keyboard operable with a visible focus indicator (`:focus-visible`). *(v2: include `.jm-skip-to-content` link.)*
- Use semantic headings, landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), labels and accessible names.
- Ensure text and interactive components meet contrast requirements.
- Do not rely on colour, position, sound or animation alone to communicate meaning.
- Support browser zoom and text scaling without clipping essential controls.
- Use clear error messages and move focus appropriately after failed form submission.
- Respect reduced-motion preferences (`@media (prefers-reduced-motion: reduce)`). Avoid flashing and unnecessary animation.
- Ensure Marathi and Hindi text renders correctly, including conjuncts, matras and mixed-language content.
- Use plain language, familiar terms and short instructions for citizen-facing screens.
- Map information must have a non-map list/table alternative.

### Accessibility Testing Checklist

- [ ] Keyboard-only completion of the full grievance form.
- [ ] Screen-reader labels and error announcements for all form controls.
- [ ] Contrast verification for text, buttons, badges and focus indicators.
- [ ] Zoom/reflow tests at 200% and narrow viewport widths (`320px+`).
- [ ] Marathi and Hindi text shaping and line-wrap checks.
- [ ] Reduced-motion and no-animation usability checks.
- [ ] Accessible alternatives for maps, charts and uploaded-file status.

---

## 11. Motion and Feedback

| Interaction | Recommendation |
| :--- | :--- |
| **Page transition** | Prefer immediate navigation or subtle short fade; never delay access to a task. *(v2: `@view-transition { navigation: auto; }` `180ms` with `popstate` reset & `7000ms` watchdog.)* |
| **Button press** | Small state change; do not use exaggerated bounce. *(v2: `.jm-btn-arrow` `translateX(3px)` in `150ms` cubic-bezier `(0.16, 1, 0.3, 1)`.)* |
| **Drawer / dialog** | Short, predictable transition; trap focus while modal is open. *(v2: focus-restoration `useEffect` must depend **only on `[isOpen]`**.)* |
| **AI processing** | Use a clear progress state and explain that processing may continue in the background. *(v2: `SlowNetworkNotice`.)* |
| **Success feedback** | Use concise confirmation after backend response. *(v2: `ActionButton` `1200ms` checkmark; `BrandToast` `4000ms` info/success/warning, `6000ms` error Web / `4500ms` RN.)* |
| **Reduced motion** | Remove non-essential movement when the system preference requests it. *(v2: instant transition bypass, no arrow slide, `ScrollProgressBar`/`BackToTop` `behavior: 'auto'`.)* |

> Motion must never be required to understand a state change. Do not use looping animation to disguise a stalled backend or AI job.

---

## 12. Responsive, Device & Print Behaviour

| Area | Mobile | Tablet / Desktop |
| :--- | :--- | :--- |
| **Navigation** | Compact menu or bottom navigation for primary citizen actions. | Persistent role-aware sidebar where space allows. |
| **Forms** | Single column, full-width actions, accessible step flow. | Readable constrained form width; grouped fields where appropriate. |
| **Tables** | Record cards (`<= 768px`) or controlled horizontal scrolling. | Full data table with sorting and filters. |
| **Case detail** | Stacked panels with priority actions near top. | Two-column layout: case content and action/context panel. |
| **Maps** | Map plus accessible list; avoid tiny controls. | Map with filter panel and list/table companion. |
| **Dialogs** | Near full-screen / bottom-aligned sheet (`<= 640px`) with `--sab` padding. | Centred modal with sensible max width. |

> **[v2 Sync Note — Print Stylesheet (`@media print`) in `customer.css` & `admin.css`]:**  
> Required for Citizen Confirmation Receipts (`Base §15.4`, `v8.1 §9`) and authorised Staff Case/Report printouts:
> - Hide `.no-print`, sticky headers, `AnnouncementBar`, sidebars, drawers, toast stacks, `ScrollProgressBar`, `BackToTop`, and interactive action footers.
> - Reset backgrounds cleanly to print-safe **black-on-white**.
> - Apply `break-inside: avoid` across timeline steps, receipt headers, and grievance metadata blocks.

> **[v2 Sync Note — Cross-Device QA]:** Test across **Android Chrome**, **iOS Safari** (safe areas + `16px` input anti-zoom + `100dvh`), desktop browsers, and native **Android/iOS** (`Expo 0.74.5` phone `320dp–360dp` + tablet `>= 768dp`) in portrait and landscape.

---

## 13. Content and Microcopy Standards

- Use direct verbs: `Submit grievance`, `Save draft`, `Request clarification`, `Assign officer`, `Review decision`.
- Explain technical terms in citizen-facing language. Avoid internal names such as `LangGraph`, `vector database` or `agent orchestration`.
- Label AI content as `AI-generated` or `AI-suggested`. Never present an AI inference as an official decision.
- Use consistent names for the eight official statuses.
- Show date/time consistently and clarify the timezone where relevant.
- Errors should state what happened, whether the record was saved and what the user can do next.
- Do not blame the user for system failures.
- Do not promise resolution times beyond the official SLA.

---

## 14. Design Tokens for Implementation

```css
/* Original v1.0 baseline tokens (provisional colour values — visual-neutral slots) */
:root {
  --color-primary: #174A6E;       /* provisional */
  --color-primary-hover: #103B59;
  --color-accent: #147D83;
  --color-canvas: #F5F7F9;
  --color-surface: #FFFFFF;
  --color-text: #172B3A;
  --color-text-muted: #526575;
  --color-border: #D7E0E7;
  --color-success: #247547;
  --color-warning: #946000;
  --color-danger: #B42318;
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;

  /* [v2 Sync Note] Locked JanMitra typography, extended radii, z-index & safe-area tokens */
  --font-ui: var(--font-manrope), 'Noto Sans Devanagari', system-ui, sans-serif;
  --font-body: var(--font-lato), 'Noto Sans Devanagari', system-ui, sans-serif;
  --font-accent-script: var(--font-script), cursive; /* Public motto ONLY */

  --radius-xs: 4px;
  --radius-xl: 20px;
  --radius-pill: 9999px;
  --radius-circle: 50%;

  --z-base: 0;
  --z-subheader: 200;
  --z-header: 800;
  --z-drawer: 1000;
  --z-modal: 1300;
  --z-toast: 1500;

  --sat: env(safe-area-inset-top, 0px);
  --sar: env(safe-area-inset-right, 0px);
  --sab: env(safe-area-inset-bottom, 0px);
  --sal: env(safe-area-inset-left, 0px);

  --btn-citizen-sm: 36px;
  --btn-citizen-md: 44px;
  --btn-citizen-lg: 50px;
  --btn-admin-sm: 32px;
  --btn-admin-md: 40px;
  --btn-admin-lg: 48px;
}

.tabular-nums { font-variant-numeric: tabular-nums; }
h1, h2 { text-wrap: balance; }

@media (prefers-reduced-motion: reduce) {
  .jm-btn-arrow, .jm-btn-arrow svg { transition: none !important; transform: none !important; }
}

@media print {
  .no-print { display: none !important; }
  body { background: #fff !important; color: #000 !important; }
  .timeline-step, .receipt-card, .metadata-block { break-inside: avoid; }
}
```

> The colour values above are provisional token illustrations for implementation planning, not a locked production theme. Tokens should be centralised so approved changes propagate across all workspaces.

---

## 15. Design QA and Acceptance Criteria

- [ ] All workspaces use the same shared token and component library.
- [ ] Citizen, Officer, Department Head, local Admin, State-Level Admin, Super Admin and Developer Admin have distinct role-aware navigation.
- [ ] Frontend visibility never substitutes for backend access control.
- [ ] Every form control has a persistent label and accessible validation.
- [ ] All buttons have default, hover, focus, active, disabled and loading states as applicable.
- [ ] Every list has loading, empty, filtered-empty, error and permission-denied states.
- [ ] Grievance status and priority labels are text-readable and consistent.
- [ ] AI suggestions are visually distinct from official policy and human-confirmed decisions.
- [ ] Public tracking and public maps do not expose private citizen data.
- [ ] Evidence uploader enforces approved formats and count limits in the UI while backend remains authoritative.
- [ ] Mobile layouts support the full citizen submission and tracking journeys (`320px+`, `100dvh`, safe areas).
- [ ] Staff case queues remain usable at tablet and desktop sizes (table→card reflow at `<= 768px`).
- [ ] Charts and maps have accessible text alternatives.
- [ ] Marathi and Hindi typography is verified on supported devices.
- [ ] Reduced-motion preference is respected.
- [ ] Destructive actions require clear confirmation.
- [ ] Success feedback appears only after backend confirmation.
- [ ] Final brand colours, logo and typography are approved before visual release.
- [ ] `[v2 Sync Note]` Zero raw Unicode arrows (`→`, `←`, `↑`); Option-B vector icons (`lucide-react` / `Feather`) with `.jm-btn-arrow` hover shift & reduced-motion disable.
- [ ] `[v2 Sync Note]` `Manrope` + `Lato` + Devanagari fallback loaded cleanly on Web & RN (`useAppFonts`), `.tabular-nums` on IDs/SLA/OTP/lockout/KPIs, `text-wrap: balance` on headings, `>= 16px` mobile inputs.
- [ ] `[v2 Sync Note]` `@media print` receipts & case summaries strip chrome and avoid mid-card breaks.

---

## 16. Decisions Requiring Approval

| Decision | Proposed Baseline | Status |
| :--- | :--- | :--- |
| **Brand logo and official brand assets** | Use approved JanMitra logo when supplied; do not invent. | Open |
| **Primary palette** | Provisional civic blue + teal palette in this document. *(v2 Sync Note: Visual-neutral; HackFusion `"Civic Command Center"` palette recorded strictly as proposed reference.)* | For approval |
| **Typography** | v1.0 baseline: Inter/system sans with Noto language fallback. *(v2 Sync Note: Updated implementation baseline locks `Manrope` 300–800 + `Lato` 300/400/700/900 + optional `Dancing_Script` 600/700 + `Noto Sans Devanagari` per Consolidated PRD §6.5.)* | For approval *(UX baseline locked)* |
| **Dark mode** | Not required for initial release unless explicitly approved. *(v2 Sync Note: HackFusion `"Civic Command Center"` references light/dark inspiration; confirm before implementing.)* | Open |
| **Illustration and icon style** | Simple consistent line icons; avoid decorative AI imagery. *(v2 Sync Note: `lucide-react` web / `Feather` mobile, Option-B vector arrows.)* | For approval |
| **Exact breakpoints and component dimensions** | Use responsive ranges in this document; tune in prototype. | For design validation |
| **Figma component library and final page layouts** | Create from this design system and the App Flow screen inventory. | Next design activity |
| **Brand/legal representation** | Do not imply official government endorsement without authorisation. | Must be verified |

---

## 17. Handoff Workflow

1. Product owner approves or revises the provisional visual direction and brand tokens.
2. Designer creates Figma foundations: colour, typography, spacing, grid, elevation, icon and motion tokens.
3. Designer builds reusable components and all component states before assembling full screens.
4. Designer maps each screen ID from Application Flow Documentation to the relevant components and page patterns.
5. Frontend implements the shared design tokens and components in the chosen frontend stack (`Next.js` web-app + `Expo 0.74.5` mobile-app + `@janmitra/shared`).
6. QA validates responsive behaviour, accessibility, component states and visual consistency.
7. Product owner reviews the complete citizen and staff journeys against the PRD and TRD.

---

## 18. `[v3 LOCKED]` Micro-Level CSS, Solid Elevation, Timing, Form Spacing, Error Copy & Keyboard Matrix
*(Synced 1:1 with [Master PRD §6.14](JanMitra_AI_Complete_Consolidated_PRD.md) and [Mobile Design System](mobile-app/03_Mobile_Design_System.md).)*

- **Global Reset & Tap Hygiene:** `box-sizing: border-box`; `min-height: 100dvh`; `overflow-x: hidden`; `6px` pill scrollbar (`#FCF8F3` track, `#C9B199` thumb, `#6E1F2E` hover); `:focus-visible { outline: 2px solid #6E1F2E; outline-offset: 2px; }`; `touch-action: manipulation` on buttons; `-webkit-tap-highlight-color: transparent`; `user-select: none` on nav chrome/badges (keep **selectable** on Grievance IDs, descriptions, timestamps, and error `Ref` IDs).
- **Solid No-Glass Elevation Scale (Zero `backdrop-filter: blur`):** `--jm-shadow-none: none` · `--jm-shadow-xs: 0 1px 2px rgba(74,18,28,0.05)` · `--jm-shadow-sm: 0 2px 10px rgba(74,18,28,0.06)` · `--jm-shadow-md: 0 6px 20px rgba(74,18,28,0.09)` · `--jm-shadow-lg: 0 14px 36px rgba(74,18,28,0.14)`.
- **Exact Transition & Timer Constants:** Button hover / arrow `translateX(3px)` `150ms cubic-bezier(0.16,1,0.3,1)` · Dropdown/fade `220–250ms` · Drawer/bottom-sheet `300–350ms` · `@view-transition` `180ms` · Shimmer `#F4E9DC → #FAF4EC → #F4E9DC` `1.4s infinite` · `ActionButton` checkmark `1200ms` · Copy-ID `"Copied!"` `1500ms` · Toast `4000ms` (`info`/`success`/`warning`) / `6000ms` (`error`) · Search debounce `180ms` · Slow notice `4000ms` · Route fail-safe `7000ms` · Splash timeout `10000ms` · Instant bypass under `@media (prefers-reduced-motion: reduce)`.
- **Button, Icon & Input Metrics:** Button gap `8px` (`sm: 6px`); Citizen padding `0 14px` (`36px` H) / `0 20px` (`44px` H) / `0 28px` (`50px` H, `9999px` pill); Staff table `0 10px` (`32px` H) / `0 16px` (`40px` H) / `0 24px` (`48px` H); disabled `opacity: 0.55; pointer-events: none`; leading input icon `18px` (`left: 14px`, `padding-left: 42px`); trailing eye toggle `36×36px`; Devanagari (`mr`/`hi`) **`line-height >= 1.45`**; sticky table header `#F4E9DC` + `1px solid #E5D4C1`.
- **Keyboard Matrix:** `Ctrl+K`/`Cmd+K` Command Palette · `Escape` close top-most overlay & restore focus · `ArrowUp`/`ArrowDown` menu rows · `ArrowLeft`/`ArrowRight` carousel/tabs · `Enter` submit/activate · `Space`/`Enter` voice toggle · `Tab`/`Shift+Tab` modal focus trap.
- **Standardised 16-Row Microcopy Dictionary:** See Master PRD `§6.14.5` (`400`, `401`, `403`, `404`, `409`, `413`, `415`, `422`, `429`, `500/503` w/ `Ref: <correlation_id>`, `OFFLINE`, `LOCKOUT <mm:ss>`, `EMPTY_MY_GRIEVANCES`, `EMPTY_STAFF_QUEUE`, `NO_SEARCH_RESULTS`, `ADMIN_LOGIN_NOTE`).

---
*End of `04 · Design System` (Synced v3: Royal Maroon + Warm Cream + Ginger Cream, No-Glass, Upper-Bar Logo, 4-Login Model, Micro-Level Specs)*
