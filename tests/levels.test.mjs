#!/usr/bin/env node
/*
 * Deterministic acceptance tests for Gravity Foundry's level data and physics.
 * Uses the vendored Matter.js 0.20.0 build, which is the same version bundled
 * with Phaser 3.90.0. No npm install, network, or browser is required.
 *
 *   node tests/levels.test.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  BALL_RADIUS,
  STEP_MS,
  createSimulation,
  validateLevels,
} from '../src/simulation.js';
import { LEVELS, LEVEL_BY_ID } from '../src/levels.js';
import { SOLUTIONS } from '../src/solutions.js';

const require = createRequire(import.meta.url);
const Matter = require('../vendor/matter.cjs');
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const evidenceDir = path.join(root, 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

const checks = [];
function check(name, fn) {
  try {
    const detail = fn();
    checks.push({ name, pass: true, detail: detail === undefined ? '' : String(detail) });
    console.log(`PASS  ${name}${detail === undefined ? '' : '  ' + String(detail)}`);
  } catch (error) {
    checks.push({ name, pass: false, detail: error.message });
    console.log(`FAIL  ${name}\n      ${error.message}`);
  }
}

const results = [];

check('Matter.js test build is 0.20.0 (matching Phaser 3.90.0)', () => {
  assert.equal(Matter.version, '0.20.0');
  return Matter.version;
});

check('six levels are present with unique ids', () => {
  assert.equal(LEVELS.length, 6);
  assert.equal(new Set(LEVELS.map((level) => level.id)).size, 6);
  return LEVELS.map((level) => level.id).join(', ');
});

check('level geometry has no validation issues', () => {
  assert.deepEqual(validateLevels(LEVELS), []);
  return '0 issues';
});

check('input/levels.json is in sync with the reference data', () => {
  const input = JSON.parse(fs.readFileSync(path.join(root, 'input', 'levels.json'), 'utf8'));
  assert.equal(input.schemaVersion, 'gravity-foundry-levels/1.0');
  assert.deepEqual(input.levels, LEVELS);
  assert.equal(input.rules.fixedStepMs, STEP_MS);
  assert.equal(input.rules.ballRadius, BALL_RADIUS);
  return '6 levels match';
});

check('every level has exactly three present crystals', () => {
  for (const level of LEVELS) {
    assert.equal(level.shards.length, 3, `${level.id}: expected 3 shards`);
  }
  return '6 x 3';
});

check('every level has a reference route', () => {
  for (const level of LEVELS) {
    assert.ok(Array.isArray(SOLUTIONS[level.id]) && SOLUTIONS[level.id].length > 0,
      `${level.id}: missing solution`);
  }
  return '6 routes';
});

check('fixed step is 120 Hz', () => {
  assert.ok(Math.abs(STEP_MS - 1000 / 120) < 1e-12);
  return `${STEP_MS.toFixed(6)} ms`;
});

check('invalid gravity direction is rejected', () => {
  const sim = createSimulation(Matter, LEVEL_BY_ID.salvage);
  assert.throws(() => sim.setGravity('sideways'), /Unknown gravity direction/);
});

check('repeating the current gravity does not count as a flip', () => {
  const sim = createSimulation(Matter, LEVEL_BY_ID.salvage);
  assert.equal(sim.setGravity('down', true), false);
  assert.equal(sim.getState().shifts, 0);
  assert.equal(sim.setGravity('left', true), true);
  assert.equal(sim.getState().shifts, 1);
  assert.equal(sim.setGravity('left', true), false);
  assert.equal(sim.getState().shifts, 1);
});

check('the core falls under its initial gravity', () => {
  const sim = createSimulation(Matter, LEVEL_BY_ID.salvage);
  const before = sim.getState().ball.y;
  sim.step(STEP_MS);
  const after = sim.getState().ball.y;
  assert.ok(after > before, `expected ball.y to increase; before=${before}, after=${after}`);
});

check('the target does not accept a core with missing crystals', () => {
  const level = structuredClone(LEVEL_BY_ID.salvage);
  level.shards = [
    { x: 900, y: 100 },
    { x: 916, y: 100 },
    { x: 932 - 20, y: 100 },
  ];
  // Re-validate only the rule under test; these are deliberately unreachable.
  const sim = createSimulation(Matter, level);
  const state = sim.replay([{ t: 0, dir: 'down' }, { t: 1600, dir: 'right' }], 6000);
  assert.equal(state.state, 'running', 'must not win without all three crystals');
  assert.equal(state.shards.filter((shard) => shard.collected).length, 0);
});

check('a crystal in the route is collected and required', () => {
  const sim = createSimulation(Matter, LEVEL_BY_ID.salvage);
  const state = sim.replay(SOLUTIONS.salvage, 12000);
  assert.equal(state.shards.length, 3);
  assert.ok(state.shards.every((shard) => shard.collected));
});

check('a crate latches the plate and opens the gate', () => {
  const sim = createSimulation(Matter, LEVEL_BY_ID.counterweight);
  const state = sim.replay([
    { t: 0, dir: 'down' },
    { t: 1300, dir: 'right' },
    { t: 2100, dir: 'down' },
  ], 3600);
  assert.equal(state.plates[0].latched, true);
  assert.equal(state.gates[0].active, true);
  assert.equal(state.state, 'running');
});

check('slag ends the run and reports the reason', () => {
  const sim = createSimulation(Matter, LEVEL_BY_ID.slag);
  const state = sim.replay([
    { t: 0, dir: 'down' },
    { t: 1200, dir: 'right' },
    { t: 2200, dir: 'down' },
  ], 6000);
  assert.equal(state.state, 'failed');
  assert.equal(state.failureReason, 'slag');
});

check('a failed simulation stops advancing', () => {
  const sim = createSimulation(Matter, LEVEL_BY_ID.slag);
  sim.replay([
    { t: 0, dir: 'down' },
    { t: 1200, dir: 'right' },
    { t: 2200, dir: 'down' },
  ], 6000);
  const frozen = sim.getState();
  assert.equal(frozen.state, 'failed');
  sim.step(STEP_MS);
  const after = sim.getState();
  assert.equal(after.timeMs, frozen.timeMs);
  assert.equal(after.state, 'failed');
});

for (const level of LEVELS) {
  check(`reference route wins ${String(level.number).padStart(2, '0')} ${level.name}`, () => {
    const sim = createSimulation(Matter, level);
    const state = sim.replay(SOLUTIONS[level.id], level.parTimeMs + 4000);
    assert.equal(state.state, 'won', `state=${state.state} reason=${state.failureReason}`);
    assert.equal(state.failureReason, null);
    assert.equal(state.shards.length, 3);
    assert.ok(state.shards.every((shard) => shard.collected), 'all crystals collected');
    assert.ok(state.shifts <= level.parShifts, `shifts ${state.shifts} > par ${level.parShifts}`);
    assert.ok(state.timeMs <= level.parTimeMs, `time ${state.timeMs} > par ${level.parTimeMs}`);
    results.push({
      id: level.id,
      number: level.number,
      name: level.name,
      state: state.state,
      timeMs: Number(state.timeMs.toFixed(2)),
      shifts: state.shifts,
      parShifts: level.parShifts,
      parTimeMs: level.parTimeMs,
      timeParOk: state.timeMs <= level.parTimeMs,
      threeStar: state.shifts <= level.parShifts && state.timeMs <= level.parTimeMs,
      shards: state.shards.filter((shard) => shard.collected).length,
      gateStates: state.gates,
      plateStates: state.plates,
    });
    return `${(state.timeMs / 1000).toFixed(2)}s, ${state.shifts} flips, 3/3 crystals`;
  });
}

check('every reference route is deterministic across two fresh runs', () => {
  for (const level of LEVELS) {
    const first = createSimulation(Matter, level).replay(SOLUTIONS[level.id], level.parTimeMs + 4000);
    const second = createSimulation(Matter, level).replay(SOLUTIONS[level.id], level.parTimeMs + 4000);
    assert.deepEqual(second, first, `${level.id} changed between runs`);
  }
  return '6 / 6 identical';
});

check('a fresh simulation starts at time zero with zero flips', () => {
  const level = LEVEL_BY_ID.foundry;
  const first = createSimulation(Matter, level);
  first.replay([{ t: 0, dir: 'right' }], 1000);
  const second = createSimulation(Matter, level);
  const state = second.getState();
  assert.equal(state.timeMs, 0);
  assert.equal(state.shifts, 0);
  assert.equal(state.state, 'running');
});

const passed = checks.filter((entry) => entry.pass).length;
const report = {
  generatedAt: new Date().toISOString(),
  engine: { matter: Matter.version, expected: '0.20.0', stepMs: STEP_MS },
  levels: LEVELS.map((level) => ({
    id: level.id,
    number: level.number,
    name: level.name,
    parShifts: level.parShifts,
    parTimeMs: level.parTimeMs,
    solids: level.solids.length,
    crates: level.crates.length,
    plates: level.plates.length,
    gates: level.gates.length,
    hazards: level.hazards.length,
    shards: level.shards.length,
  })),
  solutions: results,
  checks,
  passed,
  total: checks.length,
};
fs.writeFileSync(path.join(evidenceDir, 'levels-results.json'), JSON.stringify(report, null, 2) + '\n');

console.log(`\n${passed}/${checks.length} physics/level checks passed.`);
console.log(`Evidence: ${path.relative(root, path.join(evidenceDir, 'levels-results.json'))}`);
if (passed !== checks.length) process.exitCode = 1;
