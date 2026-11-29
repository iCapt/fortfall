# FORTFALL — Iteration Record v1 → v2 (R2 resubmit)

**v1:** submission 01a225df, commit f83fe56e, counts from R1.
**v2:** Package A (Master Brief `hidden_files/fortfall-package-a-master-brief.md`, audit `hidden_files/fortfall-audit.md`).
**Builder:** FORTFALL Package A builder session, 29 Nov 2026 ~17:30 WITA. GO from Fernando.
**Verification status:** NOT VERIFIED BY THE BUILDER — the builder cannot run the game (no exec inside entry dirs). Every item below lists what the parent must check. Do not resubmit until the parent's §8 checklist passes.

## What changed and why

### A1 — Depth shot re-staged as a REAL rover drive (was: static blueprint)
- `game/src/shots.js` — `scriptRover()`: longer chassis. Wheelbase 3 cells (96 px) → 4 cells (128 px), wheels at cols 2 and 6, 6 beams total. Cost 12 = exactly the rover budget. The longer wheelbase straddles the 140 px gap: when the front wheel leaves the ground the rear wheel is still on the near edge and the front wheel is only ~12 px from the far edge.
- `game/src/shots.js` — `stageShot('depth')`: builds the machine, sets screen='testing', holds DRIVE (same code path as a player: `applyDrive` + `stepPhysics` each step), and breaks when the crate is mid-gap (crate x 620-740 → PROGRESS 42-55%) with the crate still seated in the bucket (within 45 px on both axes, above the pit floor). GOAL flag at 1150 stays in frame.
- Failure handling: a single bounced step never fails the drive (the rover drops 17 px at the start and the chassis rocks). The drive fails only on a hard signal (crate below ground / crate >80 px from the bucket / drove past x=760) or on 15+ consecutive unseated steps past x=500. On failure the staging falls back to the v1 static blueprint and sets `window.__shotDriveFailed = true` — the parent checks this flag; if it is set in ANY of the 3 runs, A1 is CUT per the brief and the static shot ships (never submit a static shot as if it were a drive).
- Why: the v1 depth shot was the biggest judge-visible gap — a static blueprint, PROGRESS 0%, empty bucket, rover nowhere near the gap. A real drive proves the sandbox has a second working machine and a second kind of challenge.
- How it was checked: NOT RUN. Parent must run `?shot=depth` 3× and confirm: `__shotDriveFailed` is false every time; the frame shows the rover straddling the gap with the crate in the bucket; PROGRESS 35-55%; DRIVE/STOP + RESET in the toolbar; HUD status "DRIVING · N TO GOAL".

### A2 — Result screen: breakdown + grade + per-level titles + RETRY ≠ IMPROVE
- `game/src/levels.js` — new `buildResult(level, partsUsed, frac, won, testSteps)`: ONE shared function that builds the result object. Called by `main.js` finishTest() (real play) and by `shots.js` outcome staging — the screenshot can never drift from real play by construction.
- Result fields now: `title` (per level: "FORT DOWN!" siege / "CARGO DELIVERED!" rover / "POD RESCUED!" bridge — v1 hardcoded "FORT DOWN!" for every win), `stars`, `grade` (S = 3 stars AND parts at/under the 3-star bar; A = 3 stars; B = 2; C = 1; D = loss), `line` (v1 one-liner, kept), `rows` (3 breakdown rows: metric % + what it means / parts used of budget + time in seconds / grade + grade note), `unmet` (unchanged).
- `game/src/render.js` — `drawResult()`: panel 660x320 (was 660x300), overlay dimming 0.72 → 0.55 so the wreckage stays readable, title from `result.title`, stars, the 3 breakdown rows at 20 px, unmet line, buttons with sub-labels ("same build, test again" / "edit the machine").
- `game/src/main.js` — `finishTest()` now calls `buildResult()`; `onPointerDown` result branch: RETRY calls `startTest()` (+ fire for siege) so it re-tests the same build immediately; IMPROVE returns to build mode with the same parts. Button geometry moved to by = 372 (was 366); the same numbers are in `render.js` drawResult — both files carry a "keep in sync" comment.
- Why: the v1 outcome shot carried one line instead of a story (Turkey lesson 7), the title was wrong for rover wins, and RETRY/IMPROVE were the same action with two labels.
- How it was checked: NOT RUN. Parent must: re-take `?shot=outcome`, view at 768x480, confirm the breakdown rows + grade are legible and the title is "FORT DOWN!"; play-test by hand — finish a test, click RETRY (machine must re-test immediately, screen goes to 'testing'), finish again, click IMPROVE (must return to build mode); and confirm the outcome shot matches a real play-through's result panel.

### A3 — Cover: stone in flight (was: stone landed, invisible)
- `game/src/shots.js` — `stageShot('cover')`: probe + replay. The probe steps the sim (up to 600 steps) and records the FIRST step with frac 0.40-0.62 AND the stone genuinely in flight (moving >1.5 px/step, centre above y=470, x 300-800); if none exists, the step with the highest frac (≤0.62) while in flight; if none of those, the highest frac while in flight at all. Then it resets the world and replays deterministically to that step. The v1 "stone already landed + frac ≥ 0.40" fallback is REMOVED.
- HONEST LIMIT, READ THIS: the literal spec (frac 0.40-0.62 + stone in flight) is very likely UNACHIEVABLE in this physics. Proof: v1's loop checked every step and never found both at once — the stone is on the ground whenever frac reaches 0.40 (one stone: the fort only starts collapsing after the stone hits, and the stone is down by then). The probe therefore most likely returns the best compromise: the stone in flight with the highest frac the physics allows (probably ~0.25-0.35, stone near the fort). The parent reads `window.__shotCoverIdeal` (true = literal spec achieved) and `window.__shotCoverFrac` (the fort % in the staged frame) and DECIDES: if `__shotCoverIdeal` is false, the choice is between the new cover (stone in flight, lower frac) and the v1 cover (fort 47%, stone landed). Do not assume the new cover is better — view both at 768x480 and pick the stronger one. If the new cover is not clearly better, keep the v1 cover.
- Why: criterion 1(b) "projectile in flight" was invisible in v1.
- How it was checked: NOT RUN. Parent must re-take `?shot=cover`, read the two flags, and view the frame at 768x480: is the stone identifiable mid-air between catapult and fort?

