import type { PatchProposal, SourceLocation, StreamSession, UiElement } from '@adm/shared';

const API = '/api';

export async function fetchDevices(): Promise<Array<{ id: string; state: string }>> {
  const res = await fetch(`${API}/devices`);
  const data = await res.json();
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
  return res.json();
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
  return res.json();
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
  const data = await res.json();
  return data.locations ?? [];
}

export async function proposePatch(sessionId: string, instruction: string): Promise<PatchProposal> {
  const res = await fetch(`${API}/sessions/${sessionId}/propose-patch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instruction }),
  });
  return res.json();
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
  return res.json();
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
  return res.json();
}

export async function fetchLlmStatus(): Promise<{ enabled: boolean; model: string }> {
  const res = await fetch(`${API}/llm-status`);
  return res.json();
}

export async function fetchMonkeyInfo(): Promise<{
  path: string;
  startCommand: string;
  stopFile: string;
}> {
  const res = await fetch(`${API}/integrations/monkey-tester`);
  return res.json();
}

export async function stopMonkeyTest(): Promise<void> {
  await fetch(`${API}/integrations/monkey-tester/stop`, { method: 'POST' });
}

export async function undoPatch(sessionId: string): Promise<{ undone: boolean }> {
  const res = await fetch(`${API}/sessions/${sessionId}/undo`, { method: 'POST' });
  return res.json();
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
