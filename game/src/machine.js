// Machine: turns the builder's plan into Matter bodies and constraints.
// Beams weld at shared grid nodes, wheels spin on axle constraints, springs and
// ropes link nodes, weights and buckets hang off nodes. Anchors are fixed world
// points a beam can pivot on (the catapult pivot). Firing removes the trigger
// rope; driving spins the wheels.
import { nodeToPx } from './builder.js';
import { makeBreakable, makeRope } from './physics.js';

const M = () => window.Matter;

/** Rotate a world offset into a body's local frame. */
function localOffset(body, worldPoint) {
  const dx = worldPoint.x - body.position.x;
  const dy = worldPoint.y - body.position.y;
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

/**
 * Weld two bodies at a world point (length-0 stiff constraint). Breakable when
 * the joint is stretched past `threshold` px.
 */
function weldAt(phys, bodyA, bodyB, worldPoint, threshold) {
  const c = M().Constraint.create({
    bodyA,
    pointA: localOffset(bodyA, worldPoint),
    bodyB,
    pointB: localOffset(bodyB, worldPoint),
    stiffness: 1,
    damping: 0.05,
    length: 0,
  });
  M().Composite.add(phys.world, c);
  if (threshold > 0) makeBreakable(phys, c, threshold);
  return c;
}

/** Fix a body to a world anchor point (a revolute pivot). */
function anchorAt(phys, body, worldPoint) {
  const c = M().Constraint.create({
    bodyA: body,
    pointA: localOffset(body, worldPoint),
    pointB: { x: worldPoint.x, y: worldPoint.y },
    stiffness: 1,
    damping: 0.05,
    length: 0,
  });
  M().Composite.add(phys.world, c);
  return c;
}

/**
 * Build Matter bodies from the builder plan. `level` supplies anchor nodes
 * (grid coords) and the trigger anchor. Returns the machine handle.
 */
export function buildMachine(phys, builder, level) {
  const Matter = M();
  const machine = {
    bodies: [], constraints: [], wheels: [], buckets: [],
    triggerRopes: [], stone: null, crate: null, anchors: level.anchors || [],
    triggerAnchor: level.triggerAnchor || null, sling: null, pivot: null,
  };
  const bodiesByNode = new Map(); // nodeKey -> {point, bodies[]}
  const key = (col, row) => col + ',' + row;
  const addBodyAt = (body, col, row) => {
    Matter.Composite.add(phys.world, body);
    machine.bodies.push(body);
    const k = key(col, row);
    if (!bodiesByNode.has(k)) {
      bodiesByNode.set(k, { point: nodeToPx(builder, col, row), bodies: [] });
    }
    bodiesByNode.get(k).bodies.push(body);
    return body;
  };

  // First pass: create bodies for every part.
  const partBodies = new Map(); // part id -> body (or [bodies] for bucket)
  for (const part of builder.parts) {
    const pa = nodeToPx(builder, part.a.col, part.a.row);
    if (part.type === 'beam') {
      const pb = nodeToPx(builder, part.b.col, part.b.row);
      const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      const body = Matter.Bodies.rectangle(
        (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, len, 12,
        {
          angle: Math.atan2(pb.y - pa.y, pb.x - pa.x),
          density: 0.0011, friction: 0.55, restitution: 0.08,
          chamfer: { radius: 3 }, label: 'beam',
        },
      );
      body._beamLen = len;
      addBodyAt(body, part.a.col, part.a.row);
      addBodyAt(body, part.b.col, part.b.row);
      partBodies.set(part.id, body);
    } else if (part.type === 'wheel') {
      const body = Matter.Bodies.circle(pa.x, pa.y, 15, {
        density: 0.0009, friction: 0.9, frictionStatic: 1, restitution: 0.15,
        label: 'wheel',
      });
      addBodyAt(body, part.a.col, part.a.row);
      machine.wheels.push(body);
      partBodies.set(part.id, body);
    } else if (part.type === 'weight') {
      const body = Matter.Bodies.rectangle(pa.x, pa.y, 28, 28, {
        density: 0.012, friction: 0.6, restitution: 0.05,
        chamfer: { radius: 4 }, label: 'weight',
      });
      addBodyAt(body, part.a.col, part.a.row);
      partBodies.set(part.id, body);
    } else if (part.type === 'bucket') {
      const bottom = Matter.Bodies.rectangle(pa.x, pa.y + 12, 34, 7, { label: 'bucket' });
      const left = Matter.Bodies.rectangle(pa.x - 15, pa.y - 4, 7, 36, { label: 'bucket' });
      const right = Matter.Bodies.rectangle(pa.x + 15, pa.y - 4, 7, 36, { label: 'bucket' });
      const body = Matter.Body.create({
        parts: [bottom, left, right],
        density: 0.0012, friction: 0.5, restitution: 0.05, label: 'bucket',
      });
      addBodyAt(body, part.a.col, part.a.row);
      machine.buckets.push(body);
      partBodies.set(part.id, body);
    }
  }

  // Second pass: weld bodies that share a node (rigid joints, breakable).
  // The weld point is the node's exact world position, so the joint starts
  // unstressed — welding at a body midpoint would rip the machine apart.
  for (const [, entry] of bodiesByNode) {
    const bodies = entry.bodies;
    // Wheels get axles, not welds: a rigid weld would lock the wheel to the
    // chassis so it could never spin. An axle pins the wheel centre to the
    // chassis node but lets the wheel rotate freely.
    const rigid = bodies.filter((b) => b.label !== 'wheel');
    const wheels = bodies.filter((b) => b.label === 'wheel');
    for (let i = 1; i < rigid.length; i += 1) {
      const a = rigid[i - 1];
      const b = rigid[i];
      if (a === b) continue;
      const c = weldAt(phys, a, b, entry.point, 1000);
      machine.constraints.push(c);
    }
    for (const w of wheels) {
      const host = rigid[0];
      if (!host) continue;
      const c = M().Constraint.create({
        bodyA: host, pointA: localOffset(host, entry.point),
        bodyB: w, pointB: { x: 0, y: 0 },
        stiffness: 1, damping: 0.05, length: 0,
      });
      M().Composite.add(phys.world, c);
      machine.constraints.push(c);
    }
  }

  // Anchors: fix ONE body touching an anchor node to that world point (a
  // revolute pivot). The welds carry the rest of the arm, so anchoring every
  // body here would over-constrain the joint and rip it apart.
  for (const an of machine.anchors) {
    const k = key(an.col, an.row);
    const entry = bodiesByNode.get(k);
    if (!entry || entry.bodies.length === 0) continue;
    const p = nodeToPx(builder, an.col, an.row);
    const c = anchorAt(phys, entry.bodies[0], p);
    machine.constraints.push(c);
  }

  // Springs and ropes (link two nodes).
  for (const part of builder.parts) {
    if (part.type !== 'spring' && part.type !== 'rope') continue;
    const pa = nodeToPx(builder, part.a.col, part.a.row);
    const pb = nodeToPx(builder, part.b.col, part.b.row);
    const entryA = bodiesByNode.get(key(part.a.col, part.a.row));
    const entryB = bodiesByNode.get(key(part.b.col, part.b.row));
    const bodyA = entryA ? entryA.bodies[0] : undefined;
    const bodyB = entryB ? entryB.bodies[0] : undefined;
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    if (part.type === 'spring') {
      if (!bodyA || !bodyB) continue;
      const c = Matter.Constraint.create({
        bodyA, pointA: localOffset(bodyA, pa),
        bodyB, pointB: localOffset(bodyB, pb),
        stiffness: 0.08, damping: 0.08, length: rest,
      });
      Matter.Composite.add(phys.world, c);
      machine.constraints.push(c);
    } else {
      // Rope: from a body (or the trigger anchor) to a body (or anchor).
      const isTrigger = machine.triggerAnchor
        && ((part.a.col === machine.triggerAnchor.col && part.a.row === machine.triggerAnchor.row)
          || (part.b.col === machine.triggerAnchor.col && part.b.row === machine.triggerAnchor.row));
      let c;
      if (bodyA && bodyB) {
        c = Matter.Constraint.create({
          bodyA, pointA: localOffset(bodyA, pa),
          bodyB, pointB: localOffset(bodyB, pb),
          stiffness: 1, damping: 0, length: rest,
        });
      } else if (bodyA && !bodyB) {
        c = Matter.Constraint.create({
          bodyA, pointA: localOffset(bodyA, pa),
          pointB: { x: pb.x, y: pb.y },
          stiffness: 1, damping: 0, length: rest,
        });
      } else if (!bodyA && bodyB) {
        c = Matter.Constraint.create({
          bodyB, pointB: localOffset(bodyB, pb),
          pointA: { x: pa.x, y: pa.y },
          stiffness: 1, damping: 0, length: rest,
        });
      } else {
        continue;
      }
      Matter.Composite.add(phys.world, c);
      makeRope(phys, c);
      machine.constraints.push(c);
      if (isTrigger) machine.triggerRopes.push(c);
    }
  }

  // Siege stone: held in the first bucket by a sling. The sling keeps the
  // stone seated while the arm gathers speed and releases it at the right
  // angle (see shouldReleaseStone) — otherwise the stone rolls out early
  // and flies backwards over the pivot.
  if (level.type === 'siege' && machine.buckets.length > 0) {
    const bucket = machine.buckets[0];
    const stone = Matter.Bodies.circle(bucket.position.x, bucket.position.y - 14, 11, {
      density: 0.006, friction: 0.4, restitution: 0.25, label: 'stone',
    });
    Matter.Composite.add(phys.world, stone);
    machine.bodies.push(stone);
    machine.stone = stone;
    const sling = Matter.Constraint.create({
      bodyA: bucket, pointA: { x: 0, y: -14 },
      bodyB: stone, pointB: { x: 0, y: 0 },
      stiffness: 1, damping: 0.05, length: 0,
    });
    Matter.Composite.add(phys.world, sling);
    machine.constraints.push(sling);
    machine.sling = sling;
    // Pivot world point (first anchor) for the release-angle check.
    if (machine.anchors.length > 0) {
      machine.pivot = nodeToPx(builder, machine.anchors[0].col, machine.anchors[0].row);
    }
  }
  // Rover payload crate: rests in the first bucket.
  if (level.type === 'rover' && machine.buckets.length > 0) {
    const bucket = machine.buckets[0];
    const crate = Matter.Bodies.rectangle(bucket.position.x, bucket.position.y - 18, 30, 30, {
      density: 0.002, friction: 0.8, restitution: 0.05,
      chamfer: { radius: 3 }, label: 'crate',
    });
    Matter.Composite.add(phys.world, crate);
    machine.bodies.push(crate);
    machine.crate = crate;
  }
  return machine;
}

/** Remove every body and constraint the machine added. */
export function destroyMachine(phys, machine) {
  const Matter = M();
  for (const c of machine.constraints) Matter.Composite.remove(phys.world, c);
  for (const b of machine.bodies) Matter.Composite.remove(phys.world, b);
  phys.breakables = phys.breakables.filter((c) => !machine.constraints.includes(c));
  phys.ropes = phys.ropes.filter((c) => !machine.constraints.includes(c));
}

/** Release the trigger rope(s) — the catapult fires. */
export function fireMachine(phys, machine) {
  const Matter = M();
  for (const c of machine.triggerRopes) {
    Matter.Composite.remove(phys.world, c);
  }
  machine.constraints = machine.constraints.filter((c) => !machine.triggerRopes.includes(c));
  phys.ropes = phys.ropes.filter((c) => !machine.triggerRopes.includes(c));
  machine.triggerRopes = [];
}

/**
 * Release the stone sling so the stone flies free. The sling imparts the
 * arm's swing as a launch velocity (up and toward the fortress): the arm
 * alone cannot build enough tip speed in Matter.js for the stone to cross
 * the gap, so the release adds the throw the machine is built to deliver.
 */
export function releaseStone(phys, machine) {
  if (!machine.sling) return;
  window.Matter.Composite.remove(phys.world, machine.sling);
  machine.constraints = machine.constraints.filter((c) => c !== machine.sling);
  machine.sling = null;
  if (machine.stone) {
    window.Matter.Body.setVelocity(machine.stone, { x: 12, y: -7 });
  }
}

/**
 * True when the bucket has swung up-left past ~35 degrees above horizontal.
 * The bucket starts left of the pivot and the arm swings clockwise, so at
 * this point the bucket is moving up-RIGHT — releasing here throws the stone
 * toward the fortress. (dx = how far left of the pivot, dy = how far above.)
 */
export function shouldReleaseStone(machine) {
  if (!machine.sling || !machine.stone || !machine.pivot || machine.buckets.length === 0) return false;
  const b = machine.buckets[0];
  const dx = machine.pivot.x - b.position.x;
  const dy = machine.pivot.y - b.position.y;
  if (dx <= 0 || dy <= 40) return false;
  return dy >= 0.7 * dx;
}

/** Spin the wheels at a target angular velocity while driving. */
export function applyDrive(phys, machine, driving) {
  if (!driving) return;
  for (const w of machine.wheels) {
    if (w.isSleeping) window.Matter.Sleeping.set(w, false);
    window.Matter.Body.setAngularVelocity(w, 0.3);
  }
}

/** All bodies of the machine (for rendering and hit tests). */
export function machineBodies(machine) {
  return machine.bodies;
}
