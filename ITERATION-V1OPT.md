# FORTFALL — V1 Optimization Iteration Record

**Date:** 30 Nov 2026 ~00:35 WITA. **Base:** V1 (commit f83fe56e), copied to a
separate experiment dir. **Scope:** Lever 1 (set-piece banners + records +
chores slice, on the working siege) + Lever 2 (reduce the broken rover/bridge
prominence in the contact sheet). **This is NOT Package C.** The rover
gap-crossing and the bridge win logic are NOT attempted here — both are dead
(Package C P1 failed 4× on physics: gap 140 px > wheelbase 128 px, budget 12
caps the wheelbase, the staging window lies entirely inside the gap).

## What changed

### Lever 1 — Set-piece banners + records + chores slice (siege only)

**1. "FORT BREACHED!" banner (new, `main.js` + `render.js` + `shots.js`).**
- `game.banner` (new field on the game object, reset in `loadLevel`).
- Trigger: siege destruction fraction reaches >= 0.5. Set in `stepTest()` for
  live play, and in the `cover` / `outcome` staging in `shots.js` from the
  staged run's final fraction (the staging moment itself is unchanged — only
  the banner flag is set from the final frac).
- Rendering (`render.js` `drawBanner`): a gold-bordered dark banner across the
  top of the world (y 72–136, below the HUD, high in the sky), drawn LAST so
  it stays fully visible over the result overlay too. It never covers the
  machine or the fort (both are at y >= ~200).
- Status: IMPLEMENTED, not yet verified. The banner is present in the outcome
  shot whenever the staged siege wins (frac >= 0.5, which a win requires).
  It is present in the cover shot only when the cover's staged frac is >= 0.5
  (the v1 cover is 47%, so the banner is NOT in the v1 cover frame — that is
  by design, the cover staging is untouched).

**2. Records line on the result screen (new, `records.js` + `main.js` +
`render.js` + `shots.js`).**
- New module `game/src/records.js`: `loadBest` / `saveBest` / `recordRun` /
  `recordsLine`. Best = most stars, then highest frac, then fewest parts.
  Attempts count every finished run on the level.
- Storage is defensive: every localStorage access is inside try/catch. A
  failed read returns null (no previous best); a failed write is silently
  ignored (session-only record). The game NEVER crashes because of records.
- `finishTest()` (`main.js`) records the run and adds `records` to
  `game.result` (e.g. "BEST: 1★ · 12 parts" or "BEST: 3★ · 8 parts ·
  5 attempts").
- The `outcome` staging (`shots.js`) records the staged run the same way, so
  shot 4 shows a real records line.
- Rendering (`render.js` `drawResult`): the result panel is taller (300 → 330
  px) and the records line is drawn at cy+138 in gold, below the buttons.
  The RETRY / IMPROVE button positions are UNCHANGED (same y, same hit rects
  in `main.js`).
- Status: IMPLEMENTED, not yet verified.

**3. Chores slice.**
- Efficiency bonus (fewer parts = better grade): ALREADY in the grade logic
  (`starsFor` uses `partsUsed`). NOT changed.
- "No-drop" cargo bonus: SKIPPED — not feasible without the rover. The siege
  has a stone, not a cargo crate; the stone is MEANT to fly and hit the fort,
  so there is no cargo to keep. Inventing a cargo system for the rover would
  be inventing a system for a mode that does not work. No new chore was added.

### Lever 2 — Reduce the broken rover/bridge prominence

**1. Depth shot re-staged (PRIMARY: flat-ground rover drive, `shots.js`).**
- The depth shot NO LONGER shows the static rover blueprint in build mode.
- New staging: load `rover1`, build the scripted V1 rover, screen='testing',
  DRIVE held, step physics up to 480 steps. Success = crate gx in [350, 550]
  AND seated (|crate−bucket| < 45 px both axes, crate.y < 490). On success
  `g.progress` = frac (based on gx). On failure (crate.y > 520, crate far
  from bucket > 80 px, or gx > 550) the loop breaks and `g.progress` = 0 —
  the shot shows where the rover stopped. There is NO fallback to the static
  blueprint: a failed drive is visible, not hidden.
- The gap (620–760) is NOT shown: at crate gx 550 the rover's front wheel is
  at ~gx+32 ≈ 582, still on flat ground before the gap. The GOAL flag (1150)
  stays in frame (canvas is 1280 wide).
- Status: IMPLEMENTED, not yet verified. **RISK (honest):** this is the V1
  rover (pin-jointed frame, 30 px crate, 96 px wheelbase) — NOT the Package C
  rover (rigid welds, 20 px crate, 128 px wheelbase) that the parent's diag
  showed driving gx 206→645. The V1 frame may fold and/or the 30 px crate
  may not stay seated while driving. The parent's independent verification
  must confirm the rover reaches gx 350–550 seated 3×. If it does not, the
  fallback is to stage the depth shot as the siege at its most dramatic
  (fort mid-collapse) — that fallback is NOT implemented here.

**2. README trimmed (`README.md`, badges untouched).**
- Rover: "drive a crate across a gap to the goal flag" → "drive a crate on
  the gap-run track."
- Bridge: "build a bridge or crane and rescue the pod" → "build a bridge or
  crane to span the chasm." (There is no pod and no win logic; the doc no
  longer promises a rescue.)
