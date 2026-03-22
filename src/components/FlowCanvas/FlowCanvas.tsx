import React, { useCallback, useRef, useEffect, memo } from 'react';
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap,
  BackgroundVariant, ConnectionMode, useReactFlow, useViewport,
  useNodesState, useEdgesState,
  type Connection, type NodeChange, type EdgeChange, type Node, type Edge,
  type NodeTypes, type EdgeTypes, type IsValidConnection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useDiagramStore } from '../../store/diagramStore';
import { META } from '../../meta/registry';
import { allDescendants, findDropTarget, canConnect } from '../../utils/nodeUtils';
import { rfInstanceRef } from '../../rfInstance';
import { nodesToRF, edgesToRF, type DiagramNodeData, type DiagramEdgeData } from './conversion';
import DiagramNode from './DiagramNode';
import DiagramEdge from './DiagramEdge';
import MarkerDefs from './MarkerDefs';

const nodeTypes: NodeTypes = { diagram: DiagramNode as NodeTypes[string] };
const edgeTypes: EdgeTypes = { diagram: DiagramEdge as EdgeTypes[string] };

const FlowCanvasInner: React.FC = () => {
  const store = useDiagramStore();
  const rfInstance = useReactFlow();
  const { zoom } = useViewport();

  // RF nodes: local state for smooth drag. Synced from store on external changes.
  const [rfNodes, setRfNodes, onRFNodesChange] = useNodesState<Node<DiagramNodeData>>([]);

  // RF edges: local state kept in sync with store. Must use useEdgesState so
  // applyEdgeChanges can be called in onEdgesChange — required by RF v12 controlled mode.
  const [rfEdges, setRfEdges, onRFEdgesChange] = useEdgesState<Edge<DiagramEdgeData>>([]);

  // Ref to track the last store.nodes we synced FROM, to skip redundant re-syncs
  // after our own store writes (drag stop, delete, etc.)
  const syncedNodesRef = useRef<Record<string, import('../../types').NodeData> | null>(null);

  // Same pattern for edges: track last synced store.edges reference
  const syncedEdgesRef = useRef<Record<string, import('../../types').EdgeData> | null>(null);

  // Ephemeral drag-children state (ref is correct: no re-renders needed during drag)
  const dragChildrenRef = useRef<Array<{ id: string; dx: number; dy: number }>>([]);

  // Sync zoom to store
  useEffect(() => { store.setZoom(zoom); }, [zoom]);

  // Fit view on diagram type switch
  useEffect(() => {
    setTimeout(() => rfInstance.fitView({ padding: 0.1 }), 50);
  }, [store.diagramType]);

  // Sync store.nodes → RF (fires on undo/redo/layout/diagram-switch/import)
  // Skips updates that WE triggered (drag stop, delete, etc.) via syncedNodesRef
  useEffect(() => {
    if (store.nodes === syncedNodesRef.current) return;
    syncedNodesRef.current = store.nodes;
    setRfNodes(nodesToRF(store.nodes, store.selected, store.selectionSet));
  }, [store.nodes]);

  // Sync store.edges → RF (same skip-if-own-write pattern)
  // Also re-derive when nodes change — handle routing depends on node positions
  useEffect(() => {
    syncedEdgesRef.current = store.edges;
    setRfEdges(edgesToRF(store.edges, store.nodes, store.selected, store.selectedType));
  }, [store.edges, store.nodes, store.selected, store.selectedType]);

  // After writing to the store from RF events, mark as synced so the above effects skip
  const markSynced = useCallback(() => {
    const st = useDiagramStore.getState();
    syncedNodesRef.current = st.nodes;
    syncedEdgesRef.current = st.edges;
  }, []);

  // Handle node changes from RF (selection, dimensions, drag positions, delete)
  const handleNodesChange = useCallback((changes: NodeChange[]) => {
    // Apply all changes to local RF state (handles drag positions, dimensions, selection visuals)
    onRFNodesChange(changes.filter(c => c.type !== 'remove') as NodeChange<Node<DiagramNodeData>>[]);

    for (const c of changes) {
      if (c.type === 'select') {
        if (c.selected) store.setSelected(c.id, 'node');
        else if (store.selected === c.id) store.setSelected(null, null);
        markSynced();
      }
      if (c.type === 'remove') {
        store.deleteNode(c.id);
        markSynced();
      }
    }
  }, [onRFNodesChange, store, markSynced]);

  // Handle edge changes from RF (selection, delete)
  const handleEdgesChange = useCallback((changes: EdgeChange[]) => {
    // Apply all changes to local RF state — required by RF v12 controlled mode
    onRFEdgesChange(changes.filter(c => c.type !== 'remove') as EdgeChange<Edge<DiagramEdgeData>>[]);

    for (const c of changes) {
      if (c.type === 'select') {
        if (c.selected) store.setSelected(c.id, 'edge');
        else if (store.selected === c.id) store.setSelected(null, null);
        markSynced();
      }
      if (c.type === 'remove') {
        store.deleteEdge(c.id);
        markSynced();
      }
    }
  }, [onRFEdgesChange, store, markSynced]);

  // Drag start: record children offsets so we can move them with the container
  const onNodeDragStart = useCallback((_: React.MouseEvent, node: Node) => {
    const storeNode = store.nodes[node.id];
    if (!storeNode) return;
    const children = allDescendants(store.nodes, node.id);
    dragChildrenRef.current = children.map(childId => ({
      id: childId,
      dx: store.nodes[childId].x - storeNode.x,
      dy: store.nodes[childId].y - storeNode.y,
    }));
  }, [store.nodes]);

  // Drag: visually move children with container (RF doesn't know about our parent-child)
  const onNodeDrag = useCallback((_: React.MouseEvent, node: Node) => {
    if (dragChildrenRef.current.length === 0) return;
    const { x: nx, y: ny } = node.position;
    setRfNodes(nds => nds.map(n => {
      const offset = dragChildrenRef.current.find(o => o.id === n.id);
      return offset ? { ...n, position: { x: nx + offset.dx, y: ny + offset.dy } } : n;
    }));
  }, []);

  // Drag stop: write all final positions to store
  const onNodeDragStop = useCallback((_: React.MouseEvent, _node: Node) => {
    store.pushUndo();
    const currentRfNodes = rfInstance.getNodes();

    // Collect positions for the dragged node + its children
    const movedIds = new Set([_node.id, ...dragChildrenRef.current.map(c => c.id)]);
    const updates = currentRfNodes
      .filter(n => movedIds.has(n.id))
      .map(n => ({ id: n.id, x: n.position.x, y: n.position.y }));

    store.batchSetNodePos(updates);

    // Handle reparenting for the dragged node
    const storeNode = store.nodes[_node.id];
    if (storeNode) {
      const { x: nx, y: ny } = _node.position;
      const cx = nx + storeNode.w / 2, cy = ny + storeNode.h / 2;
      const newParent = findDropTarget(
        { ...store.nodes, [_node.id]: { ...storeNode, x: nx, y: ny } },
        storeNode.type, cx, cy, _node.id,
      );
      if (newParent !== storeNode.parentId) {
        store.setNodeParent(_node.id, newParent);
      }
    }

    dragChildrenRef.current = [];
    markSynced();
  }, [store, rfInstance, markSynced]);

  // Connection validation
  const isValidConnection = useCallback<IsValidConnection<Edge<DiagramEdgeData>>>((connection) => {
    const { source, target } = connection;
    if (!source || !target || source === target) return false;
    return canConnect(store.nodes, store.edges, store.activeLinkType, source, target).ok;
  }, [store]);

  const onConnect = useCallback((connection: Connection) => {
    const { source, target } = connection;
    if (!source || !target) return;
    const result = canConnect(store.nodes, store.edges, store.activeLinkType, source, target);
    if (result.ok) {
      const id = store.genEdgeId();
      store.addEdge({ id, type: store.activeLinkType, label: '', sourceId: source, targetId: target });
    } else {
      store.setStatus(`⚠ ${result.reason}`, 2500);
    }
  }, [store]);

  // Palette drop
  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const nodeType = e.dataTransfer.getData('nodeType');
    if (!nodeType || !META.nodeTypes[nodeType]) return;
    const position = rfInstance.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const meta = META.nodeTypes[nodeType];
    const id = store.genId();
    store.addNode({
      id, type: nodeType, label: meta.label,
      x: position.x - meta.behavior.defaultW / 2,
      y: position.y - meta.behavior.defaultH / 2,
      w: meta.behavior.defaultW,
      h: meta.behavior.defaultH,
      parentId: null,
    });
    // Do NOT call markSynced here — the new node must sync to RF via the effect
  }, [store, rfInstance]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const onNodeDoubleClick = useCallback((_: React.MouseEvent, node: Node) => {
    const current = store.nodes[node.id];
    const label = prompt('Edit label:', current?.label || '');
    if (label !== null) {
      store.updateNode(node.id, { label });
      markSynced();
    }
  }, [store, markSynced]);

  const onEdgeDoubleClick = useCallback((_: React.MouseEvent, edge: Edge) => {
    const current = store.edges[edge.id];
    const label = prompt('Edit label:', current?.label || '');
    if (label !== null) {
      useDiagramStore.setState(st => ({
        edges: { ...st.edges, [edge.id]: { ...st.edges[edge.id], label: label! } },
      }));
    }
  }, []);

  const onPaneClick = useCallback(() => {
    store.setSelected(null, null);
    store.setSelectionSet(new Set());
  }, [store]);

  return (
    <div className="canvas-wrap" style={{ flex: 1, position: 'relative' }}>
      <MarkerDefs />
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onConnect={onConnect}
        isValidConnection={isValidConnection}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeDoubleClick={onNodeDoubleClick}
        onEdgeDoubleClick={onEdgeDoubleClick}
        onPaneClick={onPaneClick}
        onInit={inst => { rfInstanceRef.current = inst as unknown as typeof rfInstanceRef.current; }}
        connectionMode={ConnectionMode.Loose}
        defaultViewport={{ x: 40, y: 40, zoom: 1 }}
        deleteKeyCode={null}
        multiSelectionKeyCode="Control"
        selectionKeyCode="Shift"
        zoomOnDoubleClick={false}
        elevateNodesOnSelect={false}
        elevateEdgesOnSelect={false}
      >
        <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#cbd5e1" />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
};

const FlowCanvas: React.FC = memo(() => (
  <ReactFlowProvider>
    <FlowCanvasInner />
  </ReactFlowProvider>
));

FlowCanvas.displayName = 'FlowCanvas';
export default FlowCanvas;
