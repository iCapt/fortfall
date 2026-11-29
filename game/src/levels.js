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
