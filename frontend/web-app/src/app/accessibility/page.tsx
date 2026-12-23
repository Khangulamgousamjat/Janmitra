"use client";

import { InfoSection, PublicPageShell } from "@/components/layout/PublicPageShell";

export default function AccessibilityPage() {
  return (
    <PublicPageShell
      eyebrow="Accessibility Statement"
      title="WCAG 2.2 AA Accessibility & Inclusion"
      subtitle="JanMitra AI is engineered for clear readability, keyboard operability, screen-reader support, and crisp Devanagari rendering across phones, tablets, and desktops."
    >
      <InfoSection heading="1. Color Contrast Across All 4 Themes">
        <p>
          Every selectable solid UI theme is verified to meet or exceed WCAG 2.2 AA contrast
          standards (minimum 4.5:1 for normal text), with zero blur/glassmorphism overlays behind
          text:
        </p>
        <ul className="list-disc space-y-1.5 pl-5 tabular-nums">
          <li>
            <strong>Peacock Blue (Default):</strong> White text on <code>#14475A</code> —{" "}
            <strong>10.10:1</strong>
          </li>
          <li>
            <strong>Rich Maroon:</strong> White text on <code>#6E1F2E</code> —{" "}
            <strong>11.06:1</strong>
          </li>
          <li>
            <strong>Classic Black:</strong> White text on <code>#1A1A1A</code> —{" "}
            <strong>17.40:1</strong>
          </li>
          <li>
            <strong>Midnight Navy:</strong> White text on <code>#14233F</code> —{" "}
            <strong>15.65:1</strong>
          </li>
        </ul>
      </InfoSection>

      <InfoSection heading="2. Keyboard Navigation & Focus Management">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            A keyboard-focus-only skip link jumps directly to <code>#main-content</code> without
            cluttering the visual header.
          </li>
          <li>
            All dialogs, dropdowns (including the Language Shutter menu), and theme swatches support{" "}
            <code>Tab</code>, <code>Enter</code>/<code>Space</code>, and <code>Escape</code> with
            visible focus rings.
          </li>
          <li>
            Validation error summaries move keyboard focus directly to the referenced input field.
          </li>
        </ul>
      </InfoSection>

      <InfoSection heading="3. Multilingual & Devanagari Readability">
        <p>
          We load <code>Manrope</code>, <code>Lato</code>, and <code>Noto Sans Devanagari</code>{" "}
          with generous line heights so Hindi and Marathi matras never clip on mobile or desktop.
          Every status and priority badge uses <strong>dual encoding</strong> (icon + label +
          color) so meaning never depends on color alone.
        </p>
      </InfoSection>

      <InfoSection heading="4. Motion & Ticker Controls">
        <p>
          The scrolling Latest Updates bar includes a dedicated <strong>Pause / Play</strong> button,
          pauses on hover and keyboard focus, and automatically renders statically when your device
          has <code>prefers-reduced-motion: reduce</code> enabled.
        </p>
      </InfoSection>

      <InfoSection heading="5. Mobile Responsiveness">
        <p>
          Every page reflows smoothly from <code>320px</code> mobile phones through desktop
          widescreen displays without horizontal scrolling, maintaining touch targets at comfortable
          tap sizes.
        </p>
      </InfoSection>
    </PublicPageShell>
  );
}
