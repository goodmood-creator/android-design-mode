#!/usr/bin/env node
import { execSync } from 'node:child_process';

const port = Number(process.argv[2] ?? process.env.PORT ?? 3847);
if (!Number.isFinite(port) || port <= 0) {
  console.error(`[free-port] 無效埠號: ${process.argv[2] ?? process.env.PORT}`);
  process.exit(1);
}

function pidsOnPort(p) {
  try {
    const out = execSync(`lsof -ti tcp:${p}`, { encoding: 'utf8' }).trim();
    if (!out) return [];
    return [...new Set(out.split('\n').map((s) => parseInt(s, 10)).filter((n) => Number.isFinite(n)))];
  } catch {
    return [];
  }
}

function killPids(pids, signal) {
  for (const pid of pids) {
    try {
      process.kill(pid, signal);
    } catch (err) {
      if (err.code !== 'ESRCH') {
        console.warn(`[free-port] 無法結束 PID ${pid}: ${err.message}`);
      }
    }
  }
}

const pids = pidsOnPort(port);
if (pids.length === 0) {
  process.exit(0);
}

console.log(`[free-port] 釋放 tcp:${port}（PID: ${pids.join(', ')}）`);
killPids(pids, 'SIGTERM');

await new Promise((resolve) => setTimeout(resolve, 400));

const remaining = pidsOnPort(port);
if (remaining.length > 0) {
  console.log(`[free-port] 強制結束殘留 PID: ${remaining.join(', ')}`);
  killPids(remaining, 'SIGKILL');
  await new Promise((resolve) => setTimeout(resolve, 200));
}

if (pidsOnPort(port).length > 0) {
  console.error(`[free-port] 無法釋放 tcp:${port}`);
  process.exit(1);
}
