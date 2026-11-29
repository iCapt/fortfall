// Part catalogue for the FORTFALL builder. One shared parts system drives every
// level type (siege, rover, bridge): beams, wheels, springs, ropes, weights and
// buckets. Costs are in parts-budget units; the level sets the budget.
export const PARTS = {
  beam: {
    id: 'beam', name: 'Beam', cost: 1, color: '#b07a3a',
    desc: 'Wood beam between two grid points',
  },
  wheel: {
    id: 'wheel', name: 'Wheel', cost: 2, color: '#3d4450',
    desc: 'Rolling wheel, spins when you drive',
  },
  spring: {
    id: 'spring', name: 'Spring', cost: 2, color: '#e07b39',
    desc: 'Bouncy link between two points',
  },
  rope: {
    id: 'rope', name: 'Rope', cost: 1, color: '#d9c27a',
    desc: 'Cable: pulls when taut, slack when loose',
  },
  weight: {
    id: 'weight', name: 'Weight', cost: 1, color: '#5a6270',
    desc: 'Heavy iron block, a counterweight',
  },
  bucket: {
    id: 'bucket', name: 'Bucket', cost: 2, color: '#7a5a2e',
    desc: 'Scoop that carries a stone or crate',
  },
};

export const PART_ORDER = ['beam', 'wheel', 'spring', 'rope', 'weight', 'bucket'];

/** Cost of one part of `type` in budget units. */
export function partCost(type) {
  return (PARTS[type] && PARTS[type].cost) || 1;
}

/** Pixel length of a beam between two grid nodes. */
export function beamLength(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Angle (radians) of a beam between two points. */
export function beamAngle(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

/** True when two grid nodes are adjacent (including diagonals). */
export function nodesAdjacent(a, b) {
  return Math.abs(a.col - b.col) <= 1 && Math.abs(a.row - b.row) <= 1
    && !(a.col === b.col && a.row === b.row);
}

/** Key for a grid node. */
export function nodeKey(col, row) {
  return col + ',' + row;
}
