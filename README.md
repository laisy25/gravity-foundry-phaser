# 重力铸坊 · GRAVITY FOUNDRY

**B2 / Phaser / Physics Puzzle / Hard** — a complete, playable reference package for one original physics-puzzle game-development task.

Six foundry rooms. One metal core. Only four gravity directions. The player has to collect three crystals in each room, use moving crucible crates and latching weight plates to open gates, avoid slag, and deliver the core to the cooling well.

**Live playable demo:** <https://laisy25.github.io/gravity-foundry-phaser/> (GitHub Pages, static, no login). Local run instructions are below.

![第一关初始画面](evidence/01-level1-start.png)

![六关完成结算](evidence/02-all-levels-complete.png)

## Run it

No npm install, build step, CDN, or network request is needed at runtime.

```sh
npm start
# open the URL printed by the server (default http://127.0.0.1:4173)
```

The tiny static server uses Node.js and automatically moves to the next free port if 4173 is occupied. A modern browser is the only client requirement.

### Controls

| Input | Action |
| --- | --- |
| `↑ ↓ ← →` / `W A S D` | Set global gravity to that direction |
| `R` | Restart current level |
| `P` | Pause / resume; simulation time is frozen while paused |
| `M` | Mute / unmute synthesized sound |
| `Enter` | Next level after a win (after level 6, restart at level 1) |
| `1`–`6` | Select a level |
| On-screen direction pad | Touch/mouse equivalent of the four gravity directions |

### Rules

- Every room has **exactly three crystals**. The cooling well only accepts a core after all three are collected.
- The same gravity direction cannot be flipped twice in a row; repeated input does not increase the flip count.
- A **crucible crate** is a dynamic 52×52 body. It falls, collides and can be pushed by the core.
- A **weight plate** latches the first time a crate touches it. The linked gate then stays open for the rest of the run; resetting the level clears the latch.
- Slag contact and leaving the arena fail the run and show the reason. A failed run can be restarted with `R`.
- A **three-star** result needs flips ≤ level par and simulated time ≤ level par time. Two stars allow up to `par + 2` flips; otherwise completion is one star.

## What is in this package

This repository supplies both **executable acceptance** and an **Agent playtest plan** for the task.

| Part | Where |
| --- | --- |
| Original requirement | [`docs/original-request.md`](docs/original-request.md) |
| Input assets (starter **or** assets path; no starter code) | [`input/levels.json`](input/levels.json) and [`input/reference-board.svg`](input/reference-board.svg); notes in [`input/README.md`](input/README.md) |
| Reproducible runtime | Root, `src/`, `vendor/`, [`package.json`](package.json), [`docs/verification.md`](docs/verification.md) |
| Playable reference | `npm start`; Phaser scenes in [`src/scene.js`](src/scene.js), fixed-step physics in [`src/simulation.js`](src/simulation.js), authoring data in [`src/levels.js`](src/levels.js) |
| Executable tests (preset operations) | [`tests/levels.test.mjs`](tests/levels.test.mjs) and [`tests/browser-check.mjs`](tests/browser-check.mjs) |
| Agent playtest plan and 100-point rubric | [`docs/agent-playtest.md`](docs/agent-playtest.md) |
| Binary acceptance rubric | [`docs/rubric.md`](docs/rubric.md) |
| Verification evidence | [`evidence/`](evidence) and [`docs/verification.md`](docs/verification.md) |
| Source and licence notes | [`docs/sources-and-licenses.md`](docs/sources-and-licenses.md), [`LICENSE`](LICENSE), [`LICENSE-CONTENT.md`](LICENSE-CONTENT.md), [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) |
| Design change log and AI development trace | [`docs/design-log.md`](docs/design-log.md) |

The input assets intentionally contain the level layouts and visual direction, but no reference routes or implementation. The reference routes are in [`src/solutions.js`](src/solutions.js) and are for acceptance only. The `input/` path satisfies the buyer's “starter project **or** materials” requirement without a starter repository.

## Levels

