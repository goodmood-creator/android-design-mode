# packages/sdk-android

**狀態：debug stub（可選）**

Debug-only Android library，執行時注入 View / Composable 的 `file:line` metadata，提升 Compose 元件到原始碼的映射準確率。

目前提供 `AdmMetadata` 占位 API（`register` / `lookup`），尚未整合至 demo-app 或 server indexer。

- **不強制依賴** — 無 SDK 時降級為 `resourceId` / `testTag` 索引
- 借鑑 [CodeLocator](https://github.com/bytedance/CodeLocator) 思路
- 僅用於 debug build，不進 production
