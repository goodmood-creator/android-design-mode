export interface UiElement {
  key?: string;
  class?: string;
  resourceId?: string;
  text?: string;
  contentDesc?: string;
  bounds: [number, number, number, number];
  center: [number, number];
  interactions?: string[];
  state?: string[];
  offScreen?: boolean;
  children?: UiElement[];
}

export interface SourceLocation {
  file: string;
  line: number;
  column?: number;
  snippet: string;
  kind: 'layout_xml' | 'compose_kt' | 'style' | 'drawable' | 'values' | 'kotlin' | 'java';
}

export interface DeviceInfo {
  id: string;
  model?: string;
  state: string;
}

export interface DeviceSize {
  width: number;
  height: number;
}

export interface EditRequest {
  instruction: string;
  elements: UiElement[];
  sources: SourceLocation[];
  screenshotCrop?: string;
}

export interface PatchProposal {
  patchId: string;
  diff: string;
  affectedFiles: string[];
  summary: string;
}

export interface SelectionContext {
  selectedElements: UiElement[];
  sourceLocations: SourceLocation[];
  layoutContext: {
    parent?: UiElement;
    siblings: UiElement[];
  };
  screenshotCrop?: string;
  instructionQueue: string[];
}

export interface StreamSession {
  sessionId: string;
  deviceId: string;
  deviceSize: DeviceSize;
}

export function parseBounds(raw: string): [number, number, number, number] | null {
  const match = raw.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
}

export function parseCenter(raw: string): [number, number] | null {
  const match = raw.match(/\[(\d+),(\d+)\]/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2])];
}

export function pointInBounds(x: number, y: number, bounds: [number, number, number, number]): boolean {
  return x >= bounds[0] && x <= bounds[2] && y >= bounds[1] && y <= bounds[3];
}

export function boundsArea(bounds: [number, number, number, number]): number {
  return Math.max(0, bounds[2] - bounds[0]) * Math.max(0, bounds[3] - bounds[1]);
}
