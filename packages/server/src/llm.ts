import type { SelectionContext } from '@adm/shared';

export interface LlmEdit {
  file: string;
  content: string;
}

export interface LlmPatchResult {
  edits: LlmEdit[];
  summary: string;
}

export function isLlmEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim() || process.env.ADM_LLM_API_KEY?.trim());
}

function apiKey(): string {
  return (process.env.ADM_LLM_API_KEY ?? process.env.OPENAI_API_KEY ?? '').trim();
}

function baseUrl(): string {
  const raw = process.env.ADM_LLM_BASE_URL?.trim() || 'https://api.openai.com/v1';
  return raw.replace(/\/$/, '');
}

function model(): string {
  return process.env.ADM_LLM_MODEL?.trim() || 'gpt-4o-mini';
}

export async function proposeEditsWithLlm(
  instruction: string,
  context: SelectionContext,
  projectRoot: string,
): Promise<LlmPatchResult | null> {
  if (!isLlmEnabled()) return null;

  const files = context.sourceLocations.slice(0, 3).map((loc) => ({
    path: loc.file,
    line: loc.line,
    kind: loc.kind,
    snippet: loc.snippet,
  }));

  const elements = context.selectedElements.map((el) => ({
    resourceId: el.resourceId,
    class: el.class,
    text: el.text,
    bounds: el.bounds,
  }));

  const system = `You are an Android UI editor. Given selected UI elements and source snippets, produce file edits for a native Android project.
Rules:
- Only edit layout XML under res/layout, values XML under res/values, or clearly UI-related Kotlin if shown.
- Return JSON only: { "summary": string, "edits": [{ "file": "absolute path", "content": "full new file content" }] }
- projectRoot: ${projectRoot}
- Keep valid XML/Kotlin syntax. Minimal focused changes.`;

  const user = JSON.stringify({ instruction, elements, files, projectRoot }, null, 2);

  const res = await fetch(`${baseUrl()}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey()}`,
    },
    body: JSON.stringify({
      model: model(),
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM API ${res.status}: ${err.slice(0, 500)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) return null;

  const parsed = JSON.parse(text) as { summary?: string; edits?: LlmEdit[] };
  if (!parsed.edits?.length) return null;

  return {
    summary: parsed.summary ?? instruction,
    edits: parsed.edits.filter((e) => e.file && e.content),
  };
}
