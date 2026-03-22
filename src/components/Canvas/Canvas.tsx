import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { useDiagramStore } from '../../store/diagramStore';
import { META } from '../../meta/registry';
import type { DragState } from '../../types';
import {
  closestPort, snapToGrid,
  clampToParent, isEscapingParent,
  computeAllEdgePaths,
} from '../../utils/geometry';
import {
  renderOrder, findDropTarget, nodeAtPoint, allDescendants, canConnect,
} from '../../utils/nodeUtils';
import { relayoutSubtree } from '../../utils/layout';
import NodeShape from './NodeShape';
import EdgeShape from './EdgeShape';
import HighlightLayer from './HighlightLayer';

interface ConnectPreview {
  x1: number; y1: number; x2: number; y2: number;
}

interface Rubberband {
  x: number; y: number; w: number; h: number;
}

const Canvas: React.FC = () => {
  const store = useDiagramStore();
  const {
    nodes, edges, selected, selectedType,
    activeLinkType, showAllLabels, edgeRouting, pan, zoom,
  } = store;

  // Guard: Zustand Set may lose its prototype after HMR module reload
  const rawSS = store.selectionSet;
  const selectionSet: Set<string> = rawSS instanceof Set ? rawSS : new Set<string>();

  // Pre-compute all edge paths with overlap prevention (port fan-out + segment bundling)
  const edgePaths = useMemo(() => {
    try {
      return computeAllEdgePaths(edges, nodes, edgeRouting);
    } catch (err) {
      console.error('[Canvas] computeAllEdgePaths failed:', err);
      return new Map<string, { path: string; mid: { x: number; y: number } }>();
    }
  }, [edges, nodes, edgeRouting]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const paletteDragTypeRef = useRef<string | null>(null);
  // Auto-scroll state: tracks current mouse position and active RAF id
  const scrollStateRef = useRef<{ rafId: number | null; mx: number; my: number }>({ rafId: null, mx: 0, my: 0 });

  const [connectPreview, setConnectPreview] = useState<ConnectPreview | null>(null);
  const [rubberband, setRubberband] = useState<Rubberband | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredPortId, setHoveredPortId] = useState<string | null>(null);
  const [connectingValidIds, setConnectingValidIds] = useState<Set<string>>(new Set());
  const [connectingHoveredId, setConnectingHoveredId] = useState<string | null>(null);
  const [highlightValidIds, setHighlightValidIds] = useState<string[]>([]);
  const [highlightActiveId, setHighlightActiveId] = useState<string | null>(null);

  // Edge label inline editor
  const [editorState, setEditorState] = useState<{
    edgeId: string; x: number; y: number; value: string;
  } | null>(null);

  function clientToCanvas(cx: number, cy: number) {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: (cx - rect.left - pan.x) / zoom,
      y: (cy - rect.top - pan.y) / zoom,
    };
  }

  function getValidContainerIds(nodeType: string, excludeId?: string): string[] {
    return Object.values(nodes)
      .filter(n => {
        if (excludeId && n.id === excludeId) return false;
        const b = META.nodeTypes[n.type]?.behavior;
        return b?.isContainer && b.canContain.includes(nodeType);
      })
      .map(n => n.id);
  }

  // ── Auto-scroll loop: pans the canvas when dragging near the edge ────────
  function stopScrollLoop() {
    if (scrollStateRef.current.rafId !== null) {
      cancelAnimationFrame(scrollStateRef.current.rafId);
      scrollStateRef.current.rafId = null;
    }
  }

  function startScrollLoop() {
    stopScrollLoop();
    const ZONE = 64;       // px from edge to start scrolling
    const MAX_SPEED = 14;  // max px per frame

    const tick = () => {
      const d = dragRef.current;
      if (!d || d.kind !== 'move') { scrollStateRef.current.rafId = null; return; }

      const wrap = wrapRef.current;
      const svgEl = svgRef.current;
      if (!wrap || !svgEl) { scrollStateRef.current.rafId = requestAnimationFrame(tick); return; }

      const rect = wrap.getBoundingClientRect();
      const { mx, my } = scrollStateRef.current;

      // Only auto-scroll while pointer is inside the canvas wrapper
      let sdx = 0, sdy = 0;
      if (mx >= rect.left && mx <= rect.right && my >= rect.top && my <= rect.bottom) {
        const ease = (dist: number) => MAX_SPEED * (1 - dist / ZONE);
        if (mx < rect.left + ZONE) sdx = -ease(mx - rect.left);
        if (mx > rect.right - ZONE) sdx =  ease(rect.right - mx);
        if (my < rect.top + ZONE)   sdy = -ease(my - rect.top);
        if (my > rect.bottom - ZONE) sdy =  ease(rect.bottom - my);
      }
      sdx = Math.round(sdx);
      sdy = Math.round(sdy);

      if (sdx !== 0 || sdy !== 0) {
        const state = useDiagramStore.getState();
        const curPan  = state.pan;
        const curZoom = state.zoom;
        const newPan = { x: curPan.x + sdx, y: curPan.y + sdy };
        state.setPan(newPan);

        // Recompute canvas-space coords from the current mouse position with the new pan,
        // then update dragged node(s) so they follow the cursor as the canvas scrolls.
        const svgRect = svgEl.getBoundingClientRect();
        const ptx = (mx - svgRect.left - newPan.x) / curZoom;
        const pty = (my - svgRect.top  - newPan.y) / curZoom;
        const dx = ptx - d.startX;
        const dy = pty - d.startY;
        const gs = META.canvasRules.gridSize;
        const newX = snapToGrid(d.origX + dx, gs);
        const newY = snapToGrid(d.origY + dy, gs);
        const updates = [
          { id: d.nodeId, x: newX, y: newY },
          ...d.childOffsets.map(co => ({ id: co.id, x: newX + co.dx, y: newY + co.dy })),
          ...d.batchOffsets.map(co => ({ id: co.id, x: newX + co.dx, y: newY + co.dy })),
        ];
        state.batchSetNodePos(updates);
      }

      scrollStateRef.current.rafId = requestAnimationFrame(tick);
    };
    scrollStateRef.current.rafId = requestAnimationFrame(tick);
  }

  // Cleanup RAF on unmount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => stopScrollLoop(), []);

  // ── Mouse Down ──────────────────────────────────────────────────────────
  const onMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (editorState) commitEdgeLabel();

    // Middle or Alt+left → pan
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      dragRef.current = {
        kind: 'pan', startX: e.clientX, startY: e.clientY, origPan: { ...pan },
      };
      e.preventDefault();
      return;
    }
    if (e.button !== 0) return;

    const t = e.target as Element;

    // Port → connect
    if (t.classList.contains('port-hit')) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const fromNodeId = (t as SVGElement).dataset.node!;
      const fromType = nodes[fromNodeId]?.type;
      const lm = META.linkTypes[activeLinkType];
      const validIds = new Set(
        Object.values(nodes)
          .filter(n => n.id !== fromNodeId && lm.rules.allowedTo.includes(n.type) && lm.rules.allowedFrom.includes(fromType))
          .map(n => n.id)
      );
      dragRef.current = {
        kind: 'connect', fromNodeId,
        curX: pt.x, curY: pt.y,
        validTargetIds: validIds,
        previewEnd: { x: pt.x, y: pt.y },
      };
      const from = nodes[fromNodeId];
      const sp = closestPort(from, pt.x, pt.y);
      setConnectPreview({ x1: sp.x, y1: sp.y, x2: pt.x, y2: pt.y });
      setConnectingValidIds(validIds);
      e.stopPropagation();
      return;
    }

    // Resize handle
    if (t.classList.contains('resize-handle')) {
      const nodeId = (t as SVGElement).dataset.id!;
      const dir = (t as SVGElement).dataset.dir ?? 'se';
      const node = nodes[nodeId];
      const pt = clientToCanvas(e.clientX, e.clientY);
      dragRef.current = {
        kind: 'resize', nodeId, dir,
        startX: pt.x, startY: pt.y,
        origX: node.x, origY: node.y,
        origW: node.w, origH: node.h,
      };
      e.stopPropagation();
      return;
    }

    // Node hit
    const nodeEl = t.closest('[data-id]') as SVGElement | null;
    const nodeId = nodeEl?.dataset.id;
    if (nodeId && nodes[nodeId]) {
      const node = nodes[nodeId];

      if (e.shiftKey) {
        const newSet = new Set(selectionSet);
        if (newSet.has(nodeId)) {
          newSet.delete(nodeId);
          const remaining = [...newSet];
          store.setSelected(remaining.length ? remaining[remaining.length - 1] : null, remaining.length ? 'node' : null);
        } else {
          newSet.add(nodeId);
          store.setSelected(nodeId, 'node');
        }
        store.setSelectionSet(newSet);
        e.stopPropagation();
        return;
      }

      const isBatchDrag = selectionSet.has(nodeId) && selectionSet.size > 1;
      if (!isBatchDrag) {
        store.setSelectionSet(new Set([nodeId]));
      }
      store.setSelected(nodeId, 'node');

      const pt = clientToCanvas(e.clientX, e.clientY);
      const primaryDescendants = new Set(allDescendants(nodes, nodeId));
      const childOffsets = [...primaryDescendants].map(id => ({
        id, dx: nodes[id].x - node.x, dy: nodes[id].y - node.y,
      }));

      const batchOffsets: Array<{ id: string; dx: number; dy: number }> = [];
      if (selectionSet.size > 1) {
        const seenIds = new Set([nodeId, ...primaryDescendants]);
        selectionSet.forEach(selId => {
          if (selId === nodeId || !nodes[selId]) return;
          if (!seenIds.has(selId)) {
            seenIds.add(selId);
            const sn = nodes[selId];
            batchOffsets.push({ id: selId, dx: sn.x - node.x, dy: sn.y - node.y });
          }
          allDescendants(nodes, selId).forEach(descId => {
            if (!seenIds.has(descId) && nodes[descId]) {
              seenIds.add(descId);
              batchOffsets.push({ id: descId, dx: nodes[descId].x - node.x, dy: nodes[descId].y - node.y });
            }
          });
        });
      }

      dragRef.current = {
        kind: 'move', nodeId,
        startX: pt.x, startY: pt.y,
        origX: node.x, origY: node.y,
        origParentId: node.parentId,
        childOffsets, batchOffsets,
        hasMoved: false, escaping: false,
        invalidDrop: false, hoverTarget: null,
      };
      scrollStateRef.current.mx = e.clientX;
      scrollStateRef.current.my = e.clientY;
      startScrollLoop();

      const validIds = getValidContainerIds(node.type, nodeId);
      setHighlightValidIds(validIds);
      e.stopPropagation();
      return;
    }

    // Edge hit
    const edgeEl = t.closest('.edge-group, .edge-hit') as SVGElement | null;
    const edgeId = edgeEl?.dataset.id || edgeEl?.closest('[data-id]')?.getAttribute('data-id');
    if (edgeId && edges[edgeId]) {
      store.setSelected(edgeId, 'edge');
      e.stopPropagation();
      return;
    }

    // Empty canvas
    store.setSelectionSet(new Set());
    store.setSelected(null, null);
    if (!e.shiftKey) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      dragRef.current = { kind: 'rubberband', startX: pt.x, startY: pt.y };
    }
  }, [nodes, edges, pan, zoom, activeLinkType, selectionSet, editorState]);

  // ── Mouse Move ──────────────────────────────────────────────────────────
  const onMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const d = dragRef.current;

    if (!d) {
      // Hover: update hovered node/port
      const t = e.target as Element;
      const nodeEl = t.closest('[data-id]') as SVGElement | null;
      const hId = nodeEl?.dataset.id && nodes[nodeEl.dataset.id] ? nodeEl.dataset.id : null;
      const portId = t.classList?.contains('port-hit') ? (t as SVGElement).dataset.port ?? null : null;
      setHoveredNodeId(hId ?? null);
      setHoveredPortId(portId);
      return;
    }

    if (d.kind === 'rubberband') {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const rx = Math.min(pt.x, d.startX);
      const ry = Math.min(pt.y, d.startY);
      const rw = Math.abs(pt.x - d.startX);
      const rh = Math.abs(pt.y - d.startY);
      setRubberband({ x: rx, y: ry, w: rw, h: rh });
      return;
    }

    if (d.kind === 'pan') {
      store.setPan({
        x: d.origPan.x + (e.clientX - d.startX),
        y: d.origPan.y + (e.clientY - d.startY),
      });
      return;
    }

    if (d.kind === 'connect') {
      const pt = clientToCanvas(e.clientX, e.clientY);
      d.curX = pt.x; d.curY = pt.y;
      const from = nodes[d.fromNodeId];

      const t = e.target as Element;
      const nodeEl = t.closest('[data-id]') as SVGElement | null;
      const hId = nodeEl?.dataset.id && d.validTargetIds.has(nodeEl.dataset.id) ? nodeEl.dataset.id : null;
      setConnectingHoveredId(hId ?? null);

      // Snap preview to the target's nearest port when hovering over a valid target,
      // so the line always terminates at the node boundary — never inside the node body.
      const tgtNode = hId ? nodes[hId] : null;
      const sp = closestPort(from, pt.x, pt.y);
      const epSnapped = tgtNode
        ? closestPort(tgtNode, sp.x, sp.y)
        : { x: pt.x, y: pt.y };
      setConnectPreview({ x1: sp.x, y1: sp.y, x2: epSnapped.x, y2: epSnapped.y });
      return;
    }

    if (d.kind === 'resize') {
      const pt = clientToCanvas(e.clientX, e.clientY);
      const m = META.nodeTypes[nodes[d.nodeId]?.type]?.behavior;
      if (!m) return;
      const dx = pt.x - d.startX, dy = pt.y - d.startY;
      const dir = d.dir;

      let newX = d.origX, newY = d.origY, newW = d.origW, newH = d.origH;

      if (dir.includes('e')) newW = Math.max(m.minW, d.origW + dx);
      if (dir.includes('s')) newH = Math.max(m.minH, d.origH + dy);
      if (dir.includes('w')) {
        newW = Math.max(m.minW, d.origW - dx);
        newX = d.origX + d.origW - newW;
      }
      if (dir.includes('n')) {
        newH = Math.max(m.minH, d.origH - dy);
        newY = d.origY + d.origH - newH;
      }

      store.updateNode(d.nodeId, { x: newX, y: newY, w: newW, h: newH });

      // Expand ancestor containers if the resized node now exceeds their bounds
      if (nodes[d.nodeId]?.parentId) {
        store.expandAncestorsForNode(d.nodeId, newX, newY, newW, newH);
      }
      return;
    }

    if (d.kind === 'move') {
      scrollStateRef.current.mx = e.clientX;
      scrollStateRef.current.my = e.clientY;
      const pt = clientToCanvas(e.clientX, e.clientY);
      const dx = pt.x - d.startX, dy = pt.y - d.startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) d.hasMoved = true;
      const gs = META.canvasRules.gridSize;
      let newX = snapToGrid(d.origX + dx, gs);
      let newY = snapToGrid(d.origY + dy, gs);

      const node = nodes[d.nodeId];

      if (node.parentId && !d.escaping) {
        const parent = nodes[node.parentId];
        if (parent) {
          const clamped = clampToParent(node, parent, newX, newY);
          // Test escape with unclamped position
          const testNode = { ...node, x: newX, y: newY };
          if (isEscapingParent(testNode, parent, 24)) {
            d.escaping = true;
          } else {
            newX = clamped.x;
            newY = clamped.y;
          }
        }
      }

      const updates: Array<{ id: string; x: number; y: number }> = [
        { id: d.nodeId, x: newX, y: newY },
        ...d.childOffsets.map(co => ({ id: co.id, x: newX + co.dx, y: newY + co.dy })),
        ...d.batchOffsets.map(co => ({ id: co.id, x: newX + co.dx, y: newY + co.dy })),
      ];
      store.batchSetNodePos(updates);

      // Live highlight
      const nodeCx = newX + node.w / 2, nodeCy = newY + node.h / 2;
      const hoverId = findDropTarget(nodes, node.type, nodeCx, nodeCy, node.id);
      if (hoverId !== d.hoverTarget) {
        d.hoverTarget = hoverId;
        setHighlightActiveId(hoverId ?? null);
      }

      const canGoRoot = META.canvasRules.rootCanContain.includes(node.type);
      d.invalidDrop = d.escaping && !hoverId && !canGoRoot;
    }
  }, [nodes, pan, zoom]);

  // ── Mouse Up ────────────────────────────────────────────────────────────
  const onMouseUp = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;

    if (d.kind === 'pan') {
      dragRef.current = null;
      return;
    }

    if (d.kind === 'rubberband') {
      setRubberband(null);
      const pt = clientToCanvas(e.clientX, e.clientY);
      const rx = Math.min(pt.x, d.startX), ry = Math.min(pt.y, d.startY);
      const rw = Math.abs(pt.x - d.startX), rh = Math.abs(pt.y - d.startY);
      if (rw > 4 && rh > 4) {
        const hit = Object.values(nodes).filter(n =>
          n.x < rx + rw && n.x + n.w > rx && n.y < ry + rh && n.y + n.h > ry
        );
        if (hit.length) {
          store.setSelectionSet(new Set(hit.map(n => n.id)));
          store.setSelected(hit[0].id, 'node');
        }
      }
      dragRef.current = null;
      return;
    }

    if (d.kind === 'connect') {
      setConnectPreview(null);
      setConnectingValidIds(new Set());
      setConnectingHoveredId(null);
      const pt = clientToCanvas(e.clientX, e.clientY);
      const toId = nodeAtPoint(nodes, pt.x, pt.y, d.fromNodeId);
      if (toId) {
        const result = canConnect(nodes, edges, activeLinkType, d.fromNodeId, toId);
        if (result.ok) {
          const id = store.genEdgeId();
          store.addEdge({ id, type: activeLinkType, label: '', sourceId: d.fromNodeId, targetId: toId });
          store.setSelected(id, 'edge');
          store.setStatus(`+ Connected: ${activeLinkType}`, 1500);
        } else {
          store.setStatus(`⚠ ${result.reason}`, 2500);
        }
      }
      dragRef.current = null;
      return;
    }

    if (d.kind === 'resize') {
      store.pushUndo();
      // Use the latest store state to avoid stale closure from drag events
      const { nodes: latestNodes, edges: latestEdges } = useDiagramStore.getState();
      const node = latestNodes[d.nodeId];
      const nodeMeta = node ? META.nodeTypes[node.type] : null;

      if (nodeMeta?.behavior.isContainer) {
        // Re-layout children within the new container bounds
        const posUpdates = relayoutSubtree(d.nodeId, latestNodes, latestEdges);
        if (posUpdates.length > 0) store.batchSetNodePos(posUpdates);
      } else {
        // Non-container: clamp any children to stay within bounds
        allDescendants(latestNodes, d.nodeId).forEach(id => {
          const child = latestNodes[id];
          if (child && node) {
            const clamped = clampToParent(child, node, child.x, child.y);
            store.setNodePos(id, clamped.x, clamped.y);
          }
        });
      }
      dragRef.current = null;
      return;
    }

    if (d.kind === 'move') {
      stopScrollLoop();
      setHighlightValidIds([]);
      setHighlightActiveId(null);

      if (d.hasMoved) {
        store.pushUndo();
        const node = nodes[d.nodeId];
        const cx = node.x + node.w / 2, cy = node.y + node.h / 2;
        const newParent = findDropTarget(nodes, node.type, cx, cy, node.id);

        if (newParent) {
          const pm = META.nodeTypes[nodes[newParent].type];
          if (allDescendants(nodes, d.nodeId).includes(newParent)) {
            revertMove(d);
            store.setStatus('⚠ Cannot move a container into its own child', 2500);
          } else if (!pm.behavior.canContain.includes(node.type)) {
            revertMove(d);
            store.setStatus(`⚠ ${nodes[newParent].type} cannot contain ${node.type}`, 2500);
          } else {
            store.setNodeParent(d.nodeId, newParent);
            // Clamp final pos within new parent
            const parent = nodes[newParent];
            const clamped = clampToParent(node, parent, node.x, node.y);
            const cdx = clamped.x - node.x, cdy = clamped.y - node.y;
            const clampUpdates = [
              { id: d.nodeId, x: clamped.x, y: clamped.y },
              ...d.childOffsets.map(co => ({ id: co.id, x: nodes[co.id]?.x + cdx, y: nodes[co.id]?.y + cdy })),
              ...d.batchOffsets.map(co => ({ id: co.id, x: (nodes[co.id]?.x ?? 0) + cdx, y: (nodes[co.id]?.y ?? 0) + cdy })),
            ].filter(u => nodes[u.id]);
            store.batchSetNodePos(clampUpdates);
          }
        } else if (!d.escaping && node.parentId) {
          revertMove(d);
        } else {
          if (!META.canvasRules.rootCanContain.includes(node.type)) {
            revertMove(d);
            store.setStatus(`⚠ ${node.type} must be inside a container`, 2500);
          } else {
            store.setNodeParent(d.nodeId, null);
          }
        }
      } else {
        // Tiny/no movement — clamp to parent
        const node = nodes[d.nodeId];
        if (node.parentId) {
          const parent = nodes[node.parentId];
          if (parent) {
            const clamped = clampToParent(node, parent, node.x, node.y);
            store.setNodePos(d.nodeId, clamped.x, clamped.y);
          }
        }
      }
      dragRef.current = null;
    }
  }, [nodes, edges, pan, zoom, activeLinkType]);

  function revertMove(d: Extract<DragState, { kind: 'move' }>) {
    const node = nodes[d.nodeId];
    if (!node) return;
    store.setNodeParent(d.nodeId, d.origParentId);
    const updates = [
      { id: d.nodeId, x: d.origX, y: d.origY },
      ...d.childOffsets.map(co => ({ id: co.id, x: d.origX + co.dx, y: d.origY + co.dy })),
      ...d.batchOffsets.map(co => ({ id: co.id, x: d.origX + co.dx, y: d.origY + co.dy })),
    ].filter(u => nodes[u.id]);
    store.batchSetNodePos(updates);
  }

  // ── Double Click ────────────────────────────────────────────────────────
  const onDblClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const t = e.target as Element;
    const labelHit = t.closest('.edge-label-hit') as SVGElement | null;
    if (labelHit?.dataset.id && edges[labelHit.dataset.id]) {
      const edgeId = labelHit.dataset.id;
      store.setSelected(edgeId, 'edge');
      setEditorState({
        edgeId,
        x: e.clientX,
        y: e.clientY - 20,
        value: edges[edgeId].label || '',
      });
      return;
    }
    const nodeEl = t.closest('[data-id]') as SVGElement | null;
    const nodeId = nodeEl?.dataset.id;
    if (nodeId && nodes[nodeId]) {
      const node = nodes[nodeId];
      const newLabel = prompt(`Label for ${node.type}:`, node.label || '');
      if (newLabel !== null) {
        store.pushUndo();
        store.setNodePos(nodeId, node.x, node.y); // touch node to trigger re-render
        useDiagramStore.setState(s => ({
          nodes: { ...s.nodes, [nodeId]: { ...s.nodes[nodeId], label: newLabel } }
        }));
      }
    }
  }, [nodes, edges]);

  function commitEdgeLabel() {
    if (!editorState) return;
    const edge = edges[editorState.edgeId];
    if (edge && editorState.value !== edge.label) {
      store.pushUndo();
      useDiagramStore.setState(s => ({
        edges: { ...s.edges, [editorState.edgeId]: { ...s.edges[editorState.edgeId], label: editorState.value } }
      }));
    }
    setEditorState(null);
  }

  // ── Wheel ───────────────────────────────────────────────────────────────
  const onWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const rect = svgRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const currentZoom = useDiagramStore.getState().zoom;
    const currentPan = useDiagramStore.getState().pan;
    const newZoom = Math.min(4, Math.max(0.1, currentZoom * factor));
    store.setPanZoom(
      {
        x: mx - (mx - currentPan.x) * (newZoom / currentZoom),
        y: my - (my - currentPan.y) * (newZoom / currentZoom),
      },
      newZoom
    );
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [onWheel]);

  // ── Palette drop ────────────────────────────────────────────────────────
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const type = e.dataTransfer.getData('nodeType') || paletteDragTypeRef.current;
    if (!type) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    const targetId = findDropTarget(nodes, type, pt.x, pt.y, '');
    if (targetId !== highlightActiveId) {
      setHighlightActiveId(targetId ?? null);
      setHighlightValidIds(getValidContainerIds(type));
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('nodeType');
    setHighlightValidIds([]);
    setHighlightActiveId(null);
    if (!type || !META.nodeTypes[type]) return;

    const pt = clientToCanvas(e.clientX, e.clientY);
    const m = META.nodeTypes[type];
    const { behavior: b } = m;
    const gs = META.canvasRules.gridSize;

    const parentId = findDropTarget(nodes, type, pt.x, pt.y, '');
    if (!parentId && !META.canvasRules.rootCanContain.includes(type)) {
      store.setStatus(`⚠ ${type} must be placed inside a container`, 2500);
      return;
    }

    let x = snapToGrid(pt.x - b.defaultW / 2, gs);
    let y = snapToGrid(pt.y - b.defaultH / 2, gs);

    if (parentId) {
      const parent = nodes[parentId];
      const ps = META.nodeTypes[parent.type].style;
      const headerH = ps.headerHeight || 0;
      const pad = 8;
      x = Math.max(parent.x + pad, Math.min(parent.x + parent.w - b.defaultW - pad, x));
      y = Math.max(parent.y + headerH + pad, Math.min(parent.y + parent.h - b.defaultH - pad, y));
    }

    const id = store.genId();
    store.addNode({ id, type, label: '', x, y, w: b.defaultW, h: b.defaultH, parentId: parentId || null });
    store.setSelected(id, 'node');
    store.setStatus(`+ Added ${type}`, 1500);
  };

  const draggedNodeId = dragRef.current?.kind === 'move' && (dragRef.current as Extract<DragState, {kind:'move'}>).invalidDrop
    ? (dragRef.current as Extract<DragState, {kind:'move'}>).nodeId
    : null;

  const ordered = renderOrder(nodes);

  const cursorClass = dragRef.current?.kind === 'connect'
    ? 'canvas-wrap connecting'
    : dragRef.current?.kind === 'pan'
    ? 'canvas-wrap panning'
    : 'canvas-wrap';

  return (
    <div
      className={cursorClass}
      ref={wrapRef}
      style={{ flex: 1, position: 'relative', overflow: 'hidden' }}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <svg
        ref={svgRef}
        id="svg-canvas"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: '100%', display: 'block' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onDoubleClick={onDblClick}
        onContextMenu={e => e.preventDefault()}
      >
        <defs>
          <marker id="marker-preview" markerWidth={8} markerHeight={6} refX={8} refY={3} orient="auto" markerUnits="userSpaceOnUse">
            <polygon points="0 0, 8 3, 0 6" fill="#3b82f6" />
          </marker>
          {Object.entries(META.linkTypes).map(([type, lm]) => {
            if (lm.style.markerEnd === 'none' && !lm.style.markerStart) return null;
            return (
              <React.Fragment key={type}>
                {lm.style.markerEnd !== 'none' && (
                  <marker id={`marker-${type}`}
                    markerWidth={lm.style.markerEnd === 'hollow-triangle' ? 12 : 10}
                    markerHeight={lm.style.markerEnd === 'hollow-triangle' ? 10 : 7}
                    refX={lm.style.markerEnd === 'hollow-triangle' ? 11 : 10}
                    refY={lm.style.markerEnd === 'hollow-triangle' ? 5 : 3.5}
                    orient="auto" markerUnits="userSpaceOnUse">
                    {lm.style.markerEnd === 'filled' && <polygon points="0 0, 10 3.5, 0 7" fill={lm.style.stroke} />}
                    {lm.style.markerEnd === 'open' && <polyline points="1 1, 9 3.5, 1 6" stroke={lm.style.stroke} fill="none" strokeWidth={1.5} />}
                    {lm.style.markerEnd === 'hollow-triangle' && <polygon points="0 0, 10 5, 0 10" fill="white" stroke={lm.style.stroke} strokeWidth={1.5} />}
                  </marker>
                )}
                {lm.style.markerStart && (
                  <marker id={`marker-start-${type}`}
                    markerWidth={16} markerHeight={10} refX={0} refY={5}
                    orient="auto-start-reverse" markerUnits="userSpaceOnUse">
                    {lm.style.markerStart === 'filled-diamond' && <polygon points="0 5, 8 0, 16 5, 8 10" fill={lm.style.stroke} stroke={lm.style.stroke} strokeWidth={1} />}
                    {lm.style.markerStart === 'hollow-diamond' && <polygon points="0 5, 8 0, 16 5, 8 10" fill="white" stroke={lm.style.stroke} strokeWidth={1.5} />}
                  </marker>
                )}
              </React.Fragment>
            );
          })}
        </defs>

        <g id="canvas-group" transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>
          {/* Highlight layer */}
          <g id="highlight-layer">
            <HighlightLayer
              nodes={nodes}
              validContainerIds={highlightValidIds}
              activeTargetId={highlightActiveId}
            />
          </g>

          {/* Nodes */}
          <g id="nodes-layer">
            {ordered.map(node => {
              const meta = META.nodeTypes[node.type];
              if (!meta) return null;
              return (
                <NodeShape
                  key={node.id}
                  node={node}
                  meta={meta}
                  isSelected={selected === node.id && selectedType === 'node'}
                  isInSelectionSet={selectionSet.has(node.id)}
                  isGhosted={draggedNodeId === node.id}
                  hoveredNodeId={hoveredNodeId}
                  hoveredPortId={hoveredPortId}
                  connectingValidIds={connectingValidIds}
                  connectingHoveredId={connectingHoveredId}
                  isConnecting={dragRef.current?.kind === 'connect'}
                  onMouseDown={(_ev, _nodeId) => {
                    // Drag logic is handled at the SVG level via bubbling — do NOT stop propagation
                  }}
                  onPortMouseDown={(ev, nodeId, _portId) => {
                    ev.stopPropagation();
                    const fromType = nodes[nodeId]?.type;
                    const lm = META.linkTypes[activeLinkType];
                    const validIds = new Set(
                      Object.values(nodes)
                        .filter(n => n.id !== nodeId && lm.rules.allowedTo.includes(n.type) && lm.rules.allowedFrom.includes(fromType))
                        .map(n => n.id)
                    );
                    const pt = clientToCanvas(ev.clientX, ev.clientY);
                    dragRef.current = {
                      kind: 'connect', fromNodeId: nodeId,
                      curX: pt.x, curY: pt.y,
                      validTargetIds: validIds,
                      previewEnd: { x: pt.x, y: pt.y },
                    };
                    const from = nodes[nodeId];
                    const sp = closestPort(from, pt.x, pt.y);
                    setConnectPreview({ x1: sp.x, y1: sp.y, x2: pt.x, y2: pt.y });
                    setConnectingValidIds(validIds);
                  }}
                />
              );
            })}
          </g>

          {/* Edges — rendered after nodes so container fills don't obscure them */}
          <g id="edges-layer">
            {Object.values(edges).map(edge => {
              const src = nodes[edge.sourceId];
              const tgt = nodes[edge.targetId];
              if (!src || !tgt) return null;
              const meta = META.linkTypes[edge.type];
              if (!meta) return null;
              const precomputed = edgePaths.get(edge.id);
              return (
                <EdgeShape
                  key={edge.id}
                  edge={edge}
                  src={src}
                  tgt={tgt}
                  meta={meta}
                  isSelected={selected === edge.id && selectedType === 'edge'}
                  showAllLabels={showAllLabels}
                  routing={edgeRouting}
                  allNodes={nodes}
                  precomputedPath={precomputed?.path}
                  precomputedMid={precomputed?.mid}
                  onMouseDown={(ev, id) => { store.setSelected(id, 'edge'); ev.stopPropagation(); }}
                  onDoubleClick={(ev, id) => {
                    store.setSelected(id, 'edge');
                    setEditorState({ edgeId: id, x: ev.clientX, y: ev.clientY - 20, value: edges[id].label || '' });
                    ev.stopPropagation();
                  }}
                />
              );
            })}
          </g>

          {/* Connect preview */}
          {connectPreview && (
            <line
              x1={connectPreview.x1} y1={connectPreview.y1}
              x2={connectPreview.x2} y2={connectPreview.y2}
              stroke="#3b82f6" strokeWidth={1.5} strokeDasharray="6,3"
              markerEnd="url(#marker-preview)"
              style={{ pointerEvents: 'none' }}
            />
          )}

          {/* Rubberband */}
          {rubberband && (
            <rect
              x={rubberband.x} y={rubberband.y}
              width={rubberband.w} height={rubberband.h}
              fill="rgba(66,133,244,0.1)"
              stroke="#4285f4" strokeDasharray="4 2" strokeWidth={1}
              style={{ pointerEvents: 'none' }}
            />
          )}
        </g>
      </svg>

      {/* Edge label inline editor */}
      {editorState && (
        <input
          style={{
            position: 'fixed',
            left: editorState.x,
            top: editorState.y,
            zIndex: 9000,
            background: 'white',
            border: '1.5px solid #3b82f6',
            borderRadius: 5,
            padding: '3px 7px',
            fontSize: 11,
            minWidth: 90,
            maxWidth: 180,
            boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
            color: '#1e293b',
            outline: 'none',
          }}
          value={editorState.value}
          placeholder="Edge label…"
          onChange={e => setEditorState(prev => prev ? { ...prev, value: e.target.value } : null)}
          onKeyDown={e => {
            if (e.key === 'Enter') { commitEdgeLabel(); }
            if (e.key === 'Escape') setEditorState(null);
            e.stopPropagation();
          }}
          onBlur={commitEdgeLabel}
          autoFocus
        />
      )}
    </div>
  );
};

export default Canvas;
