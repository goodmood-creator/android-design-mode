import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import type { SourceLocation } from '@adm/shared';

async function walk(dir: string, acc: string[] = []): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'build', '.gradle'].includes(entry.name)) continue;
      await walk(full, acc);
    } else acc.push(full);
  }
  return acc;
}

function lineSnippet(content: string, line: number, context = 2): string {
  const lines = content.split('\n');
  const start = Math.max(0, line - 1 - context);
  const end = Math.min(lines.length, line + context);
  return lines.slice(start, end).join('\n');
}

export class AndroidSourceIndexer {
  private projectRoot: string | null = null;
  private fileCache = new Map<string, string>();

  setProjectRoot(root: string): void {
    this.projectRoot = root;
    this.fileCache.clear();
  }

  getProjectRoot(): string | null {
    return this.projectRoot;
  }

  private async read(file: string): Promise<string> {
    const cached = this.fileCache.get(file);
    if (cached) return cached;
    const content = await readFile(file, 'utf8');
    this.fileCache.set(file, content);
    return content;
  }

  private idName(resourceId?: string): string | null {
    if (!resourceId) return null;
    const idx = resourceId.indexOf('/id/');
    if (idx >= 0) return resourceId.slice(idx + 4);
    const parts = resourceId.split(':');
    return parts[parts.length - 1]?.replace(/^id\//, '') ?? null;
  }

  async mapResourceId(resourceId?: string): Promise<SourceLocation[]> {
    if (!this.projectRoot || !resourceId) return [];
    const idName = this.idName(resourceId);
    if (!idName) return [];

    const files = await walk(this.projectRoot);
    const locations: SourceLocation[] = [];

    for (const file of files) {
      const ext = path.extname(file);
      if (!['.xml', '.kt', '.java'].includes(ext)) continue;
      const content = await this.read(file);
      const patterns = [
        new RegExp(`@\\+id/${idName}\\b`),
        new RegExp(`@id/${idName}\\b`),
        new RegExp(`R\\.id\\.${idName}\\b`),
        new RegExp(`"${idName}"`),
      ];
      const lines = content.split('\n');
      lines.forEach((line, i) => {
        if (patterns.some((p) => p.test(line))) {
          let kind: SourceLocation['kind'] = 'layout_xml';
          if (ext === '.kt') kind = file.includes('/res/') ? 'values' : 'compose_kt';
          if (ext === '.java') kind = 'java';
          if (file.includes('/values/')) kind = 'values';
          if (file.includes('/drawable')) kind = 'drawable';
          locations.push({
            file,
            line: i + 1,
            snippet: lineSnippet(content, i + 1),
            kind,
          });
        }
      });
    }

    return locations.slice(0, 20);
  }

  async mapTestTag(testTag: string): Promise<SourceLocation[]> {
    if (!this.projectRoot) return [];
    const files = await walk(this.projectRoot);
    const locations: SourceLocation[] = [];
    const pattern = new RegExp(`testTag\\s*=\\s*["']${testTag}["']`);

    for (const file of files.filter((f) => f.endsWith('.kt'))) {
      const content = await this.read(file);
      const lines = content.split('\n');
      lines.forEach((line, i) => {
        if (pattern.test(line)) {
          locations.push({
            file,
            line: i + 1,
            snippet: lineSnippet(content, i + 1),
            kind: 'compose_kt',
          });
        }
      });
    }
    return locations;
  }

  async mapStyleReferences(styleName: string): Promise<SourceLocation[]> {
    if (!this.projectRoot) return [];
    const files = await walk(this.projectRoot);
    const locations: SourceLocation[] = [];
    const stylePattern = new RegExp(`name=["']${styleName}["']`);
    const refPattern = new RegExp(`@style/${styleName}\\b`);

    for (const file of files.filter((f) => f.endsWith('.xml'))) {
      const content = await this.read(file);
      const lines = content.split('\n');
      lines.forEach((line, i) => {
        if (stylePattern.test(line) || refPattern.test(line)) {
          locations.push({
            file,
            line: i + 1,
            snippet: lineSnippet(content, i + 1),
            kind: file.includes('/values/') ? 'style' : 'layout_xml',
          });
        }
      });
    }
    return locations.slice(0, 15);
  }

  async mapElementToSource(resourceId?: string, contentDesc?: string): Promise<SourceLocation[]> {
    const byId = await this.mapResourceId(resourceId);
    if (byId.length) {
      const primary = byId.find((l) => l.kind === 'layout_xml') ?? byId[0];
      const styleMatch = primary.snippet.match(/style="@style\/([^"]+)"/);
      if (styleMatch) {
        const styles = await this.mapStyleReferences(styleMatch[1]);
        const seen = new Set(byId.map((l) => `${l.file}:${l.line}`));
        for (const s of styles) {
          const key = `${s.file}:${s.line}`;
          if (!seen.has(key)) byId.push(s);
        }
      }
      return byId;
    }
    if (contentDesc) return this.mapTestTag(contentDesc);
    return [];
  }
}
