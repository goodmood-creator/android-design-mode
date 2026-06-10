import { useCallback, useEffect, useRef, useState } from 'react';
import type { SourceLocation, UiElement } from '@adm/shared';
import {
  applyPatch,
  configureSession,
  createSession,
  fetchDevices,
  fetchHealth,
  hitTest,
  proposePatch,
  regionSelect,
  fetchLlmStatus,
  sendSwipe as apiSwipe,
  sendTap as apiTap,
  sendText as apiSendText,
  setFrozen,
  undoPatch,
  type DisplayRect,
  type HitTestResult,
} from './api';

function wsScrcpyBaseUrl(): string {
  if (import.meta.env.VITE_WS_SCRCPY_URL) return import.meta.env.VITE_WS_SCRCPY_URL;
  if (typeof window !== 'undefined') {
    return `http://${window.location.hostname}:8000`;
  }
  return 'http://127.0.0.1:8000';
}
const VIEWPORT_WIDTH_KEY = 'adm-viewport-width';
const VIEWPORT_MIN = 240;
const VIEWPORT_MAX = 720;

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function loadViewportWidth(): number {
  try {
    const raw = localStorage.getItem(VIEWPORT_WIDTH_KEY);
    if (!raw) return 360;
    return clamp(parseInt(raw, 10) || 360, VIEWPORT_MIN, VIEWPORT_MAX);
  } catch {
    return 360;
  }
}

function viewportHeightFor(width: number, device: { width: number; height: number }): number {
  if (device.width <= 0) return Math.round(width * (2400 / 1080));
  return Math.round((width * device.height) / device.width);
}

function boundsToStyle(
  bounds: [number, number, number, number],
  display: DisplayRect,
  deviceSize: { width: number; height: number },
): React.CSSProperties {
  const scaleX = display.displayWidth / deviceSize.width;
  const scaleY = display.displayHeight / deviceSize.height;
  const left = display.offsetX + bounds[0] * scaleX;
  const top = display.offsetY + bounds[1] * scaleY;
  const width = (bounds[2] - bounds[0]) * scaleX;
  const height = (bounds[3] - bounds[1]) * scaleY;
  return { left, top, width, height };
}

