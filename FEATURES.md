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

## Active details

### #18 Handle position on cabinet doors

- **What:** choose where the handle sits on a cabinet door: top, middle or bottom.
- **Decided (owner, 2026-12-05):** a project-wide default per cabinet kind (base, wall, tower) plus a per-cabinet override in the Inspector. Doors only: drawers keep their handle centred near the top of each front.
- **Done when:** the Inspector of a base, wall or tower cabinet offers Default / Top / Middle / Bottom and "make it the default for all"; the elevation, 3D and PDF draw the handle there; old projects look as before (base top, wall bottom, tower middle).

### #19 Lift-up flap door in the tall tower

- **What:** a door zone of a tall tower can be a lift-up flap (דלת קלפה), hinged at the top, instead of hinged doors.
- **Decided (owner, 2026-12-05):** lift-up (hinged at the top); available on any door zone of a tower. The ready-made Oven + microwave and Oven + coffee machine towers start with a flap on top.
- **Done when:** a door zone can be switched between Doors and Flap; the flap is drawn with its opening marks pointing to the top hinge and a horizontal handle at the bottom, in the elevation, 3D and PDF; the hinge rules ignore flaps.

### Handoff: #18 and #19 (branch `feat/18-19-handles-and-flap`)

- **Data:** `KitchenItem.handlePosition` (`top` / `middle` / `bottom`, missing = project default), `ProjectData.handleDefaults` (`base` / `upper` / `tall`, missing = base top, wall bottom, tower middle), `TallZoneConfig.flap`. Backend schema and generated types updated; old projects look the same.
- **Handles (#18):** `lib/handles.ts` (`handleAt`, `setHandleDefault`). Inspector: a **Handle** field (Default (…) / Top / Middle / Bottom) under the doors of base and wall cabinets and in a tower's zones section; a cabinet with its own choice offers **"Use … for all …"**, which sets the project default for that kind and clears the others' own choices (one undo step). Drawn in the elevation, PDF/PNG and 3D. Drawers unchanged.
- **Flap (#19):** a door zone's **Front** is 1 Door / 2 Doors / Flap. A flap is drawn with its opening marks meeting at the top hinge and a horizontal handle along the bottom (elevation and 3D); the Oven + microwave and Oven + coffee machine towers start with one. Hinge rules ignore flap zones; a flap's open reach counts as its height (max 40 cm). The hinge-side and handle fields hide when a tower has no hinged door.
- **How to check:** add a tall tower → **Oven + microwave**; select a base cabinet → Handle **Bottom** → **Use bottom for all base cabinets**; look at the elevation, 3D and Print / PDF.
- **Checked:** all checks (227 frontend tests incl. 6 new in `lib/handles.test.ts`, backend tests, lint, format, build). In the isolated app (empty DB, Chrome via Playwright): the preset tower's flap in the elevation and 3D, the Handle field, "Use bottom for all base cabinets" moving both base cabinets' handles, and the zone card's Front chips.
- **Known limits:** the handle is always vertical on hinged doors (no horizontal handles or handle-less fronts); a flap is one front across the tower's width; the 3D panel (#10) doesn't offer the handle choice.

## Known limits from finished features

Still-open limits carried over from pruned feature details (not yet tracked in `ISSUES.md`):

- **#4:** fillers for upper cabinets.
- **#5:** R7 (sink to cooktop) doesn't check pairs across a corner. R13 checks the island overhang, not open spans under a countertop elsewhere.
- **#6:** presets start from fixed proportions (L cut-out ⅜ width × ½ depth); rectangles show a thin diagonal seam at mitred corners; a rectangle with a niche shows the "U-shape" chip; no "remove niche" (use Undo or a preset).
- **#8:** owner review of Hebrew terms (`lib/i18n.he.ts`) still pending; a few interface margins aren't mirrored in RTL.
- **#10:** corner drag that would make a wall `< 1 cm` is refused as a whole; corner handles are always shown; partitions are fixed at 10 cm thick and ceiling height, 90° from room walls only, windows/doors don't cut their 3D body, and host cabinet bands aren't drawn around the joint in the plan.
- **#15:** cabinets of different depths on one island side line up at the back; aisles measure from the countertop edge (not chairs) and always show for every island.
- **#17:** no integrated-fridge zone; tower shelves aren't drawn in 3D; dragging zone grips and clicking zones weren't hand-checked in the running app.
- **Room resize (#14):** growing the room leaves units in place; confirmation uses the browser's dialog.

## Change log

- 2026-10-27 – 2026-11-22: Features #1–#17 added, built, reviewed and merged. The full log is in git history (this file before 2026-12-05).
- 2026-12-05: Trimmed to active only (owner): removed the details and handoffs of every finished feature (#1–#17) and the outdated build order. Kept the full #1–#17 table and added an empty Active details section.
- 2026-12-05: Moved the 5 carried-over decisions (#2, #3/#12, #4, #5, #17) into `PROJECT.md` §8 (decisions 18–22), updated `PROJECT.md` §3/§4.2 for `heightCm` tower zones, and aligned `GEMINI.md` / `CLAUDE.md` / `FEATURES.md` on Gemini/coordinator active-only ownership.
- 2026-12-05: Added #18 (handle position) and #19 (flap door in the tower) with the owner's decisions; in progress on `feat/18-19-handles-and-flap`.
- 2026-12-05: #18 and #19 built on `feat/18-19-handles-and-flap`; in review.
- 2026-12-05: #18 and #19 Done (merged to `main`).
