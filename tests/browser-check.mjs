#!/usr/bin/env node
/*
 * Zero-dependency browser verification for Gravity Foundry.
 *
 * Requirements: Node.js >= 22 (global WebSocket) and a local Chrome/Edge.
 * Starts its own static server, drives a fresh headless Chromium profile over
 * the DevTools protocol, runs the checks below, captures screenshots and writes
 * evidence/browser-results.json.
 *
 *   node tests/browser-check.mjs
 *
 * Optional: CHROME_PATH=/path/to/chrome
 */

import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../src/levels.js';
import { SOLUTIONS } from '../src/solutions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const evidenceDir = path.join(root, 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((request, response) => {
      try {
        const url = new URL(request.url, 'http://127.0.0.1');
        let pathname = decodeURIComponent(url.pathname);
        if (pathname === '/') pathname = '/index.html';
        const filePath = path.resolve(root, `.${pathname}`);
        if (filePath !== root && !filePath.startsWith(root + path.sep)) {
          response.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
          response.end('forbidden');
          return;
        }
        fs.readFile(filePath, (error, data) => {
          if (error) {
            response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
            response.end('not found');
            return;
          }
          response.writeHead(200, {
            'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
            'cache-control': 'no-store',
          });
          response.end(data);
        });
      } catch {
        response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
        response.end('server error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}

async function waitForJson(url, tries = 120) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response.json();
    } catch {
      // The DevTools endpoint is not ready yet.
    }
    await sleep(120);
  }
  throw new Error(`DevTools endpoint did not become ready: ${url}`);
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
        else pending.resolve(message.result);
      } else {
        this.listeners.forEach((listener) => listener(message));
      }
    };
  }

  on(listener) {
    this.listeners.push(listener);
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression, awaitPromise = true) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(`Page exception: ${JSON.stringify(result.exceptionDetails).slice(0, 2000)}`);
    }
    return result.result ? result.result.value : undefined;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Ignore close errors.
    }
  }
}

