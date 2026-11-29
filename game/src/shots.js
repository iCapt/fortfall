// Screenshot staging: ?shot=<name>&seed=<n> plays the real game forward from a
// fresh world with a scripted setup, so each screenshot is a real render of the
// game's own code at a staged moment — and the same seed always gives the same
// frame. If a staged moment is flaky, the step counts here are the tuning knobs.
//
// Shots (revised set):
//   cover   — siege money shot: catapult mid-swing, stone in flight, fort crumbling
//   build   — close-up of building: grid, ghost preview, joint highlighted, toolbar
//   depth   — a DIFFERENT machine: the rover mid-gap, proving sandbox breadth
//   outcome — result overlay over active wreckage: stars + unmet goal + Retry/Improve
import { placePart, partsUsed } from './builder.js';
import { buildMachine, fireMachine, applyDrive, destroyMachine, releaseStone, shouldReleaseStone } from './machine.js';
import { stepPhysics } from './physics.js';
import { fortressStats } from './fortress.js';
import { buildResult } from './levels.js';

/** The scripted siege catapult: arm through the pivot, weight up, bucket down. */
function scriptCatapult(builder) {
  const B = (a, b) => placePart(builder, 'beam', { col: a[0], row: a[1] }, { col: b[0], row: b[1] });
  // Long arm: pivot (8,8) out to the LEFT to bucket (1,8). The counterweight
  // is on the RIGHT (up), so when it falls the arm swings clockwise and the
  // bucket — starting on the left — is flung up and to the RIGHT, toward the
  // fortress. (Counterweight on the left would throw the stone backwards.)
  B([8, 8], [7, 8]);
  B([7, 8], [6, 8]);
  B([6, 8], [5, 8]);
  B([5, 8], [4, 8]);
  B([4, 8], [3, 8]);
  B([3, 8], [2, 8]);
  B([2, 8], [1, 8]);
  // Short arm: pivot up-right to the counterweight.
  B([8, 8], [9, 7]);
  B([9, 7], [10, 6]);
  placePart(builder, 'weight', { col: 10, row: 6 });
  placePart(builder, 'bucket', { col: 1, row: 8 });
  placePart(builder, 'rope', { col: 1, row: 8 }, { col: 2, row: 9 });
}

/** The scripted rover: a long U-frame chassis (adjacent beams only), two wheels, a bucket for the crate.
 * The wheelbase is 4 grid cells (128 px) — nearly the full 140 px gap — so the
 * rover straddles the gap instead of nose-diving into it: when the front wheel
 * leaves the ground the rear wheel is still on the near edge, and the front
 * wheel is only ~12 px from the far edge. Cost: 6 beams + 2 wheels + 1 bucket
 * = 12, exactly the rover budget. */
function scriptRover(builder) {
  const B = (a, b) => placePart(builder, 'beam', { col: a[0], row: a[1] }, { col: b[0], row: b[1] });
  B([2, 6], [3, 6]);
  B([3, 6], [4, 6]);
  B([4, 6], [5, 6]);
  B([5, 6], [6, 6]);
  B([2, 6], [2, 7]);
  B([6, 6], [6, 7]);
  placePart(builder, 'wheel', { col: 2, row: 7 });
  placePart(builder, 'wheel', { col: 6, row: 7 });
  placePart(builder, 'bucket', { col: 4, row: 6 });
}

/** Refresh the toolbar for the screen stageShot just set (A4). stageShot sets
 * `game.screen` directly, bypassing main.js, so without this the staged shots
 * show the previous screen's toolbar. No-op if the game never exposed
 * refreshActions (defensive: staging must never crash on it). */
function syncToolbar(g) {
  if (typeof g.refreshActions === 'function') g.refreshActions();
}

/**
 * Stage a shot. Mutates `game` (level, builder, machine, screen, result) and
 * steps the physics to the intended moment. Call once at boot in ?shot= mode,
 * then render a single frame. Returns true when staged.
 *
 * Toolbar state: stageShot sets `game.screen` directly, so it must call
 * refreshActions() afterwards (A4) or the staged shots show the previous
 * screen's toolbar (FIRE/CLEAR during a test, dead buttons on the result).
 */
