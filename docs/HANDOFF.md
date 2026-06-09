# 交接狀態（HANDOFF）

> 最後更新：Phase 0 完成時建立。每次完成一個小任務請更新本檔。

## 當前階段

| 項目 | 狀態 |
|------|------|
| Phase 0 — 開源初始化 | 進行中 |
| Phase 1 — 串流殼層 | 未開始 |
| Phase 2 — Design 覆層 | 未開始 |
| Phase 3 — 原始碼索引 | 未開始 |
| Phase 4 — NL 編輯 stub | 未開始 |
| Phase 5 — 文檔打磨 | 未開始 |

## 最近完成

- [x] 初始提交規劃文檔（README、docs/*、LICENSE、packages 占位）
- [x] 根 `package.json` monorepo workspaces 骨架
- [ ] `packages/stream` 整合 ws-scrcpy-web
- [ ] 本檔最終版（Phase 5）

## 目前可用

| 能力 | 狀態 |
|------|------|
| `npm run dev` | 尚未實作（各套件 dev script 待補） |
| 模擬器串流 | 未整合 |
| Design Mode 點選 | 未實作 |
| 原始碼映射 | 未實作 |
| MCP tools | 未實作 |

## 環境需求

- Node.js ≥ 20
- Android SDK + `adb` 在 PATH
- 本機 Android Emulator（建議 `emulator-5554`）

## 下一個任務

**Phase 1 — 整合 ws-scrcpy-web 至 `packages/stream`**

1. 以 git submodule 或 vendor 方式引入 [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web)
2. 在 `packages/stream/scripts/dev.mjs` 啟動串流伺服器
3. 驗證 `adb devices` 可見 emulator，或記錄設定步驟於 `packages/stream/README.md`

## 本地 Git（勿 push remote）

```bash
git log --oneline -5
```

## 阻塞 / 風險

- ws-scrcpy-web 體積較大：優先 submodule + 薄包裝，避免整包 vendor 進 repo
- 無 emulator 時：以文檔說明代替 E2E 驗證

## 聯絡文檔

- [ROADMAP.md](ROADMAP.md) — 階段任務清單
- [ARCHITECTURE.md](ARCHITECTURE.md) — 模組邊界
- [MCP.md](MCP.md) — MCP tools 草案
