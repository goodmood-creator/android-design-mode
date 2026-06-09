# 在 Cursor 中設定 MCP

## 前置

1. 啟動 API server：

```bash
cd android-design-mode
npm run dev:server
# 或 npm run dev（同時啟動 Web）
```

2. 建置 MCP：

```bash
npm run build -w @adm/mcp
```

## Cursor 設定

在 Cursor：**Settings → MCP → Add server**（或編輯 `~/.cursor/mcp.json`）：

```json
{
  "mcpServers": {
    "android-design-mode": {
      "command": "node",
      "args": [
        "/Users/Sai/Documents/pyProjects/android-design-mode/packages/mcp/dist/index.js"
      ],
      "env": {
        "ADM_API_URL": "http://127.0.0.1:3847/api"
      }
    }
  }
}
```

將 `args` 路徑改為你本機 clone 的絕對路徑。

## 建議 Agent 工作流

1. `list_devices` — 選 `emulator-5554`
2. `create_session` — `deviceId`
3. `configure_session` — `projectRoot`、`packageName`
4. 在 Web UI 點選元件，或 `hit_test` 傳 display 座標
5. `get_selection_context` — 取得原始碼片段
6. `propose_patch` — 自然語言指令
7. `apply_patch` — `rebuild: true`

## 可用 Tools

| Tool | 說明 |
|------|------|
| `list_devices` | ADB 裝置列表 |
| `create_session` | 建立串流 session |
| `configure_session` | 設定 projectRoot / packageName |
| `get_layout` | UI 階層 dump |
| `hit_test` | 座標點選元件 |
| `map_to_source` | resourceId → 原始碼 |
| `get_selection_context` | 目前選取 + 截圖 |
| `propose_patch` | NL 產生 patch |
| `apply_patch` | 套用並重裝 |

## LLM patch（可選）

在 **server** 環境變數設定（非 MCP）：

```bash
export OPENAI_API_KEY=sk-...
export ADM_LLM_MODEL=gpt-4o-mini
# 或相容 API：
export ADM_LLM_BASE_URL=https://your-proxy/v1
```

未設定時 `propose_patch` 使用內建啟發式規則。

## 疑難排解

- **MCP 連不上** — 確認 `curl http://127.0.0.1:3847/api/health`
- **projectRoot not configured** — 先呼叫 `configure_session`
- **hit_test 無命中** — 需傳入與 Web 相同的 display 矩形，或先在 Web 點選後用 `get_selection_context`
