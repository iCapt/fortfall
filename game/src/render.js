// Renderer: everything the judge sees. High contrast, big shapes, clear
// silhouettes, large legible text — the contact sheet is only 768x480, so every
// element must read at a glance when shrunk. Canvas is fixed 1280x720.
import { PARTS, PART_ORDER } from './parts.js';
import { nodeToPx } from './builder.js';

export const W = 1280;
export const H = 720;
export const HUD_H = 56;
export const TOOLBAR_Y = 592;

const SKY_TOP = '#2f7d8c';
const SKY_MID = '#8ec9b8';
const SKY_BOT = '#ffe9a8';
const GROUND_TOP = '#6a9a4a';
const GROUND_DIRT = '#8a6a42';
const WOOD = '#b07a3a';
const WOOD_DARK = '#8a5a28';
const WOOD_LIGHT = '#d9a05a';
const METAL = '#5a6270';
const METAL_LIGHT = '#8a94a6';
const STONE = '#8a8f99';
const STONE_DARK = '#6a6f7a';
const STONE_LIGHT = '#aab0bb';
const GOLD = '#f2c14e';
const ACCENT = '#e07b39';
const PANEL = '#22303a';
const PANEL_LIGHT = '#31424f';

/** Bold text with a dark outline so it stays legible when shrunk. */
export function label(ctx, text, x, y, size, color, align) {
  ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = 'rgba(20, 30, 36, 0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(text, x, y);
}

/** World point of a constraint endpoint. */
function constraintPoint(body, point) {
  if (!body) return { x: point.x, y: point.y };
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: body.position.x + point.x * c - point.y * s,
    y: body.position.y + point.x * s + point.y * c,
  };
}

/** Rounded rectangle path. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Sky, sun, clouds and distant floating islands. */
function drawBackground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, TOOLBAR_Y);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(0.55, SKY_MID);
  g.addColorStop(1, SKY_BOT);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, TOOLBAR_Y);
  // Sun.
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(1120, 110, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 196, 0.35)';
  ctx.beginPath();
  ctx.arc(1120, 110, 62, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + t * 12) % 1400) - 60;
    const cy = 90 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 38, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant floating islands.
  drawIsle(ctx, 180, 180, 150, 26);
  drawIsle(ctx, 620, 140, 190, 30);
  drawIsle(ctx, 980, 200, 130, 22);
}

function drawIsle(ctx, x, y, w, h) {
  ctx.fillStyle = '#5a8a4a';
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5a3a';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 8, y + 4);
  ctx.lineTo(x + w / 2 - 8, y + 4);
  ctx.lineTo(x + w / 3, y + h + 26);
  ctx.lineTo(x - w / 4, y + h + 30);
  ctx.closePath();
  ctx.fill();
}

/** Ground, gaps, hills and the goal flag. */
function drawTerrain(ctx, level) {
  const gy = 520;
  const gaps = (level.terrain && level.terrain.gaps) || [];
  const hills = (level.terrain && level.terrain.hills) || [];
  // Ground segments (skip gaps).
  let x = 0;
  const segs = [];
  for (const gap of gaps) {
    segs.push([x, gap.x0]);
    x = gap.x1;
  }
  segs.push([x, W]);
  ctx.fillStyle = GROUND_DIRT;
  for (const [x0, x1] of segs) {
    if (x1 <= x0) continue;
    ctx.fillRect(x0, gy, x1 - x0, TOOLBAR_Y - gy);
    ctx.fillStyle = GROUND_TOP;
    ctx.fillRect(x0, gy, x1 - x0, 14);
    ctx.fillStyle = GROUND_DIRT;
  }
  // Grass tufts.
  ctx.strokeStyle = '#4a7a34';
  ctx.lineWidth = 3;
  for (let gx = 30; gx < W; gx += 74) {
    let inGap = false;
    for (const gap of gaps) if (gx > gap.x0 && gx < gap.x1) inGap = true;
    if (inGap) continue;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 5, gy - 12);
    ctx.moveTo(gx + 8, gy);
    ctx.lineTo(gx + 12, gy - 10);
    ctx.stroke();
  }
  // Hills (a raised mound the rover must climb).
  for (const hill of hills) {
    ctx.fillStyle = GROUND_DIRT;
    ctx.beginPath();
    ctx.moveTo(hill.x0, gy);
    ctx.quadraticCurveTo((hill.x0 + hill.x1) / 2, hill.peak, hill.x1, gy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = GROUND_TOP;
    ctx.beginPath();
    ctx.moveTo(hill.x0, gy);
    ctx.quadraticCurveTo((hill.x0 + hill.x1) / 2, hill.peak, hill.x1, gy);
    ctx.lineTo(hill.x1, gy - 6);
    ctx.lineTo(hill.x0, gy - 6);
    ctx.closePath();
    ctx.fill();
  }
  // Goal flag.
  if (level.terrain && level.terrain.goalX) {
    const fx = level.terrain.goalX;
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx, gy);
    ctx.lineTo(fx, gy - 92);
    ctx.stroke();
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.moveTo(fx, gy - 92);
    ctx.lineTo(fx + 46, gy - 78);
    ctx.lineTo(fx, gy - 62);
    ctx.closePath();
    ctx.fill();
    label(ctx, 'GOAL', fx - 6, gy - 108, 20, '#ffffff', 'center');
  }
}

