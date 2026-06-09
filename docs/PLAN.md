# 產品與技術規劃

## 1. 背景與動機

[Cursor 3.7](https://cursor.com/zh-Hant/changelog) 推出瀏覽器 **Design Mode**：點選、框選、語音描述 UI 變更，Agent 即可看到元件程式碼與版面關係並修改。同一模式也已延伸到 Canvas。

原生 Android 開發長期缺少對等的開源方案：

- [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web) 解決了「網頁看模擬器」
- [CodeLocator](https://github.com/bytedance/CodeLocator) 解決了「點選 View → 跳原始碼」，但綁在 Android Studio
- [design-mode](https://github.com/SandeepBaskaran/design-mode) / [layrr](https://github.com/arthrod/layrr) 解決了「網頁 NL 改 UI」，但僅限 DOM
- [rn-ave](https://github.com/kalil0321/rn-ave) 解決了 RN + AI，但不適用原生 Android

**本專案要填補的缺口：** 網頁模擬器 + Design Mode + 自然語言修改原生 Android（XML / Compose）原始碼。

## 2. 目標使用者

| 角色 | 使用情境 |
|------|----------|
| Android 開發者 | 在瀏覽器快速點選元件調 UI，減少在 AS 與模擬器間切換 |
| 設計 / QA | 用自然語言描述 UI 問題，由 Agent 產生 patch 供開發者審核 |
| Agent 整合者 | 透過 MCP 將模擬器 UI context 接入 Cursor / Claude Code |

## 3. 核心使用者流程

```
1. 啟動本機 Android Emulator
2. 開啟 android-design-mode Web UI
3. 選擇裝置 → 瀏覽器內看到即時畫面
4. 開啟 Design Mode
5. 點選（或多選）畫面上的 UI 元件
6. 右側顯示：元件屬性、layout 階層、對應原始碼位置
7. 輸入自然語言指令（例：「按鈕改主色、padding 加大」）
8. Agent 產生 patch → 預覽 diff → 套用 → 重建 / 重裝 → 驗證
```

## 4. 核心技術思路

```
ws-scrcpy 串流
  + uiautomator 語意定位（resourceId, bounds, text）
  + AndroidSourceIndexer（resourceId / testTag → 原始碼）
  + LLM / MCP Agent（結構化 context → patch）
  = 網頁版 Android Design Mode
```

## 5. 技術選型

| 層級 | 選擇 | 理由 |
|------|------|------|
| 模擬器串流 | [ws-scrcpy-web](https://github.com/bilbospocketses/ws-scrcpy-web) | WebCodecs、`embed` API、emulator proxy over adb |
| UI 檢查 | `uiautomator dump` / `android layout` | 業界標準；可封裝為 Inspector API |
| 座標對齊 | 影片 canvas 尺寸 ↔ `adb shell wm size` | 點選座標必須映射到裝置像素 |
| 原始碼映射 | 自建 `AndroidSourceIndexer` | 原生 Android 無 RN 式 Babel 注入，需 resourceId 反向索引 |
| NL 編輯 | LLM API + MCP | 不綁單一供應商；MCP 對接 Cursor 生態 |
| 熱更新 | v1：gradle install；v2：Live Edit | MVP 接受較慢迭代 |

## 6. 原生 Android 關鍵難點

### 6.1 元件 → 原始碼映射

**XML View（MVP 優先）：**

- 從 uiautomator 取得 `resourceId`（如 `com.app:id/btn_login`）
- 索引 `res/layout/**/*.xml` 中 `android:id="@+id/btn_login"`
- 追蹤 `style`、`@dimen/`、`@color/` 引用鏈
- 回傳 `file:line` + 片段給 Agent

**Jetpack Compose（Phase 3+）：**

- uiautomator 常只有 class 名，映射不穩定
- 建議慣例：`Modifier.semantics { testTag = "LoginButton" }`
- 可選 debug SDK 注入 `file:line` metadata（借鑑 CodeLocator）

### 6.2 WebView

- layout dump 常失敗 → 降級為標註截圖或 ws-scrcpy DevTools

### 6.3 可插拔 Inspector

```typescript
interface ElementInspector {
  hitTest(x: number, y: number): Promise<UiElement[]>
  getHierarchy(root?: UiElement): Promise<UiElementTree>
  mapToSource(element: UiElement): Promise<SourceLocation[]>
}
```

v1：`NativeAndroidInspector`  
v2：`WebViewInspector`  
未來：`ReactNativeInspector`

## 7. MVP 成功標準

1. 瀏覽器可串流本機 Android Emulator
2. Design Mode 點選元件可 highlight，顯示 `resourceId` + `bounds`
3. XML layout 專案可顯示對應 `res/layout/*.xml` 位置
4. 一句自然語言可產生合理 patch，reinstall 後模擬器可見變化
5. Inspector 介面可抽換

## 8. 風險與緩解

| 風險 | 緩解 |
|------|------|
| Compose 無 testTag | MVP 先 XML；文件要求 testTag 慣例 |
| Gradle rebuild 慢 | v1 接受；v2 接 Live Edit |
| 動畫 / 虛擬列表 | 「凍結畫面」後再 dump |
| LLM 改錯檔 | diff 預覽；白名單路徑；git stash |

## 9. 開源策略

- **授權：** Apache-2.0
- **基底：** fork ws-scrcpy-web，不重寫串流
- **Agent 整合：** MCP 協議（見 [MCP.md](MCP.md)）
- **差異化：** 第一個開源的 Web 版 Android Design Mode

## 10. 相關文檔

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [ROADMAP.md](ROADMAP.md)
- [COMPARISON.md](COMPARISON.md)
- [MCP.md](MCP.md)
