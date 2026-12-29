// Deterministic fixed-step simulation for Gravity Foundry.
// A Matter.js instance is injected so the same code runs in Node (vendored
// matter-js) and in the browser (the Matter build bundled with Phaser 3.90).

import { DIRECTIONS, LEVELS } from './levels.js';

export const STEP_MS = 1000 / 120;
export const GRAVITY_STRENGTH = 0.9;
export const BALL_RADIUS = 14;

const STATIC_STYLE = Object.freeze({
  isStatic: true,
  friction: 1,
  frictionStatic: 1,
  restitution: 0,
});
const BALL_STYLE = Object.freeze({
  label: 'ball',
  friction: 0.07,
  frictionStatic: 0.5,
  frictionAir: 0.0015,
  restitution: 0.22,
  density: 0.003,
  slop: 0.02,
});
const CRATE_STYLE = Object.freeze({
  label: 'crate',
  friction: 0.35,
  frictionStatic: 0.8,
  frictionAir: 0.004,
  restitution: 0.04,
  density: 0.0025,
  chamfer: { radius: 6 },
  slop: 0.02,
});
const CRATE_MASS_SCALE = 1.65;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function rectBounds(rect) {
  return {
    halfW: rect.w / 2,
    halfH: rect.h / 2,
  };
}

function circleIntersectsRect(circle, rect) {
  const { halfW, halfH } = rectBounds(rect);
  const nearestX = clamp(circle.x, rect.x - halfW, rect.x + halfW);
  const nearestY = clamp(circle.y, rect.y - halfH, rect.y + halfH);
  const dx = circle.x - nearestX;
  const dy = circle.y - nearestY;
  return dx * dx + dy * dy <= circle.r * circle.r;
}

function rectsOverlap(a, b) {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w &&
    Math.abs(a.y - b.y) * 2 < a.h + b.h
  );
}

/**
 * Builds a deterministic level simulation.
 *
 * @param {object} Matter Matter.js namespace
 * @param {object} level one of LEVELS
 * @param {{gravity?: string}} [options]
 */
