# JANMITRA AI — Mobile Design System (`03_Mobile_Design_System.md`)

**Source Pattern:** Synced with Root [04_Design_System.md](../JanMitra_AI_04_Design_System.md)  
**Locked Visual Palette (20 Dec 2026):** **Rich Maroon (`#6E1F2E`) + Warm Cream (`#FCF8F3`) + Ginger Cream (`#F4E9DC`) — solid, opaque, velvety feel; strictly NO glassmorphism, NO blur/shine effects, and NO rainbow clutter.** Active dashboards map strictly to **4 Login Roles** (`Citizen`, `District / Municipal Admin`, `State Admin`, `Developer Main Admin` + non-login Guest path). Upper-bar `JanMitraLogo` uses `JanMitra UX` placement (`variant="compact"`, `size={32}` + `Jan` ink / `Mitra` maroon wordmark split in `AppTopHeader`; `full`/`horizontal`/`compact`/`transparent`/`icon`/`small` variants supported).

---

## 1. Typography System & Bundled Offline Fonts (`src/theme/typography.ts`)
- **Display & Headings — `Manrope` (bundled in `assets/fonts/`):**
  - `Manrope_300Light`, `Manrope_400Regular`, `Manrope_500Medium`, `Manrope_600SemiBold`, `Manrope_700Bold`, `Manrope_800ExtraBold`
  - Usage: Screen headings, KPI figures, tab titles, modal headers, card titles.
- **Interface & Reading — `Lato` (bundled in `assets/fonts/`):**
  - `Lato_300Light`, `Lato_400Regular`, `Lato_400Regular_Italic`, `Lato_700Bold`, `Lato_700Bold_Italic`, `Lato_900Black`
  - Usage: Grievance descriptions, form inputs, buttons, timelines, legal notices, helper/error copy.
- **Multilingual Devanagari Fallback (`mr` & `hi`):** Pair with OS Devanagari sans (`Noto Sans Devanagari` / system fallback) and test conjuncts/matras on both Android & iOS to prevent clipped top/bottom ascenders (`lineHeight >= 1.4 × fontSize` for Devanagari!).
- **Graceful Font Loading (`useAppFonts.ts`):** Catches any `expo-font` load error and falls back to `sans-serif` so text is **never blank or invisible**.

### Mobile Type Scale
| Role / Token | Size (dp) | Line Height | Weight / Family | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `micro` | `10`–`11` | `14` | `Lato_700Bold` (tracked uppercase) | Tab badges, status tags |
| `caption` | `12` | `17` | `Lato_400Regular` / `700Bold` | Timestamps, helper text, metadata |
| `label` | `13` | `18` | `Lato_700Bold` | Form labels, filter chips |
| `bodySmall` | `14` | `20` | `Lato_400Regular` | Table/queue card rows, toasts |
| `body` | `15`–`16` | `23`–`24` | `Lato_400Regular` | Primary prose & inputs (**`>= 16`** avoids cramped input & mirrors web iOS rule) |
| `subheading` | `18`–`20` | `26` | `Manrope_600SemiBold` | Section headers, modal titles |
| `title` | `24`–`28` | `31`–`34` | `Manrope_700Bold` | Screen headings, Citizen/Staff welcome |
| `display` | `30`–`34` | `38` | `Manrope_800ExtraBold` | KPI primary numbers, splash mark |

- **Tabular Numerals (Mandatory):** `fontVariant: ['tabular-nums']` on ALL Grievance IDs, SLA timers, `300s` lockout countdowns, `45s–60s` OTP resend timers, KPI tiles, and timestamps.

