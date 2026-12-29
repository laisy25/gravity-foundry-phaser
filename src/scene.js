import {
  BALL_RADIUS,
  STEP_MS,
  createSimulation,
  validateLevels,
} from './simulation.js';
import { DIRECTIONS, LEVELS, LEVEL_BY_ID } from './levels.js';
import { SOLUTIONS } from './solutions.js';
import { FoundryAudio } from './audio.js';

const BEST_KEY = 'gravity-foundry-best-v1';
const MUTE_KEY = 'gravity-foundry-muted-v1';

const C = Object.freeze({
  bg: 0x071013,
  bgPanel: 0x0a171b,
  ink: 0x061115,
  wall: 0x10242a,
  wallEdge: 0x1e4648,
  solid: 0x12282e,
  solidTop: 0x1d4345,
  mint: 0x5fe3c6,
  mintSoft: 0x96f1de,
  gold: 0xf4c35c,
  coral: 0xff8b63,
  red: 0xff596d,
  redDark: 0x5e1723,
  text: 0xe8f4ef,
  muted: 0x8fa9a4,
});

const FONT = '"Aptos", "Segoe UI", "Microsoft YaHei", system-ui, sans-serif';
const MONO = '"Cascadia Mono", "SFMono-Regular", Consolas, "Liberation Mono", monospace';

function safeReadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function safeWriteBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // A locked-down browser may disable storage; the game still runs.
  }
}

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(muted) {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage failures.
  }
}

function starsFor(level, state) {
  if (state.shifts <= level.parShifts && state.timeMs <= level.parTimeMs) return 3;
  if (state.shifts <= level.parShifts + 2) return 2;
  return 1;
}

function pct(value) {
  return Math.round(value * 100);
}

