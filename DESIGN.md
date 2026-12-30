# Wedding dashboard

The signed-in dashboard is a workspace for the couple and wedding team. Product terms and workflows are documented in [CONTEXT.md](CONTEXT.md).

## Layout

Use a sentence-case heading, a primary action where the page has one, and one flat workspace surface. Group dashboard navigation around guests, wedding plans, and administration. Phones put Home, Guests, and Plan within thumb reach, subject to the user’s role. More opens the full navigation in a sheet. Tablets use a compact top bar, and desktops use a persistent sidebar. Lists with several columns reflow into labelled rows when their content area is narrow. Phone dialogs open as bottom sheets.

Use navy for navigation and primary actions, warm off-white for the page, and white for work surfaces. Gold marks selection. RSVP colours supplement the written status.

- **Tasks & schedule.** Give planning tasks and the wedding-day schedule their own views. The schedule has a printable day sheet for the wedding team.

## Controls

Use the in-house components in `src/components/ui.tsx`. Dropdowns open in a top-layer popup and support arrow keys, first-letter navigation, and Escape. The checkbox uses a custom mark with native checkbox semantics. `src/components/date-time-fields.tsx` provides a calendar with keyboard navigation, direct date entry, and a validated 24-hour time field. Keep visible labels, focus outlines, and room for touch on every screen.
