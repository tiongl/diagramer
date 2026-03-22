import type { Node, Edge } from '@xyflow/react';
import type { NodeData, EdgeData } from '../../types';
import { META } from '../../meta/registry';

export interface DiagramNodeData extends Record<string, unknown> {
  nodeData: NodeData;
}
export interface DiagramEdgeData extends Record<string, unknown> {
  edgeData: EdgeData;
}

function nodeDepth(nodes: Record<string, NodeData>, id: string, d = 0): number {
  const n = nodes[id];
  return n?.parentId ? nodeDepth(nodes, n.parentId, d + 1) : d;
}

export function nodesToRF(
  nodes: Record<string, NodeData>,
  selected: string | null,
  selectionSet: Set<string>,
): Node<DiagramNodeData>[] {
  return Object.values(nodes).map(n => {
    const meta = META.nodeTypes[n.type];
    const isContainer = meta?.style?.shape === 'container';
    const depth = nodeDepth(nodes, n.id);
    // Containers get low z-index (depth), leaf nodes get high z-index (1000+depth).
    // The edge SVG layer is set to z-index:100 via CSS, making edges visible
    // above container backgrounds but below leaf nodes.
    const zIndex = isContainer ? depth : 1000 + depth;
    return {
      id: n.id,
      type: 'diagram',
      position: { x: n.x, y: n.y },
      data: { nodeData: n },
      measured: { width: n.w, height: n.h },
      style: { width: n.w, height: n.h },
      zIndex,
      selected: selectionSet.has(n.id) || selected === n.id,
    };
  });
}

export function edgesToRF(
  edges: Record<string, EdgeData>,
  nodes: Record<string, NodeData>,
  selected: string | null,
  selectedType: 'node' | 'edge' | null,
): Edge<DiagramEdgeData>[] {
  return Object.values(edges).map(e => {
    const [sourceHandle, targetHandle] = pickHandles(nodes, e.sourceId, e.targetId);
    return {
      id: e.id,
      source: e.sourceId,
      target: e.targetId,
      sourceHandle,
      targetHandle,
      type: 'diagram',
      data: { edgeData: e },
      selected: selectedType === 'edge' && selected === e.id,
    };
  });
}

/** Pick the best source/target handle pair based on node center positions. */
function pickHandles(
  nodes: Record<string, NodeData>,
  sourceId: string,
  targetId: string,
): [string, string] {
  const s = nodes[sourceId];
  const t = nodes[targetId];
  if (!s || !t) return ['right', 'left'];

  const scx = s.x + s.w / 2, scy = s.y + s.h / 2;
  const tcx = t.x + t.w / 2, tcy = t.y + t.h / 2;
  const dx = tcx - scx, dy = tcy - scy;

  // Dominant axis determines the handle pair
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  }
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}
