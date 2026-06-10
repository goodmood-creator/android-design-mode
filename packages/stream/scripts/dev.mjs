#!/usr/bin/env node
/**
 * Start ws-scrcpy-web upstream dev server.
 * Requires: git submodule init, npm install in upstream/.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureWsScrcpyDeps } from '../../../scripts/ensure-ws-scrcpy-adb.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const upstreamDir = join(__dirname, '..', 'upstream');
const upstreamPkg = join(upstreamDir, 'package.json');

if (!existsSync(upstreamPkg)) {
  console.error(
    '[stream] upstream/ missing. Run:\n' +
      '  git submodule update --init packages/stream/upstream\n' +
      '  cd packages/stream/upstream && npm install',
  );
  process.exit(1);
}

const nodeModules = join(upstreamDir, 'node_modules');
if (!existsSync(nodeModules)) {
  console.log('[stream] Installing upstream dependencies (first run may take a few minutes)...');
  const install = spawn('npm', ['install'], { cwd: upstreamDir, stdio: 'inherit', shell: true });
  install.on('close', (code) => {
    if (code !== 0) process.exit(code ?? 1);
    startServer();
  });
} else {
  startServer();
}

function startServer() {
  try {
    ensureWsScrcpyDeps();
  } catch (err) {
    console.error(`[stream] ${err.message}`);
    process.exit(1);
  }

  console.log('[stream] Starting ws-scrcpy-web at http://localhost:8000');
  console.log('[stream] Embed URL: http://localhost:8000/embed.html?device=<deviceId>');

  // upstream fetch-node only ships win32/linux; on macOS use system Node (>=24).
  const npmScript = process.platform === 'darwin' ? 'start:no-supervisor' : 'start';
  if (process.platform === 'darwin') {
    console.log('[stream] macOS: using system Node via start:no-supervisor');
  }

  const child = spawn('npm', ['run', npmScript], { cwd: upstreamDir, stdio: 'inherit', shell: true });
  child.on('close', (code) => process.exit(code ?? 0));
  process.on('SIGINT', () => child.kill('SIGINT'));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
}
