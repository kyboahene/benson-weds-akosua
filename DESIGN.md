# Wedding dashboard

The signed-in dashboard is a workspace for the couple and wedding team. Product terms and workflows are documented in [CONTEXT.md](CONTEXT.md).

## Layout

Use a sentence-case heading, a primary action where the page has one, and one flat workspace surface. Group dashboard navigation around guests, wedding plans, and administration. Phones and tablets use a compact menu for those same groups. A persistent sidebar appears at desktop widths. Lists with several columns reflow into labelled rows when their content area is narrow. Phone dialogs open as bottom sheets.

Use navy for navigation and primary actions, warm off-white for the page, and white for work surfaces. Gold marks selection and seating availability. RSVP colours supplement the written status.

- **Guest seating.** Start with the guest list and place confirmed parties that need seats first. Use one editor for RSVP, meal, and access details. Only show tables that fit the party when assigning seats. The Tables view shows capacity and opens each table’s guest list.
- **Cake brief.** Show the saved copy first, with direct Edit, Copy, and Print actions. Group the brief into order, design, and delivery details. Attach a reference photo when saving edits.
- **Tasks & schedule.** Give planning tasks and the wedding-day schedule their own views. The schedule has a printable day sheet for the wedding team.

## Controls

Use the in-house components in `src/components/ui.tsx`. Dropdowns open in a top-layer popup and support arrow keys, first-letter navigation, and Escape. The checkbox uses a custom mark with native checkbox semantics. `src/components/date-time-fields.tsx` provides a calendar with keyboard navigation, direct date entry, and a validated 24-hour time field. Keep visible labels, focus outlines, and room for touch on every screen.
