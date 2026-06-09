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

## 高清串流

```bash
npm run dev:stream   # :8000
# Web 切換 ws-scrcpy embed + 操作模式
```

## Cursor Agent

見 [MCP_CURSOR_SETUP.md](MCP_CURSOR_SETUP.md)。

## Monkey Test

側欄顯示啟動指令；**停止 Monkey** 寫入 `/tmp/monkey_stop`。