### A4 — Stale toolbar fix
- `game/src/main.js`: `refreshActions` is now exposed as `game.refreshActions`.
- `game/src/shots.js`: new `syncToolbar(g)` helper, called at the end of every staging branch (cover, build, depth incl. fallback, outcome). Cover now shows RESET (testing) instead of FIRE/CLEAR; outcome shows no toolbar actions (result) instead of dead FIRE/CLEAR; depth shows DRIVE/STOP + RESET.
- Why: staged shots showed the previous screen's toolbar (visible in both submitted cover and outcome shots).
- How it was checked: NOT RUN. Parent must re-take cover + outcome and confirm the toolbar matches the screen state.

### A5 — HUD machine status + sub-progress
- `game/src/render.js` — new `machineStatus(game)`: siege "ARMED" / "STONE IN FLIGHT" / "STONE DOWN"; rover "DRIVING · N TO GOAL" or "READY · N TO GOAL" (N = px from crate to goalX); bridge "SPANNING"; build mode "BUILDING"; result "DONE". Drawn under the progress label at 15 px in gold (#ffd27a); the progress label moved up 8 px to make room. HUD_H stays 56.
- Why: legible state (Turkey lesson 2) — the judge could not see what the machine was doing.
- How it was checked: NOT RUN. Parent must view re-taken shots at 768x480 and confirm the status line is readable. NOTE: the rover status ("DRIVING · 490 TO GOAL", ~21 chars at 15 px) ends ~7 px before the PARTS label at x=880 — tight by design; if it collides on the real render, shorten it to "DRIVING · 490" or move the PARTS label.

### Build shot — ghost places a spring (brief §7, was: 4th beam)
- `game/src/shots.js` — `stageShot('build')`: selected part is now 'spring', ghost is a spring from (5,8) to (4,8) (adjacent free nodes — a legal placement), so a second part type is visible in the build itself.
- `game/src/render.js` — `drawBuildOverlay` ghost: spring draws as a zigzag, rope as a sagging line (previously every ghost drew as a plain line, so a spring ghost would have looked like a beam).
- Why: the v1 build shot showed only beams + one weight in the build; the 6-part system appeared only in the toolbar.
- How it was checked: NOT RUN. Parent must re-take `?shot=build` and confirm the zigzag spring ghost + SPRING highlighted in the toolbar.

## What did NOT change (deliberately)
- No stable-system rewrites: Matter.js, fixed 1/120 timestep, speed caps, settle+sleep, offline, `?shot=` pipeline — untouched.
- No weld threshold change (B1), no bridge win logic (B2), no set-piece banners (B3), no records (B4) — Package B, gated on Package A verifying clean.
- No extra levels, chores, impact-force display, title-screen records, engine migration, part limits / rotate / undo — rejected for this window.
- main.ts, README.md, LICENSE, package.json, vendor/, the kit dir, and all repo/git state — untouched.
- No competitor code copied. No new dependencies. No network loads added.

## Files changed (all under game/src/)
- `levels.js` — added `buildResult()` (+ grade logic). No existing function changed.
- `main.js` — import (`buildResult` in, `starsFor` out); `finishTest()` rewritten to use it; RETRY/IMPROVE split; button Y 366 → 372; `game.refreshActions = refreshActions` added.
- `shots.js` — imports (`partsUsed`, `buildResult` in, `starsFor` out); `scriptRover()` longer chassis; cover probe+replay; build spring ghost; depth real-drive staging + static fallback; outcome uses `buildResult()`; `syncToolbar()` helper; all four `partsUsed` reduces replaced with `partsUsed(g.builder)` (identical arithmetic — costs beam 1, wheel 2, spring 2, rope 1, weight 1, bucket 2).
- `render.js` — `drawResult()` restructured (panel, rows, grade, sub-labels, dimming 0.55); `machineStatus()` + HUD status line; ghost spring/rope rendering.
- `ITERATION-R2.md` — this file.

## Risks for the 23:00 cutoff (parent's call)
1. **A1 reliability (highest risk).** The rover drive has NEVER been verified at runtime — not in v1, not in this build (the builder cannot run the game). The longer wheelbase and the failure fallback reduce the risk but do not remove it. If `__shotDriveFailed` is set in any of the 3 runs, cut A1.
2. **A3 literal spec likely unachievable** (see above). The resubmit decision needs a human eye on both covers.
3. **Result-object sync** is solved by construction (one function), but the parent should still confirm the outcome shot matches a real play-through's panel.
4. **HUD status collision risk** on the rover status line (see A5 note).
5. **Time.** If verification is not done with ≥30 min buffer before 23:00, HOLD — never sacrifice verification for the cutoff (Master Brief §9).
