# Emulator 設定與驗證

## 快速檢查

```bash
adb devices
```

預期輸出（state 為 `device`）：

```
emulator-5554    device
```

## 若無裝置

1. 安裝 Android SDK Platform-Tools，確認 `adb` 在 PATH
2. Android Studio → Device Manager → 建立 AVD 並啟動
3. 或命令列：`emulator -avd <AVD_NAME>`

## 串流驗證（Phase 1）

```bash
# 終端 1：ws-scrcpy-web（需 Node ≥ 24）
npm run dev:stream

# 瀏覽器
open http://localhost:8000
# 或 embed
open "http://localhost:8000/embed.html?device=emulator-5554"
```

首次啟動 upstream 會 `npm install` + webpack build，可能需要數分鐘。

## Design Mode 驗證（Phase 2+）

```bash
# 終端 1（可選）：ws-scrcpy
npm run dev:stream

# 終端 2：API + 靜態 web（或分開 dev:server / dev:web）
npm run dev
```

開啟 http://localhost:5173 → 選裝置 → 連線 → Design Mode 點選元件。

若未啟動 ws-scrcpy，可切換「screencap 備援」使用 server WebSocket PNG 串流。