| # | Name | New pressure | Par flips | Par time |
| --- | --- | --- | --- | --- |
| 01 | 第一炉 | Drop, roll, find the well | 1 | 9 s |
| 02 | 折返道 | Under-wall passage and vertical return | 4 | 14 s |
| 03 | 配重门 | Crate drops onto a latching plate | 3 | 20 s |
| 04 | 熔渣沟 | Slag, two ledges, ascent along the ceiling beam | 4 | 18 s |
| 05 | 双轨秤 | Crate-gated shaft plus ascending pickup | 4 | 22 s |
| 06 | 总成 | Multi-segment return, catch wall, ceiling run | 5 | 26 s |

The six reference routes complete in 2.96 s, 8.88 s, 5.45 s, 5.97 s, 6.92 s and 9.22 s of simulated time, with 1, 4, 3, 4, 4 and 5 flips respectively. These are deterministic acceptance results, not a human difficulty study.

## Verification

Run from the repository root:

```sh
npm test                 # 23/23 Node + Matter 0.20.0 checks
npm run test:browser     # 32/32 Chromium checks (Node >= 22 + local Chrome/Edge)
npm run test:all         # both suites in sequence
node scripts/manifest.mjs --check
```

Recorded results:

| Layer | Result |
| --- | --- |
| Node / Matter deterministic suite | **23/23** passed |
| Headless Chrome 159 browser suite | **32/32** passed, no console/runtime errors, no cross-origin resources |
| Six reference routes | **6/6** won, 3/3 crystals each, all within par |
| Reference solution determinism | every route is identical across two fresh runs |
| Viewports | 1360×1000, 1024×768 and 390×844; no horizontal overflow; canvas keeps 16:10 |

The exact environment, results, commands and screenshots are in [`docs/verification.md`](docs/verification.md). The Node tests use the vendored Matter 0.20.0 build; the browser uses the Matter 0.20.0 bundled with Phaser 3.90.0. The engine versions match.

## Implementation notes

- **Phaser 3.90.0 + Matter 0.20.0**, Canvas renderer. Scenes, rendering, keyboard/pointer input, scaling and text are Phaser; the rigid-body world is driven through Phaser's bundled Matter core with an explicit 120 Hz fixed step.
- The simulation is isolated from the view: `createSimulation(Matter, level)` is the single canonical rules layer. The browser scene, the Node suite and the reference-route replay all call it.
- No `Math.random()`, wall clock, network or external service affects the simulation. Exact startup, per-step timing and replica determinism are testable.
- No external images, audio files, fonts or third-party libraries are fetched at runtime; Phaser and Matter are vendored under `vendor/` with their MIT texts.
- Accessibility: visible labels, keyboard controls, focus-visible outlines, `aria-label` on the canvas, DOM buttons for levels/pad/pause/mute; the canvas has a text alternative.
- The page uses a system font stack and a responsive layout; 390 px uses the same 960×600 canvas scaled to fit, not a separate mobile build.

## Boundaries and honesty

- **No independent Agent or human gameplay review has been conducted.** The Agent playtest plan and 100-point rubric are supplied; the verification suite is an engineering check, not a substitute for an independent trial.
- Only Windows 11 + Node 24.14.0 + Chrome 159 were exercised. Firefox/Safari/WebKit, Linux/macOS, physical phones, touch feel and low-end performance were not measured.
- 390 px was checked with browser device metrics, not a real phone.
- The difficulty classification comes from the authored constraints and par thresholds. It is not backed by a player-difficulty study.
- The package is an original synthetic task; it is not a real client commission and does not contain real data or credentials.
- “Hard” is the task classification requested by the buyer. The reference package demonstrates the full playable deliverable; for an independent solver trial, use the isolation rules in `docs/agent-playtest.md`.

## Provenance and licence

All code, level data, vector art, procedural graphics, synthesized audio, tests, screenshots and documentation are original to this project. No third-party art/audio/font assets are included. Phaser 3.90.0 and Matter.js 0.20.0 are MIT; their notices are in [`vendor/`](vendor) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

Code and tests: **MIT** ([`LICENSE`](LICENSE)).  
Documentation, level data, original visual assets, screenshots and evidence: **CC0-1.0** ([`LICENSE-CONTENT.md`](LICENSE-CONTENT.md)).  
Both allow AI training, evaluation, modification, redistribution and commercial use; third-party MIT notices must be preserved.

The package was made by an AI coding agent for this project. No real client, human author, human expert review, or human playtest result is invented.
