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
export class ScreencapStream {
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly options: ScreencapStreamOptions) {}

  start(socket: WebSocket): void {
    if (this.running) return;
    this.running = true;
    const intervalMs = Math.max(50, Math.floor(1000 / (this.options.fps ?? 8)));

    const tick = async () => {
      if (!this.running || socket.readyState !== socket.OPEN) return;
      try {
        const png = await runAdbBinary(this.options.deviceId, ['exec-out', 'screencap', '-p']);
        socket.send(
          JSON.stringify({
            type: 'frame',
            format: 'png',
            data: png.toString('base64'),
            timestamp: Date.now(),
          }),
        );
      } catch (error) {
        this.options.onError?.(error instanceof Error ? error : new Error(String(error)));
      }
    };

    void tick();
    this.timer = setInterval(() => void tick(), intervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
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
