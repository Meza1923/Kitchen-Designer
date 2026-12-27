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
| 25 | Realistic 3D: no outlines in Colours mode, better light, handle finishes, materials, backsplash, wall colour, door style | Large | In review |
| 26 | 3D view draws only when something changes (idle = no CPU / GPU) | Small | In review |

## Active details

### #26 Draw the 3D view on demand

- **What (owner, 2026-12-16):** the 3D view redrew ~60 times a second even when nothing moved; draw only when something changes, to save CPU, GPU and battery.
- **Done when:** an idle 3D view draws nothing; orbiting, panning, zooming, the camera's glide to a stop, edits, picking, resizing, Reset view and the Structure / Colours switch all still show the right picture at once.

### Handoff: #26 (built on `feat/25-realistic-3d`, which it depends on: #25's `Scene3D.tsx` changes aren't on `main` yet)

- **Change (`components/Scene3D.tsx`):** the endless animation loop is replaced by `invalidate()`, which asks for one frame. Callers: OrbitControls `start` / `change` (mouse, wheel, touch, keys and the damping glide), resize, a new model (data, selection, picked front, look), `setLook` and `resetView`. Per-frame work (the camera-following sun, hiding the wall nearest the camera) now runs in `draw()`. The glide's sub-pixel tail is cut off: once the camera moves < 0.1 cm and turns < ~0.02° since the last drawn frame, drawing stops.
- **Checked (isolated app, frames counted by wrapping `requestAnimationFrame`):** idle in Colours mode 0–2 frames per 3 s (was ~180); a drag draws while it moves and stops ~2–3 s after release, when the glide ends; a wheel zoom draws 4 frames, a colour edit 2; Structure 3D after the switch and a window resize show the correct picture (screenshots). All checks pass (271 frontend tests, 12 backend); no unit test, since the test runner can't render WebGL.
- **Known limits:** anything that changes the picture later must call `invalidate()` (or go through a model rebuild); future animations (doors opening, camera moves) must keep asking for frames while they run.

### #25 Realistic 3D

- **What (owner, 2026-12-16):** make the kitchen look more realistic. The owner chose ideas 1–5 of the developer's list (not 6, the photo render): (1) no black outlines in Colours mode; (2) better light: soft shadows in corners and under wall cabinets, warmer light, LED strips under wall cabinets, pendant lights over islands; (3) handle finishes (chrome, black, brushed steel, brass); (4) materials: wood grain for fronts and floors, marble / quartz / concrete countertops, floor planks or tiles, generated in code; (5) a backsplash, a wall colour, flat or shaker door style, and a visible countertop edge.
- **Done when:** all of the above can be chosen in Colours mode and show in 3D; Structure mode's 3D keeps its outlines; existing projects open looking as before apart from the new defaults recorded in `PROJECT.md`.

### Handoff: #25 (branch `feat/25-realistic-3d`)