export default function App() {
  const [devices, setDevices] = useState<Array<{ id: string; state: string }>>([]);
  const [deviceId, setDeviceId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [deviceSize, setDeviceSize] = useState({ width: 1080, height: 2400 });
  const [designMode, setDesignMode] = useState(false);
  const [inputText, setInputText] = useState('');
  const [llmEnabled, setLlmEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [frozen, setFrozenState] = useState(false);
  const [selected, setSelected] = useState<UiElement[]>([]);
  const [sources, setSources] = useState<SourceLocation[]>([]);
  const [projectRoot, setProjectRoot] = useState('');
  const [instruction, setInstruction] = useState('');
  const [diff, setDiff] = useState('');
  const [patchId, setPatchId] = useState('');
  const [packageName, setPackageName] = useState('com.adm.demo');
  const [selectTool, setSelectTool] = useState<'click' | 'region'>('click');
  const [regionPreview, setRegionPreview] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(
    null,
  );
  const [status, setStatus] = useState('選擇裝置並建立 session');
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const controlStart = useRef<{ x: number; y: number } | null>(null);
  const [useEmbed, setUseEmbed] = useState(false);
  const [embedAvailable, setEmbedAvailable] = useState<boolean | null>(null);
  const [embedEpoch, setEmbedEpoch] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(loadViewportWidth);
  const [resizing, setResizing] = useState(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const resizeStart = useRef<{ x: number; startWidth: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [display, setDisplay] = useState<DisplayRect>({
    offsetX: 0,
    offsetY: 0,
    displayWidth: 360,
    displayHeight: 780,
  });

  const measureDisplay = useCallback(() => {
    const shell = shellRef.current;
    const img = imgRef.current;
    if (!shell) return;
    const rect = shell.getBoundingClientRect();
    if (useEmbed || !img) {
      setDisplay({
        offsetX: 0,
        offsetY: 0,
        displayWidth: rect.width,
        displayHeight: rect.height,
      });
    } else {
      const imgRect = img.getBoundingClientRect();
      setDisplay({
        offsetX: imgRect.left - rect.left,
        offsetY: imgRect.top - rect.top,
        displayWidth: imgRect.width,
        displayHeight: imgRect.height,
      });
    }
  }, [useEmbed]);

  const refreshStreamStatus = useCallback(async (): Promise<boolean> => {
    try {
      const r = await fetch('/api/stream-status');
      const text = await r.text();
      if (!text.trim()) {
        setEmbedAvailable(false);
        return false;
      }
      const data = JSON.parse(text) as { available: boolean };
      setEmbedAvailable(data.available);
      return data.available;
    } catch {
      setEmbedAvailable(false);
      return false;
    }
  }, []);

  const viewportHeight = viewportHeightFor(viewportWidth, deviceSize);
  const streamSizeStyle: React.CSSProperties = {
    width: viewportWidth,
    height: viewportHeight,
  };
  const streamMediaStyle: React.CSSProperties = {
    ...streamSizeStyle,
    border: 0,
    display: 'block',
    objectFit: 'contain',
    background: '#111',
  };
  const embedIframeStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    border: 0,
    display: 'block',
    background: '#111',
  };

  const setViewportWidthPersisted = useCallback((width: number) => {
    const w = clamp(Math.round(width), VIEWPORT_MIN, VIEWPORT_MAX);
    setViewportWidth(w);
    try {
      localStorage.setItem(VIEWPORT_WIDTH_KEY, String(w));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    measureDisplay();
  }, [measureDisplay, viewportWidth, viewportHeight, sessionId]);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: PointerEvent) => {
      if (!resizeStart.current) return;
      const dx = e.clientX - resizeStart.current.x;
      setViewportWidthPersisted(resizeStart.current.startWidth + dx);
    };
    const onUp = () => {
      resizeStart.current = null;
      setResizing(false);
      measureDisplay();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizing, setViewportWidthPersisted, measureDisplay]);

  function onResizeHandleDown(e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    resizeStart.current = { x: e.clientX, startWidth: viewportWidth };
    setResizing(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  useEffect(() => {
    fetchHealth()
      .then(() => fetchDevices())
      .then((list) => {
        setDevices(list);
        if (list[0]) setDeviceId(list[0].id);
        setStatus(list.length ? '選擇裝置並建立 session' : '未偵測到 adb 裝置');
      })
      .catch((e) =>
        setStatus(e instanceof Error ? e.message : `連線錯誤: ${String(e)}`),
      );

    void refreshStreamStatus().then((ok) => {
      if (ok) setUseEmbed(true);
    });
    const poll = window.setInterval(() => void refreshStreamStatus(), 5000);

    fetchLlmStatus()
      .then((s) => setLlmEnabled(s.enabled))
      .catch(() => setLlmEnabled(false));

    return () => window.clearInterval(poll);
  }, [refreshStreamStatus]);

  useEffect(() => {
    const ro = new ResizeObserver(() => measureDisplay());
    if (shellRef.current) ro.observe(shellRef.current);
    return () => ro.disconnect();
  }, [measureDisplay, sessionId, useEmbed]);

  useEffect(() => {
    if (!sessionId || useEmbed) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws/stream?deviceId=${encodeURIComponent(deviceId)}`);
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data as string);
      if (msg.type === 'ready') {
        setDeviceSize(msg.deviceSize);
        measureDisplay();
      }
      if (msg.type === 'frame' && imgRef.current) {
        imgRef.current.src = `data:image/png;base64,${msg.data}`;
        measureDisplay();
      }
    };
    ws.onerror = () => setStatus('screencap 串流連線失敗');
    return () => ws.close();
  }, [sessionId, deviceId, useEmbed, measureDisplay]);

  async function connect() {
    if (!deviceId) return;
    setStatus('建立 session…');
    const state = await createSession(deviceId);
    setSessionId(state.session.sessionId);
    setDeviceSize(state.session.deviceSize);
    setSelected([]);
    setSources([]);
    if (useEmbed) setEmbedEpoch((n) => n + 1);
    setStatus(`已連線 ${deviceId}`);
  }

  function overlayPoint(e: React.PointerEvent | React.MouseEvent) {
    const rect = shellRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  async function onOverlayClick(e: React.MouseEvent) {
    if (!designMode || !sessionId || selectTool !== 'click') return;
    const pt = overlayPoint(e);
    if (!pt) return;
    setStatus('hit-test…');
    const result: HitTestResult = await hitTest(sessionId, pt.x, pt.y, display, e.shiftKey);
    setSelected(result.selected);
    setSources(result.sources);
    setStatus(
      result.element
        ? `選中 ${result.element.resourceId ?? result.element.class ?? 'node'}`
        : '未命中元件',
    );
  }

  async function onOverlayPointerDown(e: React.PointerEvent) {
    if (!designMode || !sessionId || selectTool !== 'region') return;
    const pt = overlayPoint(e);
    if (!pt) return;
    dragStart.current = pt;
    setRegionPreview({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  async function onOverlayPointerMove(e: React.PointerEvent) {
    if (!dragStart.current || selectTool !== 'region') return;
    const pt = overlayPoint(e);
    if (!pt) return;
    setRegionPreview({
      x1: dragStart.current.x,
      y1: dragStart.current.y,
      x2: pt.x,
      y2: pt.y,
    });
  }

  async function onControlPointerDown(e: React.PointerEvent) {
    if (designMode || !sessionId || useEmbed) return;
    const pt = overlayPoint(e);
    if (!pt) return;
    controlStart.current = pt;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  async function onControlPointerUp(e: React.PointerEvent) {
    if (designMode || !sessionId || useEmbed || !controlStart.current) return;
    const pt = overlayPoint(e);
    if (!pt) return;
    const { x: x1, y: y1 } = controlStart.current;
    controlStart.current = null;
    const dist = Math.hypot(pt.x - x1, pt.y - y1);
    try {
      if (dist < 12) {
        await apiTap(sessionId, x1, y1, display);
        setStatus(`點擊 (${Math.round(x1)}, ${Math.round(y1)})`);
      } else {
        await apiSwipe(sessionId, x1, y1, pt.x, pt.y, display);
        setStatus('滑動');
      }
    } catch (err) {
      setStatus(`操作失敗: ${err}`);
    }
  }

  async function onSendText() {
    if (!sessionId || !inputText.trim()) return;
    await apiSendText(sessionId, inputText.trim());
    setInputText('');
    setStatus('已送出文字');
  }

  async function onOverlayPointerUp(e: React.PointerEvent) {
    if (!designMode || !sessionId || selectTool !== 'region' || !dragStart.current) return;
    const pt = overlayPoint(e);
    if (!pt) return;
    const { x: x1, y: y1 } = dragStart.current;
    dragStart.current = null;
    setRegionPreview(null);
    if (Math.hypot(pt.x - x1, pt.y - y1) < 8) return;
    setStatus('框選中…');
    const result = await regionSelect(sessionId, x1, y1, pt.x, pt.y, display);
    setSelected(result.selected);
    setSources(result.sources);
    setStatus(`框選 ${result.selected.length} 個元件`);
  }

  async function onSaveConfig() {
    if (!sessionId || !projectRoot) return;
    await configureSession(sessionId, { projectRoot, packageName: packageName || undefined });
    setStatus('已設定 projectRoot');
  }

  async function onPropose() {
    if (!sessionId || !instruction) return;
    const proposal = await proposePatch(sessionId, instruction);
    setDiff(proposal.diff);
    setPatchId(proposal.patchId);
    setStatus(proposal.summary);
  }

  async function onApply() {
    if (!sessionId || !patchId) return;
    setStatus('套用並重建…');
    const result = await applyPatch(sessionId, patchId, true);
    const changes = result.layoutChanges?.length
      ? `，layout 變更 ${result.layoutChanges.length} 項`
      : '';
    setStatus(
      result.applied
        ? `已套用（install ${result.installExitCode ?? '?'}${changes}）`
        : 'patch 未套用',
    );
  }

  function onVoiceInput() {
    const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognition }).webkitSpeechRecognition;
    if (!SR) {
      setStatus('此瀏覽器不支援語音輸入');
      return;
    }
    const rec = new SR();
    rec.lang = 'zh-TW';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (ev: SpeechRecognitionEvent) => {
      const text = ev.results[0]?.[0]?.transcript ?? '';
      setInstruction((prev) => (prev ? `${prev} ${text}` : text));
      setListening(false);
      setStatus(`語音：${text}`);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  function editorUrl(file: string, line: number): string {
    return `vscode://file/${file}:${line}`;
  }

  async function onUndo() {
    if (!sessionId) return;
    const result = await undoPatch(sessionId);
    setStatus(result.undone ? '已 undo' : '無可還原的 patch');
  }

  async function onToggleFreeze() {
    if (!sessionId) return;
    const next = !frozen;
    await setFrozen(sessionId, next);
    setFrozenState(next);
  }

  const embedMaxSize = Math.max(viewportWidth, viewportHeight);
  const embedSrc = deviceId
    ? `${wsScrcpyBaseUrl()}/embed.html?device=${encodeURIComponent(deviceId)}&audio=false&maxSize=${embedMaxSize}`
    : '';

  function isFullScreenChrome(el: UiElement): boolean {
    const [x1, y1, x2, y2] = el.bounds;
    const area = (x2 - x1) * (y2 - y1);
    const screen = deviceSize.width * deviceSize.height;
    const name = el.class ?? '';
    return area > screen * 0.85 && /FrameLayout|DecorView|LinearLayout/.test(name) && !el.resourceId;
  }

  const highlights = selected.filter((el) => !isFullScreenChrome(el));

  async function onToggleStreamMode() {
    if (useEmbed) {
      setUseEmbed(false);
      setStatus('已切換 screencap 備援');
      return;
    }
    const ok = await refreshStreamStatus();
    if (!ok) {
      setStatus('ws-scrcpy 未啟動，請執行 npm run dev:stream');
      return;
    }
    setEmbedEpoch((n) => n + 1);
    setUseEmbed(true);
    setStatus('已切換 ws-scrcpy embed');
  }

  function onEmbedError() {
    setUseEmbed(false);
    setStatus('ws-scrcpy 載入失敗，已切換為 screencap 備援');
  }

  return (
    <div className="app">
      <main className="main">
        <div className="toolbar">
          <label>
            裝置
            <select value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={connect}>
            連線
          </button>
          <button
            type="button"
            className={!designMode ? 'active' : ''}
            onClick={() => setDesignMode(false)}
          >
            操作
          </button>
          <button
            type="button"
            className={designMode ? 'active' : ''}
            onClick={() => setDesignMode(true)}
          >
            Design Mode
          </button>
          {designMode && (
            <>
              <button
                type="button"
                className={selectTool === 'click' ? 'active' : ''}
                onClick={() => setSelectTool('click')}
              >
                點選
              </button>
              <button
                type="button"
                className={selectTool === 'region' ? 'active' : ''}
                onClick={() => setSelectTool('region')}
              >
                框選
              </button>
            </>
          )}
          <button type="button" className={frozen ? 'active' : ''} onClick={onToggleFreeze}>
            {frozen ? '已凍結' : '凍結畫面'}
          </button>
          <button
            type="button"
            className={useEmbed ? 'active' : ''}
            onClick={() => void onToggleStreamMode()}
            title={
              embedAvailable === false
                ? '需另開終端執行 npm run dev:stream'
                : 'screencap 不需額外服務；embed 畫質較好'
            }
          >
            {useEmbed ? 'ws-scrcpy embed' : 'screencap 備援'}
          </button>
          {embedAvailable === false && useEmbed && (
            <span className="status warn">ws-scrcpy 未運行 → 請 npm run dev:stream 或改用 screencap</span>
          )}
          {embedAvailable === true && useEmbed && !sessionId && (
            <span className="status warn">請先按「連線」以載入 embed 串流</span>
          )}
          {!designMode && sessionId && (
            <span className="status">
              {useEmbed ? 'embed 模式：可直接在畫面上操作' : '點擊 / 拖曳滑動模擬器'}
            </span>
          )}
          <label className="viewport-control">
            大小
            <input
              type="range"
              min={VIEWPORT_MIN}
              max={VIEWPORT_MAX}
              step={10}
              value={viewportWidth}
              onChange={(e) => setViewportWidthPersisted(Number(e.target.value))}
            />
            <span className="mono">
              {viewportWidth}×{viewportHeight}
            </span>
          </label>
          <span className="status">{status}</span>
        </div>

        {!designMode && sessionId && (
          <div className="toolbar input-bar">
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="輸入文字送到模擬器（需焦點在輸入框）"
              style={{ flex: 1, minWidth: 200 }}
              onKeyDown={(e) => e.key === 'Enter' && onSendText()}
            />
            <button type="button" onClick={onSendText}>
              送出文字
            </button>
          </div>
        )}

        <div className="stream-shell" ref={shellRef} style={streamSizeStyle}>
          {useEmbed && sessionId && embedAvailable ? (
            <iframe
              key={`${deviceId}-${embedEpoch}-${viewportWidth}`}
              title="emulator"
              src={embedSrc}
              style={embedIframeStyle}
              allow="autoplay; fullscreen"
              onLoad={measureDisplay}
              onError={onEmbedError}
            />
          ) : useEmbed && sessionId && embedAvailable === false ? (
            <div
              style={{
                ...streamSizeStyle,
                display: 'grid',
                placeItems: 'center',
                padding: 16,
                color: '#aaa',
                textAlign: 'center',
              }}
            >
              ws-scrcpy 未啟動
              <br />
              <span className="mono" style={{ fontSize: 12 }}>
                npm run dev:stream
              </span>
            </div>
          ) : sessionId ? (
            <img ref={imgRef} alt="emulator" style={streamMediaStyle} onLoad={measureDisplay} />
          ) : (
            <div
              style={{
                ...streamSizeStyle,
                display: 'grid',
                placeItems: 'center',
                color: '#666',
              }}
            >
              請先連線
            </div>
          )}

          <div
            className="resize-handle"
            title="拖曳調整模擬器大小"
            onPointerDown={onResizeHandleDown}
            role="presentation"
          />

          {sessionId && !useEmbed && (
            <div
              className={`overlay ${designMode ? (selectTool === 'region' ? 'region' : '') : 'control'}`}
              onClick={designMode ? onOverlayClick : undefined}
              onPointerDown={designMode ? onOverlayPointerDown : onControlPointerDown}
              onPointerMove={designMode ? onOverlayPointerMove : undefined}
              onPointerUp={designMode ? onOverlayPointerUp : onControlPointerUp}
              role="presentation"
            />
          )}

          {sessionId && useEmbed && designMode && (
            <div
              className={`overlay ${selectTool === 'region' ? 'region' : ''}`}
              onClick={onOverlayClick}
              onPointerDown={onOverlayPointerDown}
              onPointerMove={onOverlayPointerMove}
              onPointerUp={onOverlayPointerUp}
              role="presentation"
            />
          )}

          {regionPreview && (
            <div
              className="region-box"
              style={{
                position: 'absolute',
                left: Math.min(regionPreview.x1, regionPreview.x2),
                top: Math.min(regionPreview.y1, regionPreview.y2),
                width: Math.abs(regionPreview.x2 - regionPreview.x1),
                height: Math.abs(regionPreview.y2 - regionPreview.y1),
              }}
            />
          )}

          {highlights.map((el, i) => (
            <div
              key={`${el.resourceId ?? el.class}-${i}`}
              className="highlight"
              style={boundsToStyle(el.bounds, display, deviceSize)}
            />
          ))}
        </div>
      </main>

      <aside className="sidebar panel">
        <h3>Inspector</h3>
        {selected.length === 0 && <p className="status">點選畫面元件（Shift+點 多選）</p>}
        {selected.map((el, i) => (
          <div key={i} className="card">
            <div>
              <span className="badge">{el.class ?? 'View'}</span>
            </div>
            {el.resourceId && <div className="mono">id: {el.resourceId}</div>}
            {el.text && <div>text: {el.text}</div>}
            <div className="mono">bounds: [{el.bounds.join(', ')}]</div>
          </div>
        ))}

        <h3>原始碼</h3>
        {sources.length === 0 && <p className="status">設定 projectRoot 後可映射 layout</p>}
        {sources.map((loc, i) => (
          <div key={i} className="card">
            <div className="mono">
              <a href={editorUrl(loc.file, loc.line)} title="在編輯器開啟">
                {loc.file}:{loc.line}
              </a>
              {loc.kind === 'style' && <span className="badge">style</span>}
            </div>
            <pre className="mono">{loc.snippet}</pre>
          </div>
        ))}

        <h3>NL 編輯 {llmEnabled ? '(LLM)' : '(啟發式)'}</h3>
        <label className="status" style={{ display: 'block', marginBottom: 8 }}>
          Android 專案根目錄
          <input
            value={projectRoot}
            onChange={(e) => setProjectRoot(e.target.value)}
            placeholder="/path/to/android-app"
            style={{ width: '100%', marginTop: 4 }}
          />
        </label>
        <label className="status" style={{ display: 'block', marginBottom: 8 }}>
          Package（apply 後重啟）
          <input
            value={packageName}
            onChange={(e) => setPackageName(e.target.value)}
            placeholder="com.adm.demo"
            style={{ width: '100%', marginTop: 4 }}
          />
        </label>
        <button type="button" onClick={onSaveConfig} style={{ marginBottom: 8 }}>
          儲存 projectRoot
        </button>
        <textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="例：按鈕改紅色、padding 加大"
          rows={3}
          style={{ width: '100%' }}
        />
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={onVoiceInput} className={listening ? 'active' : ''}>
            {listening ? '聆聽中…' : '語音'}
          </button>
          <button type="button" className="primary" onClick={onPropose}>
            產生 patch
          </button>
          <button type="button" onClick={onApply} disabled={!patchId}>
            套用 + 重裝
          </button>
          <button type="button" onClick={onUndo}>
            Undo
          </button>
        </div>
        {diff && (
          <pre className="mono diff" style={{ marginTop: 8 }}>
            {diff}
          </pre>
        )}
      </aside>
    </div>
  );
}
