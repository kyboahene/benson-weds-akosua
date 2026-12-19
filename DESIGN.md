# Design system — wedding dashboard

Product truth lives in `CONTEXT.md`. This file records the visual system for the
signed-in dashboard. Public guest pages keep the navy/gold invitation theme;
everything under `.app-light` follows the rules below.

## Principle

Simple, custom, self-explanatory. One job per section. Plain words a
first-time user understands. No component libraries — small in-house
components in `src/components/ui.tsx`, styled consistently. Native
`<select>`, `<input type="date">`, and `<input type="time">` are preferred
over hand-built dropdowns and pickers: keyboard, mobile, and accessibility
come free.

## Colour (restrained)

- Ink navy `#17263F` — text, primary buttons, sidebar.
- Body text `#24344E`; secondary `#52627A` / `#5B6B82`.
- Gold `#B08A1E` — single accent: focus rings, active icons, highlights.
- Page `#F5F6F8`; panels `#FFFFFF`; borders `#DFE4EC`; soft fills `#F1F4F8`.
- Danger `#B42318`.

Gold is an accent, not a wash. Most surfaces are white/grey; badges are
neutral grey unless they mean “now/active”.

## Type

System sans throughout the dashboard. Page title 26px bold ink; section
title 17px semibold; body 15–16px; small text 14px. Sentence case labels,
semibold — no all-caps kickers/eyebrows. Serif (`Cormorant Garamond`) is
reserved for public guest pages, never dashboard headings.

## Components (`src/components/ui.tsx`)

- **Button** — 44px high, 10px radius, semibold. Primary navy solid;
  outline white/`#CBD3DF` border; gold solid only where it is the main act;
  ghost borderless; danger outline-to-red on hover.
- **Input / Textarea** — 44px, 10px radius, `#C4CEDD` border, focus = navy
  border + 2px gold ring at 30%.
- **Select** — styled native `<select>` with the shared field style and a
  small chevron. Same props everywhere (`value`, `onChange`, `options`,
  `placeholder`, `disabled`).
- **Segmented pills** (`.seg-group` / `.seg-btn`) — for 2–6-way choices
  such as cake order status; selected = navy fill.
- **Modal** — native `<dialog>`, 16px radius, one soft shadow (the only
  shadow in the system), no backdrop blur.
- **Card / Badge / Checkbox** — flat white card, hairline border; small
  pill badges; native checkbox with navy accent.
- Legacy classes (`demo-panel`, `demo-card`, `demo-table`, `demo-pill`,
  `demo-button`, `demo-input`) remain for older pages and are restyled by
  the `.app-light` rules in `src/styles.css`; new work should prefer the
  components above.

## Layout

- Slim navy sidebar (desktop), horizontal chip nav (mobile). Active item =
  white 12% fill, gold icon.
- Content: one column that reads top-to-bottom. Task pages stack sections
  full-width; long forms use a single `max-w-3xl` column.
- Panels: white, 12px radius, 1px `#DFE4EC` border, no shadow.
- Tables: sentence-case headers on `#F1F4F8`, hairline row rules, row hover
  `#F8FAFC`. Counts go in one summary sentence, not stat-tile strips.
- Numbered steps only where order is real (seating: tables → confirm →
  assign).
- Printable sheets (cake brief, wedding-day sheet) use `.print-sheet`;
  `@media print` shows only that sheet.

## Page patterns

- **Guest logistics** — Step 1 tables (simple list), Steps 2–3 guest table
  with inline RSVP select, inline meal/needs editing, table assignment.
- **Cake & design brief** — one brief, sections in supplier order,
  segmented order status, reference photo, share panel (copy/print).
- **Tasks & schedule** — tasks first (before the day), then the
  run-of-show (the day itself) with a printable day-of sheet and
  Now/Next badges from the device clock.

## Motion & states

Transitions 150ms colour/opacity only; modal enters in 180ms. Respect
`prefers-reduced-motion` (existing guest-page rules). Every control needs
hover, focus-visible (2px gold outline), disabled, and loading states.
