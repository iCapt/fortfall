// FORTFALL — Contraption Proving Grounds. Boot, game loop, state machine,
// level loading, input wiring and scoring. The game is a physics sandbox:
// build machines from parts on a grid, then test them (siege / rover / bridge).
import { createPhysics, stepPhysics, settleAndSleep } from './physics.js';
import { createBuilder, placePart, removePartAt, clearBuild, ghostFor, partsUsed, budgetLeft, nodeToPx, pxToNode } from './builder.js';
import { buildMachine, destroyMachine, fireMachine, applyDrive, releaseStone, shouldReleaseStone } from './machine.js';
import { LEVELS, getLevel, starsFor, GROUND_Y } from './levels.js';
import { buildFortress, destroyFortress, fortressStats } from './fortress.js';
import { createEffects, addBurst, addText, addShake, updateEffects } from './effects.js';
import { recordRun, recordsLine } from './records.js';
import { createAudio, playSound } from './audio.js';
import { render, toolbarLayout, W, H } from './render.js';
import { attachInput, inRect } from './input.js';
import { stageShot, teardownMachine } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  phys: createPhysics(),
  builder: null,
  level: LEVELS[0],
  fort: null,
  machine: null,
  ground: [],
  crate: null,
  screen: 'title',
  stars: 0,
  progress: 0,
  partsUsed: 0,
  fx: createEffects(),
  audio: createAudio(),
  time: 0,
  ghost: null,
  hotNode: null,
  dragStart: null,
  driving: false,
  testSteps: 0,
  testLimit: 720,
  result: null,
  banner: null, // set-piece banner, e.g. 'FORT BREACHED!' once the siege passes 50%
  toolbarActions: [],
  levelButtons: [],
  shotMode: false,
  status: document.getElementById('status'),
};

/** Static terrain bodies for the current level (ground segments, hills). */
function buildTerrain(phys, level) {
  const Matter = window.Matter;
  const bodies = [];
  const gy = GROUND_Y;
  const gaps = (level.terrain && level.terrain.gaps) || [];
  let x = 0;
  const segs = [];
  for (const gap of gaps) {
    segs.push([x, gap.x0]);
    x = gap.x1;
  }
  segs.push([x, W]);
  for (const [x0, x1] of segs) {
    if (x1 - x0 < 4) continue;
    const b = Matter.Bodies.rectangle((x0 + x1) / 2, gy + 60, x1 - x0, 120, {
      isStatic: true, friction: 0.9, label: 'ground',
    });
    Matter.Composite.add(phys.world, b);
    bodies.push(b);
  }
  for (const hill of (level.terrain && level.terrain.hills) || []) {
    const hw = hill.x1 - hill.x0;
    const hh = gy - hill.peak;
    const b = Matter.Bodies.trapezoid((hill.x0 + hill.x1) / 2, gy - hh / 2 + 6, hw, hh, 0.45, {
      isStatic: true, friction: 0.9, label: 'ground',
    });
    Matter.Composite.add(phys.world, b);
    bodies.push(b);
  }
  return bodies;
}

function clearTerrain() {
  for (const b of game.ground) window.Matter.Composite.remove(game.phys.world, b);
  game.ground = [];
}

/** Break callback: a joint snapped — burst + shake + sound. */
game.onBreak = (constraint, x, y) => {
  addBurst(game.fx, x, y, { count: 12, colors: ['#c9a06a', '#8a6a42', '#e8d8b0'], speed: 2.5 });
  addShake(game.fx, 3);
  playSound(game.audio, 'thud');
};

/** Load a level: fresh builder, terrain, fortress; screen goes to build. */
game.loadLevel = function loadLevel(id) {
  teardownMachine(game);
  if (game.fort) {
    destroyFortress(game.phys, game.fort);
    game.fort = null;
  }
  clearTerrain();
  game.level = getLevel(id);
  game.builder = createBuilder(game.level.grid, game.level.budget);
  game.ground = buildTerrain(game.phys, game.level);
  game.screen = 'build';
  game.stars = 0;
  game.progress = 0;
  game.partsUsed = 0;
  game.driving = false;
  game.testSteps = 0;
  game.result = null;
  game.banner = null;
  game.ghost = null;
  game.hotNode = null;
  if (game.level.type === 'siege') {
    game.fort = buildFortress(game.phys, game.level.fortress);
    settleAndSleep(game.phys, game.fort.blocks, 90);
  }
  refreshActions();
  updateLevelButtons();
};

