import cors from 'cors';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import type { SourceLocation } from '@adm/shared';
import {
  getDeviceSize,
  getWsScrcpyUrl,
  listDevices,
  ScreencapStream,
  sendSwipe,
  sendTap,
  sendText,
} from '@adm/stream';
import { displayToDevice } from './coord-transform.js';
import { EditOrchestrator } from './editor.js';
import { isLlmEnabled } from './llm.js';
import { AndroidSourceIndexer } from './indexer.js';
import { InspectorService } from './inspector.js';
import { SessionManager } from './sessions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3847);
const MONKEY_TESTER_PATH = process.env.MONKEY_TESTER_PATH ?? '/Users/Sai/Documents/pyProjects/monkey-tester';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const inspector = new InspectorService();
const indexer = new AndroidSourceIndexer();
const editor = new EditOrchestrator();
const sessions = new SessionManager();

const WS_SCRCPY_PROBE = process.env.WS_SCRCPY_URL?.trim() || 'http://localhost:8000';

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, wsScrcpy: getWsScrcpyUrl() ?? WS_SCRCPY_PROBE });
});

app.get('/api/llm-status', (_req, res) => {
  res.json({
    enabled: isLlmEnabled(),
    model: process.env.ADM_LLM_MODEL ?? 'gpt-4o-mini',
    baseUrl: process.env.ADM_LLM_BASE_URL ?? 'https://api.openai.com/v1',
  });
});

app.get('/api/stream-status', async (_req, res) => {
  try {
    const response = await fetch(WS_SCRCPY_PROBE, { signal: AbortSignal.timeout(2000) });
    res.json({ available: response.ok, url: WS_SCRCPY_PROBE });
  } catch {
    res.json({ available: false, url: WS_SCRCPY_PROBE });
  }
});

app.get('/api/devices', async (_req, res) => {
  try {
    const devices = await listDevices();
    res.json({ devices });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const { deviceId } = req.body as { deviceId: string };
    const state = await sessions.create(deviceId);
    res.json(state);
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/config', (req, res) => {
  const { projectRoot, packageName } = req.body as { projectRoot?: string; packageName?: string };
  if (projectRoot) {
    indexer.setProjectRoot(projectRoot);
    sessions.setProjectRoot(req.params.id, projectRoot);
  }
  if (packageName) sessions.setPackageName(req.params.id, packageName);
  res.json({ ok: true });
});

app.get('/api/sessions/:id/layout', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state) return res.status(404).json({ error: 'Session not found' });
    const elements = await inspector.dumpLayout(state.session.deviceId);
    res.json({ elements, frozen: inspector.isFrozen() });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/freeze', (req, res) => {
  const { frozen } = req.body as { frozen: boolean };
  inspector.setFrozen(Boolean(frozen));
  res.json({ frozen: inspector.isFrozen() });
});

