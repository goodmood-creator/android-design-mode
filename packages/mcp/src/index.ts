#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API_BASE = process.env.ADM_API_URL ?? 'http://127.0.0.1:3847/api';

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}

const server = new McpServer({ name: 'android-design-mode', version: '0.1.0' });

server.tool('list_devices', 'List connected ADB devices', {}, async () => {
  const data = await api<{ devices: Array<{ id: string; state: string }> }>('/devices');
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
});

server.tool(
  'create_session',
  'Create emulator streaming session',
  { deviceId: z.string() },
  async ({ deviceId }) => {
    const data = await api('/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  'configure_session',
  'Set projectRoot and packageName for a session',
  {
    sessionId: z.string(),
    projectRoot: z.string(),
    packageName: z.string().optional(),
  },
  async ({ sessionId, projectRoot, packageName }) => {
    const data = await api(`/sessions/${sessionId}/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectRoot, packageName }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  'get_layout',
  'Dump UI hierarchy from emulator session',
  { sessionId: z.string(), diffOnly: z.boolean().optional() },
  async ({ sessionId }) => {
    const data = await api(`/sessions/${sessionId}/layout`);
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  'hit_test',
  'Hit test UI element at device coordinates',
  { sessionId: z.string(), x: z.number(), y: z.number(), multi: z.boolean().optional() },
  async ({ sessionId, x, y, multi }) => {
    const data = await api(`/sessions/${sessionId}/hit-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ x, y, multi }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  'map_to_source',
  'Map resourceId to Android project source files',
  {
    sessionId: z.string().optional(),
    projectRoot: z.string().optional(),
    resourceId: z.string().optional(),
    contentDesc: z.string().optional(),
  },
  async ({ sessionId, projectRoot, resourceId, contentDesc }) => {
    const path = sessionId ? `/sessions/${sessionId}/map-source` : '/map-source';
    const data = await api(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceId, contentDesc, projectRoot }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  'get_selection_context',
  'Get current Design Mode selection context for agent',
  { sessionId: z.string() },
  async ({ sessionId }) => {
    const data = await api(`/sessions/${sessionId}/selection-context`);
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  'propose_patch',
  'Generate patch from natural language instruction',
  { sessionId: z.string(), instruction: z.string() },
  async ({ sessionId, instruction }) => {
    const data = await api(`/sessions/${sessionId}/propose-patch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instruction }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  'apply_patch',
  'Apply confirmed patch and optionally rebuild',
  { sessionId: z.string(), patchId: z.string(), rebuild: z.boolean().optional() },
  async ({ sessionId, patchId, rebuild }) => {
    const data = await api(`/sessions/${sessionId}/apply-patch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patchId, rebuild: rebuild ?? true }),
    });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
