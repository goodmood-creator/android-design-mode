#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const upstreamDeps = join(repoRoot, 'packages/stream/upstream/dependencies');
const adbDest = join(upstreamDeps, 'adb/adb');
const nodeDestBin = join(upstreamDeps, 'node/bin/node');
const nodeDestFlat = join(upstreamDeps, 'node/node');

function linkBinary(src, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  try {
    unlinkSync(dest);
  } catch {
    /* ignore */
  }
  symlinkSync(src, dest);
  console.log(`[ensure-ws-scrcpy-deps] ${src} -> ${dest}`);
}

function findSystemAdb() {
  if (process.env.ADB_PATH && existsSync(process.env.ADB_PATH)) {
    return process.env.ADB_PATH;
  }
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (sdk) {
    const candidate = join(sdk, 'platform-tools', 'adb');
    if (existsSync(candidate)) return candidate;
  }
  try {
    const found = execSync('which adb', { encoding: 'utf8' }).trim();
    if (found && existsSync(found)) return found;
  } catch {
    /* ignore */
  }
  return null;
}

export function ensureWsScrcpyAdb() {
  if (existsSync(adbDest)) {
    return adbDest;
  }
  const systemAdb = findSystemAdb();
  if (!systemAdb) {
    throw new Error(
      '找不到系統 adb。請安裝 Android platform-tools 或設定 ANDROID_HOME / ADB_PATH。',
    );
  }
  linkBinary(systemAdb, adbDest);
  return adbDest;
}

/** ws-scrcpy DependencyManager expects dependencies/node/bin/node on POSIX. */
export function ensureWsScrcpyNode() {
  if (existsSync(nodeDestBin) || existsSync(nodeDestFlat)) {
    return existsSync(nodeDestBin) ? nodeDestBin : nodeDestFlat;
  }
  const systemNode = process.execPath;
  if (!existsSync(systemNode)) {
    throw new Error('找不到系統 Node.js');
  }
  linkBinary(systemNode, nodeDestBin);
  return nodeDestBin;
}

export function ensureWsScrcpyDeps() {
  ensureWsScrcpyAdb();
  if (process.platform === 'darwin') {
    ensureWsScrcpyNode();
  }
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  try {
    ensureWsScrcpyDeps();
  } catch (err) {
    console.error(`[ensure-ws-scrcpy-deps] ${err.message}`);
    process.exit(1);
  }
}
