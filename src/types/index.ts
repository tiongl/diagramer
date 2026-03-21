export interface NodeData {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  parentId: string | null;
}

export interface EdgeData {
  id: string;
  type: string;
  label: string;
  sourceId: string;
  targetId: string;
}

export interface NodeStyle {
  shape: 'container' | 'rect' | 'diamond' | 'circle' | 'cylinder';
  icon: string;
  fill: string;
  stroke: string;
  textColor: string;
  strokeWidth: number;
  strokeDash: string;
  cornerRadius: number;
  fontWeight: string;
  fontSize: number;
  headerHeight?: number;
}

export interface NodeBehavior {
  isContainer: boolean;
  canContain: string[];
  resizable: boolean;
  defaultW: number;
  defaultH: number;
  minW: number;
  minH: number;
}

export interface NodeTypeDef {
  label: string;
  description?: string;
  style: NodeStyle;
  behavior: NodeBehavior;
}

export interface LinkStyle {
  stroke: string;
  strokeWidth: number;
  strokeDash: string;
  markerEnd: 'filled' | 'open' | 'hollow-triangle' | 'none';
  markerStart?: 'hollow-diamond' | 'filled-diamond';
  labelBg?: string;
}

export interface LinkRules {
  allowedFrom: string[];
  allowedTo: string[];
}

export interface LinkTypeDef {
  label: string;
  description?: string;
  style: LinkStyle;
  rules: LinkRules;
}

export interface MetaModel {
  info: { name: string; version: string; description: string };
  nodeTypes: Record<string, NodeTypeDef>;
  linkTypes: Record<string, LinkTypeDef>;
  canvasRules: { rootCanContain: string[]; gridSize: number };
}

export interface Port {
  id: 'top' | 'right' | 'bottom' | 'left';
  x: number;
  y: number;
}

export type DragState =
  | { kind: 'pan'; startX: number; startY: number; origPan: { x: number; y: number } }
  | { kind: 'move'; nodeId: string; startX: number; startY: number; origX: number; origY: number; origParentId: string | null; childOffsets: Array<{ id: string; dx: number; dy: number }>; batchOffsets: Array<{ id: string; dx: number; dy: number }>; hasMoved: boolean; escaping: boolean; invalidDrop: boolean; hoverTarget: string | null }
  | { kind: 'resize'; nodeId: string; dir: string; startX: number; startY: number; origX: number; origY: number; origW: number; origH: number }
  | { kind: 'connect'; fromNodeId: string; curX: number; curY: number; validTargetIds: Set<string>; previewEnd: { x: number; y: number } }
  | { kind: 'rubberband'; startX: number; startY: number }
  | { kind: 'palette'; nodeType: string };
