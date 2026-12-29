# 输入素材 / Input Assets

This directory is the starting material for the Gravity Foundry task. It is intentionally small and does not contain the physics implementation, the solutions, or the HUD code.

| File | What it gives a solver |
| --- | --- |
| [`levels.json`](./levels.json) | Six authored level layouts: ball and target positions, three crystal positions, static ledges, crucible crates, latching pressure plates, gates, hazards, and par flip/time values. |
| [`reference-board.svg`](./reference-board.svg) | Original visual-direction board: 960×600 composition, HUD/playfield split, palette, entity grammar, and visual do/don't rules. |
| [`../docs/original-request.md`](../docs/original-request.md) | The three-round requirement that defines the task, scope, and buyer acceptance conditions. |

## Conventions

- The coordinates use a 960×600 canvas. The playable interior is `x: 32..928` and `y: 88..568`.
- Rectangles are centre-anchored. An optional `angle` field is in degrees and is reserved for compatible starter implementations.
- Gravity is one of `up`, `down`, `left`, `right`; the initial direction is `down`. A level's flip count only increases when the direction actually changes.
- Every level has exactly three crystals. They must all be collected before the cooling well accepts the core.
- A pressure plate latches on the first crate contact within a run. Gates stay open until the level is reset or restarted.
- The fixed simulation step is 120 Hz. Par values are the thresholds for a three-star result.

## What is not provided here

The input does not include a starter repository. The "starter engineering **or** assets" requirement is satisfied by the level data, visual board, and requirement above. The reference implementation, deterministic routes, executable checks, agent playtest plan, rubric, and licence notes live at the repository root and in [`docs/`](../docs/).

`levels.json` contains no solution timings. The reference routes are in [`src/solutions.js`](../src/solutions.js) and are only part of the reference implementation.
