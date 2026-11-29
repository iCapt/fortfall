// Procedural sound: every effect is synthesised with WebAudio, no audio files.
// The context is created lazily on the first user gesture (browsers require it);
// in headless/screenshot runs it stays silent and never throws.
export function createAudio() {
  return { ctx: null, enabled: true, master: null };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.25;
    audio.master.connect(audio.ctx.destination);
  } catch (e) {
    audio.ctx = null;
  }
  return audio.ctx;
}

function tone(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensureCtx(audio);
  if (!ctx || !audio.enabled) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.5, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(audio.master);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch (e) { /* silent in headless */ }
}

function noise(audio, dur, vol, lowpass) {
  const ctx = ensureCtx(audio);
  if (!ctx || !audio.enabled) return;
  try {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass || 900;
    const g = ctx.createGain();
    g.gain.value = vol || 0.4;
    src.connect(f);
    f.connect(g);
    g.connect(audio.master);
    src.start();
  } catch (e) { /* silent in headless */ }
}

/** Play a named effect: click, creak, thud, crash, win, launch. */
export function playSound(audio, name) {
  if (!audio.enabled) return;
  if (name === 'click') tone(audio, 660, 0.06, 'square', 0.15);
  else if (name === 'creak') tone(audio, 140, 0.35, 'sawtooth', 0.12, 70);
  else if (name === 'thud') { tone(audio, 90, 0.18, 'sine', 0.5, 45); noise(audio, 0.12, 0.25, 300); }
  else if (name === 'crash') { noise(audio, 0.5, 0.5, 700); tone(audio, 70, 0.4, 'triangle', 0.3, 40); }
  else if (name === 'launch') { tone(audio, 220, 0.3, 'sine', 0.3, 520); noise(audio, 0.2, 0.2, 1600); }
  else if (name === 'win') {
    tone(audio, 523, 0.15, 'sine', 0.3);
    setTimeout(() => tone(audio, 659, 0.15, 'sine', 0.3), 120);
    setTimeout(() => tone(audio, 784, 0.3, 'sine', 0.35), 240);
  }
}
