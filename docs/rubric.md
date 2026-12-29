# 验收 rubric / Binary acceptance rubric

This rubric is part of the task package. Every row is a **yes/no** condition with a reproducible evidence path. The reference package is not automatically marked as passing here; a reviewer fills the final column from a clean run.

- **P0** = blocking. Every P0 row must be `Y`.
- **Pass line** = all 21 P0 rows `Y` **and** at least 32 of 35 rows total `Y` (≥ 90%).
- `Y` needs the named evidence and expected result. “看起来可以” is not evidence.
- Use the browser in a clean profile or clear `gravity-foundry-best-v1` in localStorage before checking first-run behaviour.

## A. Package and buyer conditions

| ID | P0 | Condition (yes/no) | How to check |
| --- | --- | --- | --- |
| P1 | Y | A single task pack contains the original requirement, input assets, runtime instructions, and a complete playable reference. | Open `README.md`; check `docs/original-request.md`, `input/levels.json`, `input/reference-board.svg`, and the root game all exist. |
| P2 | Y | Input assets contain six levels and a visual reference board, but no reference route or implementation. | `input/levels.json` has six entries and no solution key; `input/README.md` lists what is withheld; `src/solutions.js` is in the reference tree, not under `input/`. |
| P3 | Y | Runtime is reproducible without npm install, bundling, or network access. | `npm start`, open the printed URL, play; DevTools Network shows no cross-origin request. |
| P4 | Y | The reference is playable from level 1 to 6 and has a visible win state for each. | Use `Enter`/level buttons after each win. Repeat with the six routes from `tests/levels.test.mjs` or the browser route API. |
| P5 | Y | At least one executable test program uses preset operations to check behaviour. | `npm test` (23 deterministic assertions) and `npm run test:browser` (32 Chromium checks) both exit 0, or explain a skipped optional browser check. |
| P6 | Y | An Agent playtest plan has operation instructions, goals, record format, and a scoring rubric. | Open `docs/agent-playtest.md`; confirm sections “操作/目标/记录表/100 分 rubric/隔离规则”. |
| P7 | Y | Evidence is retained: raw result JSON, screenshots, and exact command/version line. | Check `evidence/levels-results.json`, `evidence/browser-results.json`, `evidence/01-level1-start.png`, `evidence/02-all-levels-complete.png`; commands in `docs/verification.md`. |

## B. Requirement-to-implementation checks

| ID | P0 | Condition (yes/no) | How to check |
| --- | --- | --- | --- |
| R1 | N | Game canvas is 960×600 and the playable interior uses the specified frame. | Browser check: canvas `width=960`, `height=600`; see playfield frame at 32..928 × 88..568. |
| R2 | N | Arrow keys and WASD set gravity to the corresponding one of four directions. | Focus canvas; press each key. The HUD direction text and `api.getState().gravity` follow. |
| R3 | N | Repeating the current gravity does not increase the flip count. | `npm test` check “repeating the current gravity…” plus HUD. |
| R4 | Y | Physics uses a fixed 120 Hz step and pause freezes simulated time. | `api.engine.stepMs` is `8.333…`; press `P`, wait, verify `state.timeMs` is unchanged, then resume. |
| R5 | Y | A core with fewer than three crystals cannot win. | `npm test` check “the target does not accept a core with missing crystals”; in the UI, enter the target before collecting all three. |
| R6 | Y | The crucible crate is dynamic and collides with platforms, the core, and other bodies. | Play level 3/5; move gravity to slide the crate off its shelf. In `getState().crates`, position changes under gravity. |
| R7 | Y | Crate contact latches the associated plate and opens its gate. | In level 3, the first crate touch sets `plates[0].latched=true` and `gates[0].active=true`; the gate stays open after the crate moves. |
| R8 | Y | Slag contact and out-of-bounds produce a visible failed state and a reason. | Play level 4 badly or use the hazard route in `tests/levels.test.mjs`; expect `state=failed`, `failureReason=slag`. |
| R9 | N | `R` resets the current level, `P` pauses/resumes, `M` mutes, and `Enter` advances after a win. | Keyboard test in the browser check; DOM buttons for reset/pause/mute work as well. |
| R10 | N | Six named levels each show hints and a par shift count; completion is saved. | Select levels 1–6; level labels show `PAR n`; after winning, level badges show stars and survive reload in the same profile. |
| R11 | N | Stars follow the published thresholds and the best result is kept. | Beat level 1 with 1 flip: 3 stars; use extra flips: compare with `starsFor` in `src/scene.js` and `docs/agent-playtest.md`; localStorage `gravity-foundry-best-v1`. |
| R12 | N | No network/backend/media dependency; visuals are procedural and audio is synthesized. | Network tab is empty; source has no image/audio/font files; `reference-board.svg` and favicon are the only vector artwork. |
| R13 | N | 1360, 1024, and 390 px viewport checks show no horizontal overflow and keep 16:10. | `npm run test:browser` prints the three responsive rows; 390 viewport shows the direction pad. |
| R14 | N | The difficulty mechanism is real: ≥2 gate levels, a hazard level, and multi-stage final levels. | Level data: levels 3/5 use crates+plates+gates; level 4 has slag; levels 5/6 have multi-section routes. See `input/levels.json`. |

