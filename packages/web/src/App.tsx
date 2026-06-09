import { useCallback, useEffect, useRef, useState } from 'react';
import type { SourceLocation, UiElement } from '@adm/shared';
import {
  configureSession,
  createSession,
  fetchDevices,
  hitTest,
  proposePatch,
  setFrozen,
  type DisplayRect,
  type HitTestResult,
} from './api';

const WS_SCRCPY_URL = import.meta.env.VITE_WS_SCRCPY_URL ?? 'http://localhost:8000';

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
  const [designMode, setDesignMode] = useState(true);
  const [frozen, setFrozenState] = useState(false);
  const [selected, setSelected] = useState<UiElement[]>([]);
  const [sources, setSources] = useState<SourceLocation[]>([]);
  const [projectRoot, setProjectRoot] = useState('');
  const [instruction, setInstruction] = useState('');
  const [diff, setDiff] = useState('');
  const [status, setStatus] = useState('選擇裝置並建立 session');
  const [useEmbed, setUseEmbed] = useState(true);

  const shellRef = useRef<HTMLDivElement>(null);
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
    if (useEmbed) {
      setDisplay({
        offsetX: 0,
        offsetY: 0,
        displayWidth: rect.width,
        displayHeight: rect.height,
      });
    } else if (img) {
      const imgRect = img.getBoundingClientRect();
      setDisplay({
        offsetX: imgRect.left - rect.left,
        offsetY: imgRect.top - rect.top,
        displayWidth: imgRect.width,
        displayHeight: imgRect.height,
      });
    }
  }, [useEmbed]);

  useEffect(() => {
    fetchDevices()
      .then((list) => {
        setDevices(list);
        if (list[0]) setDeviceId(list[0].id);
      })
      .catch((e) => setStatus(`adb 錯誤: ${e}`));
  }, []);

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
    setStatus(`已連線 ${deviceId}`);
  }

  async function onOverlayClick(e: React.MouseEvent) {
    if (!designMode || !sessionId) return;
    const rect = shellRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setStatus('hit-test…');
    const result: HitTestResult = await hitTest(sessionId, x, y, display, e.shiftKey);
    setSelected(result.selected);
    setSources(result.sources);
    setStatus(
      result.element
        ? `選中 ${result.element.resourceId ?? result.element.class ?? 'node'}`
        : '未命中元件',
    );
  }

  async function onSaveConfig() {
    if (!sessionId || !projectRoot) return;
    await configureSession(sessionId, { projectRoot });
    setStatus('已設定 projectRoot');
  }

  async function onPropose() {
    if (!sessionId || !instruction) return;
    const proposal = await proposePatch(sessionId, instruction);
    setDiff(proposal.diff);
    setStatus(proposal.summary);
  }

  async function onToggleFreeze() {
    if (!sessionId) return;
    const next = !frozen;
    await setFrozen(sessionId, next);
    setFrozenState(next);
  }

  const embedSrc = deviceId ? `${WS_SCRCPY_URL}/embed.html?device=${encodeURIComponent(deviceId)}` : '';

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
            className={designMode ? 'active' : ''}
            onClick={() => setDesignMode((v) => !v)}
          >
            Design Mode
          </button>
          <button type="button" className={frozen ? 'active' : ''} onClick={onToggleFreeze}>
            {frozen ? '已凍結' : '凍結畫面'}
          </button>
          <button type="button" onClick={() => setUseEmbed((v) => !v)}>
            {useEmbed ? 'ws-scrcpy embed' : 'screencap 備援'}
          </button>
          <span className="status">{status}</span>
        </div>

        <div className="stream-shell" ref={shellRef}>
          {useEmbed && sessionId ? (
            <iframe
              title="emulator"
              src={embedSrc}
              style={{ width: 360, height: 780, border: 0, display: 'block' }}
              onLoad={measureDisplay}
            />
          ) : sessionId ? (
            <img ref={imgRef} alt="emulator" style={{ maxWidth: 360 }} onLoad={measureDisplay} />
          ) : (
            <div style={{ width: 360, height: 780, display: 'grid', placeItems: 'center', color: '#666' }}>
              請先連線
            </div>
          )}

          {designMode && sessionId && (
            <div className="overlay" onClick={onOverlayClick} role="presentation" />
          )}

          {selected.map((el, i) => (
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
              {loc.file}:{loc.line}
            </div>
            <pre className="mono">{loc.snippet}</pre>
          </div>
        ))}

        <h3>NL 編輯（stub）</h3>
        <label className="status" style={{ display: 'block', marginBottom: 8 }}>
          Android 專案根目錄
          <input
            value={projectRoot}
            onChange={(e) => setProjectRoot(e.target.value)}
            placeholder="/path/to/android-app"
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
        <button type="button" className="primary" onClick={onPropose} style={{ marginTop: 8 }}>
          產生 patch（mock）
        </button>
        {diff && (
          <pre className="mono diff" style={{ marginTop: 8 }}>
            {diff}
          </pre>
        )}
      </aside>
    </div>
  );
}
