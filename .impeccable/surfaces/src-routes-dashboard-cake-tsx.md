---
version: 1
slug: "src-routes-dashboard-cake-tsx"
primary_target: "src/routes/dashboard/cake.tsx"
related_targets: ["src/routes/dashboard/guest-logistics.tsx","src/routes/dashboard/planning.tsx"]
---

Mode: Operate. Audience: couple + wedding team shay on desktop/mobile, often hurried.
Job: seating, cake spec, day-of running order without training.
Success: first-time user finds the one action per section, plain words, no hunt.

## Direction contract

THESIS: One job per section, plain words, the next action obvious. Refuses the decorated dashboard: serif display titles, eyebrow kickers, gold-tinted everything, stat-tile strips, custom dropdown machinery.
OWN-WORLD: Restrained navy ink #17263F + single gold accent #B08A1E on neutral #F5F6F8/white. System sans UI type. 12px panels, 10px controls, hairline borders, no shadows except modal. Custom in-house components only: native select/date/time styled, segmented pills for small choices.
STORY: User arrives, reads heading + one sentence, does the single primary action, sees result inline. Steps appear only where sequence is real (seating).
FIRST VIEWPORT: Slim navy sidebar, white content column headed by plain sans title, one primary button top-right, first task section immediately visible. No hero, no stat tiles on task pages.
FORM: Replacement world for dashboard only; public guest pages keep wedding theme. Position: pinned by user brief (simplified, custom components, easy to understand). seed: none (pinned) "simplified view, all components custom made, pages easy to understand, don't overcomplicate"
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
