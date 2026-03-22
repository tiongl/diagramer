import React, { useCallback, useRef, useEffect, memo } from 'react';
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap,
  BackgroundVariant, ConnectionMode, useReactFlow, useViewport,
  useNodesState, useEdgesState, applyNodeChanges, applyEdgeChanges,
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

  const [rfNodes, setRfNodes, onRFNodesChange] = useNodesState<Node<DiagramNodeData>>([]);
  const [rfEdges, setRfEdges, onRFEdgesChange] = useEdgesState<Edge<DiagramEdgeData>>([]);

  // suppress unused warnings — these are intentionally replaced by custom handlers
  void onRFNodesChange;
  void onRFEdgesChange;

  const storeNodesRef = useRef(store.nodes);
  const storeEdgesRef = useRef(store.edges);
  const dragChildrenRef = useRef<Array<{ id: string; dx: number; dy: number }>>([]);

  // Sync zoom to store
  useEffect(() => { store.setZoom(zoom); }, [zoom]);

  // Initialize on mount and diagram type switch
  useEffect(() => {
    storeNodesRef.current = store.nodes;
    storeEdgesRef.current = store.edges;
    setRfNodes(nodesToRF(store.nodes));
    setRfEdges(edgesToRF(store.edges));
    setTimeout(() => rfInstance.fitView({ padding: 0.1 }), 50);
  }, [store.diagramType]);

  // Sync external store changes (undo/redo, import, relayout) to RF
  useEffect(() => {
    if (store.nodes !== storeNodesRef.current) {
      storeNodesRef.current = store.nodes;
      setRfNodes(nodesToRF(store.nodes));
    }
  }, [store.nodes]);

  useEffect(() => {
    if (store.edges !== storeEdgesRef.current) {
      storeEdgesRef.current = store.edges;
      setRfEdges(edgesToRF(store.edges));
    }
  }, [store.edges]);

  // Handle node changes from RF
  const handleNodesChange = useCallback((changes: NodeChange[]) => {
    const safeChanges = changes.filter(c => c.type !== 'remove');
    setRfNodes(nds => applyNodeChanges(safeChanges, nds) as Node<DiagramNodeData>[]);

    for (const c of changes) {
      if (c.type === 'select') {
        if (c.selected) store.setSelected(c.id, 'node');
        else if (store.selected === c.id) store.setSelected(null, null);
      }
      if (c.type === 'remove') {
        storeNodesRef.current = {};
        store.deleteNode(c.id);
      }
    }
  }, [store]);

  // Handle edge changes from RF
  const handleEdgesChange = useCallback((changes: EdgeChange[]) => {
    const safeChanges = changes.filter(c => c.type !== 'remove');
    setRfEdges(eds => applyEdgeChanges(safeChanges, eds) as Edge<DiagramEdgeData>[]);

    for (const c of changes) {
      if (c.type === 'select') {
        if (c.selected) store.setSelected(c.id, 'edge');
        else if (store.selected === c.id) store.setSelected(null, null);
      }
      if (c.type === 'remove') {
        storeEdgesRef.current = {};
        store.deleteEdge(c.id);
      }
    }
  }, [store]);

  // Drag start: record children offsets for container drag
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

  // Drag: move children with container
  const onNodeDrag = useCallback((_: React.MouseEvent, node: Node) => {
    if (dragChildrenRef.current.length === 0) return;
    const nx = node.position.x, ny = node.position.y;
    setRfNodes(nds => nds.map(n => {
      const offset = dragChildrenRef.current.find(o => o.id === n.id);
      if (!offset) return n;
      return { ...n, position: { x: nx + offset.dx, y: ny + offset.dy } };
    }));
  }, []);

  // Drag stop: sync positions to store, handle reparenting
  const onNodeDragStop = useCallback((_: React.MouseEvent, draggedNode: Node) => {
    store.pushUndo();
    const currentNodes = rfInstance.getNodes();

    const updates: Array<{ id: string; x: number; y: number }> = [];
    updates.push({ id: draggedNode.id, x: draggedNode.position.x, y: draggedNode.position.y });
    dragChildrenRef.current.forEach(({ id, dx, dy }) => {
      updates.push({ id, x: draggedNode.position.x + dx, y: draggedNode.position.y + dy });
    });

    currentNodes.forEach(n => {
      if (n.id !== draggedNode.id && !dragChildrenRef.current.find(o => o.id === n.id)) {
        const sn = store.nodes[n.id];
        if (sn && (sn.x !== n.position.x || sn.y !== n.position.y)) {
          updates.push({ id: n.id, x: n.position.x, y: n.position.y });
        }
      }
    });

    store.batchSetNodePos(updates);

    const nx = draggedNode.position.x, ny = draggedNode.position.y;
    const storeNode = store.nodes[draggedNode.id];
    if (storeNode) {
      const cx = nx + storeNode.w / 2, cy = ny + storeNode.h / 2;
      const newParent = findDropTarget(
        { ...store.nodes, [draggedNode.id]: { ...storeNode, x: nx, y: ny } },
        storeNode.type, cx, cy, draggedNode.id
      );
      if (newParent !== storeNode.parentId) {
        store.setNodeParent(draggedNode.id, newParent);
      }
    }

    dragChildrenRef.current = [];
    storeNodesRef.current = useDiagramStore.getState().nodes;
    storeEdgesRef.current = useDiagramStore.getState().edges;
  }, [store, rfInstance]);

  // Connection validation
  const isValidConnection = useCallback<IsValidConnection<Edge<DiagramEdgeData>>>((connection) => {
    const source = connection.source;
    const target = connection.target;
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
      storeEdgesRef.current = useDiagramStore.getState().edges;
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
    const newNode = {
      id, type: nodeType, label: meta.label,
      x: position.x - meta.behavior.defaultW / 2,
      y: position.y - meta.behavior.defaultH / 2,
      w: meta.behavior.defaultW,
      h: meta.behavior.defaultH,
      parentId: null,
    };
    store.addNode(newNode);
    storeNodesRef.current = useDiagramStore.getState().nodes;
    storeEdgesRef.current = useDiagramStore.getState().edges;
  }, [store, rfInstance]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  // Double-click to edit labels
  const onNodeDoubleClick = useCallback((_: React.MouseEvent, node: Node) => {
    const current = store.nodes[node.id];
    const label = prompt('Edit label:', current?.label || '');
    if (label !== null) {
      store.updateNode(node.id, { label });
      storeNodesRef.current = useDiagramStore.getState().nodes;
    }
  }, [store]);

  const onEdgeDoubleClick = useCallback((_: React.MouseEvent, edge: Edge) => {
    const current = store.edges[edge.id];
    const label = prompt('Edit label:', current?.label || '');
    if (label !== null) {
      useDiagramStore.setState(st => ({
        edges: { ...st.edges, [edge.id]: { ...st.edges[edge.id], label: label! } }
      }));
      storeEdgesRef.current = useDiagramStore.getState().edges;
    }
  }, [store]);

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
        connectionMode={ConnectionMode.Loose}
        defaultViewport={{ x: 40, y: 40, zoom: 1 }}
        onInit={inst => { rfInstanceRef.current = inst as unknown as typeof rfInstanceRef.current; }}
        deleteKeyCode={null}
        multiSelectionKeyCode="Control"
        selectionKeyCode="Shift"
        zoomOnDoubleClick={false}
        elevateNodesOnSelect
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
