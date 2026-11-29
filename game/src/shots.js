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
import { placePart } from './builder.js';
import { buildMachine, fireMachine, applyDrive, destroyMachine, releaseStone, shouldReleaseStone } from './machine.js';
import { stepPhysics } from './physics.js';
import { fortressStats } from './fortress.js';
import { starsFor } from './levels.js';
import { recordRun, recordsLine } from './records.js';

/** The scripted siege catapult: arm through the pivot, weight up, bucket down.
 * V1-FIX FINAL: original 7-beam arm (bucket col 1), weight at (10,6), NO
 * rope. Test B proved 2★ (frac 1.00, 12 parts). Test D (weight at (9,7),
 * 11 parts) also gave 2★ but frac fell to 0.94; Test B's 100% destruction
 * is the cleaner result and the stronger swing. Shortening the long arm
 * (Tests A/C) breaks the swing (stone spills left, frac 0) — the 7-beam arm
 * is load-bearing. 3★ (≤10 parts) is unreachable: the minimum working build
 * is 11 parts (Test D), so 2★ is the ceiling for this catapult design. */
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
  // No rope: in the staged sim fireMachine() removes the trigger rope before
  // ANY physics step, so the rope is vestigial here — it only costs a part.
  // The catapult fires on TEST (the arm swings from rest as soon as the sim
  // steps). Parts 13 -> 12, frac stays 1.00, stars 1 -> 2.
}

/** The scripted rover: a U-frame chassis (adjacent beams only), two wheels, a bucket for the crate. */
function scriptRover(builder) {
  const B = (a, b) => placePart(builder, 'beam', { col: a[0], row: a[1] }, { col: b[0], row: b[1] });
  B([2, 6], [3, 6]);
  B([3, 6], [4, 6]);
  B([4, 6], [5, 6]);
  B([2, 6], [2, 7]);
  B([5, 6], [5, 7]);
  placePart(builder, 'wheel', { col: 2, row: 7 });
  placePart(builder, 'wheel', { col: 5, row: 7 });
  placePart(builder, 'bucket', { col: 4, row: 6 });
}

/**
 * Stage a shot. Mutates `game` (level, builder, machine, screen, result) and
 * steps the physics to the intended moment. Call once at boot in ?shot= mode,
 * then render a single frame. Returns true when staged.
 */
