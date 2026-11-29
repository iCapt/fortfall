// Effects: dust, splinters and sparks when things break, screen shake on hard
// impacts, and floating score text. Pure canvas, no assets.
export function createEffects() {
  return { particles: [], texts: [], shake: 0 };
}

/** Burst of particles at (x, y). `opts`: count, colors, speed, size, gravity. */
export function addBurst(fx, x, y, opts) {
  const o = opts || {};
  const count = o.count || 14;
  const colors = o.colors || ['#c9a06a', '#8a6a42', '#e8d8b0'];
  const speed = o.speed || 3;
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    fx.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1,
      life: 1, decay: 0.02 + Math.random() * 0.03,
      size: 2 + Math.random() * (o.size || 4),
      color: colors[Math.floor(Math.random() * colors.length)],
      gravity: o.gravity == null ? 0.12 : o.gravity,
    });
  }
}

/** Floating text that rises and fades. */
export function addText(fx, x, y, text, color) {
  fx.texts.push({ x, y, text, color: color || '#ffffff', life: 1 });
}

/** Add screen shake (0-14). */
export function addShake(fx, amount) {
  fx.shake = Math.min(14, fx.shake + amount);
}

/** Advance particles, texts and shake by one frame. */
export function updateEffects(fx) {
  for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
    const p = fx.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.vx *= 0.99;
    p.life -= p.decay;
    if (p.life <= 0) fx.particles.splice(i, 1);
  }
  for (let i = fx.texts.length - 1; i >= 0; i -= 1) {
    const t = fx.texts[i];
    t.y -= 0.8;
    t.life -= 0.015;
    if (t.life <= 0) fx.texts.splice(i, 1);
  }
  fx.shake *= 0.88;
  if (fx.shake < 0.2) fx.shake = 0;
}
