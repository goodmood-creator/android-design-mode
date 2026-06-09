import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { v4 as uuidv4 } from 'uuid';
import type { PatchProposal, SelectionContext, SourceLocation, UiElement } from '@adm/shared';
import { runAdb } from '@adm/stream';
import { isLlmEnabled, proposeEditsWithLlm } from './llm.js';

const ALLOWED_PREFIXES = ['res/layout/', 'res/values/', 'res/drawable/', 'src/main/res/'];

function isAllowedFile(projectRoot: string, file: string): boolean {
  const rel = path.relative(projectRoot, file).replace(/\\/g, '/');
  if (rel.endsWith('.kt') || rel.endsWith('.java')) return rel.includes('/ui/') || rel.includes('/layout') || rel.includes('Activity') || rel.includes('Fragment');
  return ALLOWED_PREFIXES.some((p) => rel.includes(p));
}

interface StoredPatch {
  proposal: PatchProposal;
  replacements: Record<string, string>;
}

export class EditOrchestrator {
  private patches = new Map<string, StoredPatch>();
  private history: Array<{ patchId: string; files: Record<string, string> }> = [];
  private instructionQueue: string[] = [];

  queueInstruction(instruction: string): void {
    this.instructionQueue.push(instruction);
  }

  getInstructionQueue(): string[] {
    return [...this.instructionQueue];
  }

  clearInstructionQueue(): void {
    this.instructionQueue = [];
  }

  buildContext(
    elements: UiElement[],
    sources: SourceLocation[],
    parent?: UiElement,
    siblings: UiElement[] = [],
    screenshotCrop?: string,
  ): SelectionContext {
    return {
      selectedElements: elements,
      sourceLocations: sources,
      layoutContext: { parent, siblings },
      screenshotCrop,
      instructionQueue: this.getInstructionQueue(),
    };
  }

  async proposePatch(
    instruction: string,
    context: SelectionContext,
    projectRoot: string,
  ): Promise<PatchProposal> {
    const patchId = uuidv4();
    const primary = context.sourceLocations[0];
    const element = context.selectedElements[0];
    const affectedFiles: string[] = [];
    let diff = '';
    let summary = instruction;

    if (primary && await this.fileExists(primary.file)) {
      const content = await readFile(primary.file, 'utf8');
      const updated = this.applyHeuristicEdits(content, instruction, element);
      if (updated !== content) {
        affectedFiles.push(primary.file);
        diff = this.makeUnifiedDiff(primary.file, content, updated);
        summary = `Updated ${path.basename(primary.file)} for: ${instruction}`;
      }
    }

    if (!diff && context.sourceLocations.length > 1) {
      const fallback = context.sourceLocations[1];
      if (fallback && (await this.fileExists(fallback.file))) {
        const content = await readFile(fallback.file, 'utf8');
        const updated = this.applyHeuristicEdits(content, instruction, element);
        if (updated !== content) {
          affectedFiles.push(fallback.file);
          diff = this.makeUnifiedDiff(fallback.file, content, updated);
        }
      }
    }

    const replacements: Record<string, string> = {};
    for (const file of affectedFiles) {
      const content = await readFile(file, 'utf8');
      const updated = this.applyHeuristicEdits(content, instruction, element);
      if (updated !== content) replacements[file] = updated;
    }

    const proposal: PatchProposal = {
      patchId,
      diff: diff || `# No automatic patch generated for: ${instruction}\n# Review source locations manually.`,
      affectedFiles,
      summary,
    };
    this.patches.set(patchId, { proposal, replacements });
    return proposal;
  }

  private async fileExists(file: string): Promise<boolean> {
    try {
      await readFile(file);
      return true;
    } catch {
      return false;
    }
  }