const checks = [];
function record(name, pass, detail = '') {
  checks.push({ name, pass: Boolean(pass), detail: String(detail).slice(0, 500) });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + String(detail).slice(0, 140) : ''}`);
}

async function pressKey(cdp, key, code, keyCode) {
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
  });
  await sleep(80);
}

async function main() {
  const chromePath = findChrome();
  if (!chromePath) {
    console.error('No Chrome/Edge found. Set CHROME_PATH to a Chromium executable.');
    process.exitCode = 2;
    return;
  }

  let chrome;
  let cdp;
  let appServer;
  let profile;
  const consoleErrors = [];
  const startedAt = new Date().toISOString();

  try {
    const { server, port: httpPort } = await startStaticServer();
    appServer = server;
    const cdpPort = await freePort();
    profile = path.join(os.tmpdir(), `gravity-foundry-browser-${Date.now()}`);
    chrome = spawn(chromePath, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-extensions',
      '--disable-sync',
      '--force-device-scale-factor=1',
      '--remote-debugging-port=' + cdpPort,
      '--user-data-dir=' + profile,
      '--window-size=1360,1000',
      'about:blank',
    ], { stdio: 'ignore' });

    const targets = await waitForJson(`http://127.0.0.1:${cdpPort}/json/list`);
    const page = targets.find((target) => target.type === 'page');
    if (!page) throw new Error('No page target found in Chrome');
    cdp = new Cdp(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Log.enable');
    await cdp.send('Page.bringToFront');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1360,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });

    cdp.on((message) => {
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails;
        consoleErrors.push('exception: ' + (details.text || '') + ' ' +
          ((details.exception && details.exception.description) || ''));
      }
      if (message.method === 'Runtime.consoleAPICalled' &&
          (message.params.type === 'error' || message.params.type === 'assert')) {
        consoleErrors.push('console.' + message.params.type + ': ' +
          message.params.args.map((argument) => argument.value || argument.description || '').join(' '));
      }
      if (message.method === 'Log.entryAdded' && message.params.entry &&
          message.params.entry.level === 'error') {
        consoleErrors.push('log: ' + message.params.entry.text);
      }
    });

    const appUrl = `http://127.0.0.1:${httpPort}/`;
    await cdp.send('Page.navigate', { url: appUrl });
    await cdp.send('Page.bringToFront');

    let ready = false;
    for (let i = 0; i < 160; i += 1) {
      try {
        ready = await cdp.evaluate(
          '!!(window.__GRAVITY_FOUNDRY__ && window.__GRAVITY_FOUNDRY__.getMeta && document.readyState === "complete")',
          false
        );
        if (ready) break;
      } catch {
        // Scene is still booting.
      }
      await sleep(100);
    }
    if (!ready) throw new Error('Gravity Foundry did not finish booting');
    await cdp.evaluate('window.__GRAVITY_FOUNDRY__.resume()', false);
    await sleep(500);

    record('Phaser global is 3.90.0', await cdp.evaluate('Phaser.VERSION === "3.90.0"'));
    record('Phaser Matter version is 0.20.0',
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__.engine.matter === "0.20.0"'),
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__.engine.matter'));
    record('title names Gravity Foundry',
      await cdp.evaluate('document.title.includes("重力铸坊")'),
      await cdp.evaluate('document.title'));
    record('six DOM level buttons',
      (await cdp.evaluate('document.querySelectorAll(".level-btn").length')) === 6);
    const canvasInfo = JSON.parse(await cdp.evaluate(`JSON.stringify((function () {
      var canvas = document.querySelector('#game canvas');
      var rect = canvas ? canvas.getBoundingClientRect() : null;
      return {
        width: canvas ? canvas.width : 0,
        height: canvas ? canvas.height : 0,
        cssWidth: rect ? rect.width : 0,
        cssHeight: rect ? rect.height : 0,
        levels: window.__GRAVITY_FOUNDRY__.levels.length,
        validate: window.__GRAVITY_FOUNDRY__.validate()
      };
    })())`, false));
    record('six level definitions and no data issues',
      canvasInfo.levels === 6 && canvasInfo.validate.length === 0, JSON.stringify(canvasInfo.validate));
    record('canvas internal size is 960x600',
      canvasInfo.width === 960 && canvasInfo.height === 600, JSON.stringify(canvasInfo));
    record('canvas CSS aspect matches 16:10',
      Math.abs(canvasInfo.cssWidth / canvasInfo.cssHeight - 1.6) < 0.03,
      `${canvasInfo.cssWidth.toFixed(1)}x${canvasInfo.cssHeight.toFixed(1)}`);

    const liveStart = JSON.parse(await cdp.evaluate(`JSON.stringify((function () {
      var state = window.__GRAVITY_FOUNDRY__.getState();
      return { t: state.timeMs, y: state.ball.y, state: state.state };
    })())`, false));
    await sleep(420);
    const liveEnd = JSON.parse(await cdp.evaluate(`JSON.stringify((function () {
      var state = window.__GRAVITY_FOUNDRY__.getState();
      return { t: state.timeMs, y: state.ball.y, state: state.state };
    })())`, false));
    record('fixed-step clock advances', liveEnd.t > liveStart.t + 150,
      `${liveStart.t.toFixed(1)} -> ${liveEnd.t.toFixed(1)}`);
    record('gravity moves the core', liveEnd.y > liveStart.y + 8,
      `${liveStart.y.toFixed(1)} -> ${liveEnd.y.toFixed(1)}`);

    const initialShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(evidenceDir, '01-level1-start.png'), Buffer.from(initialShot.data, 'base64'));

    await cdp.evaluate('document.querySelector("#game canvas").focus()', false);
    await pressKey(cdp, 'ArrowRight', 'ArrowRight', 39);
    record('keyboard changes gravity',
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getState().gravity === "right"'));
    await pressKey(cdp, 'r', 'KeyR', 82);
    const afterReset = JSON.parse(await cdp.evaluate(`JSON.stringify((function () {
      var state = window.__GRAVITY_FOUNDRY__.getState();
      return { gravity: state.gravity, time: state.timeMs, shifts: state.shifts };
    })())`, false));
    record('R resets gravity, shift count and clock',
      afterReset.gravity === 'down' && afterReset.shifts === 0 && afterReset.time < 300,
      `${JSON.stringify(afterReset)} (the key helper waits ~80 ms)`);

    await cdp.evaluate('document.querySelector("[data-dir=left]").click()', false);
    record('control pad changes gravity',
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getState().gravity === "left"'));
    await cdp.evaluate('document.querySelector("#reset-btn").click()', false);
    record('reset button works',
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getState().gravity === "down"'));

    await cdp.evaluate('document.querySelector("#pause-btn").click()', false);
    const paused = await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getMeta().paused');
    await cdp.evaluate('document.querySelector("#pause-btn").click()', false);
    const resumed = await cdp.evaluate('!window.__GRAVITY_FOUNDRY__.getMeta().paused');
    record('pause button toggles pause', paused === true && resumed === true);

    await cdp.evaluate('document.querySelector("#mute-btn").click()', false);
    const muted = await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getMuted()');
    await cdp.evaluate('document.querySelector("#mute-btn").click()', false);
    const unmuted = await cdp.evaluate('!window.__GRAVITY_FOUNDRY__.getMuted()');
    record('mute button toggles sound', muted === true && unmuted === true);

    await cdp.evaluate('document.querySelector("[data-level=\\"2\\"]").click()', false);
    record('level selector opens level 3',
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getMeta().index === 2'));
    await cdp.evaluate('document.querySelector("[data-level=\\"0\\"]").click()', false);

    const solutionRuns = [];
    for (let index = 0; index < LEVELS.length; index += 1) {
      const level = LEVELS[index];
      const state = await cdp.evaluate(`window.__GRAVITY_FOUNDRY__.playSolution(${index})`, true);
      solutionRuns.push({
        index,
        id: level.id,
        name: level.name,
        state: state.state,
        timeMs: Number(state.timeMs.toFixed(2)),
        shifts: state.shifts,
        shardsCollected: state.shards.filter((shard) => shard.collected).length,
        shardsTotal: state.shards.length,
        parShifts: level.parShifts,
        parTimeMs: level.parTimeMs,
        best: await cdp.evaluate(`window.__GRAVITY_FOUNDRY__.getBest(${JSON.stringify(level.id)})`, true),
      });
      const run = solutionRuns[solutionRuns.length - 1];
      const ok = run.state === 'won' &&
        run.shardsCollected === run.shardsTotal &&
        run.shifts <= run.parShifts &&
        run.timeMs <= run.parTimeMs &&
        run.best && run.best.stars === 3;
      record(`solution ${String(index + 1).padStart(2, '0')} ${level.name} wins at ${(run.timeMs / 1000).toFixed(2)}s`,
        ok, `shifts ${run.shifts}/${level.parShifts}, shards ${run.shardsCollected}/${run.shardsTotal}, best ${run.best?.stars}`);
    }

    record('all six levels recorded as complete',
      (await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getMeta().completeCount')) === 6,
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__.getMeta().completeCount'));
    record('last win overlay is the finale',
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__._scene.overlayTitle.text.includes("六座炉全部点亮")'),
      await cdp.evaluate('window.__GRAVITY_FOUNDRY__._scene.overlayTitle.text'));
    record('progress text shows 6 / 6',
      (await cdp.evaluate('document.querySelector("#progress-text").textContent.trim()')) === '6 / 6 浇铸完成',
      await cdp.evaluate('document.querySelector("#progress-text").textContent.trim()'));

    const winShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(evidenceDir, '02-all-levels-complete.png'), Buffer.from(winShot.data, 'base64'));

    // The browser’s own Matter build has now solved every level. Replay the
    // reference routes through another entry point and compare the results.
    const browserSolves = await cdp.evaluate(`JSON.stringify(window.__GRAVITY_FOUNDRY__.levels.map(function (level) {
      var state = window.__GRAVITY_FOUNDRY__.runLevel(level.id, ${JSON.stringify(SOLUTIONS)}[level.id], 40000);
      return { id: level.id, state: state.state, timeMs: state.timeMs, shifts: state.shifts };
    }))`, false);
    const parsedBrowserSolves = JSON.parse(browserSolves);
    record('browser API reproduces all six reference routes',
      parsedBrowserSolves.length === 6 && parsedBrowserSolves.every((run) => run.state === 'won'),
      browserSolves);

    const resources = JSON.parse(await cdp.evaluate(`JSON.stringify(performance.getEntriesByType('resource').map(function (entry) {
      return entry.name;
    }))`, false));
    const externalResources = resources.filter((url) => {
      try {
        return new URL(url).origin !== new URL(appUrl).origin;
      } catch {
        return true;
      }
    });
    record('all loaded resources are same-origin', externalResources.length === 0, JSON.stringify(externalResources));

    // Responsive checks.
    async function checkViewport(width, height, label, mobile = false) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
      await sleep(500);
      const metrics = JSON.parse(await cdp.evaluate(`JSON.stringify((function () {
        var canvas = document.querySelector('#game canvas');
        var rect = canvas.getBoundingClientRect();
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
          canvasWidth: rect.width,
          canvasHeight: rect.height,
          panelWidth: document.querySelector('.panel').getBoundingClientRect().width
        };
      })())`, false));
      record(`${label}: no horizontal overflow`,
        metrics.scrollWidth <= metrics.innerWidth + 1 &&
        metrics.bodyScrollWidth <= metrics.innerWidth + 1 &&
        metrics.canvasWidth <= metrics.innerWidth + 1,
        JSON.stringify(metrics));
      return metrics;
    }

    await cdp.evaluate('window.__GRAVITY_FOUNDRY__.selectLevel(1)', false);
    await sleep(300);
    await checkViewport(1024, 768, '1024x768');
    await checkViewport(390, 844, '390x844', true);
    const mobileShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(evidenceDir, '03-mobile-390.png'), Buffer.from(mobileShot.data, 'base64'));
    await checkViewport(1360, 1000, '1360x1000');

    // Page-level errors are checked after all interaction, including async
    // localStorage and audio failures.
    record('no browser console/runtime errors', consoleErrors.length === 0,
      consoleErrors.slice(0, 4).join(' | '));
    record('no out-of-range level states',
      solutionRuns.every((run) => run.timeMs > 0 && run.timeMs < 40000));

    const report = {
      generatedAt: new Date().toISOString(),
      startedAt,
      browser: {
        executable: chromePath,
        userAgent: await cdp.evaluate('navigator.userAgent'),
        viewport: '1360x1000',
      },
      engine: await cdp.evaluate('JSON.stringify(window.__GRAVITY_FOUNDRY__.engine)').then(JSON.parse),
      appUrl,
      canvas: canvasInfo,
      solutionRuns,
      checks,
      passed: checks.filter((check) => check.pass).length,
      total: checks.length,
      consoleErrors,
    };
    fs.writeFileSync(path.join(evidenceDir, 'browser-results.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`\n${report.passed}/${report.total} browser checks passed.`);
    console.log(`Evidence: ${path.relative(root, path.join(evidenceDir, 'browser-results.json'))}`);
    if (report.passed !== report.total) process.exitCode = 1;
  } finally {
    if (cdp) cdp.close();
    if (chrome) {
      try { chrome.kill(); } catch { /* ignore */ }
    }
    if (appServer) {
      await new Promise((resolve) => appServer.close(resolve));
    }
    if (profile) {
      try {
        await sleep(200);
        fs.rmSync(profile, { recursive: true, force: true });
      } catch {
        // Chrome can briefly hold locks on Windows; the temp folder is disposable.
      }
    }
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
