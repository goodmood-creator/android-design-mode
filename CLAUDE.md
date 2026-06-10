# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Web-based Android emulator "Design Mode": stream an Android emulator into the browser, click/box-select UI elements, map them back to Android source (layout XML / styles), and apply natural-language UI edits (heuristic or optional LLM) followed by `gradlew installDebug`. Inspired by Cursor Design Mode. Docs and commit messages are written in Traditional Chinese (繁體中文).

## Commands

```bash
git submodule update --init    # first clone only (packages/stream/upstream)
npm install
npm run build                  # builds in dependency order: shared → stream → server → web → mcp

npm run dev                    # server (:3847) + stream (:8000) + web (:5173) together
npm run dev:server             # Express API only, http://127.0.0.1:3847 (tsx watch; frees port first)
npm run dev:web                # Vite dev server, http://localhost:5173
npm run dev:stream             # optional H.264 stream via ws-scrcpy upstream, :8000

npm run mcp                    # build + start MCP stdio server (packages/mcp)
npm run start                  # production server (requires prior build)
npm run free-port              # kill whatever holds a port (scripts/free-port.mjs <port>)
```

- Build a single workspace: `npm run build -w @adm/server` (workspaces: `@adm/shared`, `@adm/stream`, `@adm/server`, `@adm/web`, `@adm/mcp`).
- `@adm/shared` must be built before anything that imports it (others depend on its `dist/`).
- There is no test suite or linter configured. Verification is manual/E2E via `examples/demo-app` (`cd examples/demo-app && ./gradlew :app:installDebug`, then point the Web UI projectRoot at its absolute path; package `com.adm.demo`).
- Runtime requirements: Node ≥ 18 (the stream upstream needs ≥ 24; on macOS it runs via system Node with `start:no-supervisor`), `adb` on PATH, a running emulator.

## Environment

See `.env.example`. Key vars: `PORT` (3847), `ADM_API_URL`, `WS_SCRCPY_URL` / `VITE_WS_SCRCPY_URL` (:8000), `ADM_SCREENCAP_FPS` (screencap fallback frame rate, default 5). LLM patching is optional and activates when `OPENAI_API_KEY` (or `ADM_LLM_API_KEY` + `ADM_LLM_BASE_URL` + `ADM_LLM_MODEL`, any OpenAI-compatible API) is set; otherwise the server falls back to heuristic patch rules.

## Architecture

npm-workspaces monorepo. The big picture (see `docs/ARCHITECTURE.md` for diagrams):

- **`packages/web`** — React/Vite frontend. Streams the emulator (ws-scrcpy embed or screencap fallback), draws an SVG **DesignOverlay** that intercepts pointer events in Design Mode, shows Inspector/source/diff panels, and an NL command panel (with voice input). Vite dev server proxies `/api` and `/ws` → :3847 and `/scrcpy` → :8000 (`packages/web/vite.config.ts`), so the frontend always talks same-origin.
- **`packages/server`** — Express API (`src/index.ts`, all routes under `/api`, session-based: `POST /api/sessions` then `/api/sessions/:id/...`). Composed of:
  - `inspector.ts` — device coords → `adb uiautomator dump` → bounds hit-test → `UiElement`
  - `coord-transform.ts` — video-canvas pixels ↔ device `wm size` (handles letterboxing)
  - `indexer.ts` (`AndroidSourceIndexer`) — scans an Android project's `res/layout` / `res/values` to map `resourceId` → `SourceLocation[]` (follows `@style` chains)
  - `editor.ts` (`EditOrchestrator`) — builds patch from instruction (heuristic or LLM via `llm.ts`), previews unified diff, applies, triggers `gradlew installDebug`, verifies via layout diff, supports undo
  - `sessions.ts` — per-device session state (deviceId, projectRoot, selection)
  - Also proxies device input (`/input/tap|swipe|text`) so the web "操作" mode works without ws-scrcpy.
- **`packages/stream`** — two layers: the `ws-scrcpy-web` **git submodule** at `packages/stream/upstream` (GPL-3.0, kept unmodified; see NOTICE) for H.264 streaming, plus our own `src/` with an adb `screencap`-polling fallback stream used when ws-scrcpy isn't running. `scripts/dev.mjs` boots the upstream; `scripts/ensure-ws-scrcpy-adb.mjs` symlinks system `adb`/`node` into the upstream's expected `dependencies/` layout.
- **`packages/mcp`** — MCP stdio server (`@modelcontextprotocol/sdk`) exposing the design-mode flow as tools for Cursor/Claude Code; it is a thin client over the REST API (`ADM_API_URL`).
- **`packages/shared`** — shared TypeScript types (`UiElement`, `SourceLocation`, `EditRequest`, …); the contract between web, server, and mcp.
- **`packages/sdk-android`** — optional debug-only Android SDK stub (not in npm workspaces). Without it, source mapping degrades to resourceId/testTag indexing.

Core data flow: click in browser → DesignOverlay sends device coords → InspectorService hit-tests the uiautomator dump → SourceIndexer maps resourceId to layout XML lines → user types an instruction → EditOrchestrator produces a diff (preview-first, never auto-applied) → on confirm: apply patch + reinstall + layout-diff verify.

## Constraints to preserve

- **Preview-first edits**: patches are always shown as a diff before apply; keep the apply/undo paths intact.
- **Whitelisted edit targets**: only `res/layout/`, `res/values/`, and explicitly UI-related `.kt` files may be patched.
- **Localhost only**: the server binds for local use; do not expose it publicly.
- **Don't modify `packages/stream/upstream`** — it's a GPL-3.0 submodule; integration fixes belong in `packages/stream/src` or the helper scripts.
- **Agent-neutral**: external agents integrate via MCP, not a hardcoded LLM; LLM support stays optional behind env vars.

## Key docs

`docs/HANDOFF.md` (current status / next tasks), `docs/PLAN.md`, `docs/ROADMAP.md`, `docs/USAGE.md`, `docs/MCP.md` + `docs/MCP_CURSOR_SETUP.md`, `docs/EMULATOR_SETUP.md`.