/** Toolbar action buttons for the current screen and level. */
function refreshActions() {
  if (game.screen === 'build') {
    const verb = game.level.type === 'siege' ? 'FIRE' : game.level.type === 'rover' ? 'DRIVE' : 'SEND';
    game.toolbarActions = [
      { id: 'test', text: verb, sub: 'test it', color: '#e07b39', w: 150 },
      { id: 'clear', text: 'CLEAR', sub: 'start over', color: '#5a6a76', w: 120 },
    ];
  } else if (game.screen === 'testing') {
    game.toolbarActions = [
      { id: 'reset', text: 'RESET', sub: 'back to build', color: '#5a6a76', w: 140 },
    ];
    if (game.level.type === 'rover') {
      game.toolbarActions.unshift({
        id: 'drive', text: game.driving ? 'STOP' : 'DRIVE', sub: 'hold to roll', color: '#3f7a5a', w: 130,
      });
    }
  } else {
    game.toolbarActions = [];
  }
}

/** Level-switch buttons in the HUD (right-aligned, compact). */
function updateLevelButtons() {
  game.levelButtons = [];
  let x = W - 16;
  for (let i = LEVELS.length - 1; i >= 0; i -= 1) {
    const l = LEVELS[i];
    const label = l.type === 'siege' ? 'SIEGE' : l.type === 'rover' ? 'ROVER' : 'BRIDGE';
    const w = 72;
    x -= w;
    game.levelButtons[i] = { x, y: 10, w, h: 36, text: label, active: l.id === game.level.id, levelId: l.id };
    x -= 6;
  }
}

/** Start a test: build the machine from the plan and run the sim. */
function startTest() {
  if (game.builder.parts.length === 0) {
    addText(game.fx, W / 2, 200, 'Build something first!', '#ff9a7a');
    return;
  }
  teardownMachine(game);
  game.machine = buildMachine(game.phys, game.builder, game.level);
  game.screen = 'testing';
  game.testSteps = 0;
  game.driving = game.level.type === 'rover';
  playSound(game.audio, 'creak');
  refreshActions();
}

/** Fire (siege) or toggle drive (rover). */
function doAction(id) {
  if (id === 'test') {
    if (game.screen === 'build') {
      startTest();
      if (game.level.type === 'siege' && game.machine) {
        fireMachine(game.phys, game.machine);
        playSound(game.audio, 'launch');
      }
    }
  } else if (id === 'clear') {
    clearBuild(game.builder);
    game.partsUsed = 0;
    game.hotNode = null;
    playSound(game.audio, 'click');
  } else if (id === 'reset') {
    teardownMachine(game);
    game.screen = 'build';
    game.driving = false;
    game.testSteps = 0;
    game.progress = 0;
    refreshActions();
  } else if (id === 'drive') {
    game.driving = !game.driving;
    refreshActions();
  }
}

