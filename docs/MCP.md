# MCP 協議草案

> 狀態：**Draft** — Phase 4 實作前可能調整。

本專案透過 MCP（Model Context Protocol）讓 Cursor、Claude Code 等 Agent 直接操作 Android Design Mode，而不綁定內建 LLM。

設計借鑑 [SandeepBaskaran/design-mode](https://github.com/SandeepBaskaran/design-mode) 的 `get_changes` / `apply_changes` 模式。

## 連線方式

```
Agent (Cursor / Claude Code)
    ↕ stdio / HTTP
MCP Server (packages/mcp)
    ↕ REST / WebSocket
Backend (packages/server)
    ↕ ADB
Android Emulator
```

## Tools（草案）

### `list_devices`

列出已連接的 ADB 裝置。

**輸入：** 無

**輸出：**

```json
{
  "devices": [
    { "id": "emulator-5554", "model": "sdk_gphone64_arm64", "state": "device" }
  ]
}
```

---

### `connect_stream`

啟動或附加至指定裝置的串流 session。

**輸入：**

```json
{ "deviceId": "emulator-5554" }
```

**輸出：**

```json
{
  "sessionId": "sess_abc123",
  "streamUrl": "ws://localhost:8080/stream/sess_abc123",
  "deviceSize": { "width": 1080, "height": 2400 }
}
```

---

### `get_layout`

取得目前畫面的 UI 階層（等同 `uiautomator dump` / `android layout`）。

**輸入：**

```json
{
  "sessionId": "sess_abc123",
  "diffOnly": false
}
```

**輸出：** `UiElement[]`（見 [ARCHITECTURE.md](ARCHITECTURE.md) 型別契約）

---

### `hit_test`

依裝置座標點選元件。

**輸入：**

```json
{
  "sessionId": "sess_abc123",
  "x": 540,
  "y": 1200
}
```

**輸出：**

```json
{
  "element": { "resourceId": "com.app:id/btn_login", "bounds": [100, 1100, 980, 1250], "...": "..." },
  "ancestors": ["..."],
  "siblings": ["..."]
}
```

---

### `map_to_source`

將選中元件映射至 Android 專案原始碼。

**輸入：**

```json
{
  "projectRoot": "/path/to/android-project",
  "element": { "resourceId": "com.app:id/btn_login" }
}
```

**輸出：**

```json
{
  "locations": [
    {
      "file": "app/src/main/res/layout/activity_main.xml",
      "line": 42,
      "snippet": "<Button android:id=\"@+id/btn_login\" ... />",
      "kind": "layout_xml"
    }
  ],
  "relatedStyles": [
    { "file": "app/src/main/res/values/styles.xml", "line": 15, "name": "PrimaryButton" }
  ]
}
```

---

### `get_selection_context`

取得目前 Design Mode 選取狀態的完整 Agent context（供 NL 修改使用）。

**輸入：**

```json
{
  "sessionId": "sess_abc123",
  "projectRoot": "/path/to/android-project"
}
```

**輸出：**

```json
{
  "selectedElements": ["..."],
  "sourceLocations": ["..."],
  "layoutContext": { "parent": "...", "siblings": ["..."] },
  "screenshotCrop": "<base64>",
  "instructionQueue": []
}
```

---

### `propose_patch`

依自然語言指令產生 patch（不套用）。

**輸入：**

```json
{
  "instruction": "把登入按鈕改成紅色，字體加大",
  "context": { "...": "get_selection_context 輸出" }
}
```

**輸出：**

```json
{
  "patchId": "patch_xyz",
  "diff": "--- a/app/src/main/res/layout/activity_main.xml\n+++ b/...",
  "affectedFiles": ["app/src/main/res/layout/activity_main.xml"],
  "summary": "將 btn_login 文字顏色改為 @color/red，textSize 改為 18sp"
}
```

---

### `apply_patch`

套用已確認的 patch 並觸發 rebuild。

**輸入：**

```json
{
  "patchId": "patch_xyz",
  "projectRoot": "/path/to/android-project",
  "rebuild": true
}
```

**輸出：**

```json
{
  "applied": true,
  "installExitCode": 0,
  "verification": {
    "layoutDiff": ["btn_login.textSize changed"],
    "screenshotUrl": "/snapshots/sess_abc123/after.png"
  }
}
```

---

### `clear_selection`

清除目前選取與 pending patch。

---

## 與 design-mode 的對照

| design-mode (網頁) | android-design-mode (Android) |
|--------------------|-------------------------------|
| `get_changes` | `get_selection_context` |
| `apply_changes` | `apply_patch` |
| CSS selector | `resourceId` / `testTag` |
| DOM diff | XML / Kotlin diff |

## 安全考量

- `apply_patch` 僅允許白名單路徑（`res/layout/`、`res/values/`、UI 相關 `.kt`）
- 預設需 Agent 或使用者確認後才套用
- MCP server 預設綁定 `127.0.0.1`

## 實作優先順序

1. Phase 4 初版：`list_devices`、`get_layout`、`hit_test`、`map_to_source`
2. Phase 4 完整：`get_selection_context`、`propose_patch`、`apply_patch`
3. Phase 5：`instructionQueue`（語音排隊，對齊 Cursor Design Mode）
