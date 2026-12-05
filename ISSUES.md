# Issues and Questions

Three sections, each with its own owner:

- **Open questions:** the developer (Claude) asks, the reviewer (Gemini) adds a second opinion, the product owner decides, and the reviewer writes down the decision. Status: `Awaiting owner` → `Decided` → `Applied` (applied by the developer).
- **Review findings:** the reviewer logs them, and the developer fixes or answers them. Status: `Open` · `Fixed` · `Won't fix` (with a reason) · `Owner to decide`.
- **Known issues:** bugs and tech debt, logged by either agent. Status: `Open` · `In progress` · `In review` (fixed on a branch, waiting for review) · `Done` · `Deferred`.

**Active only:** a question is removed once `Applied`, a finding once `Fixed`, a known issue once `Done` and merged, and a handoff once its branch is merged. Active items keep their numbers; new ones continue the numbering (next: Q8, R24, known issue #28). The full history is in git (this file before 2026-12-05).

## Open questions

| Q# | Question | Options | Developer recommends | Reviewer view | Owner decision (date) | Status |
|---|---|---|---|---|---|---|

No open questions.

## Review findings

| R# | Feature / branch | Severity | File:line | Finding and failure scenario | Developer response | Status |
|---|---|---|---|---|---|---|
| R24 | #20 Symmetry panel (`feat/20-symmetry`) | Medium | `frontend/src/lib/symmetry.ts:204, 238-242` | `centring` uses `run.items.find(...)` with `overlapping(b, upper)`, so it stops at the **first** matching base cabinet in `run.items` that overlaps `upper` by even a tiny amount instead of picking the nearest (or most-overlapping) one. Input: on `Wall A`, place two touching 60 cm base cabinets (`b1` at `x = 0..60`, `b2` at `x = 60..120`) and a 60 cm wall cabinet `u2` at `x = 58..118` (2 cm left of `b2`). Wrong result: `overlapping(b1, u2)` is `true` (`0 < 118 && 58 < 60`), so `find` returns `b1` (`centre = 30`), computes `30 - 88 = -58 cm` (`> 5 cm`), and silently misses that `u2` is 2 cm off `b2`. (Same `find` issue on line 204 for a hood over two cooktops.) | Fixed on `feat/20-symmetry`: the hood and the wall cabinet are compared with the **nearest** matching cooktop / base cabinet (`nearest`, `lib/symmetry.ts`). Test: u2 at 58 over b1 0–60 and b2 60–120 is reported against b2 and moved to 60. | Fixed |
| R25 | #20 Symmetry panel (`feat/20-symmetry`) | Medium | `frontend/src/lib/symmetry.ts:32-40, 154-162` | Two missing validity checks in `changeRun` / `heights`: (1) **`sym_tops` silently corrupts tall-tower zones when shrinking below appliance height:** `fitTower({ ...i, height: round1(target - i.y) })` (`tower.ts:104`) returns the shrunk tower with its **old** `tallZones` unchanged whenever `fitZones` returns an error string. Input: a 215 cm tall tower whose fixed appliances + minimum flexible zones need 213 cm (e.g. plinth 10 + oven 60 + microwave 45 + coffee 45 + drawers 43 + door 10 = 213 cm) next to two wall cabinets with tops at `211 cm`. Wrong result: clicking **"Line up the tops at 211 cm"** changes the tower's `height` to `211 cm` while leaving `tallZones` summing to `205 cm` (`> 201 cm` box), silently compressing the fixed appliance openings in Elevation/3D (`zoneHeights` rescales) instead of refusing the repair with `fitZones`'s reason. (2) **`changeRun` only checks horizontal wall bounds (`x < 0` / `right > widthCm`), not vertical bounds (`y < 0` / `top > heightCm`) or minimum cabinet height.** Input: a wall cabinet whose `y = target - height < 0` or `top > run.heightCm` after a height repair. Wrong result: the repair is accepted instead of refused. | Fixed on `feat/20-symmetry`: (1) a tower's height repair refits its zones with `fitZones` and is **refused with its reason** when the appliances don't fit (`towerTo`); the old zones are never kept. (2) `changeRun` now also refuses changes that put an element below the floor or above the ceiling, or make a cabinet lower than 10 cm; it checks only the elements the repair changes. Tests for the tower and the floor case. | Fixed |

## Known issues

Findings from the repository scan on 2026-10-27.

| # | Issue | Priority | Status | Notes |
|---|---|---|---|---|
| 2 | Containers run dev servers (`uvicorn --reload`, `vite dev`); DB credentials `kitchen/kitchen` hardcoded | High (before deploy) | Open | Needs a production compose: built frontend served statically, uvicorn without reload, secrets from env |
| 3 | No authentication: anyone reaching port 8000 can read/delete all projects | High (before deploy) | Open | Approach depends on who uses the app (private vs. public, single vs. multi-user) |
| 4 | No DB migrations (`create_all`, no Alembic) | Medium | Open | Fine until the table itself changes (e.g. adding an owner column for #3); project data is JSONB with client-side upgrades via `migrate.ts` |
| 5 | Postgres port 5432 published to the host | High (before deploy) | Open | On a VM this exposes the database to the internet |
| 10 | No HTTPS / reverse proxy | High (before deploy) | Open | Needed for a web app on a VM (e.g. Caddy with automatic TLS) |
| 11 | No database backups | Medium | Open | All projects live in the `pgdata` volume on one VM |
| 12 | No CI pipeline | Medium | Open | GitHub Actions: tests, typecheck, lint; deploy step later |
| 9 | 7 ESLint `react-refresh` warnings: component files also export helpers, so editing them reloads the full page instead of hot-swapping | Low | Open | Dev experience only; move the helpers into `lib/` when touching those files |

### UI review (2026-10-27)

Found by driving the app in a browser: adding every element type, dragging, the Inspector, the problems list and filler fixes, undo/redo, all views, save/load, wall and island management, room resizing, and exports.

| # | Issue | Priority | Status | Notes |
|---|---|---|---|---|
| 16 | The project-wide problems list is hard to find and mislabelled | Medium | Open | It shows only when nothing is selected, but every newly added element is auto-selected, so it's usually hidden. It sits under the heading "Wall A · Schedule" although it covers the whole project. The red and amber counts have no labels. |
| 19 | Auto-placement puts the sink and cooktop side by side | Medium | Open | Adding a sink, then a cooktop, puts them on neighbouring cabinets, which immediately triggers R7 (sink-to-cooktop) and R17 (triangle). Placement could keep the clearances the rules ask for. |
| 23 | The 3D view's side panel only offers doors/drawers | Low | Open | No Inspector and no problems list in 3D. Clicking a fridge or tall unit does nothing. |

## Change log

- 2026-10-27: File created. #8 moved to In progress after the rename to `CLAUDE.md`.
- 2026-10-27: #1, #7, #8 Done. #6 In progress (tooling in place, reformat pending). Added #9 from the new lint run. Also fixed a type bug in `migrate.ts` (`LegacyWall` required `depth` on legacy items) found while writing tests.
- 2026-10-27: Plan is to deploy on a VM as a web app. #2, #3, #4, #5 moved from Deferred to Open (#2, #3, #5 block deployment). Added #10 HTTPS, #11 backups, #12 CI.
- 2026-10-27: Decision: build features first, then the deployment work (#2–5, #10–12).
- 2026-10-27: #6 Done: existing code reformatted with Prettier and Ruff; all tests, typecheck, lint and build pass.
- 2026-10-27: UI review in a real browser (Playwright with the local Chrome, against an isolated copy of the app with an empty SQLite DB). Added #13–#24.
- 2026-11-06: Split into Open questions (developer asks, reviewer records the owner's decision), Review findings (reviewer → developer) and Known issues. Roles defined in `CLAUDE.md` / `GEMINI.md`; spec moved to `PROJECT.md`.
- 2026-11-06: Logged trial review findings R1–R4 for #7 Shelves (`82a9ec9`).
- 2026-11-06: #13, #14 and #15 fixed on `fix/13-15-placement` and set to `In review` (handoff below the UI review table). Added the `In review` status for known issues.
- 2026-11-06: Answered review findings R1–R4 (#7 shelves): all fixed on `fix/13-15-placement`. Also fixed 5 existing ESLint errors in test files.
- 2026-11-06: Verified R1–R4 fixes (#7 shelves) and reviewed `fix/13-15-placement` (#13–#15); logged findings R5–R7.
- 2026-11-06: Answered review findings R5–R7 (`fix/13-15-placement`): all fixed. Back to the reviewer.
- 2026-11-06: Verified R5–R7 fixes on `fix/13-15-placement`; 0 open findings remain — ready for owner check in the app.
- 2026-11-06: Owner confirmed the review cycle for `fix/13-15-placement`. #13, #14 and #15 Done; branch merged into `main`.
- 2026-11-06: Asked Q1–Q3 for feature #6 (room shapes): how to create shapes, how to represent columns and niches, and wall naming.
- 2026-11-06: Added Reviewer view and recorded Owner decisions for Q1–Q3 (#6 room shapes): Q1 = A + B now (C later), Q2 = C, Q3 = B.
- 2026-11-06: #17 and #18 fixed on `fix/17-18-small-fixes` and set to `In review` (handoff below the UI review table).
- 2026-11-06: Reviewed `fix/17-18-small-fixes` (#17, #18): 0 findings; ready for owner check in the app.
- 2026-11-06: Owner asked to commit `fix/17-18-small-fixes`: #17 and #18 Done, merged into `main`.
- 2026-11-06: Q1–Q3 applied: recorded as PROJECT.md decision 12 and in FEATURES.md #6.
- 2026-11-06: Reviewed `feat/6-room-shapes` (#6 Room shapes Phase 1); logged findings R8–R10.
- 2026-11-06: Answered review findings R8–R10 (`feat/6-room-shapes`): all fixed. Back to the reviewer.
- 2026-11-06: Verified R8–R10 fixes on `feat/6-room-shapes`; 0 open findings remain — Phase 1 ready for owner check in the app.
- 2026-11-06: Reviewed Phase 1b (wall dragging + unified settings bar) on `feat/6-room-shapes`; logged finding R11.
- 2026-11-06: Answered review finding R11 (`feat/6-room-shapes`, phase 1b): fixed. Back to the reviewer.
- 2026-11-06: Verified R11 fix on `feat/6-room-shapes` (Phase 1b); 0 open findings remain — ready for owner check in the app.
- 2026-11-07: Asked Q4 for new feature #10 (connecting walls by their ends).
- 2026-11-07: Added Reviewer view and recorded Owner decision for Q4 (#10 connecting walls): A + C (Corner dragging + Partition walls).
- 2026-11-07: Q4 applied: PROJECT.md decision 13 and FEATURES.md #10.
- 2026-11-07: Reviewed `feat/10-connect-walls` (#10 Phase A: corner dragging): 0 findings; ready for owner check in the app.
- 2026-11-07: Reviewed `feat/10-partition-walls` (#10 Phase B: partition walls); logged findings R12–R14.
- 2026-11-07: R12–R14 (#10 phase B) fixed on `feat/10-partition-walls`; ready for re-review.
- 2026-11-07: Verified R12–R14 fixes on `feat/10-partition-walls`; 0 open findings remain — ready for owner check in the app.
- 2026-11-07: Q5 (#9 islands) asked and answered by the owner in chat; applied to PROJECT.md decision 14 and FEATURES.md #9.
- 2026-11-07: Known issue #21 (island front side) fixed by #9's front marker; In review on `feat/9-islands`.
- 2026-11-07: Reviewed `feat/9-islands` (#9 Islands, #6 Phase 2 niches/columns, #5 Phases C + D, #8 Hebrew/English); logged findings R15–R17.
- 2026-11-07: R15–R17 (`feat/9-islands`) fixed; ready for re-review.
- 2026-11-07: Verified R15–R17 fixes on `feat/9-islands`; 0 open findings remain — ready for owner check in the app.
- 2026-11-07: Q6 (#14 island designer, #11 dishwasher) asked and answered by the owner in chat; applied to PROJECT.md decision 15 and FEATURES.md #11–#14.
- 2026-11-07: Reviewed #11–#14 on `feat/9-islands` (#11 Dishwasher front, #12 Realistic appliances, #13 Collapsible catalog, #14 Island designer); logged findings R18–R20.
- 2026-11-08: R18–R20 (`feat/9-islands`, #14) fixed; ready for re-review.
- 2026-11-08: Verified R18–R20 fixes on `feat/9-islands`; 0 open findings remain — ready for owner check in the app.
- 2026-11-21: Q7 (#15, islands in the plan) answered by the owner in chat; applied to PROJECT.md decision 16 and FEATURES.md #15.
- 2026-11-21: Reviewed #15 on `feat/9-islands` (Islands edited in the plan, countertop first, with aisle distances); logged findings R21–R23.
- 2026-11-21: R21–R23 (`feat/9-islands`, #15) fixed; ready for re-review.
- 2026-11-21: Verified R21–R23 fixes on `feat/9-islands`; 0 open findings remain — ready for owner check in the app.
- 2026-11-21: Known issue #21 Done (merged to `main` with #9 / #15).
- 2026-11-22: Known issue #25 (corner units visible on only one wall) fixed on `fix/corner-visible`; in review.
- 2026-11-22: Known issue #25 Done (merged to `main`).
- 2026-11-22: Known issue #26 (island elevation lines) fixed on `fix/island-elevation`; in review.
- 2026-11-22: Known issue #26 Done (merged to `main`).
- 2026-11-23: Known issue #27 (PDF without tables, no pages for walls without units) fixed on `fix/pdf-export-drawings-only`; in review.
- 2026-11-23: Reviewed `fix/pdf-export-drawings-only` (#27): 0 findings; ready for owner check in the app.
- 2026-11-23: #27 extended: clean PDF (no warnings), island header, overlapping labels on elevations, plan ceiling label.
- 2026-11-23: Reviewed extended `fix/pdf-export-drawings-only` (#27): 0 findings; ready for owner check in the app.
- 2026-11-23: #27: title-only pages in the PDF (drawing pushed to the next page) fixed.
- 2026-11-23: Known issue #27 Done (merged to `main`).
- 2026-11-23: Known issues #20, #22, #24 fixed on `fix/quick-wins-24-20-22`; in review. Checked in the isolated app with a copy of the owner's project: "Add 5 cm filler" selected the new filler on Wall A and showed "Done: Add 5 cm filler."; the Save button and the trash icon on the wall tab.
- 2026-11-23: Reviewed `fix/quick-wins-24-20-22` (#20, #22, #24): 0 findings; ready for owner check in the app.
- 2026-12-05: Trimmed to active only (owner): removed the applied questions Q1–Q7, the fixed findings R1–R23, the done known issues (#1, #6, #7, #8, #13–#15, #17, #18, #21, #25–#27) and the merged handoffs for `fix/13-15-placement` and `fix/17-18-small-fixes`. Active items are unchanged. Their two known limits moved to `FEATURES.md` → Carried over.
- 2026-12-05: Known issues #20, #22, #24 Done (merged to `main`).
- 2026-12-05: Reviewed `feat/18-19-handles-and-flap` (#18 handle position, #19 tower flap door): 0 findings; ready for owner check in the app. Pruned merged known issues #20, #22, #24.
- 2026-12-05: Reviewed `feat/20-symmetry` (#20 Symmetry panel); logged findings R24–R25.
- 2026-12-05: R24 and R25 fixed on `feat/20-symmetry`; ready for review again.
- 2026-12-05: Verified R24–R25 fixes on `feat/20-symmetry`; 0 open findings remain — ready for owner check in the app.