/** Evaluate the test and show the result overlay. */
function finishTest() {
  const level = game.level;
  let won = false;
  let frac = game.progress;
  let line = '';
  if (level.type === 'siege') {
    const stats = fortressStats(game.fort, level.fortress.baseY);
    frac = stats.frac;
    won = frac >= level.winAt;
    line = 'Fort down ' + Math.round(frac * 100) + '% — ' + game.partsUsed + ' parts used';
  } else if (level.type === 'rover') {
    const crate = game.machine && game.machine.crate;
    const gx = crate ? crate.position.x : 0;
    frac = Math.min(1, Math.max(0, (gx - 240) / (level.terrain.goalX - 240)));
    won = crate && gx >= level.terrain.goalX;
    line = won ? 'Crate delivered! — ' + game.partsUsed + ' parts used' : 'Crate got ' + Math.round(frac * 100) + '% of the way';
  } else {
    won = frac >= 1;
    line = won ? 'Rover home! — ' + game.partsUsed + ' parts used' : 'The rover did not make it across';
  }
  game.progress = frac;
  const stars = won ? starsFor(level, game.partsUsed, frac) : 0;
  game.stars = stars;
  // V1-FIX: the banner must never celebrate a mediocre result. If this run
  // earned fewer than 2 stars, clear any banner that fired during the test
  // (at 50%) — the result screen must not show 'FORT BREACHED!' over a 1★.
  if (stars < 2) game.banner = null;
  game.screen = 'result';
  // Records (V1 Optimization, Lever 1): best result per level, stored
  // defensively — never crashes if storage is unavailable.
  const best = recordRun(level.id, { stars, frac, parts: game.partsUsed });
  game.result = {
    won,
    stars,
    line,
    records: recordsLine(best),
    unmet: stars >= 3
      ? 'Perfect run — 3 stars!'
      : (level.type === 'siege'
        ? '3★ needs ≤' + level.stars.parts3 + ' parts and 95% down — improve it!'
        : '3★ needs ≤' + level.stars.parts3 + ' parts — improve it!'),
  };
  if (won) playSound(game.audio, 'win');
  else playSound(game.audio, 'thud');
  refreshActions();
}

/** One fixed physics step while testing, plus win/lose checks. */
function stepTest() {
  game.testSteps += 1;
  if (game.level.type === 'rover' && game.driving && game.machine) {
    applyDrive(game.phys, game.machine, true);
  }
  stepPhysics(game.phys, 1, game.onBreak);
  if (game.machine && shouldReleaseStone(game.machine)) releaseStone(game.phys, game.machine);
  // Track progress.
  if (game.level.type === 'siege' && game.fort) {
    game.progress = fortressStats(game.fort, game.level.fortress.baseY).frac;
    // Set-piece banner (V1 Optimization, Lever 1): once the fort is half
    // down, the run earns its named moment. Shown from here on in this test.
    if (game.progress >= 0.5 && !game.banner) {
      game.banner = 'FORT BREACHED!';
    }
  } else if (game.level.type === 'rover' && game.machine && game.machine.crate) {
    const gx = game.machine.crate.position.x;
    game.progress = Math.min(1, Math.max(0, (gx - 240) / (game.level.terrain.goalX - 240)));
    if (gx >= game.level.terrain.goalX) {
      finishTest();
      return;
    }
  }
  // Timeout: evaluate after the limit.
  if (game.testSteps >= game.testLimit) finishTest();
}

// ---- input ----
function onPointerDown(x, y, button) {
  // Title screen: PLAY button.
  if (game.screen === 'title') {
    if (x >= W / 2 - 130 && x <= W / 2 + 130 && y >= 410 && y <= 474) {
      game.screen = 'build';
      playSound(game.audio, 'click');
      refreshActions();
    }
    return;
  }
  // Result overlay: RETRY / IMPROVE.
  if (game.screen === 'result' && game.result) {
    const cx = W / 2;
    const by = 300 + 66;
    if (x >= cx - 192 && x <= cx - 12 && y >= by && y <= by + 54) {
      // RETRY: same build, test again.
      teardownMachine(game);
      game.screen = 'build';
      game.progress = 0;
      game.testSteps = 0;
      refreshActions();
      return;
    }
    if (x >= cx + 12 && x <= cx + 192 && y >= by && y <= by + 54) {
      // IMPROVE: back to build mode with the same parts.
      teardownMachine(game);
      game.screen = 'build';
      game.progress = 0;
      game.testSteps = 0;
      refreshActions();
      return;
    }
  }
  // HUD level buttons.
  if (y < 56) {
    for (const b of game.levelButtons) {
      if (inRect(x, y, b)) {
        game.loadLevel(b.levelId);
        playSound(game.audio, 'click');
        return;
      }
    }
    return;
  }
  // Toolbar.
  if (y >= 592) {
    const layout = game.toolbarLayout || toolbarLayout(game);
    for (const r of layout.parts) {
      if (inRect(x, y, r)) {
        game.builder.selected = r.id;
        playSound(game.audio, 'click');
        return;
      }
    }
    for (const r of layout.actions) {
      if (inRect(x, y, r)) {
        doAction(r.id);
        return;
      }
    }
    return;
  }
  // Build mode: place / remove parts.
  if (game.screen === 'build') {
    if (button === 2) {
      const removed = removePartAt(game.builder, x, y);
      if (removed) {
        game.partsUsed = partsUsed(game.builder);
        playSound(game.audio, 'click');
      }
      return;
    }
    const type = game.builder.selected;
    const two = type === 'beam' || type === 'spring' || type === 'rope';
    if (two) {
      const node = pxToNode(game.builder, x, y);
      if (node) game.dragStart = node;
    } else {
      const node = pxToNode(game.builder, x, y);
      if (node) {
        const placed = placePart(game.builder, type, node, null);
        if (placed) {
          game.partsUsed = partsUsed(game.builder);
          game.hotNode = node;
          playSound(game.audio, 'click');
        }
      }
    }
  }
}

