# 實作路線圖

## 總覽

| Phase | 名稱 | 預估 | 狀態 |
|-------|------|------|------|
| 0 | 開源專案初始化 | 3–5 天 | 進行中（文檔已就緒） |
| 1 | 網頁模擬器殼層 | 1–2 週 | 未開始 |
| 2 | Design Mode 覆層 | 1–2 週 | 未開始 |
| 3 | 原始碼索引 | 2–3 週 | 未開始 |
| 4 | 自然語言調整 | 2–3 週 | 未開始 |
| 5 | 體驗打磨 | 持續 | 未開始 |

---

## Phase 0 — 開源專案初始化

**目標：** 建立可吸引貢獻者的開源骨架。

- [x] 建立 repo 與規劃文檔
- [x] Apache-2.0 LICENSE + NOTICE + .gitignore
- [ ] 發布至 GitHub（`android-design-mode`）
- [ ] Fork [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web) → `packages/stream`
- [ ] 定義 MCP 協議草案（[MCP.md](MCP.md)）
- [ ] CONTRIBUTING.md、Issue 模板

**完成標準：** 外人僅讀 README + docs 即可理解專案定位與貢獻方式。

---

## Phase 1 — 網頁模擬器殼層

**目標：** 瀏覽器看到並操作本機 Emulator。

**任務：**

- 整合 `ws-scrcpy-web`，支援 `emulator-*` 裝置
- 裝置列表頁 + `/embed?device=...` 全螢幕串流
- 驗證：點擊、滑動、鍵盤輸入回傳至模擬器
- 實作 `CoordTransform`（canvas ↔ `wm size`）

**完成標準：**

- `npm run dev` 後瀏覽器可操作本機 Emulator
- README 附 GIF 或截圖

---

## Phase 2 — Design Mode 覆層 + 元件選取

**目標：** 點選模擬器畫面中的元件，看到 highlight 與屬性。

**任務：**

- 影片上方 SVG/HTML overlay
- `InspectorService`：`hitTest(deviceX, deviceY)` via uiautomator
- 右側面板：元件樹、`text`、`resourceId`、`bounds`、`interactions`
- 多選（Shift+click）
- 「凍結畫面」按鈕（動畫場景）

**完成標準：**

- 點選按鈕可 highlight 並顯示正確 `resourceId`
- 多選兩個元件可並列顯示屬性

---

## Phase 3 — 原始碼索引與映射

**目標：** 選中元件顯示對應 `layout.xml` / `.kt` 位置。

**任務：**

- `AndroidSourceIndexer` 掃描專案根目錄
- `resourceId → [{file, line, snippet}]`
- `style` / `dimen` / `color` 引用鏈
- Compose：`testTag` 索引
- 一鍵開啟編輯器（`vscode://file`）

**完成標準：**

- XML layout 專案：點選按鈕 → 顯示正確 `res/layout/*.xml` 行號
- 關聯 style 可展開查看

---

## Phase 4 — 自然語言調整 pipeline

**目標：** 自然語言指令產生並套用 patch。

**任務：**

- `EditOrchestrator` 組裝 context（元件 + 原始碼 + 截圖裁切）
- LLM 輸出 unified diff（白名單路徑）
- diff 預覽 UI
- 套用 → `./gradlew :app:installDebug` → relaunch
- `layout --diff` 自動驗證
- MCP server 初版（`get_selection`、`apply_patch`）

**完成標準：**

- 「把這個按鈕文字改為登入、顏色改紅」→ 產生合理 patch → reinstall 後可見

---

## Phase 5 — 體驗打磨

**任務：**

- 語音輸入（Web Speech API）
- 變更歷史 / undo
- 框選（draw）區域 + NL 指令
- 與 monkey-tester 工作流銜接
- 可選 `sdk-android` debug 模組
- `examples/demo-app` 範例專案

---

## 建議驗證用 App

第一個 end-to-end 測試 App 建議選 **XML layout 為主** 的專案，降低 Compose 映射複雜度。通過後再擴展 Compose + testTag 慣例。