  private idName(resourceId?: string): string | null {
    if (!resourceId) return null;
    const idx = resourceId.indexOf('/id/');
    if (idx >= 0) return resourceId.slice(idx + 4);
    const parts = resourceId.split(':');
    return parts[parts.length - 1]?.replace(/^id\//, '') ?? null;
  }

  private extractElementBlock(content: string, idName: string): { block: string; start: number; end: number } | null {
    const openRe = new RegExp(`<([\\w.]+)([^>]*android:id="@\\+id/${idName}"[^>]*)>`, 's');
    const selfCloseRe = new RegExp(`<([\\w.]+)([^>]*android:id="@\\+id/${idName}"[^>]*)\\/>`, 's');
    const selfMatch = selfCloseRe.exec(content);
    if (selfMatch?.index !== undefined) {
      return { block: selfMatch[0], start: selfMatch.index, end: selfMatch.index + selfMatch[0].length };
    }
    const openMatch = openRe.exec(content);
    if (openMatch?.index === undefined) return null;
    const tag = openMatch[1];
    const start = openMatch.index;
    const closeTag = `</${tag}>`;
    const closeIdx = content.indexOf(closeTag, start + openMatch[0].length);
    if (closeIdx < 0) return { block: openMatch[0], start, end: start + openMatch[0].length };
    const end = closeIdx + closeTag.length;
    return { block: content.slice(start, end), start, end };
  }

  private patchElementBlock(block: string, instruction: string, element?: UiElement): string {
    let updated = block;
    const lower = instruction.toLowerCase();

    if (lower.includes('紅') || lower.includes('red')) {
      if (/android:textColor=/.test(updated)) {
        updated = updated.replace(/android:textColor="[^"]*"/g, 'android:textColor="#FF0000"');
      }
      if (/android:background=/.test(updated)) {
        updated = updated.replace(/android:background="[^"]*"/g, 'android:background="#FF0000"');
      }
    }
    if (lower.includes('大') || lower.includes('larger') || lower.includes('bigger')) {
      updated = updated.replace(/android:textSize="(\d+)sp"/g, (_, n) => `android:textSize="${Number(n) + 4}sp"`);
    }
    if (lower.includes('padding') || lower.includes('間距')) {
      updated = updated.replace(/android:padding="(\d+)dp"/g, (_, n) => `android:padding="${Number(n) + 8}dp"`);
      if (!/android:padding=/.test(updated)) {
        updated = updated.replace(/(<\w+[^>]*)(\/?>)/, '$1 android:padding="16dp"$2');
      }
    }

    const quoted =
      instruction.match(/[「"']([^「」"']+)[」"']/) ??
      instruction.match(/(?:to|為|成|改成)\s+(.+)$/i);
    if (quoted && (lower.includes('文字') || lower.includes('text') || lower.includes('標題') || lower.includes('label'))) {
      const newText = quoted[1].trim();
      const textAttr = /android:text="([^"]*)"/i.exec(updated);
      if (textAttr) {
        updated = updated.replace(/android:text="[^"]*"/i, `android:text="${newText}"`);
      } else if (element?.text) {
        updated = updated.replace(/(<\w+[^>]*)(\/?>)/, `$1 android:text="${newText}"$2`);
      }
    } else if (element?.text && (lower.includes('文字') || lower.includes('text'))) {
      const textAttr = /android:text="([^"]*)"/i.exec(updated);
      if (textAttr && textAttr[1].toLowerCase() === element.text.toLowerCase()) {
        const quoted2 = instruction.match(/[「"']([^「」"']+)[」"']/);
        if (quoted2) {
          updated = updated.replace(/android:text="[^"]*"/i, `android:text="${quoted2[1]}"`);
        }
      }
    }
    return updated;
  }

  private patchStyleColor(content: string, styleName: string): string {
    const styleBlockRe = new RegExp(
      `<style\\s+name="${styleName}"[^>]*>([\\s\\S]*?)</style>`,
      'i',
    );
    return content.replace(styleBlockRe, (match, inner) => {
      if (/android:background/.test(inner)) {
        return match.replace(/<item name="android:background">[^<]*<\/item>/, '<item name="android:background">#FF0000</item>');
      }
      return match.replace(
        /(<style\s+name="[^"]+"[^>]*>)/,
        `$1\n        <item name="android:background">#FF0000</item>`,
      );
    });
  }

  private applyHeuristicEdits(content: string, instruction: string, element?: UiElement): string {
    const lower = instruction.toLowerCase();
    const idName = this.idName(element?.resourceId);

    if (idName && content.includes(`@+id/${idName}`)) {
      const slice = this.extractElementBlock(content, idName);
      if (slice) {
        const patched = this.patchElementBlock(slice.block, instruction, element);
        if (patched !== slice.block) {
          return content.slice(0, slice.start) + patched + content.slice(slice.end);
        }
      }
    }

    let updated = content;
    if (lower.includes('紅') || lower.includes('red')) {
      updated = updated.replace(/android:textColor="[^"]*"/g, 'android:textColor="#FF0000"');
      updated = updated.replace(/android:background="[^"]*"/g, 'android:background="#FF0000"');
    }
    if (lower.includes('大') || lower.includes('larger') || lower.includes('bigger')) {
      updated = updated.replace(/android:textSize="(\d+)sp"/g, (_, n) => `android:textSize="${Number(n) + 4}sp"`);
    }
    if (lower.includes('padding') || lower.includes('間距')) {
      updated = updated.replace(/android:padding="(\d+)dp"/g, (_, n) => `android:padding="${Number(n) + 8}dp"`);
    }
    return updated;
  }

  private async storeProposal(
    affectedFiles: string[],
    replacements: Record<string, string>,
    summary: string,
    instruction: string,
  ): Promise<PatchProposal> {
    const patchId = uuidv4();
    let diff = '';
    for (const file of affectedFiles) {
      if (replacements[file]) {
        const before = await readFile(file, 'utf8');
        diff += `${this.makeUnifiedDiff(file, before, replacements[file])}\n`;
      }
    }
    const proposal: PatchProposal = {
      patchId,
      diff: diff || `# patch for: ${instruction}`,
      affectedFiles,
      summary,
    };
    this.patches.set(patchId, { proposal, replacements });
    return proposal;
  }

  async proposePatchWithStyles(
    instruction: string,
    context: SelectionContext,
    projectRoot: string,
    indexer: { mapStyleReferences: (name: string) => Promise<SourceLocation[]> },
  ): Promise<PatchProposal> {
    if (isLlmEnabled()) {
      try {
        const llm = await proposeEditsWithLlm(instruction, context, projectRoot);
        if (llm?.edits.length) {
          const replacements: Record<string, string> = {};
          const affectedFiles: string[] = [];
          for (const edit of llm.edits) {
            if (!isAllowedFile(projectRoot, edit.file)) continue;
            if (!(await this.fileExists(edit.file))) continue;
            replacements[edit.file] = edit.content;
            affectedFiles.push(edit.file);
          }
          if (affectedFiles.length) {
            return await this.storeProposal(affectedFiles, replacements, `[LLM] ${llm.summary}`, instruction);
          }
        }
      } catch (err) {
        console.warn('[adm] LLM patch failed, using heuristics:', err);
      }
    }

    const proposal = await this.proposePatch(instruction, context, projectRoot);
    const lower = instruction.toLowerCase();
    const primary = context.sourceLocations[0];
    const element = context.selectedElements[0];

    if (proposal.affectedFiles.length > 0) {
      return proposal;
    }

    const styleMatch = primary?.snippet.match(/style="@style\/([^"]+)"/);
    if (styleMatch && (lower.includes('紅') || lower.includes('red') || lower.includes('color') || lower.includes('色'))) {
      const styleLocs = await indexer.mapStyleReferences(styleMatch[1]);
      const styleFile = styleLocs.find((l) => l.kind === 'style');
      if (styleFile && (await this.fileExists(styleFile.file))) {
        const content = await readFile(styleFile.file, 'utf8');
        const updated = this.patchStyleColor(content, styleMatch[1]);
        if (updated !== content) {
          const patchId = uuidv4();
          const diff = this.makeUnifiedDiff(styleFile.file, content, updated);
          const p: PatchProposal = {
            patchId,
            diff,
            affectedFiles: [styleFile.file],
            summary: `Updated style @style/${styleMatch[1]} for: ${instruction}`,
          };
          this.patches.set(patchId, { proposal: p, replacements: { [styleFile.file]: updated } });
          return p;
        }
      }
    }

    if (element?.resourceId && primary) {
      const idName = this.idName(element.resourceId);
      if (idName) {
        const content = await readFile(primary.file, 'utf8');
        const slice = this.extractElementBlock(content, idName);
        if (slice) {
          const patched = this.patchElementBlock(slice.block, instruction, element);
          if (patched !== slice.block) {
            const updated = content.slice(0, slice.start) + patched + content.slice(slice.end);
            const patchId = uuidv4();
            const diff = this.makeUnifiedDiff(primary.file, content, updated);
            const p: PatchProposal = {
              patchId,
              diff,
              affectedFiles: [primary.file],
              summary: `Updated @+id/${idName} for: ${instruction}`,
            };
            this.patches.set(patchId, { proposal: p, replacements: { [primary.file]: updated } });
            return p;
          }
        }
      }
    }

    return proposal;
  }

  private makeUnifiedDiff(file: string, before: string, after: string): string {
    const beforeLines = before.split('\n');
    const afterLines = after.split('\n');
    return [
      `--- a/${path.basename(file)}`,
      `+++ b/${path.basename(file)}`,
      `@@ -1,${beforeLines.length} +1,${afterLines.length} @@`,
      ...afterLines.map((l) => `+${l}`),
    ].join('\n');
  }

  async applyPatch(patchId: string, projectRoot: string, rebuild = false): Promise<{ applied: boolean; installExitCode?: number }> {
    const stored = this.patches.get(patchId);
    if (!stored) throw new Error(`Unknown patch: ${patchId}`);
    const { proposal, replacements } = stored;

    const backups: Record<string, string> = {};
    for (const file of proposal.affectedFiles) {
      if (!isAllowedFile(projectRoot, file)) {
        throw new Error(`File not in allowlist: ${file}`);
      }
      const before = await readFile(file, 'utf8');
      backups[file] = before;
      const after = replacements[file] ?? this.extractAfterFromDiff(before, proposal.diff) ?? before;
      await writeFile(file, after, 'utf8');
    }

    this.history.push({ patchId, files: backups });

    let installExitCode: number | undefined;
    if (rebuild) {
      installExitCode = await this.runGradleInstall(projectRoot);
    }
    return { applied: proposal.affectedFiles.length > 0, installExitCode };
  }

  getProposal(patchId: string): PatchProposal | undefined {
    return this.patches.get(patchId)?.proposal;
  }

  private extractAfterFromDiff(before: string, diff: string): string | null {
    const plusLines = diff.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++'));
    if (!plusLines.length) return null;
    return plusLines.map((l) => l.slice(1)).join('\n');
  }

  async undoLast(): Promise<boolean> {
    const entry = this.history.pop();
    if (!entry) return false;
    for (const [file, content] of Object.entries(entry.files)) {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, content, 'utf8');
    }
    return true;
  }

  private runGradleInstall(projectRoot: string): Promise<number> {
    const androidHome =
      process.env.ANDROID_HOME ??
      process.env.ANDROID_SDK_ROOT ??
      `${process.env.HOME ?? ''}/Library/Android/sdk`;
    return new Promise((resolve) => {
      const proc = spawn('./gradlew', [':app:installDebug'], {
        cwd: projectRoot,
        shell: true,
        stdio: 'ignore',
        env: { ...process.env, ANDROID_HOME: androidHome, ANDROID_SDK_ROOT: androidHome },
      });
      proc.on('close', (code) => resolve(code ?? 1));
    });
  }

  async relaunchApp(deviceId: string, packageName: string): Promise<void> {
    await runAdb(deviceId, ['shell', 'am', 'force-stop', packageName]);
    await runAdb(deviceId, ['shell', 'monkey', '-p', packageName, '-c', 'android.intent.category.LAUNCHER', '1']);
  }
}
