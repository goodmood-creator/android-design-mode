# packages/stream

Android 模擬器 H.264 串流，薄包裝 [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web)。

## 整合方式

upstream 以 **git submodule** 掛載於 `upstream/`：

```bash
# clone 後初始化 submodule
git submodule update --init packages/stream/upstream

# 安裝並啟動（首次會 build + 下載依賴）
npm run dev -w @android-design-mode/stream
# 或從 repo 根目錄
npm run dev:stream
```

瀏覽器開啟 http://localhost:8000 ，選擇裝置後串流。

### Embed API

```
http://localhost:8000/embed.html?device=emulator-5554
```

upstream 亦提供 `WsScrcpy.startStream()` JS API，Phase 2 web 覆層會直接嵌入。

## 更新 upstream

```bash
cd packages/stream/upstream
git fetch origin
git checkout main   # 或鎖定 tag
git pull
cd ../../..
git add packages/stream/upstream
git commit -m "chore(stream): bump ws-scrcpy-web submodule"
```

鎖定版本時可在 submodule commit message 註明 upstream tag（例 `v0.1.30-beta.52`）。

## 環境需求

| 項目 | 說明 |
|------|------|
| Node.js | upstream 要求 **≥ 24**（見 `upstream/package.json` engines） |
| adb | 在 PATH，且 `adb devices` 可見 emulator |
| Emulator | 建議先啟動 AVD，例如 `emulator-5554` |

### 無 emulator 時

1. 安裝 Android SDK Platform-Tools
2. 用 Android Studio Device Manager 建立並啟動 AVD
3. 確認 `adb devices` 列出 `emulator-*` 且 state 為 `device`

## 本套件額外模組

`src/` 提供輕量 ADB 工具（裝置列表、`screencap` 備援串流），供 server / web 在無 H.264 時降級使用：

- `listDevices()` — `adb devices`
- `getDeviceSize()` — `wm size`
- `ScreencapStream` — PNG 輪詢串流（較慢，無需 scrcpy-server）

設定 `WS_SCRCPY_URL=http://localhost:8000` 可讓其他套件指向 upstream 實例。

## 授權

本目錄包裝程式碼：Apache-2.0。  
upstream ws-scrcpy-web：GPL-3.0-only（見 `upstream/LICENSE` 與根目錄 [NOTICE](../../NOTICE)）。
