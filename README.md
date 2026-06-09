# android-design-mode

在瀏覽器中串流 Android 模擬器，並以 **Design Mode** 點選 UI 元件、用自然語言驅動 Agent 修改原生 Android 原始碼。

> 靈感來自 [Cursor Design Mode](https://cursor.com/zh-Hant/changelog)，目標是補上開源生態中「**網頁模擬器 + 原生 Android + NL 改碼**」的缺口。

## 狀態

**Phase 0–5 已完成（本地）** — 網頁操作模擬器、Design Mode、原始碼映射、NL patch（啟發式 + 可選 LLM）、MCP、語音輸入。

| 文檔 | 說明 |
|------|------|
| [docs/PLAN.md](docs/PLAN.md) | 完整產品與技術規劃 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 系統架構與模組邊界 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 分階段實作路線圖 |
| [docs/HANDOFF.md](docs/HANDOFF.md) | 交接狀態與下一任務 |
| [docs/EMULATOR_SETUP.md](docs/EMULATOR_SETUP.md) | Emulator / adb 設定 |
| [docs/MCP.md](docs/MCP.md) | MCP 協議草案 |
| [docs/CURSOR_DESIGN_MODE.md](docs/CURSOR_DESIGN_MODE.md) | 與 Cursor Design Mode 的關係 |
| [docs/USAGE.md](docs/USAGE.md) | 使用指南 |
| [docs/MCP_CURSOR_SETUP.md](docs/MCP_CURSOR_SETUP.md) | Cursor MCP 設定 |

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

1. 連線 `emulator-*` → **操作** 模式可點擊 App
2. **Design Mode** 點選 / 框選元件 → Inspector + 原始碼（可點連結開編輯器）
3. 設定 `projectRoot` → 產生 patch（啟發式或 LLM）→ **套用 + 重裝**

詳見 [docs/USAGE.md](docs/USAGE.md)。

### 範例 App（E2E 驗證）

```bash
cd examples/demo-app
./gradlew :app:installDebug
```

Web UI **專案路徑** 設為 `examples/demo-app` 的絕對路徑（package `com.adm.demo`）。詳見 [examples/demo-app/README.md](examples/demo-app/README.md)。

### MCP（Cursor）

```bash
npm run mcp
```

設定見 [docs/MCP_CURSOR_SETUP.md](docs/MCP_CURSOR_SETUP.md)。

### 可選 LLM

```bash
export OPENAI_API_KEY=sk-...
npm run dev:server
```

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
4. **自然語言調整** — 啟發式 + 可選 OpenAI 相容 LLM

## 授權

[Apache License 2.0](LICENSE)

上游 ws-scrcpy-web（GPL-3.0）版權聲明見 [NOTICE](NOTICE)。

## 貢獻

請參閱 [CONTRIBUTING.md](CONTRIBUTING.md) 與 [docs/HANDOFF.md](docs/HANDOFF.md)。
