// Physics discipline for FORTFALL (Matter.js).
// Fixed timestep 1/120 s, manual stepping (never the Matter Runner), a speed cap on
// fast bodies so nothing tunnels, and breakable constraints with impulse thresholds
// (Matter.js has none built in). Fortress bodies are settled then put to sleep at
// level start so the fort never collapses on its own — it only falls from real hits.
import { createRng } from './rng.js';

export const STEP_MS = 1000 / 120; // fixed step: 1/120 s
export const MAX_SPEED = 42; // px per step; caps projectile and debris (no tunnelling)
export const GRAVITY_Y = 1;

/** Create a Matter engine with sleeping enabled and default gravity. */
export function createPhysics() {
  const Matter = window.Matter;
  const engine = Matter.Engine.create({ enableSleeping: true });
  engine.gravity.y = GRAVITY_Y;
  engine.positionIterations = 8;
  engine.velocityIterations = 6;
  engine.constraintIterations = 3;
  return { Matter, engine, world: engine.world, breakables: [], ropes: [] };
}

/** Register a constraint that snaps when stretched past `threshold` px. */
export function makeBreakable(phys, constraint, threshold) {
  constraint._breakThreshold = threshold;
  constraint._restLength = constraint.length;
  phys.breakables.push(constraint);
  return constraint;
}

/** Register a rope constraint (only resists stretch, goes slack when loose). */
export function makeRope(phys, constraint) {
  constraint._restLength = constraint.length;
  constraint._isRope = true;
  phys.ropes.push(constraint);
  return constraint;
}

/** Clamp every dynamic body's speed to MAX_SPEED px/step. */
export function capSpeeds(phys) {
  const bodies = window.Matter.Composite.allBodies(phys.world);
  for (const b of bodies) {
    if (b.isStatic || b.isSleeping) continue;
    const sp = Math.hypot(b.velocity.x, b.velocity.y);
    if (sp > MAX_SPEED) {
      const k = MAX_SPEED / sp;
      window.Matter.Body.setVelocity(b, { x: b.velocity.x * k, y: b.velocity.y * k });
    }
    if (Math.abs(b.angularVelocity) > 0.6) {
      window.Matter.Body.setAngularVelocity(b, Math.sign(b.angularVelocity) * 0.6);
    }
  }
}

/** World position of a constraint endpoint (point is a body-local offset). */
function constraintWorld(body, point) {
  if (!body) return { x: point.x, y: point.y };
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: body.position.x + point.x * c - point.y * s,
    y: body.position.y + point.x * s + point.y * c,
  };
}

/** Check breakable constraints and ropes after a step. */
function checkConstraints(phys, onBreak) {
  const Matter = window.Matter;
  for (let i = phys.breakables.length - 1; i >= 0; i -= 1) {
    const c = phys.breakables[i];
    if (!c.bodyA || !c.bodyB) { phys.breakables.splice(i, 1); continue; }
    const a = constraintWorld(c.bodyA, c.pointA || { x: 0, y: 0 });
    const b = constraintWorld(c.bodyB, c.pointB || { x: 0, y: 0 });
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const stretch = Math.abs(len - (c._restLength || 0));
    if (stretch > c._breakThreshold) {
      Matter.Composite.remove(phys.world, c);
      phys.breakables.splice(i, 1);
      if (onBreak) onBreak(c, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
  for (const r of phys.ropes) {
    const a = constraintWorld(r.bodyA, r.pointA || { x: 0, y: 0 });
    const b = constraintWorld(r.bodyB, r.pointB || { x: 0, y: 0 });
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    // Rope only pulls when taut; slack means no force.
    r.stiffness = len > (r._restLength || 0) + 0.5 ? 1 : 0;
  }
}

/**
 * Step the engine `steps` times at the fixed timestep. `onBreak` is called with
 * (constraint, x, y) whenever a breakable joint snaps.
 */
export function stepPhysics(phys, steps, onBreak) {
  for (let i = 0; i < steps; i += 1) {
    window.Matter.Engine.update(phys.engine, STEP_MS);
    capSpeeds(phys);
    checkConstraints(phys, onBreak);
  }
}

/**
 * Let bodies settle for `steps` fixed steps, then put them to sleep so a stacked
 * fortress holds still until something really hits it. Returns a seeded RNG helper.
 */
export function settleAndSleep(phys, bodies, steps) {
  stepPhysics(phys, steps, null);
  for (const b of bodies) {
    window.Matter.Sleeping.set(b, true);
  }
}

/** Deterministic RNG for a level, from its seed. */
export function levelRng(seed) {
  return createRng(seed);
}
