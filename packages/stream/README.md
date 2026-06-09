# packages/stream

ADB 串流與輸入層。

## 實作

- `ScreencapStream` — 透過 `adb exec-out screencap -p` 以 WebSocket 推送 PNG 幀（預設 ~8fps）
- `sendTap` / `sendSwipe` / `sendText` — `adb shell input` 觸控回傳
- `listDevices` / `getDeviceSize` — 裝置列舉與 `wm size`

## 可選升級：ws-scrcpy-web

設定環境變數 `WS_SCRCPY_URL`（例如 `http://localhost:8233`）可與 [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web) 並用，取得更低延遲 H.264 串流。本 monorepo 預設以 ADB screencap 達成 Phase 1 MVP，避免強制 fork 大型 upstream。
