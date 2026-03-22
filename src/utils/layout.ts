/**
 * layout.ts — Mermaid-style diagram layout using @dagrejs/dagre
 *
 * Two-phase algorithm matching how Mermaid lays out subgraph clusters:
 *
 * Phase 1 (bottom-up): For each container (deepest first), run Dagre on its
 *   direct children to compute RELATIVE positions and resize the container to
 *   fit.  No absolute coordinates yet — positions are stored relative to the
 *   container's inner origin so the container can still be moved freely.
 *
 * Phase 2 (top-down): Run Dagre on root-level nodes (using their final sizes),
 *   then recursively place every subtree at absolute canvas coordinates by
 *   walking down from each root container.
 */

import Dagre from '@dagrejs/dagre';
import type { NodeData, EdgeData } from '../types';
import { META } from '../meta/registry';
import { allDescendants } from './nodeUtils';

const PAD      = 20;   // inner padding inside every container
const RANK_SEP = 60;   // dagre: spacing between rank layers
const NODE_SEP = 36;   // dagre: spacing between nodes in the same rank
const ROOT_GAP = 60;   // extra gap between root-level items
const ROOT_X   = 40;
const ROOT_Y   = 40;
const GRID_GAP = 24;   // gap between cells in the grid layout

// ─────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────

function getDirectChildren(nodes: Record<string, NodeData>, parentId: string): NodeData[] {
  return Object.values(nodes).filter(n => n.parentId === parentId);
}

function nodeDepth(nodes: Record<string, NodeData>, id: string): number {
  const n = nodes[id];
  return n?.parentId ? 1 + nodeDepth(nodes, n.parentId) : 0;
}

/** Build a Dagre graph for a set of nodes and intra-group edges. */
function buildDagreGraph(
  nodeIds: string[],
  nodes: Record<string, NodeData>,
  edges: Record<string, EdgeData>,
  rankdir: 'LR' | 'TB' = 'LR',
): Dagre.graphlib.Graph {
  const g = new Dagre.graphlib.Graph();
  g.setGraph({ rankdir, ranksep: RANK_SEP, nodesep: NODE_SEP, marginx: 0, marginy: 0 });
  g.setDefaultEdgeLabel(() => ({}));

  for (const id of nodeIds) {
    const n = nodes[id];
    g.setNode(id, { width: n.w, height: n.h });
  }

  const idSet = new Set(nodeIds);
  for (const e of Object.values(edges)) {
    if (e.sourceId !== e.targetId && idSet.has(e.sourceId) && idSet.has(e.targetId)) {
      // Dagre ignores duplicate edges, but avoid them to keep the graph clean
      if (!g.hasEdge(e.sourceId, e.targetId)) {
        g.setEdge(e.sourceId, e.targetId);
      }
    }
  }

  Dagre.layout(g);
  return g;
}

/**
 * Read normalised top-left positions from a laid-out Dagre graph.
 * Dagre uses centre coordinates; we normalise so the minimum is (0, 0).
 */
function normalisePositions(
  nodeIds: string[],
  nodes: Record<string, NodeData>,
  g: Dagre.graphlib.Graph,
): Map<string, { x: number; y: number }> {
  let minX = Infinity, minY = Infinity;
  for (const id of nodeIds) {
    const p = g.node(id);
    minX = Math.min(minX, p.x - nodes[id].w / 2);
    minY = Math.min(minY, p.y - nodes[id].h / 2);
  }

  const result = new Map<string, { x: number; y: number }>();
  for (const id of nodeIds) {
    const p = g.node(id);
    result.set(id, {
      x: p.x - nodes[id].w / 2 - minX,
      y: p.y - nodes[id].h / 2 - minY,
    });
  }
  return result;
}

/** True when at least one edge connects two nodes within `ids`. */
function hasInternalEdges(ids: Set<string>, edges: Record<string, EdgeData>): boolean {
  for (const e of Object.values(edges)) {
    if (e.sourceId !== e.targetId && ids.has(e.sourceId) && ids.has(e.targetId)) return true;
  }
  return false;
}

