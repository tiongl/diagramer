import type { NodeData, EdgeData } from '../types';
import { META } from '../meta/registry';
import { hitNode } from './geometry';

export function getChildren(nodes: Record<string, NodeData>, parentId: string): NodeData[] {
  return Object.values(nodes).filter(n => n.parentId === parentId);
}

export function allDescendants(nodes: Record<string, NodeData>, nodeId: string): string[] {
  const out: string[] = [];
  const q = [nodeId];
  while (q.length) {
    const id = q.shift()!;
    getChildren(nodes, id).forEach(c => { out.push(c.id); q.push(c.id); });
  }
  return out;
}

export function renderOrder(nodes: Record<string, NodeData>): NodeData[] {
  const depth: Record<string, number> = {};
  function getDepth(n: NodeData): number {
    if (depth[n.id] !== undefined) return depth[n.id];
    depth[n.id] =
      n.parentId && nodes[n.parentId] ? getDepth(nodes[n.parentId]) + 1 : 0;
    return depth[n.id];
  }
  const arr = Object.values(nodes);
  arr.forEach(getDepth);
  return arr.sort((a, b) => {
    const dd = getDepth(a) - getDepth(b);
    if (dd) return dd;
    const ac = META.nodeTypes[a.type]?.behavior.isContainer ? 0 : 1;
    const bc = META.nodeTypes[b.type]?.behavior.isContainer ? 0 : 1;
    return ac - bc;
  });
}

export function findDropTarget(
  nodes: Record<string, NodeData>,
  nodeType: string,
  cx: number,
  cy: number,
  excludeId: string
): string | null {
  let best: string | null = null;
  let bestArea = Infinity;
  Object.values(nodes).forEach(n => {
    if (n.id === excludeId) return;
    const b = META.nodeTypes[n.type]?.behavior;
    if (!b?.isContainer || !b.canContain.includes(nodeType)) return;
    const { x, y, w, h } = n;
    if (cx >= x && cx <= x + w && cy >= y && cy <= y + h) {
      const area = w * h;
      if (area < bestArea) { bestArea = area; best = n.id; }
    }
  });
  return best;
}

export function nodeAtPoint(
  nodes: Record<string, NodeData>,
  cx: number,
  cy: number,
  excludeId?: string
): string | null {
  let best: string | null = null;
  let bestArea = Infinity;
  let bestPri = -1;
  Object.values(nodes).forEach(n => {
    if (excludeId && n.id === excludeId) return;
    if (!hitNode(n, cx, cy)) return;
    const isC = META.nodeTypes[n.type]?.behavior.isContainer ? 0 : 1;
    const area = n.w * n.h;
    if (isC > bestPri || (isC === bestPri && area < bestArea)) {
      best = n.id; bestArea = area; bestPri = isC;
    }
  });
  return best;
}

export function canConnect(
  nodes: Record<string, NodeData>,
  edges: Record<string, EdgeData>,
  linkType: string,
  fromId: string,
  toId: string
): { ok: boolean; reason?: string } {
  const lm = META.linkTypes[linkType];
  if (!lm) return { ok: false, reason: 'Unknown link type' };
  const src = nodes[fromId], tgt = nodes[toId];
  if (!src || !tgt) return { ok: false, reason: 'Node not found' };
  if (!lm.rules.allowedFrom.includes(src.type))
    return { ok: false, reason: `${src.type} cannot be source of ${linkType}` };
  if (!lm.rules.allowedTo.includes(tgt.type))
    return { ok: false, reason: `${tgt.type} cannot be target of ${linkType}` };
  const dup = Object.values(edges).find(
    e => e.sourceId === fromId && e.targetId === toId && e.type === linkType
  );
  if (dup) return { ok: false, reason: 'Edge already exists' };
  return { ok: true };
}
