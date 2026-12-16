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
| 24 | Colours: paint the countertop, cabinet fronts (each door / drawer) and floor in a separate colour space | Large | Done |

## Active details

### #24 Colours

- **What (owner, 2026-12-16):** design the kitchen's colours in a space of its own, next to the existing structure design. Paintable: the **countertop**, **cabinets and drawers** (one colour for all fronts by default, but every part can be changed on its own), and the **floor**.
- **Decided (owner, 2026-12-16, answers to Q8–Q11 in chat):** colours show in **3D only** (plan, elevation and PDF stay technical drawings); **one colour for all the cabinets** (owner, later on 2026-12-16: no separate base / wall / tower colours), overridable **per cabinet** and **per single door / drawer**; **flat colours** (a kitchen palette plus a free colour picker, matte or gloss), textures later; a **Structure / Colours switch** in the header, Colours mode showing a large 3D view where a click picks the part to paint, with a colour panel on the right.
- **Done when:** in Colours mode the countertop, the floor, all the cabinets together, any cabinet and any single door / drawer can be painted from the panel or by clicking them in 3D; colours are saved with the project, undoable, and shown in the normal 3D view; Structure mode is unchanged.

### Handoff: #24 (branch `feat/24-colours`)

- **Data:** `Paint` (`hex`, `finish` matte / gloss), `ProjectData.colours` (countertop, floor, cabinets), `KitchenItem.frontColour` (whole cabinet) and `partColours` (single fronts by their `frontPanels` index); backend schema (hex validated) and generated types updated. Missing values mean the old look, so existing projects are unchanged.
- **Rules (`lib/colours.ts`):** a front takes its own colour → the cabinet's → the colour of all cabinets (`isPaintable` says which elements take it) → white. `frontParts` lists a cabinet's paintable fronts (tower appliance fronts are skipped). `frontPanels` moved to `lib/fronts.ts` so the panel can use it without loading three.js.
- **3D (`lib/scene3d.ts`):** fronts, cabinet sides, open-cabinet boards, fillers, end panels, wall shelves, the countertop (walls and islands, waterfalls) and the floor use the colours; gloss is smoother and reflects the room. Every front mesh carries its index, countertops and the floor an `area`, for picking; the picked front gets an amber outline.
- **Colours mode (`App.tsx`, `components/ColoursPanel.tsx`):** header **Structure / Colours** switch. Colours mode hides the catalog, wall bar and view switcher and shows the 3D view with the colour panel: the picked cabinet (Whole cabinet, or one door / drawer via the chips or by clicking it in 3D; reset to the cabinet / kind colour; "clear" for fronts with their own colour) and **Kitchen colours** (countertop, floor, all cabinets), each with 16 swatches, a free colour picker and Matte / Gloss. Painting the whole cabinet repaints all its fronts. All edits are undoable. Hebrew added.
- **How to check:** add a tower, two base cabinets (one with drawers) and a wall cabinet → **Colours** → All cabinets: Sage green; Countertop: Black + Gloss; Floor: Oak → click the middle drawer in 3D and pick Terracotta → Undo / Redo → **Structure**: the plan and elevation stay black-and-white; the 3D view shows the colours.
- **Checked:** all checks (262 frontend tests, 5 new in `lib/colours.test.ts`, including one that builds the 3D model and checks the painted materials and picking tags; 12 backend tests). In the isolated app: the steps above (screenshots), undo / redo of a drawer colour, and the colours saved and read back from the backend.
- **Known limits:** flat colours only (no wood / marble textures yet); plinths, handles, walls, appliances (including a visible dishwasher) and corner blockers aren't paintable (review R29); colours don't appear in the plan, elevation or PDF (decision 28); there is no "reset all cabinet colours" button.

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
- **#23:** walls only (not partitions or islands); the elevation (a front view) doesn't show the offset; the gap label is small at narrow gaps and hidden when it can't fit.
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
- 2026-12-16: Added #24 (colours, owner request); questions Q8–Q11 awaiting the owner.
- 2026-12-16: Owner answered Q8–Q11 in chat (all developer recommendations); building on `feat/24-colours`.
- 2026-12-16: #24 built on `feat/24-colours`; in review.
- 2026-12-16: #24 changed (owner): one colour for all cabinets instead of separate base / wall / tower colours; per cabinet and per door / drawer stay.
- 2026-12-16: #24 Done (owner approved; merged to `main`).
- 2026-12-16: Pruned finished details and handoff for merged #21 (known limits carried over).
- 2026-12-16: Pruned finished details and handoff for merged #22 (known limits carried over).
- 2026-12-16: Pruned finished details and handoffs for merged #23 and #23 follow-up (known limits carried over).
