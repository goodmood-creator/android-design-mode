# 使用指南

## 快速開始

```bash
git submodule update --init
npm install && npm run build
npm run dev
# → http://localhost:5173
```

## 模式說明

| 模式 | 操作 |
|------|------|
| **操作** | 點擊 / 滑動模擬器、送出文字 |
| **Design Mode → 點選** | 選單一元件，Inspector 顯示屬性與原始碼 |
| **Design Mode → 框選** | 拖曳矩形選多個元件 |

## 典型 UI 調整流程

1. 連線 `emulator-*`
2. 切 **Design Mode**，點選按鈕
3. 設定 **projectRoot**（demo：`examples/demo-app` 絕對路徑）
4. 輸入指令或按 **語音**
5. **產生 patch** → 預覽 diff → **套用 + 重裝**
6. 切 **操作** 模式確認畫面變更

## LLM（可選）

```bash
export OPENAI_API_KEY=sk-...
npm run dev:server
```

Web 側欄會顯示 **NL 編輯 (LLM)**。未設定時使用啟發式規則。

## 串流模式

| 模式 | 說明 |
|------|------|
| **screencap 備援** | 不需額外服務；adb `screencap` 自適應輪詢（`ADM_SCREENCAP_FPS`，預設 5） |
| **ws-scrcpy embed** | H.264 高清串流，需另開終端 `npm run dev:stream`（:8000） |

```bash
npm run dev:stream   # :8000
```

- 工具列按鈕可隨時切換兩種模式；前端每 5 秒輪詢 `/api/stream-status`，ws-scrcpy 啟動後自動偵測。
- embed 模式下「操作」直接作用於 iframe；Design Mode 仍由覆層攔截點選。

## 視窗大小

工具列「大小」滑桿或拖曳畫面右下角把手可調整模擬器顯示寬度（240–720px，依裝置比例等比縮放），設定存於 localStorage。

## Cursor Agent

見 [MCP_CURSOR_SETUP.md](MCP_CURSOR_SETUP.md)。
