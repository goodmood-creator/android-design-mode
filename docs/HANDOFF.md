# 交接狀態（HANDOFF）

> 最後更新：2026-06-09 — 框選 UI、套用 patch、mock 啟發式改進

## 當前階段

| 項目 | 狀態 |
|------|------|
| Phase 0 — 開源初始化 | ✅ 完成（本地 git，未 push remote） |
| Phase 1 — 串流殼層 | ✅ MVP（submodule + dev:stream + screencap 備援） |
| Phase 2 — Design 覆層 | ✅ MVP（點選 highlight + inspector） |
| Phase 3 — 原始碼索引 | ✅ MVP（resourceId → layout grep） |
| Phase 4 — NL 編輯 stub | ✅ mock EditOrchestrator + MCP stub |
| Phase 5 — 文檔打磨 | ✅ README / ROADMAP 已更新 |
| **E2E demo-app** | ✅ API 流程通過（見下方結果表） |

## E2E 驗證結果（2026-06-09）

環境：`emulator-5554`（3 台 emulator 在線）、server `:3847`、web `:5173`、`projectRoot=examples/demo-app`

| 步驟 | 結果 | 備註 |
|------|------|------|
| 1. `adb devices` | ✅ PASS | emulator-5554/5556/5558 |
| 2. `:app:installDebug` | ✅ PASS | 需 `ANDROID_HOME` 或 `local.properties`；使用 `ANDROID_SERIAL=emulator-5554` |
| 3. Server `:3847` | ✅ PASS | `GET /api/health` → `{ ok: true }` |
| 4. `GET /api/devices` | ✅ PASS | 回傳 3 台 emulator |
| 5. 建立 session + config | ✅ PASS | `projectRoot` + `packageName=com.adm.demo` |
| 6. layout dump + hit-test | ✅ PASS | `btn_primary` @ center (540,1192)，12 elements |
| 7. `POST /api/map-source` | ✅ PASS | → `activity_main.xml:19` |
| 8. `POST propose-patch` | ⚠️ PARTIAL | mock 啟發式：`make text larger` / `add padding` 有 diff；`Change text to "Hello ADM"` 無 diff（UI 文字 `PRIMARY ACTION` ≠ XML `Primary Action`） |
| 9. `apply-patch` + reinstall | ✅ PASS | 修復 `runGradleInstall` 傳遞 `ANDROID_HOME` 後 `installExitCode: 0` |
| 10. Web UI `:5173` | ✅ PASS | HTTP 200（未手動點選 UI，API 已覆蓋核心流程） |

### E2E 期間修復（已本地 commit）

- `packages/server/src/editor.ts`：`runGradleInstall` 注入 `ANDROID_HOME` / `ANDROID_SDK_ROOT`（預設 `~/Library/Android/sdk`），否則 apply-patch rebuild 會 exit 1

### 已知限制（非阻塞）

- 首次 `./gradlew installDebug` 若 shell 未設 `ANDROID_HOME` 且無 `local.properties` 會失敗
- mock patch 文字替換需 UI dump 文字與 XML `android:text` 完全一致
- `make button red` 對 `@style/PrimaryButton` 無 inline 色值時不產生 diff
- ws-scrcpy 未啟動（`wsScrcpy: null`），不影響本次 API E2E

## 最近完成（git log 摘要）

```
fix(server): runGradleInstall 傳遞 ANDROID_HOME 以支援 apply-patch rebuild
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
| uiautomator dump | ✅ demo-app 上 12 elements |
| map-source / 原始碼片段 | ✅ `btn_primary` → `activity_main.xml:19` |
| propose-patch | ✅ resourceId 精準編輯；文字改寫；@style 顏色 |
| apply-patch / undo | ✅ Web UI「套用 + 重裝」「Undo」 |
| 框選 | ✅ 工具列「框選」拖曳 + region-select |
| gradle install + relaunch | ✅ E2E 驗證通過（apply-patch rebuild） |
| `examples/demo-app` | ✅ 已安裝至 emulator-5554 |
| `sdk-android` debug stub | ✅ `AdmMetadata` 占位 API |
| MCP tools | ✅ 代理 REST，需 server 運行中 |

## 環境需求

- Node.js ≥ 18（stream upstream ≥ 24）
- `adb` + 本機 Emulator
- Android SDK：`ANDROID_HOME` 或 `examples/demo-app/local.properties`（`sdk.dir=...`）
- 首次：`git submodule update --init && npm install && npm run build`

## 本地啟動

```bash
npm run dev:stream    # 可選，終端 1
npm run dev           # 終端 2 → http://localhost:5173
```

詳見 [EMULATOR_SETUP.md](EMULATOR_SETUP.md)。

## 下一個任務（建議優先順序）

1. **接 LLM** — `EditOrchestrator` 可選 `OPENAI_API_KEY` / Anthropic，產生真實 unified diff
2. **MCP 在 Cursor 設定** — 驗證 `npm run mcp` 與 Cursor 整合文檔
3. **ws-scrcpy 互動** — embed 模式點擊穿透（Design Mode 關閉時操作模擬器）
4. **README GIF** — screencap + 點選 + 套用 patch 錄屏
5. **GitHub 發布** — 人工 `git push`

## 疑難排解

- **Vite `Cannot find module './builders/react/buildChildren.js'`** — `@babel/types` 安裝不完整。執行：
  ```bash
  rm -rf node_modules packages/*/node_modules && npm install
  ```
  然後重啟 `npm run dev`。

## 阻塞 / 風險

- upstream ws-scrcpy 首次 build 耗時長、需 Node 24
- overlay 與 iframe 座標對齊在部分縮放比例可能偏差（需實機微調 `CoordTransform`）
- GPL upstream 與 Apache 包裝層：勿將 upstream 原始碼 relicense
- mock 文字 patch 依賴 dump 與 XML 字面一致

## 聯絡文檔

- [ROADMAP.md](ROADMAP.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [MCP.md](MCP.md)
