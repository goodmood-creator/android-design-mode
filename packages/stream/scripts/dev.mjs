#!/usr/bin/env node
/**
 * Start ws-scrcpy-web upstream dev server.
 * Requires: git submodule init, npm install in upstream/.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  console.log('[stream] Starting ws-scrcpy-web at http://localhost:8000');
  console.log('[stream] Embed URL: http://localhost:8000/embed.html?device=<deviceId>');
  const child = spawn('npm', ['start'], { cwd: upstreamDir, stdio: 'inherit', shell: true });
  child.on('close', (code) => process.exit(code ?? 0));
  process.on('SIGINT', () => child.kill('SIGINT'));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
}
