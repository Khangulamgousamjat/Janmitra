# JanMitra — Updated UI-only source

Includes the current page design, mobile layouts, icons, IBM Plex fonts, cream surfaces, maroon buttons, and the latest richer status colours. This is a visual design preview with sample content, not a working grievance system.

## Run
Install Bun, then open this folder in a terminal:

```sh
bun install
bun run dev
```

Open the local address printed in the terminal. For a production build use `bun run build`.

## Apply to another project
The full page is in `src/routes/index.tsx`; all colour tokens and styles are in `src/styles.css`. The font links are in `src/routes/__root.tsx` and the icon is in `public/favicon.svg`. This package uses React, TypeScript, TanStack Start and Tailwind CSS v4. Copying the page into a different stack requires adapting its routing and styling setup.

## Current palette
| Use | Colour |
|---|---|
| Slightly darker cream page | #F8F1E8 |
| Ginger cream cards | #F4E9DC |
| Almond highlights | #EFE1D1 |
| Soft cream surfaces and contrast text (not white) | #FCF8F3 |
| Subtle borders | #E5D4C1 |
| Maroon buttons and large boxes | #6E1F2E |
| Button hover | #571723 |
| Button pressed | #45111B |
| Main text | #2B181B |
| Supporting text | #6E5557 |
| Resolved — Deep Emerald | #245A46 |
| Under review dot — Antique Bronze | #805526 |
| Overdue and dispute — Deep Ruby Red | #A12D3A |

CSS stores these colours as equivalent OKLCH values.

## Not included
No working sign-in, recording, speech processing, AI, complaint submission, saved records, tracking service, translations, officer assignments or notifications. Buttons and records demonstrate appearance only. Web fonts require internet access.
