import type { WebSocket } from 'ws';
import { runAdbBinary } from './adb.js';

export interface ScreencapStreamOptions {
  deviceId: string;
  fps?: number;
  onError?: (error: Error) => void;
}

/**
 * ADB screencap-based stream. Works with emulators without scrcpy-server.
 * ws-scrcpy-web can be used as an optional upgrade for lower latency H.264.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ScreencapStream {
  private running = false;

  constructor(private readonly options: ScreencapStreamOptions) {}

  start(socket: WebSocket): void {
    if (this.running) return;
    this.running = true;
    const minIntervalMs = Math.max(100, Math.floor(1000 / (this.options.fps ?? 5)));

    const loop = async () => {
      while (this.running && socket.readyState === socket.OPEN) {
        const started = Date.now();
        try {
          const png = await runAdbBinary(this.options.deviceId, ['exec-out', 'screencap', '-p']);
          if (socket.readyState === socket.OPEN) {
            socket.send(
              JSON.stringify({
                type: 'frame',
                format: 'png',
                data: png.toString('base64'),
                timestamp: Date.now(),
              }),
            );
          }
        } catch (error) {
          this.options.onError?.(error instanceof Error ? error : new Error(String(error)));
        }
        const elapsed = Date.now() - started;
        await sleep(Math.max(0, minIntervalMs - elapsed));
      }
    };

    void loop();
  }

  stop(): void {
    this.running = false;
  }
}

export async function sendTap(deviceId: string, x: number, y: number): Promise<void> {
  const { runAdb } = await import('./adb.js');
  await runAdb(deviceId, ['shell', 'input', 'tap', String(Math.round(x)), String(Math.round(y))]);
}

export async function sendSwipe(
  deviceId: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  durationMs = 300,
): Promise<void> {
  const { runAdb } = await import('./adb.js');
  await runAdb(deviceId, [
    'shell',
    'input',
    'swipe',
    String(Math.round(x1)),
    String(Math.round(y1)),
    String(Math.round(x2)),
    String(Math.round(y2)),
    String(durationMs),
  ]);
}

export async function sendText(deviceId: string, text: string): Promise<void> {
  const { runAdb } = await import('./adb.js');
  const escaped = text.replace(/ /g, '%s').replace(/'/g, "\\'");
  await runAdb(deviceId, ['shell', 'input', 'text', escaped]);
}