/**
 * Grid layout: arrange children in an approximately-square grid.
 * Columns = ceil(sqrt(n)), rows = ceil(n / cols).
 * Each column width = max child width in that column; each row height = max child height in that row.
 */
function gridLayout(
  childIds: string[],
  nodes: Record<string, NodeData>,
): Map<string, { x: number; y: number }> {
  const n = childIds.length;
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const rows = Math.ceil(n / cols);

  // Max width per column, max height per row
  const colW = new Array<number>(cols).fill(0);
  const rowH = new Array<number>(rows).fill(0);
  for (let i = 0; i < n; i++) {
    const nd = nodes[childIds[i]];
    const c = i % cols, r = Math.floor(i / cols);
    colW[c] = Math.max(colW[c], nd.w);
    rowH[r] = Math.max(rowH[r], nd.h);
  }

  // Cumulative offsets
  const colX: number[] = [0];
  for (let c = 0; c < cols - 1; c++) colX.push(colX[c] + colW[c] + GRID_GAP);
  const rowY: number[] = [0];
  for (let r = 0; r < rows - 1; r++) rowY.push(rowY[r] + rowH[r] + GRID_GAP);

  const positions = new Map<string, { x: number; y: number }>();
  for (let i = 0; i < n; i++) {
    positions.set(childIds[i], { x: colX[i % cols], y: rowY[Math.floor(i / cols)] });
  }
  return positions;
}

/** Relative positions of each node's children (relative to the container's inner-top-left). */
type RelPos = Map<string, Array<{ id: string; rx: number; ry: number }>>;

