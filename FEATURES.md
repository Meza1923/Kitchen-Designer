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

## Active details

### #20 Symmetry panel

- **What:** a list of everything that doesn't line up, each with a button that repairs it.
- **Decided (owner, 2026-12-05):** checks for uneven widths in a row, uneven heights / tops, and things not centred (not: upper vs base edges). It is a **Symmetry** tab next to the problems list, with Fix buttons and "Fix all". Differences from 0.5 up to 5 cm count; bigger ones are intentional. List only: nothing is marked on the drawings.
- **Done when:** the tab lists the findings with a repair each; a repair never makes elements overlap or leave the wall (it says why instead); "Fix all" repairs what it can.

### Handoff: #20 (branch `feat/20-symmetry`)

- **Checks (`lib/symmetry.ts`):** *widths*: touching units of one kind (base, wall, tall) whose widths differ by 0.5–5 cm → equal widths, same total length. *Tops*: wall cabinets and towers whose tops differ by 0.5–5 cm → the most common top (wall cabinets move, towers change height and their zones refit). *Bottoms*: wall cabinets → the most common bottom, keeping the top. *Centre*: a hood over its cooktop, a sink or cooktop on the cabinet below, a wall cabinet over a base cabinet of the same width → centred.
- **Repairs** are refused with a reason when they'd make elements overlap or leave the wall. A single repair selects what it changed and says "Done: …" (#22); "Fix all" re-checks after each one (`applyAllFixes` now takes the check to run).
- **UI:** the overview panel (nothing selected) has two tabs, **Problems** and **Symmetry**, each with a count.
- **How to check:** three base cabinets 59 / 61 / 60 side by side; a wall cabinet 2 cm higher than its neighbours; a sink 3 cm off its cabinet → Symmetry tab → each Fix, or Fix all.
- **Checked:** all checks (233 frontend tests, 6 new in `lib/symmetry.test.ts`). In the isolated app (test project via the API: base cabinets 59 / 61 / 60, a wall cabinet 2 cm high, a sink 2.5 cm off centre): the Symmetry tab listed them, **Fix all** repaired all three and the sink's CUTOUT OVER JOINT problem went away with it. A cabinet that is only hung too high is listed once (tops), not also for its bottom.
- **Known limits:** sinks aren't centred under windows; edges of wall cabinets vs the base cabinets below aren't compared (not chosen); findings can't be silenced.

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