## 2. Locked Colour Tokens (`src/theme/colors.ts` — Maroon, Warm Cream & Ginger Cream, No Glass)
```ts
export const Colors = {
  bgCream: '#FCF8F3',         // Main app background (Warm Cream)
  bgGingerCream: '#F4E9DC',   // Secondary bands, AI suggestion box, pill bg
  bgAlmond: '#EFE1D1',        // ID badges, pressed states
  surface: '#FFFFFF',         // Solid opaque cards, modals, header bar
  borderSubtle: '#E5D4C1',    // 1dp warm hairline border
  borderStrong: '#C9B199',    // Focus / active border
  primary: '#6E1F2E',         // Rich Maroon (CTAs, sidebar/header accent, logo mark)
  primaryHover: '#571723',    // Deeper Maroon hover/press
  primaryActive: '#45111B',   // Deepest Maroon active state
  textPrimary: '#2B181B',     // Deep Maroon Ink (AAA contrast)
  textSecondary: '#5C4346',   // Secondary body prose
  textMuted: '#6E5557',       // Captions & timestamps
  textInverse: '#FFFFFF',     // Text on Maroon surfaces
  statusSuccess: '#1F6B4E',   // BG: #ECF5F1 | Border: #BBD8CB
  statusWarning: '#9E5E12',   // BG: #FDF4E7 | Border: #EBD2AE
  statusDanger: '#9A2228',    // BG: #FCEEEF | Border: #E8BFC2
  statusInfo: '#4A3F55',      // BG: #F2EFF5 | Border: #D7D0DE
} as const;
```
- **No-Glass Surface Rule:** Solid opaque cards (`#FFFFFF`) with crisp `1dp` `#E5D4C1` borders and soft solid elevation only — **never** translucent blur overlays, glossy highlights, or neon glows.
- **Dual-Encoding Rule (WCAG 2.2 AA):** Never convey status, urgency (`Low`/`Medium`/`High`/`Critical`), sensitivity, or validation errors by colour alone — always pair a **`Feather` icon + text label**.

## 3. Spacing, Radii, Elevation & Breakpoints
- **4dp Grid:** `4, 8, 12, 16, 20, 24, 32, 40`.
- **Container Padding (`ScreenContainer`):** Phone (`< 768dp`): `paddingHorizontal: 16`, `paddingVertical: 12`. Tablet (`>= 768dp`): `maxWidth: 900`, `alignSelf: 'center'`, `paddingHorizontal: 32`, `paddingVertical: 24`.
- **Corner Radii:** `4` (micro badge), `8` (chip/compact input), `12` (standard input/card), `16` (panel/KPI tile/toast), `20` (modal/bottom sheet), `9999` (pill buttons/sync pill), `50%` (circular icon buttons/mic trigger).
- **Safe Areas:** Use `SafeAreaView` / `useSafeAreaInsets()` on top header, bottom tab bar, pinned `FormScreenContainer` action bars, `BrandToast` offsets, and full-screen modals (notches, rounded corners, Android 3-button / gesture nav bars, iOS Home Indicator).

## 4. Button Sizes, Vector Arrows & Icon Standard (`Feather`)
- **Minimum Touch Target:** **`44×44dp`** for all interactive controls (Citizen & mobile Staff). Compact inline pills must expand `hitSlop` to reach `>= 44×44dp`.
- **5 Button Variants:** `primary`, `secondary`, `outline`, `ghost`, `destructive`. Heights: `sm: 36dp`, `md: 44dp` (default), `lg: 50dp` (full-width pill CTAs).
- **Vector Arrows (Zero Raw Unicode `→`):**
  - Forward / Login / Submit / Next: `<Feather name="arrow-right" size={17} />`
  - Back / Guest exit: `<Feather name="arrow-left" size={16} />`
  - Scroll to top: `<Feather name="arrow-up" size={20} />`
  - List / Drawer drill-down: `<Feather name="chevron-right" size={16} />`
  - Carousel / Filter: `<Feather name="chevron-left" />`, `<Feather name="chevron-right" />`, `<Feather name="chevron-down" />`
  - Status/Toast icons: `check-circle`, `alert-circle`, `alert-triangle`, `wifi-off`, `info`, `bell`, `eye`, `eye-off`, `key`, `shield`, `mic`, `paperclip`, `x`.
- **Motion & Reduced Motion:** Respect `AccessibilityInfo.isReduceMotionEnabled()` — disable subtle slide/pulse/spinner flourishes when reduced motion is enabled. Keep `ActionButton` `1200ms` server-confirmed checkmark state clean and static if needed.

