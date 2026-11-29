// Records: best result per level, stored defensively. Storage may be
// unavailable (private mode, headless browser, blocked cookies) — the game
// must never crash and never throw because of records. A failed read returns
// null (no previous best); a failed write is silently ignored (session-only).
const KEY = (levelId) => 'fortfall-best-' + levelId;

export function loadBest(levelId) {
  try {
    const raw = window.localStorage.getItem(KEY(levelId));
    if (!raw) return null;
    const b = JSON.parse(raw);
    if (typeof b.stars !== 'number' || typeof b.parts !== 'number') return null;
    return b;
  } catch (e) {
    return null;
  }
}

export function saveBest(levelId, best) {
  try {
    window.localStorage.setItem(KEY(levelId), JSON.stringify(best));
  } catch (e) {
    // Storage unavailable — the record lives for this session only. Ignore.
  }
}

// Record a finished run and return the best result to display.
// `current` = { stars, frac, parts }. Best = most stars, then highest frac,
// then fewest parts. Attempts count every finished run on this level.
export function recordRun(levelId, current) {
  const stored = loadBest(levelId);
  const attempts = (stored && typeof stored.attempts === 'number' ? stored.attempts : 0) + 1;
  let best = stored;
  if (!best
    || current.stars > best.stars
    || (current.stars === best.stars && current.frac > best.frac)
    || (current.stars === best.stars && current.frac === best.frac && current.parts < best.parts)) {
    best = { stars: current.stars, frac: current.frac, parts: current.parts, attempts };
  } else {
    best = { stars: best.stars, frac: best.frac, parts: best.parts, attempts };
  }
  saveBest(levelId, best);
  return best;
}

/** One-line best-result display for the result screen. */
export function recordsLine(best) {
  if (!best) return '';
  let s = 'BEST: ' + best.stars + '★ · ' + best.parts + ' parts';
  if (best.attempts > 1) s += ' · ' + best.attempts + ' attempts';
  return s;
}
