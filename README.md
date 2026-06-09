# android-design-mode

在瀏覽器中串流 Android 模擬器，並以 **Design Mode** 點選 UI 元件、用自然語言驅動 Agent 修改原生 Android 原始碼。

> 靈感來自 [Cursor Design Mode](https://cursor.com/zh-Hant/changelog)，目標是補上開源生態中「**網頁模擬器 + 原生 Android + NL 改碼**」的缺口。

## 狀態

**MVP 骨架已就緒** — 可本地啟動串流、點選元件、映射 layout 原始碼；NL patch 為啟發式 stub（無真實 LLM）。

| 文檔 | 說明 |
|------|------|
| [docs/PLAN.md](docs/PLAN.md) | 完整產品與技術規劃 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 系統架構與模組邊界 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 分階段實作路線圖 |
| [docs/HANDOFF.md](docs/HANDOFF.md) | 交接狀態與下一任務 |
| [docs/EMULATOR_SETUP.md](docs/EMULATOR_SETUP.md) | Emulator / adb 設定 |
| [docs/MCP.md](docs/MCP.md) | MCP 協議草案 |
| [docs/CURSOR_DESIGN_MODE.md](docs/CURSOR_DESIGN_MODE.md) | **能否直接用 Cursor Design Mode？** 與本 Web 的關係 |

## 本地執行

### 需求

- Node.js ≥ 18（`packages/stream/upstream` 需 ≥ 24）
- `adb` 在 PATH，本機 Emulator 已啟動
- `git submodule update --init`（首次 clone）

### 安裝

```bash
npm install
npm run build
```

### 開發模式

```bash
# 終端 1（可選，H.264 串流）
npm run dev:stream
# → http://localhost:8000

# 終端 2（API + Web UI）
npm run dev
# → http://localhost:5173（API 代理至 :3847）
```

或僅啟動後端：

```bash
npm run dev:server   # http://127.0.0.1:3847
npm run dev:web      # http://localhost:5173
```

### 使用流程

1. 開啟 Web UI，選擇 `emulator-*` 裝置並「連線」
2. 開啟 **Design Mode**，點選畫面元件（Shift+點 多選）
3. 右側 Inspector 顯示 `resourceId`、`bounds`
4. 填入 Android 專案 `projectRoot` → 顯示對應 `res/layout/*.xml` 片段
5. NL 指令產生 mock patch（啟發式文字/顏色/padding 替換）

### 範例 App（E2E 驗證）

```bash
cd examples/demo-app
./gradlew :app:installDebug
```

Web UI **專案路徑** 設為 `examples/demo-app` 的絕對路徑（package `com.adm.demo`）。詳見 [examples/demo-app/README.md](examples/demo-app/README.md)。

### MCP（Cursor / Claude Code）

```bash
npm run build -w @adm/mcp
ADM_SERVER_URL=http://127.0.0.1:3847 npm run start -w @adm/mcp
```

Tools：`list_devices`、`hit_test`、`map_to_source`（代理 server API）。

## 專案結構

```
android-design-mode/
├── packages/
│   ├── shared/          # 共用型別
│   ├── stream/          # ws-scrcpy submodule + ADB 備援
│   ├── web/             # Design Mode 前端
│   ├── server/          # Inspector + Indexer + Editor API
│   ├── mcp/             # MCP server stub
│   └── sdk-android/     # 可選 debug SDK stub
├── examples/demo-app/     # XML layout 範例 App
└── docs/
```

## 要做什麼

1. **網頁串流模擬器** — [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web) submodule + screencap 備援
2. **Design Mode 覆層** — 點選 highlight、`resourceId`、階層
3. **原始碼映射** — `AndroidSourceIndexer` 掃描 `res/layout`
4. **自然語言調整** — `EditOrchestrator` mock（待接 LLM）

## 授權

[Apache License 2.0](LICENSE)

上游 ws-scrcpy-web（GPL-3.0）版權聲明見 [NOTICE](NOTICE)。

## 貢獻

請參閱 [CONTRIBUTING.md](CONTRIBUTING.md) 與 [docs/HANDOFF.md](docs/HANDOFF.md)。
