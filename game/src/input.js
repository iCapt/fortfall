// Input: pointer (mouse/touch) and keyboard. Converts client coordinates to
// canvas coordinates (the canvas is fixed 1280x720 and CSS-scaled), then hands
// events to the game via callbacks. Hit-testing of HUD/toolbar buttons lives
// in main.js, which owns the game state.
export function attachInput(canvas, handlers) {
  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  }
  function onDown(e) {
    e.preventDefault();
    const p = toCanvas(e);
    handlers.onPointerDown(p.x, p.y, e.button || 0);
  }
  function onMove(e) {
    const p = toCanvas(e);
    handlers.onPointerMove(p.x, p.y);
  }
  function onUp(e) {
    const p = toCanvas(e);
    handlers.onPointerUp(p.x, p.y);
  }
  function onKey(e) {
    handlers.onKey(e.key);
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey);
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    window.removeEventListener('keydown', onKey);
  };
}

/** True when (x, y) is inside rect {x, y, w, h}. */
export function inRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
