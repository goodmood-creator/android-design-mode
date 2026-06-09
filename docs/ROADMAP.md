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
- [x] monkey-tester 停止整合
- [x] demo-app、sdk-android stub
- [x] [USAGE.md](USAGE.md)、[MCP_CURSOR_SETUP.md](MCP_CURSOR_SETUP.md)
