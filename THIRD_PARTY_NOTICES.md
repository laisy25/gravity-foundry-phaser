# Third-party notices

This project distributes or executes the following third-party components.

## Phaser 3.90.0

- Copyright: 2024 Richard Davey, Phaser Studio Inc.
- Licence: MIT
- Source: <https://github.com/phaserjs/phaser>
- Distributed file: `vendor/phaser.min.js` (unmodified npm `phaser@3.90.0`, `dist/phaser.min.js`).
- Licence text: [`vendor/LICENSE-phaser.md`](vendor/LICENSE-phaser.md).

## Matter.js 0.20.0

- Copyright: Liam Brummitt and contributors
- Licence: MIT
- Source: <https://github.com/liabru/matter-js>
- Browser use: the Matter 0.20.0 build bundled with Phaser 3.90.0 (`Phaser.Physics.Matter.Matter`).
- Node test use: `vendor/matter.cjs`, a byte-for-byte copy of npm `matter-js@0.20.0` `build/matter.js` with a `.cjs` extension for Node's CommonJS loader.
- Licence text: [`vendor/LICENSE-matter.md`](vendor/LICENSE-matter.md).

## Fonts

No font files are bundled. The interface uses the user's locally installed
fonts (Segoe UI, Microsoft YaHei, Cascadia Mono, and generic fallbacks).

## Everything else

All other code, level data, text, vector art, procedural graphics, synthesized
audio, tests, screenshots and documents are original to this project and are
covered by `LICENSE` (MIT) and `LICENSE-CONTENT.md` (CC0-1.0).