## C. Verification and reproducibility

| ID | P0 | Condition (yes/no) | How to check |
| --- | --- | --- | --- |
| V1 | Y | The Node suite passes cleanly with the vendored matching Matter version. | `npm test`; expect 23 PASS lines, exit 0. Compare engine row `0.20.0`. |
| V2 | Y | Chromium boots the game, all six routes win, no console/runtime errors, no cross-origin resource. | `npm run test:browser`; expect 32/32 PASS and an `all loaded resources are same-origin` row. |
| V3 | N | Two fresh runs of every route produce identical state. | `npm test` check “every reference route is deterministic across two fresh runs”. |
| V4 | Y | Every reference route wins in the fixed step simulation and is within its par. | `npm test` six “reference route wins” lines; `evidence/levels-results.json` contains time/flips. |
| V5 | Y | Tests cover the negative rules, not just the happy path. | Tests cover invalid direction, repeat direction, missing crystals, slag failure, frozen failed state, and latching. |
| V6 | N | Screenshots show the initial HUD, completed game, and mobile layout. | Open `evidence/01-level1-start.png`, `02-all-levels-complete.png`, `03-mobile-390.png`. |
| V7 | N | The browser version and environment are recorded. | `evidence/browser-results.json` has `browser.userAgent`, executable, viewport, engine. |
| V8 | N | Boundaries are explicit: no Firefox/Safari, mobile-hardware, or independent GUI Agent claim. | Read `README.md` “Verification boundaries” and `docs/verification.md`. |

## D. Source, licence, and integrity

| ID | P0 | Condition (yes/no) | How to check |
| --- | --- | --- | --- |
| L1 | Y | Code and tests are MIT; documentation, level data, and original visuals are CC0-1.0. | Read `LICENSE`, `LICENSE-CONTENT.md`, `docs/sources-and-licenses.md`. |
| L2 | Y | Third-party components (Phaser 3.90.0, Matter.js 0.20.0) have version, source, copyright and MIT text. | `THIRD_PARTY_NOTICES.md`, `vendor/LICENSE-phaser.md`, `vendor/LICENSE-matter.md`; hashes in `MANIFEST.sha256`. |
| L3 | Y | No real production data, credentials, personal privacy, or unauthorized third-party content. | Inventory root files; no secrets/network credentials; no client data. `rg -n "token|secret|password"` only finds documentation/control labels, not values. |
| L4 | Y | Origin and authors are disclosed: original synthetic task, AI-assisted production, no invented client or human expert. | Read `docs/sources-and-licenses.md` “制作事实” and the root README disclosure. |
| L5 | Y | Licence text and repository notice allow AI training, evaluation, copying, modification and redistribution. | MIT and CC0 texts; `docs/sources-and-licenses.md` “训练/评测/改写” paragraph; no conflicting proprietary material. |
| L6 | N | Repository contains no internal pricing, platform messages, review comments, or order-control files. | Root inventory and `docs/` scan; `submission.json`-style internal files are absent. |

## Buyer five criteria → this rubric

| Buyer criterion | Rows |
| --- | --- |
| 1. Complete requirement / input / environment / reference | P1–P4 |
| 2. Reference runs, playable, task acceptable | R1–R14, V1–V6 |
| 3. At least one acceptance material; both preferred | P5, P6 |
| 4. Each acceptance maps to a requirement with a definite condition | B and C tables; `docs/original-request.md` → this file |
| 5. Source and licence statement | L1–L5 |

## Known limits that must be stated in a review

- No Firefox, Safari, WebKit, physical mobile hardware, or low-end GPU measurements were made.
- No independent human or GUI-Agent playtest was completed. The Agent playtest plan and rubric are supplied; `docs/design-log.md` is an engineering self-record, not an independent review.
- The difficulty label is supported by the authored constraints and par thresholds, not a statistical player-difficulty study.
