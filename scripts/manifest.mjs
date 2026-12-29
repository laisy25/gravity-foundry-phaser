#!/usr/bin/env node
// Generate or check a deterministic SHA-256 manifest.
// Usage:
//   node scripts/manifest.mjs           # writes MANIFEST.sha256
//   node scripts/manifest.mjs --check   # verifies the existing manifest

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const manifestName = 'MANIFEST.sha256';
const ignoredDirectories = new Set(['.git', 'node_modules', '.tmp']);
const ignoredFiles = new Set([manifestName, '.DS_Store', 'Thumbs.db']);

function walk(directory, entries = []) {
  for (const name of fs.readdirSync(directory).sort()) {
    if (ignoredFiles.has(name) && directory === root) continue;
    const absolute = path.join(directory, name);
    const relative = path.relative(root, absolute).replaceAll('\\', '/');
    const stat = fs.lstatSync(absolute);
    if (stat.isDirectory()) {
      if (ignoredDirectories.has(name)) continue;
      walk(absolute, entries);
    } else if (stat.isFile()) {
      if (relative === manifestName) continue;
      entries.push(relative);
    }
  }
  return entries;
}

function hash(relative) {
  const buffer = fs.readFileSync(path.join(root, relative));
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

const files = walk(root);
const lines = files.map((relative) => `${hash(relative)}  ${relative}`);
const content = `${lines.join('\n')}\n`;
const manifestPath = path.join(root, manifestName);

if (process.argv.includes('--check')) {
  if (!fs.existsSync(manifestPath)) {
    console.error('MANIFEST.sha256 does not exist. Run: node scripts/manifest.mjs');
    process.exitCode = 1;
  } else {
    const expected = fs.readFileSync(manifestPath, 'utf8').trimEnd().split(/\r?\n/);
    const actual = content.trimEnd().split(/\r?\n/);
    const missing = expected.filter((line) => !actual.includes(line));
    const extra = actual.filter((line) => !expected.includes(line));
    if (missing.length || extra.length || expected.length !== actual.length) {
      console.error(`Manifest mismatch: ${missing.length} missing, ${extra.length} extra.`);
      if (missing.length) console.error('Missing/changed:\n' + missing.slice(0, 10).join('\n'));
      if (extra.length) console.error('Extra/changed:\n' + extra.slice(0, 10).join('\n'));
      process.exitCode = 1;
    } else {
      console.log(`Manifest OK: ${actual.length} files verified.`);
    }
  }
} else {
  fs.writeFileSync(manifestPath, content);
  console.log(`Wrote ${manifestName} for ${files.length} files.`);
}