app.post('/api/sessions/:id/hit-test', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state) return res.status(404).json({ error: 'Session not found' });

    const { x, y, display, multi } = req.body as {
      x: number;
      y: number;
      display?: { offsetX: number; offsetY: number; displayWidth: number; displayHeight: number };
      multi?: boolean;
    };

    let deviceX = x;
    let deviceY = y;
    if (display) {
      const mapped = displayToDevice(x, y, display, state.session.deviceSize);
      deviceX = mapped.x;
      deviceY = mapped.y;
    }

    const elements = await inspector.dumpLayout(state.session.deviceId);
    const hit = inspector.hitTest(elements, deviceX, deviceY);
    if (!hit) return res.json({ element: null, ancestors: [], siblings: [] });

    const current = state.selectedElements;
    let selected = multi && current.some((e) => e.resourceId === hit.resourceId)
      ? current.filter((e) => e.resourceId !== hit.resourceId)
      : multi
        ? [...current, hit]
        : [hit];

    sessions.setSelection(req.params.id, selected);

    const sources = await indexer.mapElementToSource(hit.resourceId, hit.contentDesc);
    res.json({
      element: hit,
      selected,
      ancestors: inspector.getAncestors(elements, hit),
      siblings: inspector.getSiblings(elements, hit),
      sources,
      devicePoint: { x: deviceX, y: deviceY },
    });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/region-select', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state) return res.status(404).json({ error: 'Session not found' });
    const { x1, y1, x2, y2, display } = req.body as {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      display?: { offsetX: number; offsetY: number; displayWidth: number; displayHeight: number };
    };

    const map = (x: number, y: number) =>
      display ? displayToDevice(x, y, display, state.session.deviceSize) : { x, y };
    const p1 = map(x1, y1);
    const p2 = map(x2, y2);

    const elements = await inspector.dumpLayout(state.session.deviceId);
    const hits = inspector.hitTestRegion(elements, p1.x, p1.y, p2.x, p2.y);
    sessions.setSelection(req.params.id, hits);
    if (state.projectRoot) indexer.setProjectRoot(state.projectRoot);
    const sources: SourceLocation[] = [];
    for (const hit of hits.slice(0, 8)) {
      const locs = await indexer.mapElementToSource(hit.resourceId, hit.contentDesc);
      sources.push(...locs);
    }
    res.json({ selected: hits, sources });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/map-source', async (req, res) => {
  try {
    const { resourceId, contentDesc, projectRoot } = req.body as {
      resourceId?: string;
      contentDesc?: string;
      projectRoot?: string;
    };
    if (projectRoot) indexer.setProjectRoot(projectRoot);
    const locations = await indexer.mapElementToSource(resourceId, contentDesc);
    res.json({ locations });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/map-source', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (state?.projectRoot) indexer.setProjectRoot(state.projectRoot);
    const { resourceId, contentDesc } = req.body as { resourceId?: string; contentDesc?: string };
    const locations = await indexer.mapElementToSource(resourceId, contentDesc);
    res.json({ locations });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.get('/api/sessions/:id/selection-context', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state) return res.status(404).json({ error: 'Session not found' });
    const elements = state.selectedElements;
    const all = await inspector.dumpLayout(state.session.deviceId);
    const primary = elements[0];
    const sources = primary
      ? await indexer.mapElementToSource(primary.resourceId, primary.contentDesc)
      : [];
    const screenshotCrop = primary
      ? await inspector.captureCrop(state.session.deviceId, primary.bounds)
      : undefined;

    res.json(
      editor.buildContext(
        elements,
        sources,
        primary ? inspector.getAncestors(all, primary)[0] : undefined,
        primary ? inspector.getSiblings(all, primary) : [],
        screenshotCrop,
      ),
    );
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/propose-patch', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state?.projectRoot) return res.status(400).json({ error: 'projectRoot not configured' });
    const { instruction } = req.body as { instruction: string };
    editor.queueInstruction(instruction);
    const elements = state.selectedElements;
    const all = await inspector.dumpLayout(state.session.deviceId);
    const primary = elements[0];
    const sources = primary
      ? await indexer.mapElementToSource(primary.resourceId, primary.contentDesc)
      : [];
    const screenshotCrop = primary
      ? await inspector.captureCrop(state.session.deviceId, primary.bounds)
      : undefined;
    const context = editor.buildContext(
      elements,
      sources,
      primary ? inspector.getAncestors(all, primary)[0] : undefined,
      primary ? inspector.getSiblings(all, primary) : [],
      screenshotCrop,
    );
    const proposal = await editor.proposePatchWithStyles(
      instruction,
      context,
      state.projectRoot,
      indexer,
    );
    res.json(proposal);
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/apply-patch', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state?.projectRoot) return res.status(400).json({ error: 'projectRoot not configured' });
    const { patchId, rebuild } = req.body as { patchId: string; rebuild?: boolean };
    const beforeLayout = await inspector.dumpLayout(state.session.deviceId);
    const result = await editor.applyPatch(patchId, state.projectRoot, rebuild ?? true);
    if (state.packageName) await editor.relaunchApp(state.session.deviceId, state.packageName);
    await new Promise((r) => setTimeout(r, 1500));
    const afterLayout = await inspector.dumpLayout(state.session.deviceId, true);
    const layoutChanges = inspector.diffLayouts(beforeLayout, afterLayout);
    res.json({
      ...result,
      layoutCount: afterLayout.length,
      layoutChanges: layoutChanges.map((e) => ({
        resourceId: e.resourceId,
        text: e.text,
        bounds: e.bounds,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/undo', async (_req, res) => {
  const ok = await editor.undoLast();
  res.json({ undone: ok });
});

app.post('/api/sessions/:id/input/tap', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state) return res.status(404).json({ error: 'Session not found' });
    const { x, y, display } = req.body as {
      x: number;
      y: number;
      display?: { offsetX: number; offsetY: number; displayWidth: number; displayHeight: number };
    };
    const mapped = display
      ? displayToDevice(x, y, display, state.session.deviceSize)
      : { x, y };
    await sendTap(state.session.deviceId, mapped.x, mapped.y);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/input/swipe', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state) return res.status(404).json({ error: 'Session not found' });
    const { x1, y1, x2, y2, display, durationMs } = req.body as {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      display?: { offsetX: number; offsetY: number; displayWidth: number; displayHeight: number };
      durationMs?: number;
    };
    const map = (x: number, y: number) =>
      display ? displayToDevice(x, y, display, state.session.deviceSize) : { x, y };
    const p1 = map(x1, y1);
    const p2 = map(x2, y2);
    await sendSwipe(state.session.deviceId, p1.x, p1.y, p2.x, p2.y, durationMs);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.post('/api/sessions/:id/input/text', async (req, res) => {
  try {
    const state = sessions.get(req.params.id);
    if (!state) return res.status(404).json({ error: 'Session not found' });
    const { text } = req.body as { text: string };
    await sendText(state.session.deviceId, text);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

app.get('/api/integrations/monkey-tester', (_req, res) => {
  res.json({
    path: MONKEY_TESTER_PATH,
    startCommand: `python3 ${path.join(MONKEY_TESTER_PATH, 'main.py')}`,
    stopFile: '/tmp/monkey_stop',
  });
});

app.post('/api/integrations/monkey-tester/stop', async (_req, res) => {
  const { writeFile } = await import('node:fs/promises');
  await writeFile('/tmp/monkey_stop', `stop-${Date.now()}\n`, 'utf8');
  res.json({ ok: true, stopFile: '/tmp/monkey_stop' });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/stream' });
const activeStreams = new Map<string, ScreencapStream>();

wss.on('connection', async (socket, req) => {
  const url = new URL(req.url ?? '', `http://127.0.0.1:${PORT}`);
  const deviceId = url.searchParams.get('deviceId');
  if (!deviceId) {
    socket.close(1008, 'deviceId required');
    return;
  }

  try {
    const size = await getDeviceSize(deviceId);
    socket.send(JSON.stringify({ type: 'ready', deviceId, deviceSize: size }));

    const stream = new ScreencapStream({ deviceId, fps: 8 });
    activeStreams.set(deviceId, stream);
    stream.start(socket);

    socket.on('close', () => {
      stream.stop();
      activeStreams.delete(deviceId);
    });
  } catch (error) {
    socket.send(JSON.stringify({ type: 'error', message: String(error) }));
    socket.close();
  }
});

const webDist = path.resolve(__dirname, '../../web/dist');
app.use(express.static(webDist));
app.get('*', (_req, res) => {
  res.sendFile(path.join(webDist, 'index.html'), (err) => {
    if (err) res.status(404).json({ error: 'Web UI not built. Run npm run build -w @adm/web' });
  });
});

server.listen(PORT, () => {
  console.log(`android-design-mode server http://127.0.0.1:${PORT}`);
  if (getWsScrcpyUrl()) console.log(`ws-scrcpy upstream: ${getWsScrcpyUrl()}`);
});