## 5. Solid Elevation Scale, Exact Timings & Devanagari Micro-Rules
- **Solid No-Glass Shadows (`shadowColor: '#4A121C'`, zero blur):** `none` (`elevation: 0`) · `xs` (`elevation: 1`, `opacity: 0.05`, `radius: 2`) · `sm` (`elevation: 2`, `opacity: 0.06`, `radius: 6` cards/KPIs) · `md` (`elevation: 5`, `opacity: 0.09`, `radius: 12` scrolled header/toast) · `lg` (`elevation: 10`, `opacity: 0.14`, `radius: 20` modals/sheets).
- **Exact Timings:** Tap press `120–150ms` · Modal/sheet slide `280–320ms` · Shimmer `1400ms` (`#F4E9DC` ↔ `#FAF4EC`) · `ActionButton` checkmark `1200ms` · Copy-ID `"Copied!"` `1500ms` · Toast `3500ms` (`success`/`info`/`warning`) / `4500ms` (`error`/`offline`) · Search debounce `180ms` · Slow banner `4000ms` · Splash timeout `10000ms` · Double-back exit `2000ms`.
- **Spacing & Icon Metrics:** Button gap `8dp` (`sm: 6dp`); disabled `opacity: 0.55`; leading input icon `18dp`; trailing `eye`/`eye-off` hit area `>= 44×44dp` (via `hitSlop`); Devanagari (`mr`/`hi`) `lineHeight >= 1.45 × fontSize` so matras never clip; `selectable` on Grievance IDs/descriptions/Ref IDs.

## 6. Status, Priority & AI-Label Badges
- **8 Official Statuses:** Always distinct pill text + icon (`Submitted`, `Under AI Analysis`, `Pending Officer Review`, `Assigned`, `In Progress`, `Resolved`, `Rejected`, `Closed`).
- **AI vs Official Separation:** Every AI-generated summary, suggested category, SLA risk forecast, or evidence observation carries an explicit **`"AI Suggestion"`** / **`"Advisory Only"`** chip — visually distinct from backend-verified facts & human officer decisions.

## 7. Mobile Welcome Screen — Ashoka Chakra Backdrop, 4-Color Circles, Language Shutter, Updates Ticker, Red Fort Hero, Leadership & Entry (`APR-047`–`051`)
- Solid opaque `#FFFFFF` cards over `#FCF8F3` background (**NO glassmorphism / NO blur**).
- **Faint 24-Spoke Ashoka Chakra Watermark (`APR-049`):** Subtle thin-line geometric wheel rendered via React Native SVG behind `ScreenContainer` / Welcome screen (`pointerEvents="none"`, `accessible={false}`, low subtle opacity; geometry: `viewBox="0 0 200 200"`, outer `r="98"`, inner `r="84"`, hub `r="16"`, 24 spokes every `15°`). **Strictly background motif only.**
- **Clean Sticky Header (NO visible `Skip` / `A-/A/A+` bar!):** Compact **GoI Emblem (`assets/brand/india-emblem.png`) + Government of Maharashtra Seal (`assets/brand/maharashtra-seal.png`)** + JanMitra mark (`32×32dp` emblem + wordmark split) + **4 big color-only theme circles (`APR-051` — zero text names: `1. #14475A` Peacock Blue DEFAULT, `2. #6E1F2E` Maroon, `3. #1A1A1A` Black, `4. #14233F` Midnight Navy; `32dp` circles w/ `44dp` tap target, active outer ring + white gap, persisted `janmitra_theme_v1` in `AsyncStorage`)** + **Language Shutter dropdown button (`[🌐 EN ▾]` → `English` / `हिंदी` / `मराठी`)**. *(On narrow `320dp` phones, swatches stay clean inside header overflow/drawer so nothing clips.)*
- **MahaDBT-style scrolling Updates Ticker strip (`APR-050`):** fixed badge `Latest Updates` / `ताज़ा अपडेट` / `ताज्या घडामोडी`, Pause/Play toggle, `isReduceMotionEnabled` static fallback — **editable ONLY by `state_admin` & `developer_main_admin`!**
- **Compact Red Fort (Lal Qila) hero header** (`assets/brand/red-fort-banner.jpg`, light warm cream gradient wash) with centered solid `#FFFFFF` pill Track/Describe bar (`2px` primary border).
- Balanced 2-column leadership strip for **PM of India (`Shri Narendra Modi`)** and **CM of Maharashtra (`Shri Devendra Fadnavis`)** (labelled placeholder frame in demo/preview mode; authorised assets required for live launch).
- Directly beneath: **`Citizen Login / Register`**, **`Submit Without Login` (Guest — badged `Photos, Videos & PDFs Allowed · No Login Blockage`)**, **`Track by Grievance ID`**, and subtle **`Staff / Admin Login`** link.
- **Zero-App-Update Dynamic Sync (`APR-052`):** All ticker notices, announcements, emblems, Red Fort banner, PM/CM leadership cards, categories, departments, and SLAs fetch live from FastAPI — **updates by `state_admin` / `developer_main_admin` reflect immediately in BOTH the Mobile App and the standalone mobile-responsive Website (`320px+`) without any app update or redeploy.**
