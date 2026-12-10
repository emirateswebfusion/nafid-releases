#!/usr/bin/env node
/**
 * Automated pre-push security gate for nafid-pos.
 * Checks for:
 *  - Tracked .env files or leaked private keys/tokens in src/, electron/, public/
 *  - Unsafe Electron BrowserWindow settings (nodeIntegration: true, contextIsolation: false)
 *  - Unsafe eval() / new Function() usage
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const failures = [];

function fail(msg) {
  failures.push(msg);
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx|js|jsx|mjs|cjs|html)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const secretPatterns = [
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Resend API key', re: /\bre_(?!x{10,})[A-Za-z0-9_]{24,}\b/ },
  { name: 'GitHub token', re: /\bgh[ps]_[A-Za-z0-9]{20,}\b/ },
  { name: 'Stripe live key', re: /\bsk_live_[A-Za-z0-9]{16,}\b/ },
  { name: 'Postgres connection string with password', re: /postgres(?:ql)?:\/\/(?!owner:password@ep-endpoint)[^:\s]+:[^@\s]{6,}@[^\s'"]+/ },
];

for (const dir of ['src', 'electron', 'public']) {
  for (const file of walkFiles(path.join(root, dir))) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file);
    for (const { name, re } of secretPatterns) {
      if (re.test(content)) fail(`${rel}: potential ${name} detected`);
    }
    if (/\beval\s*\((?!['"]import\()/.test(content) || /\bnew\s+Function\s*\(/.test(content)) {
      fail(`${rel}: eval() or new Function() is forbidden`);
    }
  }
}

for (const file of walkFiles(path.join(root, 'electron'))) {
  const content = fs.readFileSync(file, 'utf8');
  const rel = path.relative(root, file);
  if (/nodeIntegration\s*:\s*true/.test(content)) {
    fail(`${rel}: nodeIntegration: true is forbidden`);
  }
  if (/contextIsolation\s*:\s*false/.test(content)) {
    fail(`${rel}: contextIsolation: false is forbidden`);
  }
}

try {
  const tracked = execFileSync('git', ['ls-files', '.env', '.env.local', '.env.production'], { cwd: root, encoding: 'utf8' }).trim();
  if (tracked) fail(`Tracked .env file(s) found in git: ${tracked}`);
} catch {
  // Ignore if git safe.directory or non-git context
}

if (failures.length > 0) {
  console.error('POS security check failed:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log('POS security check passed.');