export class FoundryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Foundry' });
    this.levelIndex = 0;
    this.sim = null;
    this.level = LEVELS[0];
    this.accumulator = 0;
    this.paused = false;
    this.muted = false;
    this.outcomeHandled = false;
    this.trail = [];
    this.best = {};
    this.lastHud = '';
    this.lastUiSignature = '';
  }

  create() {
    this.matter = Phaser.Physics.Matter.Matter;
    this.audio = new FoundryAudio();
    this.best = safeReadBest();
    this.muted = readMuted();
    this.audio.setMuted(this.muted);
    this.accumulator = 0;
    this.paused = false;
    this.outcomeHandled = false;
    this.trail = [];
    this.lastHud = '';

    this.bg = this.add.graphics().setDepth(0);
    this.worldG = this.add.graphics().setDepth(1);
    this.hudG = this.add.graphics().setDepth(4);
    this.overlayG = this.add.graphics().setDepth(8);

    this.drawBackground();
    this.createHudText();
    this.createOverlayText();

    this.input.keyboard.on('keydown', this.handleKey, this);
    this.input.on('pointerdown', () => this.audio.unlock());

    const canvas = this.game.canvas;
    if (canvas) {
      canvas.setAttribute('tabindex', '0');
      canvas.setAttribute('aria-label', '重力铸坊：使用方向键或 WASD 改变重力，收集三枚晶体，把核心送入冷却井。');
      window.setTimeout(() => canvas.focus(), 40);
    }

    this.onWindowBlur = () => this.autoPause();
    this.onVisibility = () => {
      if (document.visibilityState === 'hidden') this.autoPause();
    };
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibility);

    this.createApi();
    this.selectLevel(0, { silent: true });
    this.dispatchUi();
  }

  drawBackground() {
    const g = this.bg;
    g.clear();
    g.fillStyle(C.bg, 1);
    g.fillRect(0, 0, 960, 600);

    // Layered halos keep the scene readable without external textures.
    const halos = [
      [430, 280, 470, 0.115, 0x164f4a],
      [400, 250, 330, 0.08, 0x14504a],
      [720, 380, 270, 0.06, 0x54391e],
    ];
    for (const [x, y, r, alpha, color] of halos) {
      g.fillStyle(color, alpha);
      g.fillCircle(x, y, r);
    }

    // Blueprint grid.
    g.lineStyle(1, 0x2d6662, 0.17);
    for (let x = 0; x <= 960; x += 32) g.lineBetween(x, 0, x, 600);
    for (let y = 0; y <= 600; y += 32) g.lineBetween(0, y, 960, y);
    g.lineStyle(1, 0x4b8f84, 0.14);
    for (let x = 0; x <= 960; x += 160) g.lineBetween(x, 56, x, 568);
    for (let y = 56; y <= 568; y += 160) g.lineBetween(0, y, 960, y);

    // Top instrument bar.
    g.fillStyle(C.bgPanel, 0.97);
    g.fillRect(0, 0, 960, 56);
    g.lineStyle(1, 0x22605b, 0.7);
    g.lineBetween(0, 56, 960, 56);
    g.lineStyle(1, 0x0e3436, 0.8);
    g.lineBetween(0, 54, 960, 54);

    // Playfield side notches.
    g.fillStyle(0x0b1c20, 0.85);
    g.fillRect(0, 56, 20, 512);
    g.fillRect(940, 56, 20, 512);
    g.lineStyle(1, 0x1a4547, 0.8);
    g.lineBetween(20, 88, 20, 568);
    g.lineBetween(940, 88, 940, 568);
  }

  createHudText() {
    this.levelLabel = this.add.text(28, 15, '01 / 第一炉', {
      fontFamily: FONT,
      fontSize: '21px',
      fontStyle: 'bold',
      color: '#e8f4ef',
    }).setDepth(6);
    this.levelSub = this.add.text(29, 39, '把核心滚进冷却井', {
      fontFamily: FONT,
      fontSize: '11px',
      color: '#8fa9a4',
    }).setDepth(6);

    const labelStyle = {
      fontFamily: MONO,
      fontSize: '10px',
      color: '#638b85',
    };
    const valueStyle = {
      fontFamily: MONO,
      fontSize: '20px',
      color: '#e8f4ef',
    };
    this.add.text(365, 15, '晶体', labelStyle).setDepth(6);
    this.shardValue = this.add.text(365, 29, '0 / 3', valueStyle).setDepth(6);
    this.add.text(480, 15, '翻转', labelStyle).setDepth(6);
    this.shiftValue = this.add.text(480, 29, '0', valueStyle).setDepth(6);
    this.add.text(570, 15, '用时', labelStyle).setDepth(6);
    this.timeValue = this.add.text(570, 29, '0.0s', valueStyle).setDepth(6);
    this.add.text(766, 15, '重力', labelStyle).setDepth(6);
    this.gravityValue = this.add.text(808, 25, '↓ 下', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#5fe3c6',
    }).setDepth(6);
  }

  createOverlayText() {
    this.overlayTitle = this.add.text(480, 182, '', {
      fontFamily: FONT,
      fontSize: '38px',
      fontStyle: 'bold',
      color: '#e8f4ef',
      align: 'center',
    }).setOrigin(0.5, 0).setDepth(10).setVisible(false);
    this.overlayStars = this.add.text(480, 238, '', {
      fontFamily: FONT,
      fontSize: '30px',
      color: '#f4c35c',
      align: 'center',
    }).setOrigin(0.5, 0).setDepth(10).setVisible(false);
    this.overlayBody = this.add.text(480, 292, '', {
      fontFamily: FONT,
      fontSize: '15px',
      color: '#bfd8d1',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5, 0).setDepth(10).setVisible(false);
    this.overlayPrompt = this.add.text(480, 424, '', {
      fontFamily: MONO,
      fontSize: '12px',
      color: '#5fe3c6',
      align: 'center',
    }).setOrigin(0.5, 0).setDepth(10).setVisible(false);
  }

  createApi() {
    const scene = this;
    this.api = {
      version: '1.0.0',
      engine: {
        phaser: Phaser.VERSION,
        matter: this.matter.version,
        stepMs: STEP_MS,
      },
      levels: LEVELS.map((level) => ({
        id: level.id,
        number: level.number,
        name: level.name,
        parShifts: level.parShifts,
        parTimeMs: level.parTimeMs,
      })),
      getState: () => scene.sim.getState(),
      getMeta: () => scene.getMeta(),
      getBest: (levelId) => scene.best[levelId] || null,
      selectLevel: (indexOrId) => scene.selectLevel(scene.resolveLevelIndex(indexOrId)),
      reset: () => scene.resetLevel(),
      setGravity: (direction) => scene.setGravity(direction),
      pause: () => scene.pause(),
      resume: () => scene.resume(),
      togglePause: () => scene.togglePause(),
      toggleMute: () => scene.toggleMute(),
      getMuted: () => scene.muted,
      playSolution: (indexOrId) => scene.playSolution(scene.resolveLevelIndex(indexOrId)),
      runLevel: (levelId, commands, maxTimeMs = 40000) => {
        const level = LEVEL_BY_ID[levelId];
        if (!level) throw new Error(`Unknown level: ${levelId}`);
        const sim = createSimulation(scene.matter, level);
        return sim.replay(commands, maxTimeMs);
      },
      validate: () => validateLevels(LEVELS),
      _scene: scene,
    };
    window.__GRAVITY_FOUNDRY__ = this.api;
    window.dispatchEvent(new CustomEvent('gravity-foundry-ready', { detail: this.api }));
  }

  resolveLevelIndex(indexOrId) {
    if (typeof indexOrId === 'number') {
      return Math.max(0, Math.min(LEVELS.length - 1, Math.trunc(indexOrId)));
    }
    const index = LEVELS.findIndex((level) => level.id === indexOrId);
    return index >= 0 ? index : 0;
  }

  selectLevel(index = 0, options = {}) {
    const normalized = this.resolveLevelIndex(index);
    this.levelIndex = normalized;
    this.level = LEVELS[normalized];
    this.sim = createSimulation(this.matter, this.level);
    this.accumulator = 0;
    this.paused = false;
    this.outcomeHandled = false;
    this.trail = [];
    this.lastHud = '';

    this.levelLabel.setText(`${String(this.level.number).padStart(2, '0')} / ${this.level.name}`);
    this.levelSub.setText(this.level.subtitle);

    if (!options.silent) {
      this.audio.click();
      this.dispatchUi();
    }
  }

  resetLevel() {
    this.sim = createSimulation(this.matter, this.level);
    this.accumulator = 0;
    this.paused = false;
    this.outcomeHandled = false;
    this.trail = [];
    this.lastHud = '';
    this.audio.click();
    this.dispatchUi();
  }

  setGravity(direction) {
    if (!DIRECTIONS[direction] || !this.sim) return false;
    if (this.paused || this.sim.getState().state !== 'running') return false;
    const changed = this.sim.setGravity(direction, true);
    if (changed) {
      this.audio.unlock();
      this.audio.shift(direction);
      this.dispatchUi();
    }
    return changed;
  }

  togglePause() {
    if (!this.sim || this.sim.getState().state !== 'running') return;
    this.paused = !this.paused;
    this.audio.click();
    this.dispatchUi();
  }

  pause() {
    if (!this.sim || this.sim.getState().state !== 'running' || this.paused) return;
    this.paused = true;
    this.dispatchUi();
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.dispatchUi();
  }

  autoPause() {
    if (this.paused) return;
    if (this.sim && this.sim.getState().state === 'running') {
      this.paused = true;
      this.dispatchUi();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    writeMuted(this.muted);
    this.dispatchUi();
  }

  handleKey(event) {
    const key = event.key;
    const directionByKey = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      w: 'up',
      W: 'up',
      s: 'down',
      S: 'down',
      a: 'left',
      A: 'left',
      d: 'right',
      D: 'right',
    };
    if (directionByKey[key]) {
      event.preventDefault();
      this.audio.unlock();
      this.setGravity(directionByKey[key]);
      return;
    }
    if (key === 'r' || key === 'R') {
      event.preventDefault();
      this.resetLevel();
      return;
    }
    if (key === 'p' || key === 'P') {
      event.preventDefault();
      this.togglePause();
      return;
    }
    if (key === 'm' || key === 'M') {
      this.toggleMute();
      return;
    }
    if (key === 'Enter') {
      const state = this.sim ? this.sim.getState() : null;
      if (state && state.state === 'won') {
        event.preventDefault();
        if (this.levelIndex === LEVELS.length - 1) {
          this.selectLevel(0);
        } else {
          this.selectLevel(this.levelIndex + 1);
        }
      }
      return;
    }
    if (/^[1-6]$/.test(key)) {
      this.selectLevel(Number(key) - 1);
    }
  }

  playSolution(index = this.levelIndex) {
    const normalized = this.resolveLevelIndex(index);
    this.selectLevel(normalized, { silent: true });
    const level = LEVELS[normalized];
    this.sim = createSimulation(this.matter, level);
    const commands = SOLUTIONS[level.id] || [];
    this.sim.replay(commands, level.parTimeMs + 12000);
    const state = this.sim.getState();
    this.trail = [];
    this.accumulator = 0;
    this.paused = false;
    if (state.state === 'won') {
      this.handleWin(state);
    } else if (state.state === 'failed') {
      this.handleFail(state);
    }
    this.dispatchUi();
    return state;
  }

  handleWin(state = this.sim.getState()) {
    if (this.outcomeHandled) return;
    this.outcomeHandled = true;
    const level = this.level;
    const stars = starsFor(level, state);
    const previous = this.best[level.id];
    const better =
      !previous ||
      stars > previous.stars ||
      (stars === previous.stars && state.timeMs < previous.timeMs);
    if (better) {
      this.best[level.id] = {
        stars,
        shifts: state.shifts,
        timeMs: Math.round(state.timeMs),
      };
      safeWriteBest(this.best);
    }
    this.audio.win();
    this.dispatchUi();
  }

  handleFail(state = this.sim.getState()) {
    if (this.outcomeHandled) return;
    this.outcomeHandled = true;
    this.audio.fail();
    this.dispatchUi();
  }

  getMeta() {
    const state = this.sim ? this.sim.getState() : null;
    return {
      index: this.levelIndex,
      id: this.level.id,
      number: this.level.number,
      name: this.level.name,
      subtitle: this.level.subtitle,
      hint: this.level.hint,
      best: this.best[this.level.id] || null,
      bestByLevel: { ...this.best },
      completeCount: LEVELS.filter((level) => this.best[level.id]).length,
      total: LEVELS.length,
      paused: this.paused,
      muted: this.muted,
      state: state ? state.state : 'running',
    };
  }

  dispatchUi() {
    const meta = this.getMeta();
    const signature = `${meta.index}|${meta.completeCount}|${meta.paused}|${meta.muted}|${meta.state}|${JSON.stringify(meta.bestByLevel)}`;
    if (signature === this.lastUiSignature) return;
    this.lastUiSignature = signature;
    window.dispatchEvent(new CustomEvent('gravity-ui', { detail: meta }));
  }

  update(time, delta) {
    if (!this.sim) return;
    if (!this.paused) {
      const stateBefore = this.sim.getState().state;
      if (stateBefore === 'running') {
        this.accumulator += Math.min(delta, 100);
        let guard = 0;
        while (this.accumulator >= STEP_MS && guard < 20) {
          this.sim.step(STEP_MS);
          this.accumulator -= STEP_MS;
          guard += 1;
          const now = this.sim.getState();
          if (now.state !== 'running') break;
        }
        const state = this.sim.getState();
        this.trail.push({ x: state.ball.x, y: state.ball.y });
        if (this.trail.length > 12) this.trail.shift();
        if (state.state === 'won') this.handleWin(state);
        else if (state.state === 'failed') this.handleFail(state);
      }
    }

    this.drawWorld(time);
    this.updateHud();
    this.drawOverlay(time);
  }

  drawWorld(time) {
    const g = this.worldG;
    const state = this.sim.getState();
    g.clear();

    // Frame, walls and playfield border.
    g.fillStyle(C.wall, 1);
    g.fillRect(0, 56, 960, 32);
    g.fillRect(0, 568, 960, 32);
    g.fillRect(0, 56, 32, 544);
    g.fillRect(928, 56, 32, 544);
    g.fillStyle(0x0b1c20, 0.68);
    g.fillRect(32, 88, 896, 480);
    g.lineStyle(1, C.wallEdge, 0.9);
    g.strokeRect(32, 88, 896, 480);
    g.lineStyle(1, 0x2c6260, 0.38);
    g.lineBetween(32, 96, 928, 96);
    g.lineBetween(32, 560, 928, 560);
    g.lineStyle(1, 0x0b2f31, 0.8);
    g.strokeRect(22, 78, 916, 500);

    for (const [x, y] of [[38, 94], [922, 94], [38, 562], [922, 562]]) {
      g.fillStyle(0x1a3a3f, 1);
      g.fillCircle(x, y, 3);
      g.fillStyle(0x3a6f6b, 0.6);
      g.fillCircle(x - 0.7, y - 0.7, 1.1);
    }

    // Static ledges.
    for (const solid of this.sim.bodies.solids) {
      const body = solid.body;
      g.fillStyle(C.solid, 1);
      g.fillPoints(body.vertices, true);
      g.lineStyle(1.5, 0x2a5c5b, 0.95);
      g.strokePoints(body.vertices, true);
      if (!solid.angle) {
        const top = solid.y - solid.h / 2 + 3;
        g.lineStyle(1, C.solidTop, 0.66);
        g.lineBetween(solid.x - solid.w / 2 + 8, top, solid.x + solid.w / 2 - 8, top);
        g.lineStyle(1, 0x2b5254, 0.42);
        for (let x = solid.x - solid.w / 2 + 12; x < solid.x + solid.w / 2 - 7; x += 18) {
          g.lineBetween(x, solid.y - 2, x + 5, solid.y - 2);
        }
      }
    }

    // Hazards (visual warning strips; the simulation checks the ball).
    for (const hazard of this.level.hazards || []) {
      const x = hazard.x - hazard.w / 2;
      const y = hazard.y - hazard.h / 2;
      const pulse = 0.72 + 0.12 * Math.sin(time * 0.006 + hazard.x);
      g.fillStyle(C.redDark, 0.92);
      g.fillRect(x, y, hazard.w, hazard.h);
      g.lineStyle(1, C.red, 0.85);
      g.strokeRect(x, y, hazard.w, hazard.h);
      g.lineStyle(2, C.red, 0.52 * pulse);
      for (let sx = x - hazard.h; sx < x + hazard.w; sx += 18) {
        g.lineBetween(sx, y + hazard.h, sx + hazard.h, y);
      }
      g.fillStyle(C.red, 0.16);
      g.fillRect(x, y, hazard.w, 3);
    }

    // Latching pressure plates.
    for (const [index, plate] of (this.level.plates || []).entries()) {
      const active = state.plates[index]?.latched;
      const px = plate.x - plate.w / 2;
      const py = plate.y - plate.h / 2;
      g.fillStyle(active ? C.gold : 0x2a3131, active ? 0.9 : 0.85);
      g.fillRect(px, py, plate.w, plate.h);
      g.lineStyle(2, active ? 0xffdc83 : 0x7b8f8d, active ? 1 : 0.7);
      g.strokeRect(px, py, plate.w, plate.h);
      if (active) {
        g.fillStyle(C.gold, 0.15);
        g.fillCircle(plate.x, plate.y, plate.w * 0.7);
        g.lineStyle(1, 0xffe3a3, 0.7);
        g.strokeCircle(plate.x, plate.y, plate.w * 0.52);
      } else {
        g.lineStyle(1, 0x708784, 0.45);
        for (let i = 0; i < plate.w; i += 12) {
          g.lineBetween(px + i + 4, py + 4, px + i + 8, py + plate.h - 4);
        }
      }
    }

    // Gates.
    for (const [index, gate] of (this.level.gates || []).entries()) {
      const open = state.gates[index]?.active;
      if (open) {
        g.lineStyle(1, C.coral, 0.28);
        g.strokeRect(gate.x - gate.w / 2, gate.y - gate.h / 2, gate.w, gate.h);
      } else {
        const gx = gate.x - gate.w / 2;
        const gy = gate.y - gate.h / 2;
        g.fillStyle(0x381c17, 0.96);
        g.fillRect(gx, gy, gate.w, gate.h);
        g.lineStyle(2, C.coral, 0.82);
        g.strokeRect(gx, gy, gate.w, gate.h);
        g.lineStyle(1, 0xffb08c, 0.34);
        for (let y = gy + 7; y < gy + gate.h - 4; y += 14) {
          g.lineBetween(gx + 4, y, gx + gate.w - 4, y);
        }
      }
    }

    // Cooling-well target.
    const allShards = state.shards.every((shard) => shard.collected);
    const target = this.level.target;
    const ringAlpha = allShards ? 1 : 0.6;
    const pulse = 1 + 0.06 * Math.sin(time * 0.005);
    g.fillStyle(0x08181b, 0.9);
    g.fillCircle(target.x, target.y, target.r * 0.88);
    g.fillStyle(allShards ? C.mint : C.gold, 0.08);
    g.fillCircle(target.x, target.y, target.r * 2.1 * pulse);
    g.lineStyle(2, allShards ? C.mint : C.gold, 0.75 * ringAlpha);
    g.strokeCircle(target.x, target.y, target.r);
    g.lineStyle(1, allShards ? C.mintSoft : C.gold, 0.44);
    g.strokeCircle(target.x, target.y, target.r * 0.66);
    g.lineStyle(2, allShards ? C.mint : 0x80672c, 0.7);
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2 + time * 0.00045;
      const inner = target.r * 0.82;
      const outer = target.r * (i % 3 === 0 ? 1.18 : 1.04);
      g.lineBetween(
        target.x + Math.cos(angle) * inner,
        target.y + Math.sin(angle) * inner,
        target.x + Math.cos(angle) * outer,
        target.y + Math.sin(angle) * outer
      );
    }
    g.fillStyle(allShards ? C.mint : C.gold, 0.95);
    g.fillCircle(target.x, target.y, 3.5);

    // Shards.
    for (const shard of state.shards) {
      if (shard.collected) continue;
      const definition = this.level.shards[Number(shard.id.split('-')[1])];
      const bob = Math.sin(time * 0.004 + definition.x) * 3;
      const sx = definition.x;
      const sy = definition.y + bob;
      const r = 11;
      g.fillStyle(C.gold, 0.12);
      g.fillCircle(sx, sy, r * 2.1);
      g.fillStyle(C.gold, 0.95);
      g.beginPath();
      g.moveTo(sx, sy - r);
      g.lineTo(sx + r * 0.72, sy);
      g.lineTo(sx, sy + r);
      g.lineTo(sx - r * 0.72, sy);
      g.closePath();
      g.fillPath();
      g.lineStyle(1.4, 0xffe2a4, 0.95);
      g.strokePath();
      g.lineStyle(1, 0xfff4d0, 0.65);
      g.lineBetween(sx, sy - r + 4, sx, sy + r - 4);
    }

    // Crucible crates.
    for (const crate of state.crates) {
      const body = this.sim.bodies.crates[state.crates.indexOf(crate)]?.body;
      if (!body) continue;
      g.fillStyle(0x1b2d33, 1);
      g.fillPoints(body.vertices, true);
      g.lineStyle(1.8, C.coral, 0.85);
      g.strokePoints(body.vertices, true);
      g.fillStyle(C.coral, 0.22);
      g.fillCircle(body.position.x, body.position.y, 5);
      g.lineStyle(1, 0xffc0a0, 0.36);
      g.lineBetween(
        body.position.x - Math.cos(body.angle) * 17,
        body.position.y - Math.sin(body.angle) * 17,
        body.position.x + Math.cos(body.angle) * 17,
        body.position.y + Math.sin(body.angle) * 17
      );
    }

    // Ball trail.
    for (let i = 0; i < this.trail.length; i += 1) {
      const point = this.trail[i];
      const alpha = 0.05 + (i / this.trail.length) * 0.075;
      g.fillStyle(C.mint, alpha);
      g.fillCircle(point.x, point.y, 2 + (i / this.trail.length) * 7);
    }

    // The core itself.
    const ball = state.ball;
    const glow = 0.84 + 0.16 * Math.sin(time * 0.006);
    g.fillStyle(C.mint, 0.06 * glow);
    g.fillCircle(ball.x, ball.y, 38);
    g.fillStyle(C.mint, 0.12 * glow);
    g.fillCircle(ball.x, ball.y, 26);
    g.fillStyle(0x092024, 1);
    g.fillCircle(ball.x, ball.y, BALL_RADIUS + 2.5);
    g.fillStyle(0x9ff1df, 1);
    g.fillCircle(ball.x, ball.y, BALL_RADIUS - 1.5);
    g.fillStyle(0xffffff, 0.72);
    g.fillCircle(ball.x - 4.5, ball.y - 5, 4.2);
    g.fillStyle(0x2d8e83, 0.82);
    g.fillCircle(ball.x + 3, ball.y + 4, 4.7);
    g.lineStyle(1.5, 0xe5fff8, 0.86);
    g.strokeCircle(ball.x, ball.y, BALL_RADIUS - 1);
    const markerX = ball.x + Math.cos(ball.angle + 0.4) * 7;
    const markerY = ball.y + Math.sin(ball.angle + 0.4) * 7;
    g.fillStyle(0x073236, 0.85);
    g.fillCircle(markerX, markerY, 2);

    // Antenna ring ticks around the ball when all shards are held.
    if (allShards) {
      g.lineStyle(1, C.mint, 0.32);
      g.strokeCircle(ball.x, ball.y, 21 + 2 * Math.sin(time * 0.007));
    }
  }

  updateHud() {
    const state = this.sim.getState();
    const collected = state.shards.filter((shard) => shard.collected).length;
    const total = state.shards.length;
    this.shardValue.setText(`${collected} / ${total}`);
    this.shardValue.setColor(collected === total ? '#5fe3c6' : '#e8f4ef');
    this.shiftValue.setText(String(state.shifts).padStart(2, '0'));
    this.timeValue.setText(`${(state.timeMs / 1000).toFixed(1)}s`);
    const direction = DIRECTIONS[state.gravity];
    this.gravityValue.setText(`${direction.key} ${direction.label}`);
    this.gravityValue.setColor(state.gravity === 'down' ? '#5fe3c6' : '#f4c35c');

    const hudKey = `${state.shifts}|${collected}|${state.timeMs}`;
    if (hudKey !== this.lastHud) {
      this.lastHud = hudKey;
      // Badge pulse is cheap and uses the same HUD graphics layer.
    }
    const g = this.hudG;
    g.clear();
    const badgeColor = state.state === 'won' ? C.gold : state.gravity === 'down' ? C.mint : C.gold;
    const centerX = 896;
    const centerY = 29;
    g.fillStyle(0x0a1a1e, 0.94);
    g.fillCircle(centerX, centerY, 20);
    g.lineStyle(1.5, badgeColor, 0.6);
    g.strokeCircle(centerX, centerY, 20);
    g.lineStyle(1, badgeColor, 0.25);
    g.strokeCircle(centerX, centerY, 24);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2 + this.time.now * 0.00015;
      g.lineBetween(
        centerX + Math.cos(angle) * 26,
        centerY + Math.sin(angle) * 26,
        centerX + Math.cos(angle) * 30,
        centerY + Math.sin(angle) * 30
      );
    }
    const vectors = DIRECTIONS[state.gravity];
    const angle = Math.atan2(vectors.y, vectors.x);
    const tipX = centerX + Math.cos(angle) * 8;
    const tipY = centerY + Math.sin(angle) * 8;
    const tailX = centerX - Math.cos(angle) * 8;
    const tailY = centerY - Math.sin(angle) * 8;
    const wingAngle = angle + Math.PI / 2;
    g.lineStyle(2.5, badgeColor, 0.95);
    g.lineBetween(tailX, tailY, tipX, tipY);
    g.lineBetween(tipX, tipY, tipX - Math.cos(angle) * 7 + Math.cos(wingAngle) * 5, tipY - Math.sin(angle) * 7 + Math.sin(wingAngle) * 5);
    g.lineBetween(tipX, tipY, tipX - Math.cos(angle) * 7 - Math.cos(wingAngle) * 5, tipY - Math.sin(angle) * 7 - Math.sin(wingAngle) * 5);
  }

  drawOverlay() {
    const g = this.overlayG;
    const state = this.sim.getState();
    const showPause = this.paused && state.state === 'running';
    const showWin = state.state === 'won';
    const showFail = state.state === 'failed';
    const show = showPause || showWin || showFail;

    this.overlayTitle.setVisible(show);
    this.overlayStars.setVisible(showWin);
    this.overlayBody.setVisible(show);
    this.overlayPrompt.setVisible(show);
    g.clear();
    if (!show) return;

    g.fillStyle(C.ink, 0.78);
    g.fillRect(0, 56, 960, 512);
    g.fillStyle(0x09181c, 0.98);
    g.fillRoundedRect(190, 136, 580, 342, 3);
    g.lineStyle(1, showFail ? C.red : showWin ? C.gold : C.mint, 0.72);
    g.strokeRoundedRect(190, 136, 580, 342, 3);
    g.lineStyle(1, 0x2a5555, 0.45);
    g.strokeRoundedRect(200, 146, 560, 322, 2);
    g.fillStyle(showFail ? C.red : showWin ? C.gold : C.mint, 0.8);
    g.fillRect(210, 136, 54, 2);

    if (showPause) {
      this.overlayTitle.setText('已暂停');
      this.overlayTitle.setColor('#e8f4ef');
      this.overlayStars.setVisible(false);
      this.overlayBody.setText(`${this.level.name} · 重力 ${DIRECTIONS[state.gravity].label}\n\n固定步长模拟已冻结，看清轨道后再继续。`);
      this.overlayPrompt.setText('P / 点击“继续”恢复');
    } else if (showWin) {
      const completed = LEVELS.filter((level) => this.best[level.id]).length;
      const allDone = completed === LEVELS.length;
      const stars = starsFor(this.level, state);
      this.overlayTitle.setText(allDone && this.levelIndex === LEVELS.length - 1 ? '六座炉全部点亮' : '浇铸完成');
      this.overlayTitle.setColor(allDone && this.levelIndex === LEVELS.length - 1 ? '#f4c35c' : '#e8f4ef');
      this.overlayStars.setVisible(true);
      this.overlayStars.setText('★'.repeat(stars) + '☆'.repeat(3 - stars));
      this.overlayBody.setText(
        `${String(this.level.number).padStart(2, '0')} ${this.level.name}  ·  ${stars === 3 ? '三星路径' : '已通关'}\n` +
        `用时 ${(state.timeMs / 1000).toFixed(2)}s   翻转 ${state.shifts} 次（参考 ${this.level.parShifts}）\n` +
        `${stars === 3 ? '整条路径没有多余翻转。' : '可以重开，用更少的翻转拿到三星。'}`
      );
      this.overlayPrompt.setText(
        this.levelIndex === LEVELS.length - 1
          ? 'ENTER 从第一炉再来 · R 重玩本关'
          : 'ENTER 下一关 · R 重玩本关'
      );
    } else if (showFail) {
      this.overlayTitle.setText(state.failureReason === 'slag' ? '核心落入熔渣' : '核心越界');
      this.overlayTitle.setColor('#ff8b63');
      this.overlayStars.setVisible(false);
      this.overlayBody.setText(`${this.level.name}\n\n本关进度没有保留。看清平台边缘，再调整重力方向。`);
      this.overlayPrompt.setText('R 重来 · ↑ ↓ ← → 继续尝试');
    }
  }

  shutdown() {
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }
}