function onPointerMove(x, y) {
  if (game.screen !== 'build') {
    game.ghost = null;
    return;
  }
  const type = game.builder.selected;
  if (type === 'beam' || type === 'spring' || type === 'rope') {
    if (game.dragStart) {
      game.ghost = ghostFor(game.builder, type, x, y, game.dragStart);
    } else {
      game.ghost = ghostFor(game.builder, type, x, y, null);
    }
  } else {
    game.ghost = ghostFor(game.builder, type, x, y, null);
  }
}

function onPointerUp(x, y) {
  if (game.screen !== 'build') return;
  const type = game.builder.selected;
  if ((type === 'beam' || type === 'spring' || type === 'rope') && game.dragStart) {
    const node = pxToNode(game.builder, x, y);
    if (node) {
      const placed = placePart(game.builder, type, game.dragStart, node);
      if (placed) {
        game.partsUsed = partsUsed(game.builder);
        game.hotNode = node;
        playSound(game.audio, 'click');
      }
    }
    game.dragStart = null;
    game.ghost = null;
  }
}

function onKey(key) {
  const k = key.toLowerCase();
  const idx = ['1', '2', '3', '4', '5', '6'].indexOf(k);
  if (idx >= 0) {
    const order = ['beam', 'wheel', 'spring', 'rope', 'weight', 'bucket'];
    game.builder.selected = order[idx];
    return;
  }
  if (k === ' ' || k === 'enter') {
    if (game.screen === 'build') doAction('test');
    else if (game.screen === 'title') { game.screen = 'build'; refreshActions(); }
    return;
  }
  if (k === 'r' && game.screen === 'testing') doAction('reset');
  if (k === 'escape' && game.screen === 'build') { game.screen = 'title'; refreshActions(); }
}

attachInput(canvas, { onPointerDown, onPointerMove, onPointerUp, onKey });

// ---- boot ----
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10);
game.loadLevel(params.get('level') || 'siege1');
if (shotName) {
  game.shotMode = true;
  const ok = stageShot(shotName, game);
  game.screen = game.screen; // stageShot sets the screen
  if (ok) {
    render(ctx, game);
    window.__shotReady = true;
    game.status.textContent = 'shot ' + shotName + ' ready';
  } else {
    game.status.textContent = 'unknown shot ' + shotName;
  }
} else {
  game.screen = 'title';
  refreshActions();
}

// ---- loop ----
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  game.time += dt / 1000;
  if (!game.shotMode) {
    if (game.screen === 'testing') {
      acc += dt;
      let n = 0;
      while (acc >= 1000 / 120 && n < 6) {
        stepTest();
        acc -= 1000 / 120;
        n += 1;
        if (game.screen !== 'testing') break;
      }
      if (n >= 6) acc = 0;
    }
    updateEffects(game.fx);
  }
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game;
