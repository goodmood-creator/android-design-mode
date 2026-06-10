import type { PatchProposal, SourceLocation, StreamSession, UiElement } from '@adm/shared';

const API = '/api';

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text.trim()) {
    if (res.status === 502 || res.status === 504 || res.status === 0) {
      throw new Error('後端服務未啟動，請執行 npm run dev 或 npm run dev:server（:3847）');
    }
    throw new Error(`後端回傳空內容（HTTP ${res.status || '無法連線'}）`);
  }
  let data: T;
  try {
    data = JSON.parse(text) as T;
  } catch {
    throw new Error(`後端回應非 JSON：${text.slice(0, 120)}`);
  }
  if (!res.ok) {
    const err = (data as { error?: string }).error ?? `HTTP ${res.status}`;
    throw new Error(err);
  }
  return data;
}

export async function fetchHealth(): Promise<{ ok: boolean }> {
  const res = await fetch(`${API}/health`);
  return parseJsonResponse(res);
}

export async function fetchDevices(): Promise<Array<{ id: string; state: string }>> {
  const res = await fetch(`${API}/devices`);
  const data = await parseJsonResponse<{ devices?: Array<{ id: string; state: string }> }>(res);
  return data.devices ?? [];
}

export async function createSession(deviceId: string): Promise<{
  session: StreamSession;
  selectedElements: UiElement[];
}> {
  const res = await fetch(`${API}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId }),
  });
  return parseJsonResponse(res);
}

export async function configureSession(
  sessionId: string,
  config: { projectRoot?: string; packageName?: string },
): Promise<void> {
  await fetch(`${API}/sessions/${sessionId}/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
}

export interface DisplayRect {
  offsetX: number;
  offsetY: number;
  displayWidth: number;
  displayHeight: number;
}

export interface HitTestResult {
  element: UiElement | null;
  selected: UiElement[];
  ancestors: UiElement[];
  siblings: UiElement[];
  sources: SourceLocation[];
  devicePoint: { x: number; y: number };
}

export async function hitTest(
  sessionId: string,
  x: number,
  y: number,
  display: DisplayRect,
  multi = false,
): Promise<HitTestResult> {
  const res = await fetch(`${API}/sessions/${sessionId}/hit-test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ x, y, display, multi }),
  });
  return parseJsonResponse(res);
}

export async function mapToSource(
  sessionId: string,
  resourceId?: string,
  contentDesc?: string,
): Promise<SourceLocation[]> {
  const res = await fetch(`${API}/sessions/${sessionId}/map-source`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceId, contentDesc }),
  });
  const data = await parseJsonResponse<{ locations?: SourceLocation[] }>(res);
  return data.locations ?? [];
}

export async function proposePatch(sessionId: string, instruction: string): Promise<PatchProposal> {
  const res = await fetch(`${API}/sessions/${sessionId}/propose-patch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instruction }),
  });
  return parseJsonResponse(res);
}

export async function setFrozen(sessionId: string, frozen: boolean): Promise<void> {
  await fetch(`${API}/sessions/${sessionId}/freeze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ frozen }),
  });
}

export async function regionSelect(
  sessionId: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  display: DisplayRect,
): Promise<{ selected: UiElement[]; sources: SourceLocation[] }> {
  const res = await fetch(`${API}/sessions/${sessionId}/region-select`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ x1, y1, x2, y2, display }),
  });
  return parseJsonResponse(res);
}

export async function applyPatch(
  sessionId: string,
  patchId: string,
  rebuild = true,
): Promise<{
  applied: boolean;
  installExitCode?: number;
  layoutChanges?: Array<{ resourceId?: string; text?: string }>;
}> {
  const res = await fetch(`${API}/sessions/${sessionId}/apply-patch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patchId, rebuild }),
  });
  return parseJsonResponse(res);
}

export async function fetchLlmStatus(): Promise<{ enabled: boolean; model: string }> {
  const res = await fetch(`${API}/llm-status`);
  return parseJsonResponse(res);
}

export async function undoPatch(sessionId: string): Promise<{ undone: boolean }> {
  const res = await fetch(`${API}/sessions/${sessionId}/undo`, { method: 'POST' });
  return parseJsonResponse(res);
}

export async function sendTap(
  sessionId: string,
  x: number,
  y: number,
  display: DisplayRect,
): Promise<void> {
  await fetch(`${API}/sessions/${sessionId}/input/tap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ x, y, display }),
  });
}

export async function sendSwipe(
  sessionId: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  display: DisplayRect,
  durationMs = 300,
): Promise<void> {
  await fetch(`${API}/sessions/${sessionId}/input/swipe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ x1, y1, x2, y2, display, durationMs }),
  });
}

export async function sendText(sessionId: string, text: string): Promise<void> {
  await fetch(`${API}/sessions/${sessionId}/input/text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
}