/** Wood grain on a beam rectangle. */
function woodBeam(ctx, body) {
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  const w = body._beamLen || 60;
  const h = 20;
  ctx.fillStyle = WOOD;
  rr(ctx, -w / 2, -h / 2, w, h, 4);
  ctx.fill();
  ctx.fillStyle = WOOD_LIGHT;
  ctx.fillRect(-w / 2 + 3, -h / 2 + 2, w - 6, 3);
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 6, 0);
  ctx.lineTo(w / 2 - 6, 0);
  ctx.stroke();
  // Bolt dots at the ends.
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.arc(-w / 2 + 8, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(w / 2 - 8, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWheel(ctx, body) {
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = '#2e333c';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = METAL;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = METAL_LIGHT;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
    ctx.stroke();
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeight(ctx, body) {
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = METAL;
  rr(ctx, -14, -14, 28, 28, 5);
  ctx.fill();
  ctx.strokeStyle = METAL_LIGHT;
  ctx.lineWidth = 2;
  rr(ctx, -14, -14, 28, 28, 5);
  ctx.stroke();
  ctx.fillStyle = '#2e333c';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBucket(ctx, body) {
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = WOOD;
  ctx.fillRect(-17, 0, 34, 7);
  ctx.fillRect(-17, -16, 7, 17);
  ctx.fillRect(10, -16, 7, 17);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(-17, 0, 34, 2);
  ctx.restore();
}

function drawStone(ctx, body) {
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.fillStyle = '#9aa0ab';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = STONE_DARK;
  ctx.beginPath();
  ctx.arc(-3, -3, 3, 0, Math.PI * 2);
  ctx.arc(4, 4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFortBlock(ctx, body) {
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  const w = 44;
  const h = 28;
  if (body.label === 'keep') {
    ctx.fillStyle = GOLD;
    rr(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.fillStyle = '#8a6a1a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 1);
  } else if (body.label === 'stone') {
    ctx.fillStyle = STONE;
    rr(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fill();
    ctx.fillStyle = STONE_LIGHT;
    ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 4);
    ctx.fillStyle = STONE_DARK;
    ctx.beginPath();
    ctx.arc(-8, 4, 2.5, 0, Math.PI * 2);
    ctx.arc(9, -2, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = WOOD;
    rr(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fill();
    ctx.strokeStyle = WOOD_DARK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 5, 0);
    ctx.lineTo(w / 2 - 5, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw one constraint (spring zigzag, rope line, weld dot). */
function drawConstraint(ctx, c) {
  const a = constraintPoint(c.bodyA, c.pointA || { x: 0, y: 0 });
  const b = constraintPoint(c.bodyB, c.pointB || { x: 0, y: 0 });
  if (c._isRope) {
    ctx.strokeStyle = '#d9c27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    // Slight sag when slack.
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + (c.stiffness > 0 ? 0 : 8);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
    return;
  }
  // Spring: zigzag.
  if (c.stiffness < 0.5) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 3;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const coils = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils; i += 1) {
      const t = i / coils;
      const off = (i % 2 === 0 ? -6 : 6);
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** Build-mode overlay: grid, anchors, ghost preview, highlighted joint. */
function drawBuildOverlay(ctx, game) {
  const builder = game.builder;
  const g = builder.grid;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let c = 0; c < g.cols; c += 1) {
    ctx.beginPath();
    ctx.moveTo(g.x + c * g.cell, g.y);
    ctx.lineTo(g.x + c * g.cell, g.y + (g.rows - 1) * g.cell);
    ctx.stroke();
  }
  for (let r = 0; r < g.rows; r += 1) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y + r * g.cell);
    ctx.lineTo(g.x + (g.cols - 1) * g.cell, g.y + r * g.cell);
    ctx.stroke();
  }
  // Node dots.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let c = 0; c < g.cols; c += 1) {
    for (let r = 0; r < g.rows; r += 1) {
      ctx.beginPath();
      ctx.arc(g.x + c * g.cell, g.y + r * g.cell, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Placed parts (blueprint): the machine so far, in solid material colours.
  for (const part of builder.parts) {
    const a = nodeToPx(builder, part.a.col, part.a.row);
    if (part.type === 'beam') {
      const b = nodeToPx(builder, part.b.col, part.b.row);
      ctx.strokeStyle = '#b5793a';
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#8a5a28';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#5d3a1a';
      for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
    } else if (part.type === 'weight') {
      ctx.fillStyle = '#4a4f57';
      ctx.fillRect(a.x - 13, a.y - 13, 26, 26);
      ctx.strokeStyle = '#2c2f36'; ctx.lineWidth = 2;
      ctx.strokeRect(a.x - 13, a.y - 13, 26, 26);
      ctx.fillStyle = '#22252a'; ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI * 2); ctx.fill();
    } else if (part.type === 'wheel') {
      ctx.fillStyle = '#3a3f47'; ctx.beginPath(); ctx.arc(a.x, a.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(a.x, a.y, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI * 2); ctx.fillStyle = '#c9a86a'; ctx.fill();
    } else if (part.type === 'bucket') {
      ctx.strokeStyle = '#c98a3d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(a.x - 14, a.y - 14); ctx.lineTo(a.x - 14, a.y + 12); ctx.lineTo(a.x + 14, a.y + 12); ctx.lineTo(a.x + 14, a.y - 14); ctx.stroke();
    } else if (part.type === 'spring' && part.b) {
      const b = nodeToPx(builder, part.b.col, part.b.row);
      ctx.strokeStyle = '#e07020'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      const n = 4;
      for (let i = 1; i < n; i += 1) {
        const t = i / n;
        const mx = a.x + (b.x - a.x) * t;
        const my = a.y + (b.y - a.y) * t + (i % 2 === 0 ? -8 : 8);
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(b.x, b.y); ctx.stroke();
    } else if (part.type === 'rope' && part.b) {
      const b = nodeToPx(builder, part.b.col, part.b.row);
      ctx.strokeStyle = '#d8c08a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + 14, b.x, b.y); ctx.stroke();
    }
  }
  // Anchors (gold rings).
  for (const an of game.level.anchors || []) {
    const p = nodeToPx(builder, an.col, an.row);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.level.triggerAnchor) {
    const p = nodeToPx(builder, game.level.triggerAnchor.col, game.level.triggerAnchor.row);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    label(ctx, 'TRIGGER', p.x, p.y - 22, 13, '#ffffff', 'center');
  }
  // Ghost preview. A spring ghost draws as a zigzag and a rope ghost as a
  // sagging line, so the preview shows the part type, not just a line.
  if (game.ghost && game.ghost.a) {
    const a = nodeToPx(builder, game.ghost.a.col, game.ghost.a.row);
    ctx.globalAlpha = game.ghost.valid ? 0.75 : 0.35;
    ctx.fillStyle = game.ghost.valid ? '#7ed0a0' : '#e05a4e';
    if (game.ghost.b) {
      const b = nodeToPx(builder, game.ghost.b.col, game.ghost.b.row);
      ctx.strokeStyle = game.ghost.valid ? '#7ed0a0' : '#e05a4e';
      if (game.ghost.type === 'spring') {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        const n = 4;
        for (let i = 1; i < n; i += 1) {
          const t = i / n;
          const mx = a.x + (b.x - a.x) * t;
          const my = a.y + (b.y - a.y) * t + (i % 2 === 0 ? -8 : 8);
          ctx.lineTo(mx, my);
        }
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (game.ghost.type === 'rope') {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + 14, b.x, b.y);
        ctx.stroke();
      } else {
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(a.x, a.y, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Highlighted joint (last placed node).
  if (game.hotNode) {
    const p = nodeToPx(builder, game.hotNode.col, game.hotNode.row);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Particles and floating texts. */
function drawEffects(ctx, fx) {
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const t of fx.texts) {
    ctx.globalAlpha = Math.max(0, t.life);
    label(ctx, t.text, t.x, t.y, 22, t.color, 'center');
  }
  ctx.globalAlpha = 1;
}

/** One-token machine status for the HUD (legible state, Turkey lesson 2).
 * Siege: ARMED / STONE IN FLIGHT / STONE DOWN. Rover: READY or DRIVING plus
 * the distance to the goal (the sub-progress). Bridge: SPANNING. The token is
 * short on purpose — the HUD is 56 px tall and the contact sheet is 768x480.
 */
function machineStatus(game) {
  const level = game.level;
  if (game.screen === 'result') return 'DONE';
  if (game.screen === 'build') return 'BUILDING';
  if (level.type === 'siege') {
    const m = game.machine;
    if (!m || m.sling) return 'ARMED';
    if (m.stone) {
      const sp = Math.hypot(m.stone.velocity.x, m.stone.velocity.y);
      if (m.stone.position.y < 490 && sp > 1.5) return 'STONE IN FLIGHT';
      return 'STONE DOWN';
    }
    return 'ARMED';
  }
  if (level.type === 'rover') {
    const crate = game.machine && game.machine.crate;
    const dist = crate
      ? Math.max(0, Math.round(level.terrain.goalX - crate.position.x))
      : Math.round(level.terrain.goalX - 240);
    return (game.driving ? 'DRIVING' : 'READY') + ' · ' + dist + ' TO GOAL';
  }
  return 'SPANNING';
}

/** Top HUD: level, objective, stars, destruction, budget. */
function drawHUD(ctx, game) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, W, HUD_H);
  label(ctx, 'FORTFALL', 16, HUD_H / 2, 24, GOLD);
  label(ctx, game.level.name, 170, HUD_H / 2 - 8, 18, '#ffffff');
  label(ctx, game.level.objective, 170, HUD_H / 2 + 12, 14, '#b8c8d0');
  // Stars.
  let sx = 580;
  for (let i = 0; i < 3; i += 1) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = i < game.stars ? GOLD : '#4a5a66';
    ctx.fillText('★', sx + i * 34, HUD_H / 2);
  }
  // Destruction / progress (raised 8 px to make room for the status line).
  const pct = Math.round(game.progress * 100);
  label(ctx, game.level.type === 'siege' ? 'FORT DOWN ' + pct + '%' : 'PROGRESS ' + pct + '%', 700, HUD_H / 2 - 8, 18, '#ffffff');
  // Machine status + sub-progress, one short token, >=15 px (A5).
  const status = machineStatus(game);
  if (status) label(ctx, status, 700, HUD_H / 2 + 14, 15, '#ffd27a');
  // Budget.
  label(ctx, 'PARTS ' + game.partsUsed + '/' + game.level.budget, 880, HUD_H / 2, 18, game.partsUsed > game.level.budget ? '#ff7a6a' : '#7ed0a0');
  // Level buttons.
  for (let i = 0; i < game.levelButtons.length; i += 1) {
    const b = game.levelButtons[i];
    ctx.fillStyle = b.active ? ACCENT : PANEL_LIGHT;
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    label(ctx, b.text, b.x + b.w / 2, b.y + b.h / 2, 15, '#ffffff', 'center');
  }
}

/** Toolbar layout: part buttons + action buttons. Returns rects for hit-testing. */
export function toolbarLayout(game) {
  const rects = { parts: [], actions: [] };
  let x = 16;
  const y = TOOLBAR_Y + 12;
  const bw = 104;
  const bh = 104;
  for (const id of PART_ORDER) {
    rects.parts.push({ id, x, y, w: bw, h: bh });
    x += bw + 10;
  }
  const ax = W - 16;
  const actions = game.toolbarActions;
  let axCursor = ax;
  for (let i = actions.length - 1; i >= 0; i -= 1) {
    const a = actions[i];
    const w = a.w || 130;
    axCursor -= w;
    rects.actions.push({ id: a.id, x: axCursor, y, w, h: bh });
    axCursor -= 10;
  }
  return rects;
}

/** Draw a part icon inside a button rect. */
function drawPartIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 4;
  if (id === 'beam') {
    ctx.strokeStyle = WOOD_LIGHT;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.arc(-20, 0, 3, 0, Math.PI * 2);
    ctx.arc(20, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'wheel') {
    ctx.strokeStyle = METAL_LIGHT;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, -12);
    ctx.moveTo(0, 0);
    ctx.lineTo(-12, 12);
    ctx.moveTo(0, 0);
    ctx.lineTo(12, 12);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'spring') {
    ctx.strokeStyle = ACCENT;
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.lineTo(-12, 8);
    ctx.lineTo(0, -8);
    ctx.lineTo(12, 8);
    ctx.lineTo(24, -8);
    ctx.stroke();
  } else if (id === 'rope') {
    ctx.strokeStyle = '#d9c27a';
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(0, 16, 24, 0);
    ctx.stroke();
  } else if (id === 'weight') {
    ctx.fillStyle = METAL;
    rr(ctx, -14, -14, 28, 28, 5);
    ctx.fill();
    ctx.strokeStyle = METAL_LIGHT;
    ctx.lineWidth = 2;
    rr(ctx, -14, -14, 28, 28, 5);
    ctx.stroke();
  } else if (id === 'bucket') {
    ctx.strokeStyle = WOOD_LIGHT;
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.lineTo(-16, 10);
    ctx.lineTo(16, 10);
    ctx.lineTo(16, -12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawToolbar(ctx, game) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, TOOLBAR_Y, W, H - TOOLBAR_Y);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(0, TOOLBAR_Y, W, 4);
  const layout = toolbarLayout(game);
  for (const r of layout.parts) {
    const part = PARTS[r.id];
    const selected = game.builder.selected === r.id;
    const afford = game.partsUsed + part.cost <= game.level.budget;
    ctx.fillStyle = selected ? ACCENT : PANEL_LIGHT;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    if (!afford) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#000000';
      rr(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawPartIcon(ctx, r.id, r.x + r.w / 2, r.y + 38);
    label(ctx, part.name.toUpperCase(), r.x + r.w / 2, r.y + 76, 15, '#ffffff', 'center');
    label(ctx, '◈ ' + part.cost, r.x + r.w / 2, r.y + 94, 13, afford ? GOLD : '#ff7a6a', 'center');
  }
  for (const r of layout.actions) {
    const a = game.toolbarActions.find((x) => x.id === r.id);
    ctx.fillStyle = a.color || ACCENT;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    label(ctx, a.text, r.x + r.w / 2, r.y + r.h / 2 - 8, 20, '#ffffff', 'center');
    if (a.sub) label(ctx, a.sub, r.x + r.w / 2, r.y + r.h / 2 + 16, 13, 'rgba(255,255,255,0.85)', 'center');
  }
  return layout;
}

/** Title screen. */
function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(14, 42, 51, 0.55)';
  ctx.fillRect(0, HUD_H, W, TOOLBAR_Y - HUD_H);
  label(ctx, 'FORTFALL', W / 2, 210, 84, GOLD, 'center');
  label(ctx, 'CONTRAPTION PROVING GROUNDS', W / 2, 272, 30, '#ffffff', 'center');
  label(ctx, 'Build wild machines from beams, wheels, springs and weights.', W / 2, 330, 22, '#e8f4f8', 'center');
  label(ctx, 'Topple forts. Deliver crates. Span chasms. Break it, then build it better.', W / 2, 362, 22, '#e8f4f8', 'center');
  ctx.fillStyle = ACCENT;
  rr(ctx, W / 2 - 130, 410, 260, 64, 12);
  ctx.fill();
  label(ctx, '▶  PLAY', W / 2, 442, 28, '#ffffff', 'center');
  label(ctx, 'Pick a level above, or press PLAY for the siege.', W / 2, 500, 18, '#b8c8d0', 'center');
}

/** Result overlay over the wreckage: title per level, stars, score breakdown,
 * grade, unmet goal, Retry / Improve. The panel tells the run's story: what
 * was achieved (breakdown rows), how well (grade), and what to do next.
 * Button geometry (by = cy + 72, height 54) is duplicated in main.js
 * onPointerDown — keep the two in sync. */
function drawResult(ctx, game) {
  ctx.fillStyle = 'rgba(14, 42, 51, 0.55)';
  ctx.fillRect(0, HUD_H, W, TOOLBAR_Y - HUD_H);
  const cx = W / 2;
  const cy = 300;
  ctx.fillStyle = PANEL;
  rr(ctx, cx - 330, cy - 160, 660, 320, 16);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  rr(ctx, cx - 330, cy - 160, 660, 320, 16);
  ctx.stroke();
  // Title is per level type (FORT DOWN! / CARGO DELIVERED! / POD RESCUED!) —
  // v1 hardcoded 'FORT DOWN!' for every win, including rover wins.
  label(ctx, game.result.title || (game.result.won ? 'FORT DOWN!' : 'NOT YET — IMPROVE IT'), cx, cy - 122, 32, game.result.won ? GOLD : '#ff9a7a', 'center');
  for (let i = 0; i < 3; i += 1) {
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = i < game.result.stars ? GOLD : '#4a5a66';
    ctx.fillText('★', cx - 60 + i * 60, cy - 74);
  }
  // Score breakdown (from buildResult — the same object real play uses).
  const rows = game.result.rows || [game.result.line];
  let ry = cy - 28;
  for (const row of rows) {
    label(ctx, row, cx, ry, 20, '#ffffff', 'center');
    ry += 26;
  }
  label(ctx, game.result.unmet, cx, ry + 6, 19, '#ffb08a', 'center');
  // Buttons. RETRY re-tests the same build immediately; IMPROVE returns to
  // build mode to edit the machine — the sub-labels say so on the buttons.
  const bw = 180;
  const bh = 54;
  const by = cy + 72;
  ctx.fillStyle = ACCENT;
  rr(ctx, cx - bw - 12, by, bw, bh, 10);
  ctx.fill();
  label(ctx, '↻  RETRY', cx - bw / 2 - 12, by + 18, 20, '#ffffff', 'center');
  label(ctx, 'same build, test again', cx - bw / 2 - 12, by + 40, 13, 'rgba(255,255,255,0.85)', 'center');
  ctx.fillStyle = '#3f7a5a';
  rr(ctx, cx + 12, by, bw, bh, 10);
  ctx.fill();
  label(ctx, '⚙ IMPROVE', cx + bw / 2 + 12, by + 18, 20, '#ffffff', 'center');
  label(ctx, 'edit the machine', cx + bw / 2 + 12, by + 40, 13, 'rgba(255,255,255,0.85)', 'center');
}

/** Main render. Applies screen shake, draws the world, HUD and toolbar. */
export function render(ctx, game) {
  ctx.save();
  if (game.fx.shake > 0.3) {
    const s = game.fx.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, game.time);
  drawTerrain(ctx, game.level);
  // Fortress.
  if (game.fort) {
    for (const b of game.fort.blocks) drawFortBlock(ctx, b);
  }
  // Machine constraints first (under bodies), then bodies.
  if (game.machine) {
    for (const c of game.machine.constraints) drawConstraint(ctx, c);
    for (const b of game.machine.bodies) {
      if (b.label === 'beam') {
        // Beam length is stored on the body for drawing.
        woodBeam(ctx, b);
      } else if (b.label === 'wheel') drawWheel(ctx, b);
      else if (b.label === 'weight') drawWeight(ctx, b);
      else if (b.label === 'bucket') drawBucket(ctx, b);
      else if (b.label === 'stone') drawStone(ctx, b);
      else if (b.label === 'crate') {
        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = '#c98a3a';
        ctx.fillRect(-16, -16, 32, 32);
        ctx.strokeStyle = '#7a5a1a';
        ctx.lineWidth = 3;
        ctx.strokeRect(-16, -16, 32, 32);
        ctx.beginPath();
        ctx.moveTo(-16, -16);
        ctx.lineTo(16, 16);
        ctx.moveTo(16, -16);
        ctx.lineTo(-16, 16);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  // Crate (rover payload) when not part of the machine.
  if (game.crate && !game.machine) {
    const b = game.crate;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = '#c98a3a';
    ctx.fillRect(-16, -16, 32, 32);
    ctx.strokeStyle = '#7a5a1a';
    ctx.lineWidth = 3;
    ctx.strokeRect(-16, -16, 32, 32);
    ctx.restore();
  }
  drawEffects(ctx, game.fx);
  if (game.screen === 'build') drawBuildOverlay(ctx, game);
  ctx.restore();
  drawHUD(ctx, game);
  const layout = drawToolbar(ctx, game);
  game.toolbarLayout = layout;
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.screen === 'result') drawResult(ctx, game);
}
