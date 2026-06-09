# 貢獻指南

感謝你有興趣參與 **android-design-mode**！

## 目前階段

專案處於 **規劃階段**。歡迎：

- 對 [docs/PLAN.md](docs/PLAN.md)、[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 提出修正
- 補充 [docs/COMPARISON.md](docs/COMPARISON.md) 遺漏的相近專案
- 審閱 [docs/MCP.md](docs/MCP.md) 協議草案
- 在 Issue 中討論 Phase 優先順序與技術選型

實作開始後，本文件會補充開發環境設定與 PR 流程。

## 回報問題

開 Issue 時請盡量包含：

- 作業系統與 Node / ADB 版本
- Android Emulator 或實機型號
- 目標 App 為 XML layout 或 Compose
- 重現步驟與預期 / 實際行為

## 設計原則

1. **不重造輪子** — 串流層優先整合 ws-scrcpy-web
2. **可插拔 Inspector** — 新平台透過介面擴充，不硬編碼 Android
3. **Agent 中立** — 透過 MCP 整合，不綁單一 LLM
4. **安全預設** — patch 預覽、路徑白名單、本機 only

## 授權

貢獻的程式碼以 [Apache License 2.0](LICENSE) 授權。
