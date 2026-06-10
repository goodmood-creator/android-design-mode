# 交接狀態（HANDOFF）

> 最後更新：2026-06-10 — **Phase 0–5.5 已完成（本地）**

## 專案狀態：可交付 MVP

所有規劃階段已在本地實作並 commit。僅 **GitHub push** 需人工執行。

## 功能清單

| 能力 | 狀態 |
|------|------|
| screencap / ws-scrcpy 串流 | ✅ |
| 網頁操作（點擊、滑動、文字） | ✅ |
| Design Mode 點選 / 框選 / 多選 | ✅ |
| resourceId → layout + @style 鏈 | ✅ |
| 啟發式 NL patch | ✅ |
| 可選 LLM patch（`OPENAI_API_KEY`） | ✅ |
| apply + reinstall + layout diff | ✅ |
| undo | ✅ |
| 語音輸入 | ✅ |
| MCP（Cursor） | ✅ 見 [MCP_CURSOR_SETUP.md](MCP_CURSOR_SETUP.md) |
| demo-app E2E | ✅ |
| 串流模式切換 + 自動偵測 | ✅ |
| 視窗大小調整（滑桿 / 拖曳） | ✅ |
| screencap 自適應迴圈（`ADM_SCREENCAP_FPS`） | ✅ |
| 前端 API 錯誤處理 + health 檢查 | ✅ |

> monkey-tester 整合已移除（Phase 5.5）。
> `packages/stream/upstream` 有未 commit 的本地修改（emulator forward-tunnel、embed CSS）——需 commit 至 fork 並更新 submodule 指標，或於 fresh clone 後重套（見 [ROADMAP.md](ROADMAP.md) Phase 5.5）。

## 本地啟動

```bash
npm install && npm run build
npm run dev              # :5173 + :3847
npm run dev:stream       # 可選 :8000
```

## 可選 LLM

```bash
export OPENAI_API_KEY=sk-...
npm run dev:server
```

## Cursor MCP

```json
{
  "mcpServers": {
    "android-design-mode": {
      "command": "node",
      "args": ["/absolute/path/packages/mcp/dist/index.js"],
      "env": { "ADM_API_URL": "http://127.0.0.1:3847/api" }
    }
  }
}
```

## 僅剩人工項

1. `git push` 至 GitHub
2. README 錄屏 GIF（可選）
3. 接真機除錯（非阻塞）

## 文檔索引

- [USAGE.md](USAGE.md) — 使用指南
- [MCP_CURSOR_SETUP.md](MCP_CURSOR_SETUP.md) — Cursor 整合
- [CURSOR_DESIGN_MODE.md](CURSOR_DESIGN_MODE.md) — 與 Cursor Design Mode 差異
- [ROADMAP.md](ROADMAP.md) — 階段完成度
