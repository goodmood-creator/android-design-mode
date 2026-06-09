# packages/server

**狀態：未實作**

後端服務（規劃 Node.js）：

| 模組 | 職責 |
|------|------|
| `InspectorService` | uiautomator layout dump、hit-test |
| `CoordTransform` | 影片 canvas ↔ 裝置座標換算 |
| `AndroidSourceIndexer` | resourceId / testTag → 原始碼 |
| `EditOrchestrator` | NL context 組裝、patch 套用、rebuild |
| `VerifyService` | layout diff 驗證 |

詳見 [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md)。
