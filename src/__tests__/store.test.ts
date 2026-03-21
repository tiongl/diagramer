import { describe, it, expect, beforeEach } from 'vitest';
import { useDiagramStore } from '../store/diagramStore';

beforeEach(() => {
  // Reset store to initial state
  useDiagramStore.setState({
    nodes: {},
    edges: {},
    selected: null,
    selectedType: null,
    selectionSet: new Set(),
    nextId: 1,
    undoStack: [],
    redoStack: [],
    clipboard: null,
    showAllLabels: false,
    pan: { x: 40, y: 40 },
    zoom: 1,
    helpOpen: false,
    statusMsg: 'Ready',
  });
});

describe('addNode', () => {
  it('adds node to nodes record', () => {
    const store = useDiagramStore.getState();
    const node = { id: 'n1', type: 'Task', label: '', x: 0, y: 0, w: 120, h: 56, parentId: null };
    store.addNode(node);
    expect(useDiagramStore.getState().nodes['n1']).toEqual(node);
  });

  it('pushes to undoStack', () => {
    const store = useDiagramStore.getState();
    store.addNode({ id: 'n1', type: 'Task', label: '', x: 0, y: 0, w: 120, h: 56, parentId: null });
    expect(useDiagramStore.getState().undoStack.length).toBe(1);
  });
});

describe('undo / redo', () => {
  it('undo removes added node and grows redoStack', () => {
    const store = useDiagramStore.getState();
    store.addNode({ id: 'n1', type: 'Task', label: '', x: 0, y: 0, w: 120, h: 56, parentId: null });
    store.undo();
    const state = useDiagramStore.getState();
    expect(state.nodes['n1']).toBeUndefined();
    expect(state.redoStack.length).toBe(1);
  });

  it('redo restores the node', () => {
    const store = useDiagramStore.getState();
    store.addNode({ id: 'n1', type: 'Task', label: '', x: 0, y: 0, w: 120, h: 56, parentId: null });
    store.undo();
    store.redo();
    expect(useDiagramStore.getState().nodes['n1']).toBeDefined();
  });
});

describe('deleteSelected', () => {
  it('removes selected node and its edges', () => {
    useDiagramStore.setState({
      nodes: {
        n1: { id: 'n1', type: 'Task', label: '', x: 0, y: 0, w: 120, h: 56, parentId: null },
        n2: { id: 'n2', type: 'Task', label: '', x: 200, y: 0, w: 120, h: 56, parentId: null },
      },
      edges: {
        e1: { id: 'e1', type: 'SequenceFlow', label: '', sourceId: 'n1', targetId: 'n2' },
      },
      selected: 'n1',
      selectedType: 'node',
      undoStack: [],
    });
    useDiagramStore.getState().deleteSelected();
    const state = useDiagramStore.getState();
    expect(state.nodes['n1']).toBeUndefined();
    expect(state.edges['e1']).toBeUndefined();
  });
});

describe('copySelected / pasteClipboard', () => {
  it('populates clipboard', () => {
    useDiagramStore.setState({
      nodes: { n1: { id: 'n1', type: 'Task', label: '', x: 0, y: 0, w: 120, h: 56, parentId: null } },
      selected: 'n1',
      selectedType: 'node',
      undoStack: [],
    });
    useDiagramStore.getState().copySelected();
    expect(useDiagramStore.getState().clipboard).not.toBeNull();
    expect(useDiagramStore.getState().clipboard!.nodes).toHaveLength(1);
  });

  it('paste creates new nodes offset by 40,40', () => {
    useDiagramStore.setState({
      nodes: { n1: { id: 'n1', type: 'Task', label: '', x: 100, y: 100, w: 120, h: 56, parentId: null } },
      selected: 'n1',
      selectedType: 'node',
      clipboard: null,
      nextId: 2,
      undoStack: [],
    });
    useDiagramStore.getState().copySelected();
    useDiagramStore.getState().pasteClipboard();
    const state = useDiagramStore.getState();
    const pasted = Object.values(state.nodes).find(n => n.id !== 'n1');
    expect(pasted).toBeDefined();
    expect(pasted!.x).toBe(140);
    expect(pasted!.y).toBe(140);
  });
});

describe('toggleAllLabels', () => {
  it('flips showAllLabels', () => {
    expect(useDiagramStore.getState().showAllLabels).toBe(false);
    useDiagramStore.getState().toggleAllLabels();
    expect(useDiagramStore.getState().showAllLabels).toBe(true);
    useDiagramStore.getState().toggleAllLabels();
    expect(useDiagramStore.getState().showAllLabels).toBe(false);
  });
});
