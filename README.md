[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/iCapt/fortfall/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/iCapt/fortfall/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Entry for the [make.fun best-physics-sandbox-game-20261129-0300 bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

# FORTFALL — Contraption Proving Grounds

A 2D physics sandbox. Build machines from parts on a grid, then test them.

- **Siege** — build a catapult/trebuchet and topple the fortress.
- **Rover** — build a wheeled vehicle and drive a crate across a gap to the goal flag.
- **Bridge** — build a bridge or crane and rescue the pod.

Parts: beams, wheels, springs, ropes, weights, buckets. Every level has a part budget and a 1–3 star goal (fewer parts, more destruction = more stars). Builds can be broken and improved — the result screen shows the unmet 3★ goal and a Retry / Improve path.

## How it works

`main.ts` (Node 22) copies `game/` and `screenshots/` into `/output/` (or `$MAKEFUN_OUTPUT_DIR/` when set) and writes `dossier.json` via `buildDossier`. The copy is byte-identical on every run: no network, no randomness, no clock. Screenshots are real renders of the game's own code, staged deterministically with `?shot=<name>&seed=<n>` and `shots.json`.

- `game/index.html` — canvas shell.
- `game/src/` — one-job modules: `main` (boot, loop, state), `physics` (Matter.js world, fixed 1/120 timestep), `parts` (part definitions), `builder` (grid, ghost preview, budget), `machine` (build/fire/drive, breakable constraints), `fortress` (block fort, collapse stats), `levels` (siege / rover / bridge), `effects` (dust, shake, text), `render` (canvas drawing, HUD, toolbar), `audio` (WebAudio bleeps), `shots` (deterministic screenshot staging), `input` (mouse/touch), `rng` (seeded random).
- `game/vendor/matter.min.js` — Matter.js 0.20.0, vendored (MIT).
- `vendor/makefun-game.ts` — the sanctioned make.fun helper, copied unchanged from the kit.

## Screenshots

- `1-cover.jpg` — catapult mid-swing, fortress 47% down, toolbar + HUD.
- `2-build.jpg` — half-built catapult on the grid, ghost preview, joint highlighted.
- `3-depth.jpg` — the rover vehicle on the gap-run level, a different machine on a different level.
- `4-outcome.jpg` — "FORT DOWN!" result overlay: 1★, 100% down, 13 parts used, 3★ goal unmet — improve it.

## License

MIT. See `LICENSE`.