export function createSimulation(Matter, level, options = {}) {
  if (!Matter || !Matter.Engine || !Matter.Bodies) {
    throw new TypeError('createSimulation requires a Matter.js namespace');
  }
  if (!level) throw new TypeError('createSimulation requires a level');

  const { Engine, Composite, Bodies, Body, Bounds } = Matter;
  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.scale = 0.001;
  engine.positionIterations = 10;
  engine.velocityIterations = 8;
  engine.constraintIterations = 2;

  const world = engine.world;
  const bodyByLabel = new Map();

  let gravityDir = null;
  setGravity(options.gravity || 'down', false);

  // Outer shell. The shell overlaps at the corners so a fast ball cannot slip
  // between two adjacent walls.
  const shell = [
    Bodies.rectangle(480, 72, 960, 32, { ...STATIC_STYLE, label: 'shell-top' }),
    Bodies.rectangle(480, 584, 960, 32, { ...STATIC_STYLE, label: 'shell-bottom' }),
    Bodies.rectangle(16, 328, 32, 560, { ...STATIC_STYLE, label: 'shell-left' }),
    Bodies.rectangle(944, 328, 32, 560, { ...STATIC_STYLE, label: 'shell-right' }),
  ];
  Composite.add(world, shell);

  const solids = (level.solids || []).map((rect, index) => {
    const body = Bodies.rectangle(rect.x, rect.y, rect.w, rect.h, {
      ...STATIC_STYLE,
      label: `solid-${index}`,
      angle: ((rect.angle || 0) * Math.PI) / 180,
    });
    bodyByLabel.set(body.label, body);
    return { ...rect, body, label: body.label };
  });
  if (solids.length) Composite.add(world, solids.map((entry) => entry.body));

  const crateEntries = (level.crates || []).map((rect, index) => {
    const body = Bodies.rectangle(rect.x, rect.y, rect.w, rect.h, {
      ...CRATE_STYLE,
      label: `crate-${index}`,
    });
    // Heavy enough to remember pressure plates, but still movable.
    Body.setMass(body, body.mass * CRATE_MASS_SCALE);
    bodyByLabel.set(body.label, body);
    return { ...rect, body, label: body.label };
  });
  if (crateEntries.length) Composite.add(world, crateEntries.map((entry) => entry.body));

  const ballBody = Bodies.circle(level.ball.x, level.ball.y, BALL_RADIUS, {
    ...BALL_STYLE,
    label: 'ball',
  });
  bodyByLabel.set('ball', ballBody);
  Composite.add(world, ballBody);

  const gateEntries = (level.gates || []).map((gate) => {
    const body = Bodies.rectangle(gate.x, gate.y, gate.w, gate.h, {
      ...STATIC_STYLE,
      label: `gate-${gate.id}`,
    });
    bodyByLabel.set(body.label, body);
    return { ...gate, body, active: false };
  });

  const plateEntries = (level.plates || []).map((plate) => ({
    ...plate,
    latched: false,
  }));
  gateEntries.forEach((gate) => Composite.add(world, gate.body));

  const shards = (level.shards || []).map((shard, index) => ({
    ...shard,
    id: `shard-${index}`,
    r: 11,
    collected: false,
  }));

  let timeMs = 0;
  let state = 'running';
  let failureReason = null;
  let shiftCount = 0;
  const shiftLog = [];

  function setGravity(direction, countShift = true) {
    const vector = DIRECTIONS[direction];
    if (!vector) throw new RangeError(`Unknown gravity direction: ${direction}`);
    if (direction === gravityDir) return false;
    gravityDir = direction;
    engine.gravity.x = vector.x * GRAVITY_STRENGTH;
    engine.gravity.y = vector.y * GRAVITY_STRENGTH;
    if (countShift && state === 'running') {
      shiftCount += 1;
      shiftLog.push({ t: Math.round(timeMs), dir: direction });
    }
    return true;
  }

  function updatePlates() {
    for (const plate of plateEntries) {
      if (plate.latched) continue;
      const touched = crateEntries.some((crate) => {
        const bounds = crate.body.bounds;
        return rectsOverlap(
          {
            x: (bounds.min.x + bounds.max.x) / 2,
            y: (bounds.min.y + bounds.max.y) / 2,
            w: bounds.max.x - bounds.min.x,
            h: bounds.max.y - bounds.min.y,
          },
          plate
        );
      });
      // A pressure plate latches the first time a crucible crate touches it.
      // This makes every successful press a persistent, verifiable event.
      if (touched) plate.latched = true;
    }
    for (const gate of gateEntries) {
      const linkedPlates = plateEntries.filter((plate) =>
        (plate.gateIds || []).includes(gate.id)
      );
      const shouldOpen =
        linkedPlates.length > 0 && linkedPlates.every((plate) => plate.latched);
      if (shouldOpen === gate.active) continue;
      gate.active = shouldOpen;
      if (shouldOpen) {
        Composite.remove(world, gate.body);
      } else {
        Composite.add(world, gate.body);
      }
    }
  }

  function checkPickups() {
    for (const shard of shards) {
      if (shard.collected) continue;
      const dx = ballBody.position.x - shard.x;
      const dy = ballBody.position.y - shard.y;
      if (dx * dx + dy * dy <= (shard.r + BALL_RADIUS + 2) ** 2) {
        shard.collected = true;
      }
    }
  }

  function checkHazards() {
    if (state !== 'running') return;
    for (const hazard of level.hazards || []) {
      if (circleIntersectsRect({ x: ballBody.position.x, y: ballBody.position.y, r: BALL_RADIUS - 3 }, hazard)) {
        state = 'failed';
        failureReason = 'slag';
        return;
      }
    }
    if (
      !Number.isFinite(ballBody.position.x) ||
      !Number.isFinite(ballBody.position.y) ||
      ballBody.position.x < 0 ||
      ballBody.position.x > 960 ||
      ballBody.position.y < 0 ||
      ballBody.position.y > 600
    ) {
      state = 'failed';
      failureReason = 'out-of-bounds';
    }
  }

  function checkGoal() {
    if (state !== 'running') return;
    if (!shards.every((shard) => shard.collected)) return;
    const dx = ballBody.position.x - level.target.x;
    const dy = ballBody.position.y - level.target.y;
    if (dx * dx + dy * dy <= (level.target.r + BALL_RADIUS - 6) ** 2) {
      state = 'won';
    }
  }

  function step(ms = STEP_MS) {
    if (state !== 'running') return getState();
    updatePlates();
    Engine.update(engine, ms);
    timeMs += ms;
    checkPickups();
    checkHazards();
    checkGoal();
    return getState();
  }

  /**
   * Runs a queue of timed gravity changes at the fixed simulation rate.
   * Commands apply at or before the next step at their timestamp. This is the
   * same entry point used by keyboard input in the Phaser scene.
   */
  function replay(commands = [], maxTimeMs = 40000) {
    const ordered = [...commands]
      .map((command, index) => ({ ...command, index }))
      .sort((a, b) => a.t - b.t || a.index - b.index);
    let cursor = 0;
    while (state === 'running' && timeMs < maxTimeMs) {
      while (cursor < ordered.length && ordered[cursor].t <= timeMs + 1e-6) {
        setGravity(ordered[cursor].dir, true);
        cursor += 1;
      }
      step(STEP_MS);
    }
    return getState();
  }

  function getState() {
    return {
      levelId: level.id,
      state,
      failureReason,
      timeMs,
      gravity: gravityDir,
      shifts: shiftCount,
      shiftLog: shiftLog.map((entry) => ({ ...entry })),
      shards: shards.map((shard) => ({ id: shard.id, collected: shard.collected })),
      plates: plateEntries.map((plate) => ({ latched: plate.latched })),
      gates: gateEntries.map((gate) => ({ id: gate.id, active: gate.active })),
      ball: {
        x: ballBody.position.x,
        y: ballBody.position.y,
        vx: ballBody.velocity.x,
        vy: ballBody.velocity.y,
        angle: ballBody.angle,
        speed: Math.hypot(ballBody.velocity.x, ballBody.velocity.y),
      },
      crates: crateEntries.map((crate) => ({
        x: crate.body.position.x,
        y: crate.body.position.y,
        angle: crate.body.angle,
        speed: Math.hypot(crate.body.velocity.x, crate.body.velocity.y),
      })),
    };
  }

  return {
    engine,
    world,
    level,
    ballBody,
    bodies: { ball: ballBody, crates: crateEntries, solids, gates: gateEntries },
    bodyByLabel,
    shards,
    setGravity,
    updatePlates,
    step,
    replay,
    getState,
    getSnapshot: getState,
  };
}

