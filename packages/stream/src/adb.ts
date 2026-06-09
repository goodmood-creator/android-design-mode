import { spawn } from 'node:child_process';

export function runAdb(deviceId: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn('adb', ['-s', deviceId, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on('close', (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `adb exited with code ${code}`));
    });
  });
}

export async function listDevices(): Promise<Array<{ id: string; state: string }>> {
  const out = await new Promise<string>((resolve, reject) => {
    const proc = spawn('adb', ['devices'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    proc.stdout.on('data', (c: Buffer) => (stdout += c.toString()));
    proc.on('close', (code) => (code === 0 ? resolve(stdout.trim()) : reject(new Error('adb devices failed'))));
  });

  return out
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [id, state] = line.split(/\s+/);
      return { id, state };
    })
    .filter((d) => d.state === 'device');
}

export async function getDeviceSize(deviceId: string): Promise<{ width: number; height: number }> {
  const out = await runAdb(deviceId, ['shell', 'wm', 'size']);
  const match = out.match(/Physical size:\s*(\d+)x(\d+)/i) ?? out.match(/(\d+)x(\d+)/);
  if (!match) throw new Error(`Unable to parse wm size: ${out}`);
  return { width: Number(match[1]), height: Number(match[2]) };
}

export function runAdbBinary(deviceId: string, args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const proc = spawn('adb', ['-s', deviceId, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = [];
    let stderr = '';
    proc.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    proc.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on('close', (code) => {
      if (code === 0) resolve(Buffer.concat(chunks));
      else reject(new Error(stderr.trim() || `adb exited with code ${code}`));
    });
  });
}