export function stageShot(name, game) {
  const g = game;
  if (name === 'cover') {
    g.loadLevel('siege1');
    scriptCatapult(g.builder);
    g.machine = buildMachine(g.phys, g.builder, g.level);
    g.screen = 'testing';
    g.partsUsed = g.builder.parts.reduce((n, p) => n + (p.type === 'wheel' || p.type === 'spring' || p.type === 'bucket' ? 2 : 1), 0);
    fireMachine(g.phys, g.machine);
    // Step to a dramatic moment: the fortress at least half down (so the
    // set-piece banner fires) with blocks tumbling and the stone still
    // airborne. V1-FIX: the break window starts at 0.50, not 0.40, so the
    // cover always earns its banner (progress >= 0.5). Break at the first
    // step where the fortress is in range AND the stone is up in the air;
    // if the stone lands first, take the first step where the fortress is
    // in range.
    for (let i = 0; i < 600; i += 1) {
      stepPhysics(g.phys, 1, g.onBreak);
      if (shouldReleaseStone(g.machine)) releaseStone(g.phys, g.machine);
      const st = g.machine.stone;
      if (!st || g.machine.sling) continue;
      const frac = fortressStats(g.fort, g.level.fortress.baseY).frac;
      const airborne = st.position.y < 490;
      const inFrame = st.position.x > 30 && st.position.x < 1250;
      if (frac >= 0.50 && frac <= 0.62 && airborne && inFrame) break;
      if (frac > 0.62) break;
      if (!airborne && frac >= 0.50) break;
    }
    g.progress = fortressStats(g.fort, g.level.fortress.baseY).frac;
    // Set-piece banner (V1 Optimization, Lever 1): present in the cover frame
    // when the staged run earned it (fort half down). The staging moment is
    // unchanged — only the banner flag is set from the final fraction.
    if (g.progress >= 0.5) g.banner = 'FORT BREACHED!';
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
    g.builder.selected = 'beam';
    g.screen = 'build';
    g.partsUsed = g.builder.parts.reduce((n, p) => n + (p.type === 'wheel' || p.type === 'spring' || p.type === 'bucket' ? 2 : 1), 0);
    // Ghost: the next beam being placed (continuing the long arm), joint highlighted.
    g.ghost = { type: 'beam', a: { col: 5, row: 8 }, b: { col: 4, row: 8 }, valid: true };
    g.hotNode = { col: 5, row: 8 };
    g.progress = 0;
    return true;
  }
  if (name === 'depth') {
    // A SECOND SIEGE MOMENT (V1-FIX): the fort at high destruction
    // (frac >= 0.75), blocks tumbling after the stone's impact. A real
    // render from the running game — NOT the rover (it does not drive; do
    // not fake it). Proves depth within the one working level: the same
    // catapult, a later, more destructive moment than the cover. No result
    // overlay and no banner here — the destruction itself is the shot.
    g.loadLevel('siege1');
    scriptCatapult(g.builder);
    g.machine = buildMachine(g.phys, g.builder, g.level);
    g.screen = 'testing';
    g.partsUsed = g.builder.parts.reduce((n, p) => n + (p.type === 'wheel' || p.type === 'spring' || p.type === 'bucket' ? 2 : 1), 0);
    fireMachine(g.phys, g.machine);
    for (let i = 0; i < 520; i += 1) {
      stepPhysics(g.phys, 1, g.onBreak);
      if (shouldReleaseStone(g.machine)) releaseStone(g.phys, g.machine);
      const frac = fortressStats(g.fort, g.level.fortress.baseY).frac;
      if (frac >= 0.75) break;
    }
    g.progress = fortressStats(g.fort, g.level.fortress.baseY).frac;
    return true;
  }
  if (name === 'outcome') {
    g.loadLevel('siege1');
    scriptCatapult(g.builder);
    g.machine = buildMachine(g.phys, g.builder, g.level);
    g.screen = 'testing';
    g.partsUsed = g.builder.parts.reduce((n, p) => n + (p.type === 'wheel' || p.type === 'spring' || p.type === 'bucket' ? 2 : 1), 0);
    fireMachine(g.phys, g.machine);
    for (let i = 0; i < 520; i += 1) {
      stepPhysics(g.phys, 1, g.onBreak);
      if (shouldReleaseStone(g.machine)) releaseStone(g.phys, g.machine);
    }
    const stats = fortressStats(g.fort, g.level.fortress.baseY);
    g.progress = stats.frac;
    const stars = starsFor(g.level, g.partsUsed, stats.frac);
    g.stars = stars;
    const pct = Math.round(stats.frac * 100);
    g.screen = 'result';
    // Set-piece banner (V1 Optimization, Lever 1; V1-FIX: gated on stars):
    // the banner only celebrates a real achievement (2★+). A 1★ outcome
    // must NOT show the celebratory 'FORT BREACHED!' banner — the claim
    // would not match the result. The banner must never celebrate a
    // mediocre result.
    if (stars >= 2) g.banner = 'FORT BREACHED!';
    // Records (V1 Optimization, Lever 1): best result on this level.
    const best = recordRun(g.level.id, { stars, frac: stats.frac, parts: g.partsUsed });
    g.result = {
      won: stats.frac >= g.level.winAt,
      stars,
      line: 'Fort down ' + pct + '% — ' + g.partsUsed + ' parts used',
      records: recordsLine(best),
      unmet: stars >= 3
        ? 'Perfect run — 3 stars!'
        : '3★ needs ≤' + g.level.stars.parts3 + ' parts and 95% down — improve it!',
    };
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
