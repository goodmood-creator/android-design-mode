# 實作路線圖

## 總覽

| Phase | 名稱 | 預估 | 狀態 |
|-------|------|------|------|
| 0 | 開源專案初始化 | 3–5 天 | **完成（本地）** |
| 1 | 網頁模擬器殼層 | 1–2 週 | **MVP 完成** |
| 2 | Design Mode 覆層 | 1–2 週 | **MVP 完成** |
| 3 | 原始碼索引 | 2–3 週 | **MVP 完成** |
| 4 | 自然語言調整 | 2–3 週 | **stub 完成** |
| 5 | 體驗打磨 | 持續 | 未開始 |

---

## Phase 0 — 開源專案初始化

**目標：** 建立可吸引貢獻者的開源骨架。

- [x] 建立 repo 與規劃文檔
- [x] Apache-2.0 LICENSE + NOTICE + .gitignore
- [x] monorepo workspace 骨架（`package.json` workspaces）
- [x] HANDOFF.md 交接模板
- [ ] 發布至 GitHub（`android-design-mode`）— 待人工 push
- [x] ws-scrcpy-web 以 submodule 掛載 → `packages/stream/upstream`
- [x] MCP 協議草案（[MCP.md](MCP.md)）
- [x] CONTRIBUTING.md

**完成標準：** 外人僅讀 README + docs 即可理解專案定位與貢獻方式。✓

---

## Phase 1 — 網頁模擬器殼層

**目標：** 瀏覽器看到並操作本機 Emulator。

**任務：**

- [x] 整合 `ws-scrcpy-web` submodule + `npm run dev:stream`
- [x] embed URL：`/embed.html?device=...`
- [x] screencap WebSocket 備援（無 scrcpy 時）
- [ ] 驗證：點擊、滑動、鍵盤輸入回傳至模擬器（embed 模式需手動驗證）
- [x] `CoordTransform`（`packages/server/src/coord-transform.ts`）

**完成標準：**

- [x] `npm run dev` 後可操作本機 Emulator（需先啟動 stream 或 screencap 備援）
- [ ] README 附 GIF 或截圖

---

## Phase 2 — Design Mode 覆層 + 元件選取

**目標：** 點選模擬器畫面中的元件，看到 highlight 與屬性。

**任務：**

- [x] 影片上方 HTML overlay
- [x] `InspectorService`：`hitTest(deviceX, deviceY)` via uiautomator
- [x] 右側面板：屬性、`resourceId`、`bounds`
- [x] 多選（Shift+click）
- [x] 「凍結畫面」按鈕

**完成標準：**

- [x] 點選按鈕可 highlight 並顯示 `resourceId`（需 emulator + 目標 app）
- [x] 多選兩個元件可並列顯示屬性

---

## Phase 3 — 原始碼索引與映射

**目標：** 選中元件顯示對應 `layout.xml` / `.kt` 位置。

**任務：**

- [x] `AndroidSourceIndexer` 掃描專案根目錄
- [x] `resourceId → [{file, line, snippet}]`
- [ ] `style` / `dimen` / `color` 引用鏈展開
- [x] Compose：`testTag` 索引（基本）
- [ ] 一鍵開啟編輯器（`vscode://file`）

**完成標準：**

- [x] XML layout 專案：點選按鈕 → 顯示 `res/layout/*.xml` 行號（需設定 projectRoot）
- [ ] 關聯 style 可展開查看

---

## Phase 4 — 自然語言調整 pipeline

**目標：** 自然語言指令產生並套用 patch。

**任務：**

- [x] `EditOrchestrator` 組裝 context（mock 啟發式 patch）
- [ ] LLM 輸出 unified diff（白名單路徑）
- [x] diff 預覽 UI（web 側欄）
- [x] 套用 → `./gradlew :app:installDebug`（可選 rebuild）
- [ ] `layout --diff` 自動驗證
- [x] MCP server 初版（`list_devices`、`hit_test`、`map_to_source`）

**完成標準：**

- [ ] 「把這個按鈕文字改為登入、顏色改紅」→ LLM 合理 patch → reinstall 後可見
- [x] mock 啟發式 patch（紅色 / padding / 文字替換）

---

## Phase 5 — 體驗打磨

**任務：**

- [ ] 語音輸入（Web Speech API）
- [x] 變更歷史 / undo（server `undo` endpoint）
- [ ] 框選（draw）區域 + NL 指令（server API 已有 `region-select`）
- [ ] 與 monkey-tester 工作流銜接
- [x] 可選 `sdk-android` debug 模組（stub：`AdmMetadata`）
- [x] `examples/demo-app` 範例專案

---

## 建議驗證用 App

第一個 end-to-end 測試 App 建議選 **XML layout 為主** 的專案。通過後再擴展 Compose + testTag 慣例。
