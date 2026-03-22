import { create } from 'zustand';
import type { NodeData, EdgeData } from '../types';
import { META, DIAGRAM_REGISTRY, setActiveMeta } from '../meta/registry';
import { allDescendants } from '../utils/nodeUtils';
import { autoLayout } from '../utils/layout';

interface ClipboardData {
  nodes: NodeData[];
  edges: EdgeData[];
  rootId: string;
}

interface DiagramState {
  nodes: Record<string, NodeData>;
  edges: Record<string, EdgeData>;
  selected: string | null;
  selectedType: 'node' | 'edge' | null;
  selectionSet: Set<string>;
  activeLinkType: string;
  showAllLabels: boolean;
  edgeRouting: 'bezier' | 'orthogonal';
  pan: { x: number; y: number };
  zoom: number;
  nextId: number;
  clipboard: ClipboardData | null;
  undoStack: string[];
  redoStack: string[];
  helpOpen: boolean;
  statusMsg: string;
  diagramType: string;

  // Actions
  pushUndo: () => void;
  undo: () => void;
  redo: () => void;
  addNode: (node: NodeData) => void;
  updateNode: (id: string, partial: Partial<NodeData>) => void;
  deleteNode: (id: string) => void;
  deleteSelected: () => void;
  addEdge: (edge: EdgeData) => void;
  deleteEdge: (id: string) => void;
  setSelected: (id: string | null, type: 'node' | 'edge' | null) => void;
  setSelectionSet: (ids: Set<string>) => void;
  setActiveLinkType: (type: string) => void;
  toggleAllLabels: () => void;
  toggleEdgeRouting: () => void;
  relayout: () => void;
  setPan: (pan: { x: number; y: number }) => void;
  setZoom: (zoom: number) => void;
  setPanZoom: (pan: { x: number; y: number }, zoom: number) => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  importDiagram: (data: { nodes: NodeData[]; edges: EdgeData[]; nextId?: number }) => void;
  exportDiagram: () => string;
  clearAll: () => void;
  loadSample: () => void;
  switchDiagramType: (typeId: string) => void;
  toggleHelp: () => void;
  setStatus: (msg: string, ms?: number) => void;
  genId: () => string;
  genEdgeId: () => string;
  // Direct mutations for drag (no undo)
  setNodePos: (id: string, x: number, y: number) => void;
  setNodeSize: (id: string, w: number, h: number) => void;
  setNodeParent: (id: string, parentId: string | null) => void;
  batchSetNodePos: (updates: Array<{ id: string; x: number; y: number }>) => void;
  expandAncestorsForNode: (id: string, nodeX: number, nodeY: number, nodeW: number, nodeH: number) => void;
}

let statusTimer: ReturnType<typeof setTimeout> | null = null;

function snap(state: DiagramState): string {
  return JSON.stringify({ nodes: state.nodes, edges: state.edges, nextId: state.nextId });
}

