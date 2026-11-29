// Grid builder: the player's build state. Parts snap to grid nodes inside the
// level's build zone. Beams/springs/ropes join two nodes; wheels, weights and
// buckets sit on one node. The builder only holds the plan — machine.js turns it
// into Matter bodies when the player tests it.
import { PARTS, partCost, nodeKey, nodesAdjacent } from './parts.js';

/** Create a builder for a level grid spec {x, y, cols, rows, cell, budget}. */
export function createBuilder(grid, budget) {
  return {
    grid,
    budget,
    parts: [], // {id, type, a:{col,row}, b:{col,row}|null}
    nextId: 1,
    selected: 'beam',
  };
}

/** Grid node (col,row) to pixel centre. */
export function nodeToPx(builder, col, row) {
  return {
    x: builder.grid.x + col * builder.grid.cell,
    y: builder.grid.y + row * builder.grid.cell,
  };
}

/** Pixel position to nearest grid node, or null outside the build zone. */
export function pxToNode(builder, px, py) {
  const g = builder.grid;
  const col = Math.round((px - g.x) / g.cell);
  const row = Math.round((py - g.y) / g.cell);
  if (col < 0 || col >= g.cols || row < 0 || row >= g.rows) return null;
  return { col, row };
}

/** Budget units used so far. */
export function partsUsed(builder) {
  let n = 0;
  for (const p of builder.parts) n += partCost(p.type);
  return n;
}

/** Budget units left. */
export function budgetLeft(builder) {
  return builder.budget - partsUsed(builder);
}

/** True when a part of `type` can be afforded. */
export function canAfford(builder, type) {
  return budgetLeft(builder) >= partCost(type);
}

/**
 * Place a part. For two-node parts (beam/spring/rope) pass both nodes; for
 * one-node parts pass only `a`. Returns the placed part or null when invalid
 * (out of budget, bad span, or an identical part already there).
 */
export function placePart(builder, type, a, b) {
  if (!a) return null;
  if (!canAfford(builder, type)) return null;
  if (type === 'beam' || type === 'spring' || type === 'rope') {
    if (!b || !nodesAdjacent(a, b)) return null;
    for (const p of builder.parts) {
      if ((p.type === 'beam' || p.type === 'spring' || p.type === 'rope')
        && ((p.a.col === a.col && p.a.row === a.row && p.b.col === b.col && p.b.row === b.row)
          || (p.a.col === b.col && p.a.row === b.row && p.b.col === a.col && p.b.row === a.row))) {
        return null;
      }
    }
  } else {
    for (const p of builder.parts) {
      if (p.type === type && p.a.col === a.col && p.a.row === a.row) return null;
    }
  }
  const part = { id: builder.nextId, type, a: { col: a.col, row: a.row }, b: b ? { col: b.col, row: b.row } : null };
  builder.nextId += 1;
  builder.parts.push(part);
  return part;
}

/** Remove the part nearest a pixel position (within one cell), or null. */
export function removePartAt(builder, px, py) {
  const node = pxToNode(builder, px, py);
  if (!node) return null;
  let best = null;
  let bestD = Infinity;
  for (const p of builder.parts) {
    const pa = nodeToPx(builder, p.a.col, p.a.row);
    const d = Math.hypot(pa.x - px, pa.y - py);
    if (d < bestD) { bestD = d; best = p; }
    if (p.b) {
      const pb = nodeToPx(builder, p.b.col, p.b.row);
      const d2 = Math.hypot(pb.x - px, pb.y - py);
      if (d2 < bestD) { bestD = d2; best = p; }
    }
  }
  if (best && bestD <= builder.grid.cell) {
    builder.parts = builder.parts.filter((p) => p !== best);
    return best;
  }
  return null;
}

/** Clear the whole build. */
export function clearBuild(builder) {
  builder.parts = [];
}

/** Ghost preview for the selected part at a pixel position. */
export function ghostFor(builder, type, px, py, dragStart) {
  const node = pxToNode(builder, px, py);
  if (!node) return null;
  const two = type === 'beam' || type === 'spring' || type === 'rope';
  if (two) {
    if (!dragStart) return { type, a: node, b: null, valid: false };
    if (!nodesAdjacent(dragStart, node)) return { type, a: dragStart, b: node, valid: false };
    return { type, a: dragStart, b: node, valid: canAfford(builder, type) };
  }
  return { type, a: node, b: null, valid: canAfford(builder, type) };
}

/** All nodes that currently hold at least one part (for joint highlights). */
export function usedNodes(builder) {
  const set = new Set();
  for (const p of builder.parts) {
    set.add(nodeKey(p.a.col, p.a.row));
    if (p.b) set.add(nodeKey(p.b.col, p.b.row));
  }
  return set;
}
