# Planned Features

Every feature, past and future. Status values: `Planned` · `In progress` · `In review` · `Done` · `Dropped`.

**How it's kept:** Gemini (the reviewer / Antigravity coordinator) owns managing this file as **active-only**. New feature requests are added as the next row with a section under Active details (What, Done when, Decided) and a dated change-log line. During dev, Claude writes the handoff note and moves the status to `In review` (branch, what changed, how to check it); Gemini reviews it and logs findings in `ISSUES.md`. Once findings are resolved, the owner accepts it, and the branch is merged into `main`, the status becomes `Done` and Gemini / coordinator prunes the finished details and handoff (its row stays in the table because code comments refer to features by number; git history is the archive). Binding decisions belong in `PROJECT.md` §8; open design questions go to `ISSUES.md` → Open questions.

| # | Feature | Size | Status |
|---|---|---|---|
| 1 | Cabinets without a countertop | Small | Done (to test in the app) |
| 2 | Fridge types: side-by-side, French door, top/bottom | Small–Medium | Done (to test in the app) |
| 3 | More realistic water bar and coffee machine | Small | Done (to test in the app) |
| 4 | Corner fillers | Medium | Done: filler element plus one-click fillers where rules need them |
| 5 | Design rules: problems framed in the plan and elevation (19 rules) | Large | Done |
| 6 | Room shapes beyond a rectangle (any outline, 90° corners) | Large | Done |
| 7 | Shelves: open wall shelf, shelves inside cabinets, open cabinets | Small–Medium | Done (to test in the app) |
| 8 | Hebrew and English interface | Large | Done (Hebrew terms to be reviewed by the owner) |
| 9 | Islands: two-sided, seating overhang, front marker | Medium–Large | Done (reworked by #15) |
| 10 | Connect walls: corner dragging and partition walls (T-joints) | Medium–Large | Done |
| 11 | Dishwasher: integrated or visible | Small | Done |
| 12 | Realistic appliances (like the fridge) | Medium | Done |
| 13 | Catalog groups that open on click | Small | Done |
| 14 | Island designer: a full-screen editor with four views | Large | Replaced by #15 |
| 15 | Islands edited in the plan, countertop first, with aisle distances | Large | Done |
| 16 | Warning review: aisle 100 cm, fridge gaps, dishwasher by a corner, silence button | Medium | Done |
| 17 | Tall tower cabinet: real appliance sizes, zones in cm, ready-made towers, editing in the drawing | Medium–Large | Done |
| 18 | Handle position on cabinet doors: top, middle or bottom | Small–Medium | Done |
| 19 | Lift-up flap door in the tall tower | Small–Medium | Done |
| 20 | Symmetry panel: what doesn't line up, with a repair button for each | Medium | Done |
| 21 | Vegetable storage: lattice (ventilated) drawers and cupboard doors | Small–Medium | Done |
| 22 | Hinge side (left / right) for one-door base and wall cabinets | Small | Done |

## Active details

### #22 Hinge side of one-door cabinets

- **What:** choose whether a one-door base or wall cabinet opens from the left or the right (owner, 2026-12-16).
- **Done when:** the Inspector offers Left / Right for one-door base and wall cabinets; the elevation, PDF/PNG and 3D show the door hinged on that side; the schedule names it.

### Handoff: #22 (branch `feat/22-cabinet-hinge-side`)

- **Data:** reuses `KitchenItem.doorHinge` (already used by doors, towers and top/bottom fridges; already in the backend schema and generated types). Missing means left, so existing projects look the same as before.
- **Inspector (Cabinet Fronts):** **Door hinge side: Left / Right**, shown for base and wall cabinets with Doors and 1 Door. Two-door cabinets keep one door hinged on each side.
- **Drawing:** elevation and PDF/PNG: the dashed opening mark points to the hinge side and the handle moves to the other side (also for lattice vegetable doors, #21). 3D: the handle follows. Schedule: "1 door, hinge right" (Hebrew added).
- **How to check:** add a base cabinet → Inspector → Door hinge side → Right; look at the elevation, 3D and Print / PDF. Repeat with a wall cabinet.
- **Checked:** all checks (245 frontend tests, 4 new in `lib/hingeSide.test.tsx`; 12 backend tests). In the isolated app: Left / Right on a base cabinet, elevation and 3D (screenshots).
- **Known limits:** the plan doesn't draw cabinet door swings, and the corner hinge rule R2 still checks only towers and fridges (unchanged behaviour). The 3D side panel doesn't offer the hinge choice.

## Known limits from finished features

Still-open limits carried over from pruned feature details (not yet tracked in `ISSUES.md`):

- **#4:** fillers for upper cabinets.
- **#5:** R7 (sink to cooktop) doesn't check pairs across a corner. R13 checks the island overhang, not open spans under a countertop elsewhere.
- **#6:** presets start from fixed proportions (L cut-out ⅜ width × ½ depth); rectangles show a thin diagonal seam at mitred corners; a rectangle with a niche shows the "U-shape" chip; no "remove niche" (use Undo or a preset).
- **#8:** owner review of Hebrew terms (`lib/i18n.he.ts`) still pending; a few interface margins aren't mirrored in RTL.
- **#10:** corner drag that would make a wall `< 1 cm` is refused as a whole; corner handles are always shown; partitions are fixed at 10 cm thick and ceiling height, 90° from room walls only, windows/doors don't cut their 3D body, and host cabinet bands aren't drawn around the joint in the plan.
- **#15:** cabinets of different depths on one island side line up at the back; aisles measure from the countertop edge (not chairs) and always show for every island.
- **#17:** no integrated-fridge zone; tower shelves aren't drawn in 3D; dragging zone grips and clicking zones weren't hand-checked in the running app.
- **#18–#19:** hinged-door handles are always vertical (no horizontal handles or handle-less fronts); a flap is one front across the tower's width; the 3D panel doesn't offer the handle choice.
- **#20:** sinks aren't centred under windows; wall vs base cabinet edges aren't compared; symmetry findings can't be silenced.
- **#21:** base cabinets only (not tower zones or wall cabinets); no catalog shortcut ("Vegetable drawer" element).
- **Room resize (#14):** growing the room leaves units in place; confirmation uses the browser's dialog.

## Change log

- 2026-10-27 – 2026-11-22: Features #1–#17 added, built, reviewed and merged. The full log is in git history (this file before 2026-12-05).
- 2026-12-05: Trimmed to active only (owner): removed the details and handoffs of every finished feature (#1–#17) and the outdated build order. Kept the full #1–#17 table and added an empty Active details section.
- 2026-12-05: Moved the 5 carried-over decisions (#2, #3/#12, #4, #5, #17) into `PROJECT.md` §8 (decisions 18–22), updated `PROJECT.md` §3/§4.2 for `heightCm` tower zones, and aligned `GEMINI.md` / `CLAUDE.md` / `FEATURES.md` on Gemini/coordinator active-only ownership.
- 2026-12-05: Added #18 (handle position) and #19 (flap door in the tower) with the owner's decisions; in progress on `feat/18-19-handles-and-flap`.
- 2026-12-05: #18 and #19 built on `feat/18-19-handles-and-flap`; in review.
- 2026-12-05: #18 and #19 Done (merged to `main`).
- 2026-12-05: Added #20 (symmetry panel) with the owner's decisions; built on `feat/20-symmetry`, in review.
- 2026-12-05: Pruned finished details and handoff for merged #18–#19 (known limits carried over).
- 2026-12-05: #20 Done (merged to `main`).
- 2026-12-05: Added #21 (vegetable storage) with the owner's decisions; built on `feat/21-vegetable-storage`, in review.
- 2026-12-05: Pruned finished details and handoff for merged #20 (known limits carried over).
- 2026-12-05: #21 redrawn after the owner's check ("doesn't look like reality"): open wire baskets instead of vent slots.
- 2026-12-05: #21 redrawn from the owner's reference photo: lattice fronts (frame, handle on the top rail, diamond trellis panel) instead of open baskets.
- 2026-12-05: #21 Done (merged to `main`).
- 2026-12-16: Added #22 (hinge side for one-door cabinets, owner request); built on `feat/22-cabinet-hinge-side`, in review.
- 2026-12-16: #22 Done (owner check passed; merged to `main`).
- 2026-12-16: Pruned finished details and handoff for merged #21 (known limits carried over).
