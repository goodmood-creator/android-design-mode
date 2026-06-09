# 系統架構

## 總覽

```mermaid
flowchart TB
    subgraph browser [Browser_WebApp]
        StreamView[StreamPanel_ws-scrcpy]
        DesignOverlay[DesignMode_Overlay]
        ChatPanel[NL_Command_Panel]
        ElementTree[Inspector_Panel]
    end
    subgraph backend [Backend_Server]
        WsScrcpy[StreamService]
        InspectorSvc[InspectorService]
        SourceIndexer[AndroidSourceIndexer]
        EditOrchestrator[EditOrchestrator]
        McpServer[MCP_Server]
    end
    subgraph device [Android_Device]
        App[Target_App]
        UiAutomator[uiautomator]
    end
    subgraph project [Android_Project]
        XmlLayouts[res_layout]
        ComposeKt[Compose_kt]
        Styles[values_themes]
    end
    StreamView --> DesignOverlay
    DesignOverlay -->|deviceX_deviceY| InspectorSvc
    InspectorSvc --> UiAutomator
    InspectorSvc --> SourceIndexer
    SourceIndexer --> XmlLayouts
    SourceIndexer --> ComposeKt
    ChatPanel --> EditOrchestrator
    McpServer --> EditOrchestrator
    EditOrchestrator --> project
    EditOrchestrator -->|gradle_install| App
    WsScrcpy --> StreamView
```

## 模組職責

### `packages/stream`

- Fork 自 [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web)
- H.264 WebSocket 串流、觸控 / 鍵盤回傳
- 對 emulator 使用 **proxy over adb** 模式
- 對外暴露 `WsScrcpy.startStream(container, deviceId, options)`

### `packages/web`

- React / Vite 前端
- **StreamPanel**：嵌入串流畫面
- **DesignOverlay**：SVG 覆層，Design Mode 時攔截 pointer events
- **InspectorPanel**：元件樹、屬性、原始碼片段、diff 預覽
- **NL_Command_Panel**：自然語言輸入、語音（Phase 5）

### `packages/server`

| 服務 | 職責 |
|------|------|
| `InspectorService` | 接收裝置座標 → layout dump → hit-test → 回傳 `UiElement` |
| `CoordTransform` | 影片 canvas 像素 ↔ 裝置 `wm size` 換算 |
| `AndroidSourceIndexer` | 掃描 Android 專案，建立 resourceId / testTag 索引 |
| `EditOrchestrator` | 組裝 Agent context、呼叫 LLM、套用 patch、觸發 rebuild |
| `VerifyService` | `layout --diff`、截圖比對，確認變更生效 |

### `packages/mcp`

- 實作 MCP tools，讓 Cursor / Claude Code 等 Agent 可直接操作
- 詳見 [MCP.md](MCP.md)

### `packages/sdk-android`（可選）

- Debug-only Android library
- 執行時注入 View / Composable 的 `file:line` metadata
- 借鑑 [CodeLocator](https://github.com/bytedance/CodeLocator) 思路
- **不強制依賴**；無 SDK 時降級為 resourceId / testTag 索引

## 資料流：點選元件

```mermaid
sequenceDiagram
    participant User
    participant Overlay as DesignOverlay
    participant Server as InspectorService
    participant ADB
    participant Indexer as SourceIndexer

    User->>Overlay: click(x, y)
    Overlay->>Server: hitTest(deviceX, deviceY)
    Server->>ADB: uiautomator dump / layout
    ADB-->>Server: UiElement tree
    Server->>Server: bounds hit-test
    Server->>Indexer: mapToSource(resourceId)
    Indexer-->>Server: SourceLocation[]
    Server-->>Overlay: element + sources
    Overlay-->>User: highlight + panel
```

## 資料流：自然語言修改

```mermaid
sequenceDiagram
    participant User
    participant Web
    participant Editor as EditOrchestrator
    participant LLM
    participant FS as Project_Files
    participant Gradle

    User->>Web: "按鈕改紅色、字體加大"
    Web->>Editor: selectedElements + sources + screenshot
    Editor->>LLM: structured prompt
    LLM-->>Editor: unified diff
    Editor-->>Web: preview diff
    User->>Web: confirm
    Editor->>FS: apply patch
    Editor->>Gradle: installDebug
    Editor->>Editor: layout diff verify
    Editor-->>Web: success + new snapshot
```

## 座標換算

```
deviceX = (clickX - videoOffsetX) / videoDisplayWidth  * deviceWidth
deviceY = (clickY - videoOffsetY) / videoDisplayHeight * deviceHeight
```

- `deviceWidth/Height` 來自 `adb shell wm size`
- 需處理 letterbox（影片比例與裝置比例不一致）

## 安全邊界

| 項目 | 策略 |
|------|------|
| 可改檔案 | 白名單：`res/layout/`、`res/values/`、明確 UI 相關 `.kt` |
| patch 套用 | 一律先 preview；可選 git stash |
| 本機 only | v1 僅監聽 localhost；不暴露至公網 |
| LLM API key | 使用者自備，不寫入 repo |

## 與外部工具整合

| 工具 | 整合方式 |
|------|----------|
| Cursor / Claude Code | MCP server |
| android-cli | Inspector 後端可呼叫 `android layout` |
| monkey-tester | Phase 5：Design Mode 完成後一鍵進入 monkey test |
| Android Studio | `vscode://file` / `cursor://` 開啟原始碼 |

## 型別契約（草案）

```typescript
interface UiElement {
  resourceId?: string
  className?: string
  text?: string
  contentDesc?: string
  bounds: [number, number, number, number] // [x1,y1,x2,y2]
  center: [number, number]
  interactions?: string[]
  children?: UiElement[]
}

interface SourceLocation {
  file: string
  line: number
  column?: number
  snippet: string
  kind: 'layout_xml' | 'compose_kt' | 'style' | 'drawable'
}

interface EditRequest {
  instruction: string
  elements: UiElement[]
  sources: SourceLocation[]
  screenshotCrop?: string // base64
}
```
