# 交接狀態（HANDOFF）

> 最後更新：2026-06-09 — demo-app 範例專案就緒

## 當前階段

| 項目 | 狀態 |
|------|------|
| Phase 0 — 開源初始化 | ✅ 完成（本地 git，未 push remote） |
| Phase 1 — 串流殼層 | ✅ MVP（submodule + dev:stream + screencap 備援） |
| Phase 2 — Design 覆層 | ✅ MVP（點選 highlight + inspector） |
| Phase 3 — 原始碼索引 | ✅ MVP（resourceId → layout grep） |
| Phase 4 — NL 編輯 stub | ✅ mock EditOrchestrator + MCP stub |
| Phase 5 — 文檔打磨 | ✅ README / ROADMAP 已更新 |

## 最近完成（git log 摘要）

```
docs: 新增 Emulator 設定與驗證步驟
feat(mcp): MCP server stub
feat(web): Design Mode 覆層與串流嵌入頁
feat(server): Inspector、Indexer、Editor REST API
feat(shared): 共用型別與幾何工具
feat(stream): ADB 工具與 ws-scrcpy 啟動腳本
chore(stream): 以 submodule 整合 ws-scrcpy-web
```

## 目前可用 vs stub

| 能力 | 狀態 |
|------|------|
| `npm run dev:stream` | ✅ 啟動 ws-scrcpy upstream（需 Node 24+） |
| `npm run dev` | ✅ server :3847 + web :5173 |
| `GET /api/devices` | ✅ 已驗證（emulator-5554/5556/5558） |
| ws-scrcpy embed iframe | ✅ 需先 `dev:stream` |
| screencap 備援串流 | ✅ `/ws/stream?deviceId=` |
| Design Mode 點選 | ✅ hit-test + bounds highlight |
| uiautomator dump | ✅ 需 emulator 上有 UI |
| map-source / 原始碼片段 | ✅ 需設定 projectRoot |
| propose-patch | ⚠️ 啟發式 mock，非 LLM |
| gradle install + relaunch | ✅ 可對 `examples/demo-app` 驗證 |
| `examples/demo-app` | ✅ XML layout 範例，`:app:assembleDebug` 通過 |
| `sdk-android` debug stub | ✅ `AdmMetadata` 占位 API |
| MCP tools | ✅ 代理 REST，需 server 運行中 |

## 環境需求

- Node.js ≥ 18（stream upstream ≥ 24）
- `adb` + 本機 Emulator
- 首次：`git submodule update --init && npm install && npm run build`

## 本地啟動

```bash
npm run dev:stream    # 可選，終端 1
npm run dev           # 終端 2 → http://localhost:5173
```

詳見 [EMULATOR_SETUP.md](EMULATOR_SETUP.md)。

## 下一個任務（建議優先順序）

1. **E2E 驗證 demo-app** — 安裝至 emulator，Web UI 設 `projectRoot=examples/demo-app`，驗證 map-source + mock patch + reinstall
2. **ws-scrcpy 互動驗證** — 確認 embed 模式點擊/滑動回傳；補 README GIF
3. **接 LLM** — `EditOrchestrator.proposePatch` 改為真實 API + unified diff
4. **框選 UI** — web 端接上既有 `region-select` API
5. **GitHub 發布** — 人工 `git push`（本 session 僅本地 commit）

## 阻塞 / 風險

- upstream ws-scrcpy 首次 build 耗時長、需 Node 24
- overlay 與 iframe 座標對齊在部分縮放比例可能偏差（需實機微調 `CoordTransform`）
- GPL upstream 與 Apache 包裝層：勿將 upstream 原始碼 relicense

## 聯絡文檔

- [ROADMAP.md](ROADMAP.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [MCP.md](MCP.md)