export const useDiagramStore = create<DiagramState>((set, get) => ({
  nodes: {},
  edges: {},
  selected: null,
  selectedType: null,
  selectionSet: new Set<string>(),
  activeLinkType: Object.keys(META.linkTypes)[0],
  showAllLabels: false,
  edgeRouting: 'bezier' as const,
  pan: { x: 40, y: 40 },
  zoom: 1,
  nextId: 1,
  clipboard: null,
  undoStack: [],
  redoStack: [],
  helpOpen: false,
  statusMsg: 'Ready',
  diagramType: 'bpmn',

  genId() {
    const id = 'n' + get().nextId;
    set(s => ({ nextId: s.nextId + 1 }));
    return id;
  },

  genEdgeId() {
    const id = 'e' + get().nextId;
    set(s => ({ nextId: s.nextId + 1 }));
    return id;
  },

  pushUndo() {
    const s = get();
    set({ undoStack: [...s.undoStack, snap(s)], redoStack: [] });
  },

  undo() {
    const s = get();
    if (!s.undoStack.length) return;
    const prev = s.undoStack[s.undoStack.length - 1];
    const parsed = JSON.parse(prev) as { nodes: Record<string, NodeData>; edges: Record<string, EdgeData>; nextId: number };
    set({
      undoStack: s.undoStack.slice(0, -1),
      redoStack: [...s.redoStack, snap(s)],
      nodes: parsed.nodes,
      edges: parsed.edges,
      nextId: parsed.nextId,
      selected: null,
      selectedType: null,
      selectionSet: new Set<string>(),
    });
  },

  redo() {
    const s = get();
    if (!s.redoStack.length) return;
    const next = s.redoStack[s.redoStack.length - 1];
    const parsed = JSON.parse(next) as { nodes: Record<string, NodeData>; edges: Record<string, EdgeData>; nextId: number };
    set({
      redoStack: s.redoStack.slice(0, -1),
      undoStack: [...s.undoStack, snap(s)],
      nodes: parsed.nodes,
      edges: parsed.edges,
      nextId: parsed.nextId,
      selected: null,
      selectedType: null,
      selectionSet: new Set<string>(),
    });
  },

  addNode(node) {
    get().pushUndo();
    set(s => ({ nodes: { ...s.nodes, [node.id]: node } }));
  },

  updateNode(id, partial) {
    get().pushUndo();
    set(s => ({
      nodes: { ...s.nodes, [id]: { ...s.nodes[id], ...partial } },
    }));
  },

  deleteNode(id) {
    get().pushUndo();
    set(s => {
      const toDelete = new Set([id, ...allDescendants(s.nodes, id)]);
      const nodes = { ...s.nodes };
      const edges = { ...s.edges };
      toDelete.forEach(did => delete nodes[did]);
      Object.keys(edges).forEach(eid => {
        if (toDelete.has(edges[eid].sourceId) || toDelete.has(edges[eid].targetId))
          delete edges[eid];
      });
      return { nodes, edges, selected: null, selectedType: null, selectionSet: new Set<string>() };
    });
  },

  deleteSelected() {
    const s = get();
    if (!s.selected) return;
    get().pushUndo();
    if (s.selectedType === 'node') {
      set(st => {
        const toDelete = new Set([s.selected!, ...allDescendants(st.nodes, s.selected!)]);
        const nodes = { ...st.nodes };
        const edges = { ...st.edges };
        toDelete.forEach(id => delete nodes[id]);
        Object.keys(edges).forEach(eid => {
          if (toDelete.has(edges[eid].sourceId) || toDelete.has(edges[eid].targetId))
            delete edges[eid];
        });
        return { nodes, edges, selected: null, selectedType: null, selectionSet: new Set<string>() };
      });
    } else {
      set(st => {
        const edges = { ...st.edges };
        delete edges[s.selected!];
        return { edges, selected: null, selectedType: null };
      });
    }
  },

  addEdge(edge) {
    get().pushUndo();
    set(s => ({ edges: { ...s.edges, [edge.id]: edge } }));
  },

  deleteEdge(id) {
    get().pushUndo();
    set(s => {
      const edges = { ...s.edges };
      delete edges[id];
      return { edges };
    });
  },

  setSelected(id, type) {
    set({ selected: id, selectedType: type });
  },

  setSelectionSet(ids) {
    set({ selectionSet: ids });
  },

  setActiveLinkType(type) {
    set({ activeLinkType: type });
  },

  toggleAllLabels() {
    set(s => ({ showAllLabels: !s.showAllLabels }));
  },

  toggleEdgeRouting() {
    set(s => ({ edgeRouting: s.edgeRouting === 'bezier' ? 'orthogonal' : 'bezier' }));
  },

  relayout() {
    const s = get();
    const newNodes = autoLayout(s.nodes, s.edges);
    set(s2 => ({
      undoStack: [...s2.undoStack, JSON.stringify({ nodes: s2.nodes, edges: s2.edges, nextId: s2.nextId })],
      redoStack: [],
      nodes: newNodes,
    }));
  },

  setPan(pan) {
    set({ pan });
  },

  setZoom(zoom) {
    set({ zoom });
  },

  setPanZoom(pan, zoom) {
    set({ pan, zoom });
  },

  copySelected() {
    const s = get();
    if (!s.selected || s.selectedType !== 'node') return;
    const rootId = s.selected;
    const ids = new Set([rootId, ...allDescendants(s.nodes, rootId)]);
    const nodes: NodeData[] = [];
    ids.forEach(id => nodes.push(JSON.parse(JSON.stringify(s.nodes[id])) as NodeData));
    const edges: EdgeData[] = [];
    Object.values(s.edges).forEach(e => {
      if (ids.has(e.sourceId) && ids.has(e.targetId))
        edges.push(JSON.parse(JSON.stringify(e)) as EdgeData);
    });
    set({ clipboard: { nodes, edges, rootId } });
    get().setStatus('Copied', 1500);
  },

  pasteClipboard() {
    const s = get();
    if (!s.clipboard) return;
    get().pushUndo();
    const idMap: Record<string, string> = {};
    set(st => {
      const cb = st.clipboard!;
      const newIdMap: Record<string, string> = {};
      let nextId = st.nextId;
      cb.nodes.forEach(n => { newIdMap[n.id] = 'n' + nextId++; });
      cb.edges.forEach(() => { /* counted below */ });

      const nodes = { ...st.nodes };
      let firstRootId: string | null = null;
      cb.nodes.forEach(n => {
        const newId = newIdMap[n.id];
        const newNode: NodeData = {
          ...n,
          id: newId,
          x: n.x + 40,
          y: n.y + 40,
          parentId: n.parentId && newIdMap[n.parentId] ? newIdMap[n.parentId] : null,
        };
        nodes[newId] = newNode;
        if (n.id === cb.rootId) firstRootId = newId;
      });

      const edges = { ...st.edges };
      cb.edges.forEach(e => {
        const newId = 'e' + nextId++;
        edges[newId] = { ...e, id: newId, sourceId: newIdMap[e.sourceId], targetId: newIdMap[e.targetId] };
      });

      Object.assign(idMap, newIdMap);
      return {
        nodes, edges, nextId,
        selected: firstRootId,
        selectedType: firstRootId ? 'node' : null,
      };
    });
  },

  importDiagram({ nodes, edges, nextId }) {
    get().pushUndo();
    const validNodes: Record<string, NodeData> = {};
    nodes.forEach(n => {
      if (n && n.id && n.type && META.nodeTypes[n.type] && typeof n.x === 'number' && typeof n.y === 'number') {
        validNodes[n.id] = {
          id: n.id, type: n.type, label: String(n.label || ''),
          x: n.x, y: n.y,
          w: n.w || META.nodeTypes[n.type].behavior.defaultW,
          h: n.h || META.nodeTypes[n.type].behavior.defaultH,
          parentId: n.parentId || null,
        };
      }
    });
    const validEdges: Record<string, EdgeData> = {};
    edges.forEach(e => {
      if (e && e.id && e.type && META.linkTypes[e.type] && validNodes[e.sourceId] && validNodes[e.targetId]) {
        validEdges[e.id] = { id: e.id, type: e.type, label: String(e.label || ''), sourceId: e.sourceId, targetId: e.targetId };
      }
    });
    set({
      nodes: validNodes,
      edges: validEdges,
      nextId: nextId || 1,
      selected: null,
      selectedType: null,
      selectionSet: new Set<string>(),
    });
  },

  exportDiagram() {
    const s = get();
    return JSON.stringify({
      metaModel: META.info.name,
      version: META.info.version,
      nodes: s.nodes,
      edges: s.edges,
      nextId: s.nextId,
    }, null, 2);
  },

  clearAll() {
    get().pushUndo();
    set({
      nodes: {}, edges: {},
      selected: null, selectedType: null,
      nextId: 1,
      selectionSet: new Set<string>(),
    });
  },

  loadSample() {
    const s = get();
    const config = DIAGRAM_REGISTRY.find(d => d.id === s.diagramType) ?? DIAGRAM_REGISTRY[0];
    const { nodes, edges, nextId } = config.sample();
    set({ nodes, edges, nextId, selected: null, selectedType: null, selectionSet: new Set<string>(), undoStack: [], redoStack: [] });
  },

  switchDiagramType(typeId) {
    const config = DIAGRAM_REGISTRY.find(d => d.id === typeId);
    if (!config) return;
    setActiveMeta(config.meta);
    const { nodes, edges, nextId } = config.sample();
    set({
      diagramType: typeId,
      nodes,
      edges,
      nextId,
      selected: null,
      selectedType: null,
      selectionSet: new Set<string>(),
      undoStack: [],
      redoStack: [],
      activeLinkType: Object.keys(config.meta.linkTypes)[0],
    });
  },

  toggleHelp() {
    set(s => ({ helpOpen: !s.helpOpen }));
  },

  setStatus(msg, ms = 3000) {
    set({ statusMsg: msg });
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => set({ statusMsg: 'Ready' }), ms);
  },

  setNodePos(id, x, y) {
    set(s => ({ nodes: { ...s.nodes, [id]: { ...s.nodes[id], x, y } } }));
  },

  setNodeSize(id, w, h) {
    set(s => ({ nodes: { ...s.nodes, [id]: { ...s.nodes[id], w, h } } }));
  },

  setNodeParent(id, parentId) {
    set(s => ({ nodes: { ...s.nodes, [id]: { ...s.nodes[id], parentId } } }));
  },

  batchSetNodePos(updates) {
    set(s => {
      const nodes = { ...s.nodes };
      updates.forEach(({ id, x, y }) => {
        if (nodes[id]) nodes[id] = { ...nodes[id], x, y };
      });
      return { nodes };
    });
  },

  expandAncestorsForNode(id, nodeX, nodeY, nodeW, nodeH) {
    set(s => {
      const nodes = { ...s.nodes };
      const PAD_INNER = 20; // matches PAD in layout.ts
      let curX = nodeX, curY = nodeY, curW = nodeW, curH = nodeH;
      let parentId = nodes[id]?.parentId;

      while (parentId) {
        const parent = nodes[parentId];
        if (!parent) break;

        const parentMeta = META.nodeTypes[parent.type];
        // Parent must fully enclose the child + right/bottom padding
        const requiredW = Math.max(
          parentMeta?.behavior.minW ?? 200,
          (curX + curW + PAD_INNER) - parent.x,
        );
        const requiredH = Math.max(
          parentMeta?.behavior.minH ?? 140,
          (curY + curH + PAD_INNER) - parent.y,
        );

        if (parent.w < requiredW || parent.h < requiredH) {
          const newW = Math.max(parent.w, requiredW);
          const newH = Math.max(parent.h, requiredH);
          nodes[parentId] = { ...parent, w: newW, h: newH };
          // Continue cascading upward with the expanded parent's geometry
          curX = parent.x; curY = parent.y; curW = newW; curH = newH;
          parentId = parent.parentId;
        } else {
          break;
        }
      }

      return { nodes };
    });
  },
}));
