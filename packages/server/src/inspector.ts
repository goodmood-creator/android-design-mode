import {
  boundsArea,
  parseBounds,
  parseCenter,
  pointInBounds,
  type UiElement,
} from '@adm/shared';
import { runAdb, runAdbBinary } from '@adm/stream';
import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  allowBooleanAttributes: true,
});

function attr(node: Record<string, unknown>, name: string): string | undefined {
  const value = node[name];
  return typeof value === 'string' ? value : undefined;
}

function flattenNodes(node: Record<string, unknown>, acc: Record<string, unknown>[]): void {
  acc.push(node);
  const child = node.node;
  if (!child) return;
  if (Array.isArray(child)) child.forEach((c) => flattenNodes(c as Record<string, unknown>, acc));
  else flattenNodes(child as Record<string, unknown>, acc);
}

function toUiElement(node: Record<string, unknown>): UiElement | null {
  const boundsRaw = attr(node, 'bounds');
  if (!boundsRaw) return null;
  const bounds = parseBounds(boundsRaw);
  if (!bounds) return null;

  const centerRaw = attr(node, 'bounds');
  const center = parseCenter(`[${Math.round((bounds[0] + bounds[2]) / 2)},${Math.round((bounds[1] + bounds[3]) / 2)}]`);

  const interactionStr = attr(node, 'clickable') === 'true' ? ['clickable'] : [];
  if (attr(node, 'scrollable') === 'true') interactionStr.push('scrollable');
  if (attr(node, 'long-clickable') === 'true') interactionStr.push('long-clickable');
  if (attr(node, 'focusable') === 'true') interactionStr.push('focusable');

  return {
    class: attr(node, 'class'),
    resourceId: attr(node, 'resource-id') || undefined,
    text: attr(node, 'text') || undefined,
    contentDesc: attr(node, 'content-desc') || undefined,
    bounds,
    center: center ?? [Math.round((bounds[0] + bounds[2]) / 2), Math.round((bounds[1] + bounds[3]) / 2)],
    interactions: interactionStr.length ? interactionStr : undefined,
    offScreen: attr(node, 'visible-to-user') === 'false' ? true : undefined,
  };
}

export class InspectorService {
  private lastDump: UiElement[] = [];
  private frozen = false;
  private frozenDump: UiElement[] = [];

  async dumpLayout(deviceId: string, force = false): Promise<UiElement[]> {
    if (this.frozen && !force) return this.frozenDump;

    await runAdb(deviceId, ['shell', 'uiautomator', 'dump', '/sdcard/uidump.xml']);
    const xmlBuffer = await runAdbBinary(deviceId, ['exec-out', 'cat', '/sdcard/uidump.xml']);
    const xml = xmlBuffer.toString('utf8');
    const parsed = parser.parse(xml) as { hierarchy?: { node?: unknown } };
    const nodes: Record<string, unknown>[] = [];
    const root = parsed.hierarchy?.node;
    if (root) {
      if (Array.isArray(root)) root.forEach((n) => flattenNodes(n as Record<string, unknown>, nodes));
      else flattenNodes(root as Record<string, unknown>, nodes);
    }

    const elements = nodes.map(toUiElement).filter((e): e is UiElement => e !== null);
    this.lastDump = elements;
    if (this.frozen) this.frozenDump = elements;
    return elements;
  }

  setFrozen(frozen: boolean): void {
    this.frozen = frozen;
    if (frozen) this.frozenDump = [...this.lastDump];
    else this.frozenDump = [];
  }

  isFrozen(): boolean {
    return this.frozen;
  }

  hitTest(elements: UiElement[], x: number, y: number): UiElement | null {
    const hits = elements
      .filter((el) => pointInBounds(x, y, el.bounds))
      .sort((a, b) => boundsArea(a.bounds) - boundsArea(b.bounds));

    const preferred = hits.find((el) => el.interactions?.includes('clickable')) ?? hits[0];
    return preferred ?? null;
  }

  hitTestRegion(
    elements: UiElement[],
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ): UiElement[] {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);

    return elements.filter((el) => {
      const [bx1, by1, bx2, by2] = el.bounds;
      return bx2 >= minX && bx1 <= maxX && by2 >= minY && by1 <= maxY;
    });
  }

  getAncestors(elements: UiElement[], target: UiElement): UiElement[] {
    return elements.filter((el) => {
      const [tx1, ty1, tx2, ty2] = target.bounds;
      const [ex1, ey1, ex2, ey2] = el.bounds;
      const contains =
        ex1 <= tx1 && ey1 <= ty1 && ex2 >= tx2 && ey2 >= ty2 && boundsArea(el.bounds) > boundsArea(target.bounds);
      return contains;
    });
  }

  getSiblings(elements: UiElement[], target: UiElement): UiElement[] {
    const ancestors = this.getAncestors(elements, target);
    const parent = ancestors.sort((a, b) => boundsArea(a.bounds) - boundsArea(b.bounds))[0];
    if (!parent) return elements.filter((el) => el !== target).slice(0, 10);

    const [px1, py1, px2, py2] = parent.bounds;
    const ty1 = target.bounds[1];
    const ty2 = target.bounds[3];
    return elements.filter((el) => {
      if (el === target) return false;
      const [ex1, ey1, ex2, ey2] = el.bounds;
      const insideParent = ex1 >= px1 && ey1 >= py1 && ex2 <= px2 && ey2 <= py2;
      const targetHeight = Math.max(1, ty2 - ty1);
      const similarHeight = Math.abs((ey2 - ey1) - targetHeight) < targetHeight * 0.5;
      return insideParent && similarHeight;
    });
  }

  async captureScreenshot(deviceId: string): Promise<Buffer> {
    return runAdbBinary(deviceId, ['exec-out', 'screencap', '-p']);
  }

  async captureCrop(deviceId: string, bounds: [number, number, number, number]): Promise<string> {
    const png = await this.captureScreenshot(deviceId);
    return png.toString('base64');
  }

  diffLayouts(before: UiElement[], after: UiElement[]): UiElement[] {
    const beforeMap = new Map(
      before
        .filter((e) => e.resourceId)
        .map((e) => [e.resourceId!, e] as const),
    );
    const changed: UiElement[] = [];
    for (const el of after) {
      if (!el.resourceId) continue;
      const prev = beforeMap.get(el.resourceId);
      if (!prev) {
        changed.push(el);
        continue;
      }
      if (
        prev.text !== el.text ||
        prev.bounds.join() !== el.bounds.join() ||
        prev.contentDesc !== el.contentDesc
      ) {
        changed.push(el);
      }
    }
    return changed;
  }
}
