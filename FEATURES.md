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
| 23 | Distance from the wall: cabinets stand off the wall so the fridge lines up | Medium | Done |

## Active details

### #23 Distance from the wall

- **What:** pull a wall's cabinets away from the wall (typically 10 cm) with a deeper countertop, so a deep fridge standing against the wall lines up with the cabinet fronts and looks built in (owner, 2026-12-16).
- **Decided (owner, 2026-12-16):** one setting per wall; the fridge stays against the wall; tall towers move forward with the base cabinets. Wall cabinets, hood and sockets stay on the wall.
- **Done when:** the wall bar has the setting; plan, 3D and PDF show the cabinets off the wall with the countertop reaching back to it; rules measure from the new fronts; the fridge shows how its front compares with the cabinet fronts.

### Handoff: #23 follow-up (branch `feat/23-wall-offset-pdf`)

- **What changed:** every wall with a From wall distance is named in the exports as "cabinets 10 cm from the wall" (Hebrew added): Print/PDF floor plan header (`planMeta`) and that wall's elevation header (`elevationMeta`); the elevation PNG header; and the plan PNG's run summary (`runSummaryRows`). Review finding R28: the PDF has had no summary table since #27, so the first version only reached the PNG.
- **How to check:** set From wall on a wall → Print / PDF → the line under "Floor Plan" and under that wall's title.
- **Checked:** all checks (257 frontend tests, 3 new in `lib/wallOffset.test.ts`, one runs `printPdf` with a stubbed window and checks the written HTML; 12 backend tests). Not opened in the browser's print dialog.

### Handoff: #23 (branch `feat/23-wall-offset`)

- **Data:** `WallRun.wallOffsetCm` (walls only, 0–50, missing = 0); backend schema and generated types updated.
- **Geometry:** `wallOffset`, `standsOff`, `backOffset`, `cabinetFront`, `fridgeFrontDiff` in `lib/geometry.ts`; `shiftFrame`, `itemFrame`, `runItemRect` in `lib/plan.ts`. Floor units (except the fridge) and counter appliances are drawn in a frame moved out by the offset, so the plan, 3D and plan clash checks follow without changes to each shape. The countertop depth is offset + deepest unit + 2 cm, from the wall.
- **Rules:** corner depth (R1, R2, R3, R14 etc.), corner side views in the elevation, R3, R4 aisles, R5 door sweep, R17 triangle, R18 and the island aisle distances measure from the moved fronts.
- **UI:** wall bar → **From wall** (cm, applies on Enter / leaving the field, tooltip explains it). Inspector → Fridge → **Front**: "Flush with / Sticks out X cm past / Sits back X cm from the cabinet fronts", and, when it sticks out, a one-click **Line up: cabinets X cm from the wall** button that sets the wall's From wall (one undo step). Plan (and PDF): a "10 cm gap behind the cabinets" label in the gap behind the run's cabinets. Hebrew added.
- **How to check:** a fridge and two base cabinets on Wall A → the fridge says "Sticks out 5 cm" → click **Line up** → From wall becomes 5, the fridge says "Flush" and the plan labels the 5 cm gap → set From wall to 10 → plan: cabinets 10 cm off the wall, countertop to the wall, wall cabinet and fridge still on it; fridge says "Sits back 5 cm"; look at 3D and Print / PDF.
- **Checked:** all checks (253 frontend tests, 8 new in `lib/wallOffset.test.ts` and `lib/wallOffsetUi.test.tsx`; 12 backend tests). In the isolated app: plan and 3D with From wall 10, the fridge note, Line up (5 cm, then flush) and the plan gap label, and the value saved and read back from the backend.
- **Known limits:** walls only (not partitions or islands); the elevation (a front view) doesn't show the offset; the PDF run summary doesn't list it; the gap label is small at narrow gaps and hidden when it can't fit.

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
- **#22:** the plan doesn't draw cabinet door swings; R2 still checks only towers and fridges; the 3D side panel doesn't offer the hinge choice.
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
- 2026-12-16: Added #23 (distance from the wall) with the owner's decisions; built on `feat/23-wall-offset`, in review.
- 2026-12-16: #23 extended (owner request): one-click Line up on the fridge and a gap label in the plan.
- 2026-12-16: #23 Done (owner approved; merged to `main`).
- 2026-12-16: #23 follow-up on `feat/23-wall-offset-pdf`: the PDF names each wall's distance from the wall (review finding R28); in review.
- 2026-12-16: #23 follow-up Done (owner approved; merged to `main`).
- 2026-12-16: Pruned finished details and handoff for merged #21 (known limits carried over).
- 2026-12-16: Pruned finished details and handoff for merged #22 (known limits carried over).
