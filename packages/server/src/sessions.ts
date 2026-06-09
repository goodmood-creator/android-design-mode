import { v4 as uuidv4 } from 'uuid';
import type { DeviceSize, StreamSession, UiElement } from '@adm/shared';
import { getDeviceSize } from '@adm/stream';

export interface SessionState {
  session: StreamSession;
  selectedElements: UiElement[];
  projectRoot?: string;
  packageName?: string;
}

export class SessionManager {
  private sessions = new Map<string, SessionState>();

  async create(deviceId: string): Promise<SessionState> {
    const deviceSize = await getDeviceSize(deviceId);
    const sessionId = uuidv4();
    const state: SessionState = {
      session: { sessionId, deviceId, deviceSize },
      selectedElements: [],
    };
    this.sessions.set(sessionId, state);
    return state;
  }

  get(sessionId: string): SessionState | undefined {
    return this.sessions.get(sessionId);
  }

  setProjectRoot(sessionId: string, projectRoot: string): void {
    const s = this.sessions.get(sessionId);
    if (s) s.projectRoot = projectRoot;
  }

  setPackageName(sessionId: string, packageName: string): void {
    const s = this.sessions.get(sessionId);
    if (s) s.packageName = packageName;
  }

  setSelection(sessionId: string, elements: UiElement[]): void {
    const s = this.sessions.get(sessionId);
    if (s) s.selectedElements = elements;
  }

  getDeviceSize(sessionId: string): DeviceSize | undefined {
    return this.sessions.get(sessionId)?.session.deviceSize;
  }
}