export function validateLevels(levels = LEVELS) {
  const issues = [];
  const ids = new Set();
  for (const level of levels) {
    if (ids.has(level.id)) issues.push(`${level.id}: duplicate id`);
    ids.add(level.id);
    if (!level.ball || !level.target) issues.push(`${level.id}: missing ball/target`);
    const inside = (point, margin = 0) =>
      point.x >= 32 + margin &&
      point.x <= 928 - margin &&
      point.y >= 88 + margin &&
      point.y <= 568 - margin;
    if (!inside(level.ball, BALL_RADIUS)) issues.push(`${level.id}: ball outside arena`);
    if (!inside(level.target, level.target.r)) issues.push(`${level.id}: target outside arena`);
    for (const [index, shard] of (level.shards || []).entries()) {
      if (!inside(shard, 12)) issues.push(`${level.id}: shard ${index} outside arena`);
      if (Math.hypot(shard.x - level.ball.x, shard.y - level.ball.y) < 32) {
        issues.push(`${level.id}: shard ${index} too close to spawn`);
      }
    }
    for (const [index, solid] of (level.solids || []).entries()) {
      if (solid.x - solid.w / 2 < 30 || solid.x + solid.w / 2 > 930 ||
          solid.y - solid.h / 2 < 86 || solid.y + solid.h / 2 > 570) {
        issues.push(`${level.id}: solid ${index} exceeds arena`);
      }
      if (circleIntersectsRect({ ...level.ball, r: BALL_RADIUS + 4 }, solid)) {
        issues.push(`${level.id}: solid ${index} overlaps spawn`);
      }
    }
    for (const [index, crate] of (level.crates || []).entries()) {
      if (circleIntersectsRect({ ...level.ball, r: BALL_RADIUS + 6 }, crate)) {
        issues.push(`${level.id}: crate ${index} overlaps spawn`);
      }
    }
    const gateIds = new Set((level.gates || []).map((gate) => gate.id));
    for (const plate of level.plates || []) {
      for (const gateId of plate.gateIds || []) {
        if (!gateIds.has(gateId)) issues.push(`${level.id}: plate references unknown gate ${gateId}`);
      }
    }
    if (!Number.isFinite(level.parShifts) || level.parShifts < 0) {
      issues.push(`${level.id}: invalid parShifts`);
    }
    if (!Number.isFinite(level.parTimeMs) || level.parTimeMs <= 0) {
      issues.push(`${level.id}: invalid parTimeMs`);
    }
  }
  return issues;
}