function phase1(
  nodes: Record<string, NodeData>,
  edges: Record<string, EdgeData>,
  relPos: RelPos,
) {
  const containers = Object.values(nodes)
    .filter(n => META.nodeTypes[n.type]?.behavior.isContainer)
    .sort((a, b) => nodeDepth(nodes, b.id) - nodeDepth(nodes, a.id)); // deepest first

  for (const container of containers) {
    const children = getDirectChildren(nodes, container.id);
    if (children.length === 0) continue;

    const meta   = META.nodeTypes[container.type];
    const headerH = meta?.style.headerHeight ?? 26;
    const minW   = meta?.behavior.minW ?? 200;
    const minH   = meta?.behavior.minH ?? 140;

    const childIds = children.map(c => c.id);
    const childIdSet = new Set(childIds);

    // Use grid when children have no edges to each other (flow-independent containers like VPC/Subnet);
    // use Dagre when internal edges exist (e.g. BPMN sequence flows inside a Process).
    const positions = hasInternalEdges(childIdSet, edges)
      ? normalisePositions(childIds, nodes, buildDagreGraph(childIds, nodes, edges))
      : gridLayout(childIds, nodes);

    // Store relative positions (relative to inner-top-left = container + PAD)
    const rels = childIds.map(id => {
      const p = positions.get(id)!;
      return { id, rx: p.x, ry: p.y };
    });
    relPos.set(container.id, rels);

    // Compute required inner dimensions
    let innerW = 0, innerH = 0;
    for (const { id, rx, ry } of rels) {
      innerW = Math.max(innerW, rx + nodes[id].w);
      innerH = Math.max(innerH, ry + nodes[id].h);
    }

    // Resize container to fit children + padding
    nodes[container.id] = {
      ...nodes[container.id],
      w: Math.max(minW, innerW + PAD * 2),
      h: Math.max(minH, innerH + headerH + PAD * 2),
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Phase 2 — Top-down: apply absolute positions
// ─────────────────────────────────────────────────────────────

/** Recursively place a node and its subtree at absolute (absX, absY). */
function placeSubtree(
  id: string,
  absX: number,
  absY: number,
  nodes: Record<string, NodeData>,
  relPos: RelPos,
) {
  nodes[id] = { ...nodes[id], x: absX, y: absY };

  const rels = relPos.get(id);
  if (!rels) return;

  const meta    = META.nodeTypes[nodes[id].type];
  const headerH = meta?.style.headerHeight ?? 26;
  const innerX  = absX + PAD;
  const innerY  = absY + headerH + PAD;

  for (const { id: childId, rx, ry } of rels) {
    placeSubtree(childId, innerX + rx, innerY + ry, nodes, relPos);
  }
}

function phase2(
  nodes: Record<string, NodeData>,
  edges: Record<string, EdgeData>,
  relPos: RelPos,
) {
  const roots       = Object.values(nodes).filter(n => !n.parentId);
  const rootCont    = roots.filter(n => META.nodeTypes[n.type]?.behavior.isContainer);
  const rootLeaves  = roots.filter(n => !META.nodeTypes[n.type]?.behavior.isContainer);

  // Layout root containers with Dagre (using their phase-1 sizes)
  if (rootCont.length > 0) {
    const rootIds = rootCont.map(n => n.id);
    const g = buildDagreGraph(rootIds, nodes, edges);
    const positions = normalisePositions(rootIds, nodes, g);

    for (const { id } of rootCont) {
      const p = positions.get(id)!;
      placeSubtree(id, ROOT_X + p.x, ROOT_Y + p.y, nodes, relPos);
    }
  }

  // Root leaves go in a row below containers
  const maxContH = rootCont.length
    ? Math.max(...rootCont.map(n => nodes[n.id].y + nodes[n.id].h))
    : ROOT_Y;

  let leafX = ROOT_X;
  const leafY = maxContH + ROOT_GAP;
  for (const leaf of rootLeaves) {
    nodes[leaf.id] = { ...nodes[leaf.id], x: leafX, y: leafY };
    leafX += nodes[leaf.id].w + NODE_SEP;
  }
}

// ─────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────

/**
 * Re-layout the direct children of a container within its (possibly new) bounds.
 * Uses the same grid/Dagre algorithm as phase1 and applies results immediately.
 * Returns position updates for all affected nodes (direct children + their descendants).
 */
export function relayoutSubtree(
  containerId: string,
  nodes: Record<string, NodeData>,
  edges: Record<string, EdgeData>,
): Array<{ id: string; x: number; y: number }> {
  const container = nodes[containerId];
  if (!container) return [];

  const meta    = META.nodeTypes[container.type];
  const headerH = meta?.style.headerHeight ?? 26;

  const children = Object.values(nodes).filter(n => n.parentId === containerId);
  if (children.length === 0) return [];

  const childIds    = children.map(c => c.id);
  const childIdSet  = new Set(childIds);

  const positions = hasInternalEdges(childIdSet, edges)
    ? normalisePositions(childIds, nodes, buildDagreGraph(childIds, nodes, edges))
    : gridLayout(childIds, nodes);

  const innerX = container.x + PAD;
  const innerY = container.y + headerH + PAD;

  const updates: Array<{ id: string; x: number; y: number }> = [];

  for (const id of childIds) {
    const p       = positions.get(id)!;
    const newAbsX = innerX + p.x;
    const newAbsY = innerY + p.y;
    const child   = nodes[id];
    const dx      = newAbsX - child.x;
    const dy      = newAbsY - child.y;

    updates.push({ id, x: newAbsX, y: newAbsY });

    // Shift all descendants by the same delta so sub-hierarchies stay intact
    for (const descId of allDescendants(nodes, id)) {
      const desc = nodes[descId];
      if (desc) updates.push({ id: descId, x: desc.x + dx, y: desc.y + dy });
    }
  }

  return updates;
}

/**
 * Auto-layout using Dagre (the algorithm powering Mermaid flowcharts).
 *
 * - Phase 1 (bottom-up): sizes every container by running Dagre on its
 *   children, minimising edge crossings within each container.
 * - Phase 2 (top-down): runs Dagre on root-level nodes, then recursively
 *   places every subtree at its final absolute canvas position.
 *
 * Returns a new nodes map; edges are not modified.
 */
export function autoLayout(
  nodes: Record<string, NodeData>,
  edges: Record<string, EdgeData>,
): Record<string, NodeData> {
  const result: Record<string, NodeData> = {};
  Object.values(nodes).forEach(n => { result[n.id] = { ...n }; });

  const relPos: RelPos = new Map();
  phase1(result, edges, relPos);
  phase2(result, edges, relPos);

  return result;
}
