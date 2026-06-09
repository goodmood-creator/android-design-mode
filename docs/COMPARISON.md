# 與既有方案對照

## 能力矩陣

| 專案 | 類型 | 網頁 | 原生 Android | 點選元件 | 跳原始碼 | NL / Agent | 備註 |
|------|------|:----:|:------------:|:--------:|:--------:|:----------:|------|
| **android-design-mode** | 開源（規劃中） | ✓ | ✓ | ✓ | ✓ | ✓ | 本專案目標 |
| [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web) | 開源 | ✓ | 串流 | ✗ | ✗ | ✗ | 串流基底 |
| [NetrisTV/ws-scrcpy](https://github.com/NetrisTV/ws-scrcpy) | 開源 | ✓ | 串流 | ✗ | ✗ | ✗ | 較舊 fork |
| [Genymobile/scrcpy](https://github.com/Genymobile/scrcpy) | 開源 | ✗ | 本機鏡像 | ✗ | ✗ | ✗ | 非 Web |
| [CodeLocator](https://github.com/bytedance/CodeLocator) | 開源 | ✗ | ✓ | ✓ | ✓ | ✗ | AS 插件；概念最接近 |
| [compose-buddy](https://github.com/mikepenz/compose-buddy) | 開源 | ✗ | Compose | ✓ | 部分 | MCP | Preview 導向 |
| [design-mode](https://github.com/SandeepBaskaran/design-mode) | 開源 | ✓ | ✗ | ✓ | ✓ | MCP | 僅網頁 DOM |
| [layrr](https://github.com/arthrod/layrr) | 開源 | ✓ | ✗ | ✓ | ✓ | Claude | 僅網頁 |
| [rn-ave](https://github.com/kalil0321/rn-ave) | 開源 | ✗ | ✗ | ✓ | ✓ | ✓ | 僅 RN |
| [rn-studio](https://github.com/dgutierrezd/rn-studio) | 開源 | ✗ | ✗ | ✓ | ✓ | ✗ | RN style 即時改 |
| Cursor Design Mode | 閉源 | ✓ | ✗ | ✓ | ✓ | ✓ | 網頁 / Canvas |
| Android Studio Layout Inspector | 閉源 | ✗ | ✓ | ✓ | ✓ | ✗ | 官方工具 |

## 缺口分析

```mermaid
quadrantChart
    title 開源專案能力覆蓋
    x-axis 僅檢視 --> 可改原始碼
    y-axis 桌面工具 --> 網頁工具
    quadrant-1 目標區塊
    quadrant-2 串流但無編輯
    quadrant-3 傳統Inspector
    quadrant-4 網頁DesignMode
    ws-scrcpy-web: [0.25, 0.85]
    design-mode: [0.7, 0.9]
    layrr: [0.75, 0.85]
    CodeLocator: [0.55, 0.15]
    rn-ave: [0.8, 0.4]
    compose-buddy: [0.5, 0.35]
    android-design-mode: [0.85, 0.9]
```

**右上角（網頁 + 可改碼 + 原生 Android）目前無開源專案佔位。**

## 本專案如何組合既有積木

| 借鑑對象 | 借什麼 | 不借什麼 |
|----------|--------|----------|
| ws-scrcpy-web | H.264 串流、embed API、觸控回傳 | 不重寫解碼層 |
| design-mode | MCP 協議、視覺選取 → Agent diff 流程 | DOM 相關邏輯 |
| CodeLocator | 點選 View → 原始碼、執行時 metadata | AS 插件形式 |
| rn-ave | Babel/注入 source location 的思路 | RN 專用實作 |
| Cursor Design Mode | 多選、語音排隊、版面關係 context | 閉源 IDE 整合 |

## 為什麼值得開源

1. **Android 原生長期被忽略** — RN / 網頁已有 design-mode、rn-ave，原生缺少對等工具
2. **各層積木已成熟** — 整合成本低，社群可貢獻 Inspector / Indexer
3. **Agent 生態需要標準 MCP** — 任何 LLM Agent 都能接，不綁 Cursor
4. **QA / 設計師可參與** — 瀏覽器即可操作，門檻低於 Android Studio