export function stageShot(name, game) {
  const g = game;
  if (name === 'cover') {
    g.loadLevel('siege1');
    scriptCatapult(g.builder);
    g.machine = buildMachine(g.phys, g.builder, g.level);
    g.screen = 'testing';
    g.partsUsed = partsUsed(g.builder);
    fireMachine(g.phys, g.machine);
    // The cover wants TWO things at once — the stone visibly in flight AND
    // the fort 40-62% down — but in this physics the stone lands before the
    // fort reaches 40% (v1's loop checked every step and never found both at
    // once; the submitted cover came from the "stone already landed"
    // fallback). So probe first, then replay deterministically to the best
    // step: the FIRST step with both (frac 0.40-0.62 + stone airborne) if it
    // exists, otherwise the step with the highest frac while the stone is
    // still genuinely in flight (moving, off the ground, between catapult and
    // fort). Never use the landed fallback — a cover with the stone on the
    // ground is what v1 already has.
    const AIR_Y = 470; // stone centre above this = clearly off the ground
    const X0 = 300, X1 = 800; // stone between catapult and fort
    const stoneFlying = () => {
      const st = g.machine.stone;
      if (!st || g.machine.sling) return false;
      const speed = Math.hypot(st.velocity.x, st.velocity.y);
      return st.position.y < AIR_Y && speed > 1.5 && st.position.x > X0 && st.position.x < X1;
    };
    let ideal = -1; // first step with frac 0.40-0.62 + stone in flight
    let best = -1; // step with the highest frac (<= 0.62) while the stone is in flight
    let bestFrac = -1;
    let bestAny = -1; // step with the highest frac while in flight, any frac
    let bestAnyFrac = -1;
    for (let i = 0; i < 600; i += 1) {
      stepPhysics(g.phys, 1, g.onBreak);
      if (shouldReleaseStone(g.machine)) releaseStone(g.phys, g.machine);
      const frac = fortressStats(g.fort, g.level.fortress.baseY).frac;
      if (stoneFlying()) {
        if (frac >= 0.40 && frac <= 0.62 && ideal < 0) ideal = i;
        if (frac <= 0.62 && frac > bestFrac) { bestFrac = frac; best = i; }
        if (frac > bestAnyFrac) { bestAnyFrac = frac; bestAny = i; }
      }
      // Ideal found: the first ideal step is the frame — stop probing.
      if (ideal >= 0) break;
      // Fort already past the window and no ideal step seen: the best
      // in-flight frame is already behind us; stop probing.
      if (frac > 0.62) break;
    }
    const target = ideal >= 0 ? ideal : best >= 0 ? best : bestAny;
    if (target >= 0) {
      // Replay deterministically to the chosen step (same seed, same inputs).
      g.fx.particles = [];
      g.fx.texts = [];
      g.loadLevel('siege1');
      scriptCatapult(g.builder);
      g.machine = buildMachine(g.phys, g.builder, g.level);
      g.screen = 'testing';
      g.partsUsed = partsUsed(g.builder);
      fireMachine(g.phys, g.machine);
      for (let i = 0; i <= target; i += 1) {
        stepPhysics(g.phys, 1, g.onBreak);
        if (shouldReleaseStone(g.machine)) releaseStone(g.phys, g.machine);
      }
      g.progress = fortressStats(g.fort, g.level.fortress.baseY).frac;
    } else {
      // No in-flight step at all (should not happen): keep the end state so
      // the shot still exists, and flag it for the parent.
      g.progress = fortressStats(g.fort, g.level.fortress.baseY).frac;
    }
    // Debug flags for the parent's verification run (read from window):
    // __shotCoverIdeal = the literal spec (frac 0.40-0.62 + stone in flight)
    // was achieved; __shotCoverFrac = the fort % in the staged frame.
    window.__shotCoverIdeal = ideal >= 0;
    window.__shotCoverFrac = g.progress;
    syncToolbar(g);
    return true;
  }
  if (name === 'build') {
    g.loadLevel('siege1');
    const B = (a, b) => placePart(g.builder, 'beam', { col: a[0], row: a[1] }, { col: b[0], row: b[1] });
    // Half-built catapult (pivot 8,8; long arm to the left, weight up-right).
    B([8, 8], [7, 8]);
    B([7, 8], [6, 8]);
    B([6, 8], [5, 8]);
    B([8, 8], [9, 7]);
    placePart(g.builder, 'weight', { col: 9, row: 7 });
    g.builder.selected = 'spring';
    g.screen = 'build';
    g.partsUsed = partsUsed(g.builder);
    // Ghost: the next part being placed is a SPRING (not a 4th beam), so a
    // second part type is visible in the build itself, not just in the
    // toolbar. A spring between two adjacent free nodes is a legal placement.
    g.ghost = { type: 'spring', a: { col: 5, row: 8 }, b: { col: 4, row: 8 }, valid: true };
    g.hotNode = { col: 5, row: 8 };
    g.progress = 0;
    syncToolbar(g);
    return true;
  }
  if (name === 'depth') {
    // A DIFFERENT machine on a DIFFERENT level: the rover, DRIVING for real.
    // The shot stages a real drive through the same code path as a player
    // holding DRIVE: the scripted rover starts on flat ground, DRIVE is held,
    // and the sim steps until the crate is mid-gap (PROGRESS 35-55%, crate x
    // 620-740) with the crate still seated in the bucket. The GOAL flag stays
    // in frame (canvas is 1280 wide, flag at 1150). This is a real drive, not
    // a posed blueprint.
    g.loadLevel('rover1');
    scriptRover(g.builder);
    g.builder.selected = 'wheel';
    g.machine = buildMachine(g.phys, g.builder, g.level);
    g.screen = 'testing';
    g.partsUsed = partsUsed(g.builder);
    g.driving = true;
    g.testSteps = 0;
    let drove = false;
    let unseatedSteps = 0; // consecutive steps the crate is out of the bucket
    for (let i = 0; i < 480; i += 1) {
      applyDrive(g.phys, g.machine, true);
      stepPhysics(g.phys, 1, g.onBreak);
      g.testSteps += 1;
      const crate = g.machine.crate;
      const bucket = g.machine.buckets[0];
      if (!crate || !bucket) break;
      const gx = crate.position.x;
      const frac = Math.min(1, Math.max(0, (gx - 240) / (g.level.terrain.goalX - 240)));
      // Seated = crate still in the bucket (close on both axes, above the pit
      // floor). The break window is generous on position but strict on the
      // crate: a frame with the crate out of the bucket is not a delivery.
      const seated = Math.abs(crate.position.x - bucket.position.x) < 45
        && Math.abs(crate.position.y - bucket.position.y) < 45
        && crate.position.y < 490;
      if (gx >= 620 && gx <= 740 && seated) {
        g.progress = frac;
        drove = true;
        break;
      }
      // Failure detection. A single bounced step is normal (the rover drops
      // 17 px at the start, the chassis rocks) — only fail on a hard signal
      // or on sustained unseating, never on one bad step.
      unseatedSteps = seated ? 0 : unseatedSteps + 1;
      const farOut = Math.abs(crate.position.x - bucket.position.x) > 80
        || Math.abs(crate.position.y - bucket.position.y) > 80;
      if (crate.position.y > 520 || farOut || gx > 760) break; // in the pit / crate lost / past the window
      if (unseatedSteps > 15 && gx > 500) break; // crate rattling out, not settling back
    }
    if (!drove) {
      // Fall back to the v1 static blueprint so the shot is never a broken
      // frame (rover in the pit, crate on the ground). The parent checks
      // window.__shotDriveFailed and cuts A1 if it is set — a static shot
      // must never be submitted as if it were a drive.
      g.loadLevel('rover1');
      scriptRover(g.builder);
      g.builder.selected = 'wheel';
      g.screen = 'build';
      g.partsUsed = partsUsed(g.builder);
      g.ghost = null;
      g.hotNode = { col: 5, row: 7 };
      g.progress = 0;
      window.__shotDriveFailed = true;
      syncToolbar(g);
      return true;
    }
    window.__shotDriveFailed = false;
    syncToolbar(g);
    return true;
  }
  if (name === 'outcome') {
    g.loadLevel('siege1');
    scriptCatapult(g.builder);
    g.machine = buildMachine(g.phys, g.builder, g.level);
    g.screen = 'testing';
    g.partsUsed = partsUsed(g.builder);
    fireMachine(g.phys, g.machine);
    for (let i = 0; i < 520; i += 1) {
      stepPhysics(g.phys, 1, g.onBreak);
      if (shouldReleaseStone(g.machine)) releaseStone(g.phys, g.machine);
    }
    const stats = fortressStats(g.fort, g.level.fortress.baseY);
    g.progress = stats.frac;
    // The result object comes from the SAME shared builder as real play
    // (levels.js buildResult) — 520 steps at 1/120 s = 4.3 s on the clock.
    // Never build it by hand here or the shot will drift from the game.
    g.result = buildResult(g.level, g.partsUsed, stats.frac, stats.frac >= g.level.winAt, 520);
    g.stars = g.result.stars;
    g.screen = 'result';
    syncToolbar(g);
    return true;
  }
  return false;
}

/** Remove the machine (used when leaving a test back to build mode). */
export function teardownMachine(game) {
  if (game.machine) {
    destroyMachine(game.phys, game.machine);
    game.machine = null;
  }
}