- **Data:** `Paint.texture` (wood, marble, quartz, concrete, planks, tiles) and, in `ProjectData.colours`, `walls`, `backsplash`, `handles`, `doorStyle`, `ledStrips`, `pendants`; backend schema and generated types updated. Defaults: steel handles, flat doors, LED strips and pendants on, no backsplash (decision 29, Implementation Assumptions).
- **Materials (`lib/materials3d.ts`, new):** canvas textures drawn in code (wood grain, planks, floor tiles, subway tiles, marble veins, quartz speckle, concrete), tinted by the chosen colour and cached; meshes get UVs in real cm (box mapping), so a pattern keeps its size on any surface.
- **3D (`lib/scene3d.ts`):** `buildKitchen(..., { picked, realistic })`: realistic = no outlines (the selected front keeps its outline) and no grid. Wall colour on the room walls (clickable); backsplash behind each wall-run countertop up to the wall cabinets or hood; countertops as rounded slabs; textured floor; shaker fronts (rails, stiles, recessed panel, all tagged with the front index so they pick and paint as one); handles in the chosen finish; LED strips (emissive strip + RectAreaLight) under wall cabinets; pendant lamps with warm point lights over each island with cabinets.
- **Scene (`components/Scene3D.tsx`):** `realistic` prop (Colours mode): warmer sky and sun, neutral tone mapping, and an EffectComposer with GTAO ambient occlusion and an output pass (multisampled). Structure 3D renders as before.
- **Backsplash height and colour (owner, 2026-12-16):** the Backsplash tab has a **Height** (10 / 30 / 60 cm chips, any other height, or "Up to the wall cabinets") and a **Colour**: "Like the countertop" (default, follows the countertop's colour and material) or "Own colour" (the picker with tiles / marble). New fields `backsplashOwn`, `backsplashHeightCm` (backend schema and generated types updated). Test added (272 frontend tests). Checked in the isolated app: 30 cm in the countertop's marble, then own tiles at 45 cm (screenshots).
- **True colours (owner, 2026-12-16):** the menu colours didn't match the 3D (measured: a white door rendered `#a69a8a`, navy almost black, everything warmer). Now: neutral white light, no tone mapping, and a sun that follows the camera from above and 20° to the side, at levels tuned by reading back the rendered pixels. From the default view fronts are within 2–3 % of their swatch (sage `#9fae8f` → `#9cab8d`, navy `#1f3550` → `#233750`, white → `#fafafa`); at steep side angles they read ~10 % darker, like real light. Applies to the Structure 3D view too (only outlines, grid and ambient occlusion differ). Pendant light halved so the island top keeps its colour.
- **Bottom dock (owner, 2026-12-16):** the Colours menu moved from the right side to the bottom of the page, under the 3D view (the side panel is gone in Colours mode). A row of tabs — the picked cabinet (shown first once one is clicked), Countertop, Floor, Walls, Backsplash, All cabinets, Style, Lighting — each with its own panel; colour squares are 44 px (were ~28 px); Style shows door-style and handle cards. Clicking something in 3D opens its tab.
- **Panel (`components/ColoursPanel.tsx`):** new Walls and Backsplash rows (Add / Remove backsplash), a **Material** chip row (Plain + the looks for that surface, also per cabinet / front: wood), a **Style** section (Door style Flat / Shaker, Handles) and a **Lighting** section (LED strips, pendant lights). Clicking a wall or the backsplash in 3D opens its row; a second click on the same surface reopens a closed row. Hebrew added.
- **How to check:** a north wall with a tower, base cabinets with sink and cooktop, wall cabinets, and an island with two base cabinets → **Colours** → All cabinets: Sage green; Countertop: Off-white + Marble; Floor: Oak + Wood planks; Backsplash: Add; Style: Shaker + Brass → click a wall in 3D and pick Cashmere → switch Flat / Matte black and the two lighting boxes → **Structure → 3D**: outlines and grid are back.
- **Review fixes (R30–R32):** the backsplash stops under windows and hides with its wall in the dollhouse view; LED strips on east / west walls run along the wall; the integrated dishwasher and pull-out trash get shaker fronts. 3 regression tests added (271 frontend tests in total).
- **Checked:** all checks (268 frontend tests, 6 new in `lib/realistic3d.test.ts`: defaults, no outlines/grid in realistic mode but the selection kept, wall colour and backsplash heights, LED/pendant lights and their switches, shaker parts and handle finish, UVs in real cm; 12 backend tests; typecheck, lint (8 old warnings), prettier, ruff). In the isolated app (ports 8765/5199): the steps above with screenshots, the Hebrew panel, and no console errors.
- **Known limits:** textures are drawn in code, so the marble veins are fairly simple; the realistic look costs more GPU (ambient occlusion every frame in Colours mode); the backsplash is on wall runs only (not on islands); the LED light is subtle in daylight; the colours and materials also show in the Structure 3D view (only the outlines and grid differ); plinths and appliances still aren't paintable.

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
- **#24:** plinths, walls/appliances (visible dishwasher) and corner blockers aren't paintable; colours don't appear in plan, elevation or PDF; no "reset all cabinet colours" button.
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
- 2026-12-16: Added #25 (realistic 3D, owner chose ideas 1–5); building on `feat/25-realistic-3d`.
- 2026-12-16: Added #26 (draw the 3D view on demand, owner); built on `feat/25-realistic-3d`, in review.
- 2026-12-16: #25 in review: materials, wall colour, backsplash, shaker doors, handle finishes, LED strips, pendants, soft shadows and no outlines in Colours mode; decision 29 added to `PROJECT.md`.
- 2026-12-16: Pruned finished details and handoff for merged #21 (known limits carried over).
- 2026-12-16: Pruned finished details and handoff for merged #22 (known limits carried over).
- 2026-12-16: Pruned finished details and handoffs for merged #23 and #23 follow-up (known limits carried over).
- 2026-12-16: Pruned finished details and handoff for merged #24 (known limits carried over).
