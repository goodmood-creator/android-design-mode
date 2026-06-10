# 實作路線圖

## 總覽

| Phase | 名稱 | 狀態 |
|-------|------|------|
| 0 | 開源專案初始化 | ✅ 完成（本地 git） |
| 1 | 網頁模擬器殼層 | ✅ 完成 |
| 2 | Design Mode 覆層 | ✅ 完成 |
| 3 | 原始碼索引 | ✅ 完成 |
| 4 | 自然語言調整 | ✅ 完成（啟發式 + 可選 LLM） |
| 5 | 體驗打磨 | ✅ 完成 |
| 5.5 | 串流體驗強化 | ✅ 完成 |

> GitHub 發布需人工 `git push`。

---

## Phase 0 — 開源專案初始化 ✅

- [x] repo、文檔、LICENSE、NOTICE、monorepo
- [x] ws-scrcpy submodule、MCP 草案、CONTRIBUTING
- [ ] GitHub 遠端發布（人工）

## Phase 1 — 網頁模擬器殼層 ✅

- [x] ws-scrcpy + screencap 備援
- [x] 操作模式：點擊 / 滑動 / 文字輸入
- [x] CoordTransform

## Phase 2 — Design Mode ✅

- [x] overlay、hit-test、多選、凍結、框選

## Phase 3 — 原始碼索引 ✅

- [x] resourceId → layout
- [x] @style 關聯展開
- [x] testTag（Compose 基本）
- [x] vscode:// 開啟連結

## Phase 4 — NL 調整 ✅

- [x] 啟發式 patch + @style
- [x] 可選 LLM（OpenAI 相容 API）
- [x] apply / undo + layout diff 驗證
- [x] MCP 完整 tools

## Phase 5 — 體驗打磨 ✅

- [x] 語音輸入（Web Speech API）
- [x] undo
- [x] 框選
- [x] demo-app、sdk-android stub
- [x] [USAGE.md](USAGE.md)、[MCP_CURSOR_SETUP.md](MCP_CURSOR_SETUP.md)

> monkey-tester 整合已於 Phase 5.5 移除（回歸核心 Design Mode 體驗）。

## Phase 5.5 — 串流體驗強化 ✅

- [x] 串流模式切換按鈕 + `/api/stream-status` 自動偵測（5s 輪詢）
- [x] 模擬器視窗大小調整（滑桿 + 拖曳把手，localStorage 持久化）
- [x] screencap 自適應串流迴圈（取代 setInterval，避免疊幀；`ADM_SCREENCAP_FPS`）
- [x] 前端 API 錯誤處理（`parseJsonResponse`、`/api/health` 啟動檢查）
- [x] dev 體驗：`free-port`、`ensure-ws-adb`、EADDRINUSE 提示、macOS upstream Node 處理
- [x] upstream：emulator forward-tunnel 修正、embed iframe 尺寸 CSS（submodule 本地修改）
- [x] 移除 monkey-tester 整合（API、UI、env）
