// Fortress: a stack of stone and wood blocks the siege must topple. Blocks are
// dynamic Matter bodies — they settle and sleep at level start, and only wake
// and fall apart from real hits. Destruction is measured against each block's
// starting pose, so a block counts as toppled when it has really moved.
import { createRng } from './rng.js';

/**
 * Build a fortress from a spec {x, baseY, cols, rows, blockW, blockH, seed}.
 * Returns {blocks, start} where start holds each block's starting pose.
 */
export function buildFortress(phys, spec) {
  const Matter = window.Matter;
  const rng = createRng(spec.seed || 1);
  const blocks = [];
  const start = [];
  const { x, baseY, cols, rows, blockW, blockH } = spec;
  for (let r = 0; r < rows; r += 1) {
    const y = baseY - blockH / 2 - r * blockH;
    // Alternate a full row and a row with a gap, so the fort has weak points.
    const rowCols = r % 2 === 1 ? cols - 1 : cols;
    const xOff = r % 2 === 1 ? blockW / 2 : 0;
    for (let c = 0; c < rowCols; c += 1) {
      const bx = x + xOff + c * blockW;
      const isStone = rng.next() < 0.6;
      const b = Matter.Bodies.rectangle(bx, y, blockW - 2, blockH - 2, {
        density: isStone ? 0.001 : 0.0008,
        friction: 0.4,
        restitution: 0.05,
        chamfer: { radius: 2 },
        label: isStone ? 'stone' : 'wood',
      });
      Matter.Composite.add(phys.world, b);
      blocks.push(b);
      start.push({ x: b.position.x, y: b.position.y, angle: b.angle });
    }
  }
  // The keep: a heavier crown block on top that counts double.
  const keep = Matter.Bodies.rectangle(
    x + (cols * blockW) / 2 - blockW / 2, baseY - blockH / 2 - rows * blockH,
    blockW, blockH,
    { density: 0.0016, friction: 0.4, restitution: 0.05, label: 'keep' },
  );
  Matter.Composite.add(phys.world, keep);
  blocks.push(keep);
  start.push({ x: keep.position.x, y: keep.position.y, angle: keep.angle });
  return { blocks, start };
}

/** Remove fortress bodies from the world. */
export function destroyFortress(phys, fort) {
  for (const b of fort.blocks) window.Matter.Composite.remove(phys.world, b);
}

/**
 * Destruction fraction: share of blocks that moved >25 px, rotated >0.4 rad,
 * or fell below the base line. The keep counts double.
 */
export function fortressStats(fort, baseY) {
  let toppled = 0;
  let total = 0;
  for (let i = 0; i < fort.blocks.length; i += 1) {
    const b = fort.blocks[i];
    const s = fort.start[i];
    const moved = Math.hypot(b.position.x - s.x, b.position.y - s.y);
    const turned = Math.abs(b.angle - s.angle);
    const fell = b.position.y > baseY + 30;
    const weight = b.label === 'keep' ? 2 : 1;
    total += weight;
    if (moved > 25 || turned > 0.4 || fell) toppled += weight;
  }
  return { toppled, total, frac: total > 0 ? toppled / total : 0 };
}
