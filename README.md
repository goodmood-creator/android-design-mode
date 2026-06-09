# android-design-mode

在瀏覽器中串流 Android 模擬器，並以 **Design Mode** 點選 UI 元件、用自然語言驅動 Agent 修改原生 Android 原始碼。

> 靈感來自 [Cursor Design Mode](https://cursor.com/zh-Hant/changelog)，目標是補上開源生態中「**網頁模擬器 + 原生 Android + NL 改碼**」的缺口。

## 狀態

**規劃階段（Planning）** — 本 repo 目前僅含規劃與架構文檔，實作尚未開始。

| 文檔 | 說明 |
|------|------|
| [docs/PLAN.md](docs/PLAN.md) | 完整產品與技術規劃 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 系統架構與模組邊界 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 分階段實作路線圖 |
| [docs/COMPARISON.md](docs/COMPARISON.md) | 與既有開源 / 閉源方案對照 |
| [docs/MCP.md](docs/MCP.md) | MCP 協議草案（對接 Cursor / Claude Code） |

## 要做什麼

1. **網頁串流模擬器** — 基於 [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web)，在瀏覽器內操作本機 Emulator
2. **Design Mode 覆層** — 點選、多選、框選 UI 元件，顯示 `resourceId`、`bounds`、階層關係
3. **原始碼映射** — `resourceId` / `testTag` 反向對應 `res/layout/*.xml`、Compose `.kt`
4. **自然語言調整** — 將選取元件的 context 交給 LLM 或 MCP Agent，產生並套用 patch

## 不做什麼

- 不重造 [scrcpy](https://github.com/Genymobile/scrcpy) 串流層
- 不複製 Android Studio Layout Inspector
- 不綁定單一 LLM 供應商（透過 MCP 開放整合）

## 與相近專案的差異（簡表）

| 專案 | 網頁 | 原生 Android | NL / Agent |
|------|:----:|:------------:|:----------:|
| **android-design-mode**（本專案） | ✓ | ✓ | ✓ |
| [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web) | ✓ | 串流 only | ✗ |
| [CodeLocator](https://github.com/bytedance/CodeLocator) | ✗ | ✓ | ✗ |
| [design-mode](https://github.com/SandeepBaskaran/design-mode) | ✓ | ✗（網頁 DOM） | ✓ |
| [rn-ave](https://github.com/kalil0321/rn-ave) | ✗ | ✗（RN only） | ✓ |

詳見 [docs/COMPARISON.md](docs/COMPARISON.md)。

## 規劃中的專案結構

```
android-design-mode/
├── packages/
│   ├── stream/          # fork 自 ws-scrcpy-web
│   ├── web/             # Design Mode 前端覆層
│   ├── server/          # Inspector + Indexer + Editor API
│   ├── mcp/             # MCP server
│   └── sdk-android/     # 可選 debug SDK（提升 Compose 映射）
├── examples/
│   └── demo-app/        # XML layout 範例 App
└── docs/
```

## 授權

[Apache License 2.0](LICENSE)

上游專案版權聲明見 [NOTICE](NOTICE)。

## 貢獻

規劃階段歡迎對文檔提出 issue 與 PR。實作開始後請參閱 [CONTRIBUTING.md](CONTRIBUTING.md)。
