import { FoundryScene } from './scene.js';
import { LEVELS } from './levels.js';

const levelList = document.getElementById('level-list');
const progressText = document.getElementById('progress-text');
const hintText = document.getElementById('hint-text');
const hintLevel = document.getElementById('hint-level');
const pauseButton = document.getElementById('pause-btn');
const muteButton = document.getElementById('mute-btn');
const resetButton = document.getElementById('reset-btn');

let api = null;

function focusGame() {
  const canvas = document.querySelector('#game canvas');
  if (canvas) canvas.focus({ preventScroll: true });
}

function buildLevelList() {
  const fragment = document.createDocumentFragment();
  LEVELS.forEach((level, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'level-btn';
    button.dataset.level = String(index);
    button.innerHTML =
      `<span class="num">${String(level.number).padStart(2, '0')} / PAR ${level.parShifts}</span>` +
      `<span class="name">${level.name}</span>` +
      '<span class="stars" aria-hidden="true"></span>';
    button.setAttribute('aria-label', `第 ${level.number} 关 ${level.name}，参考 ${level.parShifts} 次翻转`);
    item.appendChild(button);
    fragment.appendChild(item);
  });
  levelList.replaceChildren(fragment);
}

function applyMeta(meta) {
  if (!meta) return;
  const buttons = levelList.querySelectorAll('.level-btn');
  buttons.forEach((button, index) => {
    const level = LEVELS[index];
    const current = index === meta.index;
    button.setAttribute('aria-current', current ? 'true' : 'false');
    const best = meta.bestByLevel?.[level.id];
    const stars = button.querySelector('.stars');
    stars.textContent = best ? '★'.repeat(best.stars) : '';
    button.classList.toggle('complete', Boolean(best));
    button.title = best
      ? `${level.name}：${'★'.repeat(best.stars)}，${(best.timeMs / 1000).toFixed(2)}s / ${best.shifts} 次翻转`
      : `${level.name}：尚未完成`;
  });

  progressText.textContent = `${meta.completeCount} / ${meta.total} 浇铸完成`;
  hintText.textContent = meta.hint;
  hintLevel.textContent = String(meta.number).padStart(2, '0');
  pauseButton.textContent = meta.paused ? 'P 继续' : 'P 暂停';
  pauseButton.disabled = meta.state !== 'running';
  muteButton.textContent = meta.muted ? 'M 音效：关' : 'M 音效：开';
  muteButton.setAttribute('aria-pressed', meta.muted ? 'true' : 'false');
}

function attachUi(readyApi) {
  api = readyApi;
  if (!window.__GRAVITY_FOUNDRY_UI_BOUND__) {
    window.__GRAVITY_FOUNDRY_UI_BOUND__ = true;

    levelList.addEventListener('click', (event) => {
      const button = event.target.closest('[data-level]');
      if (!button || !api) return;
      api.selectLevel(Number(button.dataset.level));
      focusGame();
    });

    for (const button of document.querySelectorAll('[data-dir]')) {
      button.addEventListener('click', () => {
        if (!api) return;
        api.setGravity(button.dataset.dir);
        focusGame();
      });
    }

    resetButton.addEventListener('click', () => {
      if (!api) return;
      api.reset();
      focusGame();
    });

    pauseButton.addEventListener('click', () => {
      if (!api) return;
      api.togglePause();
      focusGame();
    });

    muteButton.addEventListener('click', () => {
      if (!api) return;
      api.toggleMute();
      focusGame();
    });
  }

  applyMeta(api.getMeta());
  if (api.engine) {
    document.documentElement.dataset.engine = `Phaser ${api.engine.phaser} / Matter ${api.engine.matter}`;
  }
}

buildLevelList();
window.addEventListener('gravity-ui', (event) => applyMeta(event.detail));
window.addEventListener('gravity-foundry-ready', (event) => attachUi(event.detail));

const config = {
  type: Phaser.CANVAS,
  width: 960,
  height: 600,
  parent: 'game',
  backgroundColor: '#071013',
  banner: false,
  disableContextMenu: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 600,
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
  },
  scene: [FoundryScene],
};

window.__GRAVITY_GAME__ = new Phaser.Game(config);

if (document.fonts?.ready) {
  document.fonts.ready.then(() => {
    if (api) applyMeta(api.getMeta());
  }).catch(() => {});
}
