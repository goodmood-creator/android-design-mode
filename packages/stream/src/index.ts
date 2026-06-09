export { listDevices, getDeviceSize, runAdb, runAdbBinary } from './adb.js';
export { ScreencapStream, sendTap, sendSwipe, sendText } from './screencap-stream.js';
export type { ScreencapStreamOptions } from './screencap-stream.js';

/**
 * Optional ws-scrcpy-web integration.
 * Set WS_SCRCPY_URL (e.g. http://localhost:8233) to proxy H.264 streams from upstream.
 */
export function getWsScrcpyUrl(): string | undefined {
  return process.env.WS_SCRCPY_URL?.trim() || undefined;
}
