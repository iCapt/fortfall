// Level definitions for FORTFALL. One shared parts system, three level types:
// siege (topple a fortress), rover (drive a payload across terrain) and bridge
// (span a chasm so the rover reaches a pod). Only the goals, terrain and
// starting setups differ — the builder, physics and toolbar are the same.
export const GROUND_Y = 520;

export const LEVELS = [
  {
    id: 'siege1',
    name: 'Siege — First Fort',
    type: 'siege',
    subtitle: 'Build a catapult. Topple the fort.',
    objective: 'Topple 50% of the fort',
    budget: 14,
    grid: { x: 80, y: 200, cols: 14, rows: 10, cell: 32 },
    anchors: [{ col: 8, row: 8, kind: 'pivot' }],
    triggerAnchor: { col: 2, row: 9 },
    fortress: { x: 650, baseY: GROUND_Y, cols: 3, rows: 6, blockW: 46, blockH: 30, seed: 7 },
    stars: { parts3: 10, parts2: 12 },
    winAt: 0.5,
    hint: 'Pivot on the gold anchor, arm through it, weight on the short end, bucket on the long end, rope the arm down.',
  },
  {
    id: 'rover1',
    name: 'Rover — Gap Run',
    type: 'rover',
    subtitle: 'Build a wheeled rig. Deliver the crate to the flag.',
    objective: 'Deliver the crate to the flag',
    budget: 12,
    grid: { x: 80, y: 264, cols: 12, rows: 8, cell: 32 },
    anchors: [],
    triggerAnchor: null,
    terrain: {
      gaps: [{ x0: 620, x1: 760 }],
      hills: [{ x0: 900, x1: 1080, peak: 470 }],
      goalX: 1150,
    },
    stars: { parts3: 8, parts2: 10 },
    hint: 'Chassis of beams, wheels underneath, a bucket for the crate. Hold DRIVE to roll.',
  },
  {
    id: 'bridge1',
    name: 'Bridge — Chasm Rescue',
    type: 'bridge',
    subtitle: 'Span the chasm. Bring the rover home to the pod.',
    objective: 'Get the rover to the rescue pod',
    budget: 16,
    grid: { x: 80, y: 264, cols: 16, rows: 8, cell: 32 },
    anchors: [{ col: 0, row: 7, kind: 'pier' }, { col: 15, row: 7, kind: 'pier' }],
    triggerAnchor: null,
    terrain: {
      gaps: [{ x0: 560, x1: 900 }],
      goalX: 1080,
    },
    stars: { parts3: 10, parts2: 13 },
    hint: 'Anchor beams to both piers and truss across the gap. Then send the rover.',
  },
];

/** Level by id. */
export function getLevel(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}

/** Star thresholds: returns 0-3 from parts used and win fraction. */
export function starsFor(level, partsUsedCount, winFrac) {
  if (level.type === 'siege') {
    if (winFrac < level.winAt) return 0;
    if (winFrac >= 0.95 && partsUsedCount <= level.stars.parts3) return 3;
    if (winFrac >= 0.8 && partsUsedCount <= level.stars.parts2) return 2;
    return 1;
  }
  if (partsUsedCount <= level.stars.parts3) return 3;
  if (partsUsedCount <= level.stars.parts2) return 2;
  return 1;
}

/**
 * Build the result object shown on the result screen. ONE function, TWO
 * callers: main.js finishTest() (real play) and shots.js outcome staging —
 * they must never drift apart, or the screenshot would differ from real play.
 * `frac` is the win fraction (0-1), `won` the win flag, `testSteps` the number
 * of 1/120 s steps the test ran (time = steps / 120 s). The grade letter folds
 * stars + efficiency together: S needs 3 stars AND parts at or under the 3-star
 * bar; A is 3 stars; B is 2; C is 1; D is a loss.
 */
export function buildResult(level, partsUsedCount, frac, won, testSteps) {
  const stars = won ? starsFor(level, partsUsedCount, frac) : 0;
  const pct = Math.round(frac * 100);
  const time = (testSteps / 120).toFixed(1);
  const grade = !won ? 'D'
    : stars === 3 && partsUsedCount <= level.stars.parts3 ? 'S'
    : stars === 3 ? 'A' : stars === 2 ? 'B' : 'C';
  const gradeNote = {
    S: 'lean build — under the 3★ parts bar',
    A: 'three stars',
    B: 'two stars',
    C: 'one star',
    D: 'no win yet — improve it',
  }[grade];
  const titles = {
    siege: won ? 'FORT DOWN!' : 'NOT YET — IMPROVE IT',
    rover: won ? 'CARGO DELIVERED!' : 'CRATE LOST — IMPROVE IT',
    bridge: won ? 'POD RESCUED!' : 'NOT YET — IMPROVE IT',
  };
  const metric = level.type === 'siege' ? 'Destruction'
    : level.type === 'rover' ? 'Delivery' : 'Crossing';
  const metricWord = level.type === 'siege' ? 'fort toppled'
    : level.type === 'rover' ? (won ? 'crate at the flag' : 'crate short of the flag')
    : (won ? 'rover home at the pod' : 'rover short of the pod');
  const line = level.type === 'siege'
    ? 'Fort down ' + pct + '% — ' + partsUsedCount + ' parts used'
    : level.type === 'rover'
      ? won ? 'Crate delivered! — ' + partsUsedCount + ' parts used' : 'Crate got ' + pct + '% of the way'
      : won ? 'Rover home! — ' + partsUsedCount + ' parts used' : 'The rover did not make it across';
  return {
    won,
    stars,
    grade,
    title: titles[level.type] || (won ? 'WIN!' : 'NOT YET — IMPROVE IT'),
    line,
    rows: [
      metric + ' ' + pct + '% — ' + metricWord,
      'Parts ' + partsUsedCount + ' / ' + level.budget + '  ·  Time ' + time + ' s',
      'Grade ' + grade + ' — ' + gradeNote,
    ],
    unmet: stars >= 3
      ? 'Perfect run — 3 stars!'
      : (level.type === 'siege'
        ? '3★ needs ≤' + level.stars.parts3 + ' parts and 95% down — improve it!'
        : '3★ needs ≤' + level.stars.parts3 + ' parts — improve it!'),
  };
}
