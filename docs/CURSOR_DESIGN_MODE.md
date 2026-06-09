# 與 Cursor Design Mode 的關係

## 能直接用 Cursor Design Mode 點 Android 元件嗎？

**不能。** Cursor 內建的 Design Mode 只適用於：

| 目標 | 支援 |
|------|:----:|
| Cursor 內建瀏覽器中的 **網頁**（DOM / React） | ✅ |
| **Canvas**（`.canvas.tsx`） | ✅ |
| Android Emulator 上的 **原生 View / Compose** | ❌ |

Android 畫面不是 DOM，Cursor 無法對 `Button`、`TextView` 做「點一下就知道對應哪段 XML」的內建映射。

## 本專案在做什麼？

做一個 **Design Mode 風格的網頁**，補上 Android 缺少的那一層：

```
模擬器畫面（screencap / ws-scrcpy）
    → 點選覆層（Design Mode UI）
    → uiautomator + resourceId 索引
    → 原始碼片段 + 自然語言指令
    → Agent（Cursor / Claude Code 經 MCP）改 XML / Kotlin
```

也就是：**互動體驗像 Cursor Design Mode，但跑在獨立 Web + ADB 上。**

## 怎麼和 Cursor 一起用？

### 方式 A：本 Web UI + Cursor 聊天（目前）

1. `npm run dev` 開本專案 Web UI
2. 點選元件，複製 Inspector 裡的 `resourceId` / 原始碼片段
3. 在 Cursor 對話中描述要改的內容

### 方式 B：MCP 接 Cursor Agent（規劃中 / 部分可用）

1. `npm run mcp` 啟動 MCP server
2. 在 Cursor 設定 MCP，使用 `hit_test`、`map_to_source`、`propose_patch` 等 tools
3. Agent 自動取得元件 context 並改專案檔案

這比「原生 Design Mode」多一步整合，但 **效果類似**：視覺選取 → Agent 改碼。

### 方式 C：App 內是 WebView 時

若 Android App 主要內容是 **WebView 裡的 H5**，可對該 URL 使用 Cursor 瀏覽器 Design Mode，但那只改網頁，不改原生殼。

## 網頁上直接操作模擬器

可以。工具列有兩種模式：

| 模式 | 行為 |
|------|------|
| **操作**（預設） | screencap：點擊 / 拖曳 → `adb input tap/swipe`；embed：觸控直接進 iframe |
| **Design Mode** | 覆層攔截點擊，用於選元件、改 UI，不會操作 App |

操作模式下還可用底部「送出文字」輸入 `adb input text`。

## 畫面顯示：兩種串流

| 模式 | 啟動方式 | 說明 |
|------|----------|------|
| **screencap 備援**（預設） | 只需 `npm run dev` | `adb screencap` 串流，夠用於 Design Mode 點選 |
| **ws-scrcpy embed** | 另開 `npm run dev:stream` | 畫質更好、可即時操作模擬器；未啟動時 iframe 會空白 |

若看到**整片藍色、沒有 App 畫面**：

1. 確認按鈕顯示 **「screencap 備援」**（不是 embed）
2. 或另開終端執行 `npm run dev:stream`
3. 藍色全螢幕框可能是選到根 `FrameLayout`；改點按鈕區域，應出現 `btn_primary` 等小框

## 建議 workflow（demo-app）

```bash
# 終端 1
cd examples/demo-app && ./gradlew :app:installDebug

# 終端 2
cd ../.. && npm run dev
```

Web UI：

- **projectRoot**：`.../android-design-mode/examples/demo-app` 絕對路徑
- 點 **PRIMARY ACTION** 按鈕區域 → 應顯示 `com.adm.demo:id/btn_primary`
