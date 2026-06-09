import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { v4 as uuidv4 } from 'uuid';
import type { PatchProposal, SelectionContext, SourceLocation, UiElement } from '@adm/shared';
import { runAdb } from '@adm/stream';

const ALLOWED_PREFIXES = ['res/layout/', 'res/values/', 'res/drawable/', 'src/main/res/'];

function isAllowedFile(projectRoot: string, file: string): boolean {
  const rel = path.relative(projectRoot, file).replace(/\\/g, '/');
  if (rel.endsWith('.kt') || rel.endsWith('.java')) return rel.includes('/ui/') || rel.includes('/layout') || rel.includes('Activity') || rel.includes('Fragment');
  return ALLOWED_PREFIXES.some((p) => rel.includes(p));
}

export class EditOrchestrator {
  private patches = new Map<string, PatchProposal>();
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

    const proposal: PatchProposal = {
      patchId,
      diff: diff || `# No automatic patch generated for: ${instruction}\n# Review source locations manually.`,
      affectedFiles,
      summary,
    };
    this.patches.set(patchId, proposal);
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

  private applyHeuristicEdits(content: string, instruction: string, element?: UiElement): string {
    let updated = content;
    const lower = instruction.toLowerCase();

    if (lower.includes('紅') || lower.includes('red')) {
      updated = updated.replace(/android:textColor="[^"]*"/g, 'android:textColor="#FF0000"');
      updated = updated.replace(/android:background="[^"]*"/g, 'android:background="#FF0000"');
    }
    if (lower.includes('大') || lower.includes('larger') || lower.includes('bigger')) {
      updated = updated.replace(/android:textSize="(\d+)sp"/g, (_, n) => `android:textSize="${Number(n) + 4}sp"`);
    }
    if (lower.includes('padding') || lower.includes('間距')) {
      updated = updated.replace(/android:padding="(\d+)dp"/g, (_, n) => `android:padding="${Number(n) + 8}dp"`);
      if (!/android:padding=/.test(updated)) {
        updated = updated.replace(/<(\w+)([^>]*)(\/?)>/, '<$1$2 android:padding="16dp"$3>');
      }
    }
    if (element?.text && (lower.includes('文字') || lower.includes('text'))) {
      const quoted = instruction.match(/[「"']([^「」"']+)[」"']/);
      if (quoted) {
        updated = updated.replace(
          new RegExp(`android:text="${element.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`),
          `android:text="${quoted[1]}"`,
        );
      }
    }
    return updated;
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
    const proposal = this.patches.get(patchId);
    if (!proposal) throw new Error(`Unknown patch: ${patchId}`);

    const backups: Record<string, string> = {};
    for (const file of proposal.affectedFiles) {
      if (!isAllowedFile(projectRoot, file)) {
        throw new Error(`File not in allowlist: ${file}`);
      }
      const before = await readFile(file, 'utf8');
      backups[file] = before;
      const after = this.extractAfterFromDiff(before, proposal.diff) ?? before;
      await writeFile(file, after, 'utf8');
    }

    this.history.push({ patchId, files: backups });

    let installExitCode: number | undefined;
    if (rebuild) {
      installExitCode = await this.runGradleInstall(projectRoot);
    }
    return { applied: proposal.affectedFiles.length > 0, installExitCode };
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
