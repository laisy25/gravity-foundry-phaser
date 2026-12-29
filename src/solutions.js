// Verified reference routes. Each route is a queue of (time, gravity) commands
// for the fixed-step simulation. Timings are in milliseconds from level start.
//
// These are intentionally stored as plain data so the acceptance runner can
// replay them without relying on wall-clock timing or browser input latency.

export const SOLUTIONS = Object.freeze({
  salvage: [
    { t: 0, dir: 'down' },
    { t: 1600, dir: 'right' },
  ],
  switchback: [
    { t: 0, dir: 'down' },
    { t: 1600, dir: 'left' },
    { t: 4200, dir: 'down' },
    { t: 5200, dir: 'right' },
    { t: 8000, dir: 'up' },
  ],
  counterweight: [
    { t: 0, dir: 'down' },
    { t: 1300, dir: 'right' },
    { t: 2100, dir: 'down' },
    { t: 4200, dir: 'right' },
  ],
  slag: [
    { t: 0, dir: 'down' },
    { t: 1200, dir: 'right' },
    { t: 1800, dir: 'down' },
    { t: 3000, dir: 'up' },
    { t: 5200, dir: 'right' },
  ],
  'see-saw': [
    { t: 0, dir: 'down' },
    { t: 1300, dir: 'right' },
    { t: 2100, dir: 'down' },
    { t: 4200, dir: 'right' },
    { t: 6000, dir: 'up' },
  ],
  foundry: [
    { t: 0, dir: 'down' },
    { t: 1400, dir: 'left' },
    { t: 2200, dir: 'down' },
    { t: 4000, dir: 'right' },
    { t: 6500, dir: 'up' },
    { t: 8500, dir: 'right' },
  ],
});

export function getSolution(levelId) {
  return SOLUTIONS[levelId] ? SOLUTIONS[levelId].map((step) => ({ ...step })) : null;
}