- Depth shot line: "the rover vehicle on the gap-run level" → "the rover
  driving on flat ground with its crate."
- Badges VERIFIED intact: competition 1×, rank 1×, reward 1×, generic 0×,
  bounty links 4.

## What was NOT changed (explicit)

- **Rover gap crossing:** NOT attempted. `applyDrive` still 0.3 rad/step,
  wheelbase unchanged, gap unchanged (620–760), budget unchanged (12).
  The rover still falls into the gap — that is expected, not a failure.
- **Bridge win logic:** NOT added. No pod object, no bridge branch in
  `stepTest`, no bridge crate/rover.
- **Cover shot staging (shot 1):** the staging moment is unchanged (fort
  40–62%, stone airborne). Only the banner flag is set from the final frac.
- **Siege mechanics:** the catapult, the fort, the stone, the win condition
  (frac >= 0.5) and the star thresholds are all unchanged. The siege is the
  ONE working mode and it is protected.
- **main.ts, levels.js:** untouched. No level definitions, budgets, terrain,
  or entrypoint changes.
- **README badges:** untouched (3 specific SVGs each 1×, generic 0×).
- **No `rmSync(` anywhere** (verified: 0 occurrences in game/src + main.ts).
- **No image files created or edited.** All screenshots remain real renders
  of the running game (the parent re-takes them during verification).

## Files changed

- `game/src/main.js` (+12): import records; `banner` field; reset in
  `loadLevel`; banner trigger in `stepTest` (siege frac >= 0.5); records in
  `finishTest`.
- `game/src/render.js` (+30/−2): `drawBanner` (new) + call at end of
  `render()`; result panel 300 → 330 px + records line in `drawResult`.
- `game/src/shots.js` (+68/−15): import records; banner flag in cover
  staging; depth staging reworked to the flat-ground rover drive;
  banner + records in outcome staging; header comment updated.
- `game/src/records.js` (new, 1997 B): defensive best-result storage.
- `README.md` (6 lines): rover/bridge promise trimmed, depth-shot line
  updated. Badges untouched.
- `ITERATION-V1OPT.md` (this file, new).

## Verification status (honest)

- **NOT verified by the builder.** The builder ran no commands in this dir
  and did not run the game. All of the above is IMPLEMENTED, not VERIFIED.
- **Parent must verify independently:** (a) siege still works (outcome
  won=true, stars=1) 3×; (b) banner renders in the outcome shot and (when
  frac >= 0.5) in the cover shot, without obscuring the machine/fort;
  (c) records line renders in the outcome shot; (d) depth shot: rover
  reaches gx 350–550 seated 3× (the key risk — V1 pin-jointed frame +
  30 px crate); (e) all 4 shots re-taken from this build at 768×480 and
  viewed; (f) Blind Review; (g) FULL kit check; (h) CCLS gate;
  (i) head-to-head proxy test vs V1 — the optimized version must BEAT V1
  or it does NOT ship.
- **Known risks:** (1) V1 rover may fold / crate may not seat on flat
  ground (see Lever 2 status). (2) The banner is absent from the cover when
  the cover frac is < 0.5 (v1 cover is 47%) — by design, but the cover then
  shows no set-piece. (3) Records in the outcome staging write to
  localStorage in the headless browser — harmless (fresh profile per run),
  and the line still displays from the staged run.
