// Original level data for Gravity Foundry. All geometry is authored for this
// project; no third-party level, art, or audio data is used.
//
// Coordinates use the 960x600 Phaser canvas. The playable interior is
// x: 32..928, y: 88..568. All rectangles are centre-anchored.

export const WORLD = Object.freeze({
  width: 960,
  height: 600,
  left: 32,
  right: 928,
  top: 88,
  bottom: 568,
});

export const DIRECTIONS = Object.freeze({
  up: { x: 0, y: -1, label: '上', key: '↑' },
  down: { x: 0, y: 1, label: '下', key: '↓' },
  left: { x: -1, y: 0, label: '左', key: '←' },
  right: { x: 1, y: 0, label: '右', key: '→' },
});

const ledge = (x, y, w, h = 18) => ({ x, y, w, h });

export const LEVELS = [
  {
    id: 'salvage',
    number: 1,
    name: '第一炉',
    subtitle: '把核心滚进冷却井',
    hint: '默认重力向下。落到底部后，用 → 让核心滚向右侧的冷却井。',
    parShifts: 1,
    parTimeMs: 9000,
    ball: { x: 150, y: 170 },
    target: { x: 830, y: 536, r: 25 },
    shards: [
      { x: 360, y: 536 },
      { x: 520, y: 536 },
      { x: 700, y: 536 },
    ],
    solids: [],
    crates: [],
    plates: [],
    gates: [],
    hazards: [],
  },
  {
    id: 'switchback',
    number: 2,
    name: '折返道',
    subtitle: '绕过隔墙，再沿右侧竖井上行',
    hint: '隔墙挡住了上层通路。先把核心翻到隔墙左侧，再沿下层穿过墙底，最后沿右侧竖井上行。',
    parShifts: 4,
    parTimeMs: 14000,
    ball: { x: 150, y: 170 },
    target: { x: 890, y: 180, r: 25 },
    shards: [
      { x: 300, y: 536 },
      { x: 560, y: 536 },
      { x: 790, y: 536 },
    ],
    solids: [
      { x: 465, y: 215, w: 54, h: 230 },
      ledge(282, 360, 406, 18),
    ],
    crates: [],
    plates: [],
    gates: [],
    hazards: [],
  },
  {
    id: 'counterweight',
    number: 3,
    name: '配重门',
    subtitle: '把坩埚块压到配重板上，打开闸门',
    hint: '配重板只认坩埚块，触发后锁存。先把块体推下高台，让它落在配重板上。',
    parShifts: 3,
    parTimeMs: 20000,
    ball: { x: 110, y: 160 },
    target: { x: 860, y: 536, r: 25 },
    shards: [
      { x: 200, y: 536 },
      { x: 520, y: 536 },
      { x: 760, y: 536 },
    ],
    solids: [
      ledge(650, 300, 260, 18),
    ],
    crates: [
      { x: 600, y: 262, w: 52, h: 52 },
    ],
    plates: [
      { x: 780, y: 536, w: 140, h: 18, gateIds: ['ga'] },
    ],
    gates: [
      { id: 'ga', x: 320, y: 452, w: 22, h: 232 },
    ],
    hazards: [],
  },
  {
    id: 'slag',
    number: 4,
    name: '熔渣沟',
    subtitle: '避开火沟，借上翻的重力回到顶梁',
    hint: '先从第一层落到第二层，别让水平重力把核心送进火沟；接住后再把重力翻向上，沿顶梁向右。',
    parShifts: 4,
    parTimeMs: 18000,
    ball: { x: 120, y: 150 },
    target: { x: 880, y: 130, r: 25 },
    shards: [
      { x: 240, y: 330 },
      { x: 500, y: 458 },
      { x: 760, y: 120 },
    ],
    solids: [
      ledge(190, 360, 300, 18),
      ledge(500, 480, 240, 18),
    ],
    crates: [],
    plates: [],
    gates: [],
    hazards: [
      { x: 530, y: 543, w: 360, h: 30 },
    ],
  },
  {
    id: 'see-saw',
    number: 5,
    name: '双轨秤',
    subtitle: '用坩埚块开闸，再借上翻重力进入收集井',
    hint: '配重板只认坩埚块，触发后锁存。先把块体推下高台，再从右侧竖井上升。',
    parShifts: 4,
    parTimeMs: 22000,
    ball: { x: 110, y: 150 },
    target: { x: 820, y: 300, r: 25 },
    shards: [
      { x: 200, y: 536 },
      { x: 520, y: 536 },
      { x: 850, y: 400 },
    ],
    solids: [
      ledge(650, 300, 260, 18),
    ],
    crates: [
      { x: 600, y: 262, w: 52, h: 52 },
    ],
    plates: [
      { x: 780, y: 536, w: 140, h: 18, gateIds: ['ga'] },
    ],
    gates: [
      { id: 'ga', x: 320, y: 452, w: 22, h: 232 },
    ],
    hazards: [],
  },
  {
    id: 'foundry',
    number: 6,
    name: '总成',
    subtitle: '在熔渣、闸门与窄台阶之间完成最后浇铸',
    hint: '先落到左侧钢台，再翻向左侧离开。穿过隔墙下方后，让挡块接住核心，然后向上、沿顶梁向右。',
    parShifts: 5,
    parTimeMs: 26000,
    ball: { x: 150, y: 170 },
    target: { x: 880, y: 130, r: 25 },
    shards: [
      { x: 110, y: 330 },
      { x: 560, y: 536 },
      { x: 800, y: 120 },
    ],
    solids: [
      { x: 465, y: 215, w: 54, h: 230 },
      ledge(282, 360, 406, 18),
      ledge(814, 300, 228, 18),
      { x: 620, y: 520, w: 20, h: 96 },
    ],
    crates: [],
    plates: [],
    gates: [],
    hazards: [],
  },
];

export const LEVEL_BY_ID = Object.freeze(
  Object.fromEntries(LEVELS.map((level) => [level.id, level]))
);
