import type { Node, Edge } from '@xyflow/react';
import type { NodeData, EdgeData } from '../../types';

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

export function nodesToRF(nodes: Record<string, NodeData>): Node<DiagramNodeData>[] {
  return Object.values(nodes).map(n => ({
    id: n.id,
    type: 'diagram',
    position: { x: n.x, y: n.y },
    data: { nodeData: n },
    width: n.w,
    height: n.h,
    style: { width: n.w, height: n.h, zIndex: nodeDepth(nodes, n.id) },
  }));
}

export function edgesToRF(edges: Record<string, EdgeData>): Edge<DiagramEdgeData>[] {
  return Object.values(edges).map(e => ({
    id: e.id,
    source: e.sourceId,
    target: e.targetId,
    type: 'diagram',
    data: { edgeData: e },
  }));
}
