import { memo } from 'react';
import { Handle, Position, NodeResizer, type NodeProps, type Node } from '@xyflow/react';
import { META } from '../../meta/registry';
import { useDiagramStore } from '../../store/diagramStore';
import { relayoutSubtree } from '../../utils/layout';
import type { DiagramNodeData } from './conversion';

const handles = (
  <>
    <Handle type="source" position={Position.Top} id="top" className="diagram-handle" />
    <Handle type="source" position={Position.Right} id="right" className="diagram-handle" />
    <Handle type="source" position={Position.Bottom} id="bottom" className="diagram-handle" />
    <Handle type="source" position={Position.Left} id="left" className="diagram-handle" />
  </>
);

const DiagramNode = memo(({ data, selected }: NodeProps<Node<DiagramNodeData>>) => {
  const { nodeData } = data;
  const meta = META.nodeTypes[nodeData.type];
  if (!meta) return null;
  const s = meta.style;

  const selectionRing = selected ? (
    <div style={{
      position: 'absolute',
      inset: -3,
      border: '2px solid #3b82f6',
      borderRadius: s.shape === 'circle' ? '50%' : (s.cornerRadius + 3) + 'px',
      pointerEvents: 'none',
      zIndex: 999,
    }} />
  ) : null;

  if (s.shape === 'container') {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {meta.behavior.resizable && (
          <NodeResizer
            minWidth={meta.behavior.minW}
            minHeight={meta.behavior.minH}
            isVisible={selected}
            onResizeEnd={(_event, params) => {
              const { x, y, width, height } = params;
              const store = useDiagramStore.getState();
              store.pushUndo();
              store.updateNode(nodeData.id, { x, y, w: width, h: height });
              const latestNodes = useDiagramStore.getState().nodes;
              const latestEdges = useDiagramStore.getState().edges;
              const updates = relayoutSubtree(nodeData.id, latestNodes, latestEdges);
              if (updates.length > 0) store.batchSetNodePos(updates);
            }}
          />
        )}
        <div style={{
          width: '100%', height: '100%',
          border: `${s.strokeWidth}px dashed ${s.stroke}`,
          borderRadius: s.cornerRadius + 'px',
          background: s.fill,
          boxSizing: 'border-box',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{
            height: (s.headerHeight ?? 26) + 'px',
            background: s.stroke,
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            padding: '0 8px',
            gap: 4,
            fontSize: s.fontSize,
            fontWeight: s.fontWeight,
          }}>
            {s.icon && <span>{s.icon}</span>}
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {nodeData.label || meta.label}
            </span>
          </div>
        </div>
        {handles}
        {selectionRing}
      </div>
    );
  }

  if (s.shape === 'rect') {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <div style={{
          width: '100%', height: '100%',
          border: `${s.strokeWidth}px solid ${s.stroke}`,
          borderRadius: s.cornerRadius + 'px',
          background: s.fill,
          boxSizing: 'border-box',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', textAlign: 'center', padding: 4,
        }}>
          {s.icon && <span style={{ fontSize: 14 }}>{s.icon}</span>}
          <span style={{ fontSize: s.fontSize, fontWeight: s.fontWeight, color: s.textColor, wordBreak: 'break-word' }}>
            {nodeData.label || meta.label}
          </span>
        </div>
        {handles}
        {selectionRing}
      </div>
    );
  }

  if (s.shape === 'diamond') {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }}>
          <polygon
            points={`${nodeData.w/2},0 ${nodeData.w},${nodeData.h/2} ${nodeData.w/2},${nodeData.h} 0,${nodeData.h/2}`}
            fill={s.fill}
            stroke={s.stroke}
            strokeWidth={s.strokeWidth}
            strokeDasharray={s.strokeDash !== 'none' ? s.strokeDash : undefined}
          />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', textAlign: 'center', padding: 4 }}>
          {s.icon && <span style={{ fontSize: 14 }}>{s.icon}</span>}
          <span style={{ fontSize: s.fontSize, fontWeight: s.fontWeight, color: s.textColor, wordBreak: 'break-word' }}>
            {nodeData.label || meta.label}
          </span>
        </div>
        {handles}
        {selectionRing}
      </div>
    );
  }

  if (s.shape === 'circle') {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <div style={{
          width: '100%', height: '100%',
          border: `${s.strokeWidth}px solid ${s.stroke}`,
          borderRadius: '50%',
          background: s.fill,
          boxSizing: 'border-box',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', textAlign: 'center', padding: 4,
        }}>
          {s.icon && <span style={{ fontSize: 14 }}>{s.icon}</span>}
          <span style={{ fontSize: s.fontSize, fontWeight: s.fontWeight, color: s.textColor, wordBreak: 'break-word' }}>
            {nodeData.label || meta.label}
          </span>
        </div>
        {handles}
        {selectionRing}
      </div>
    );
  }

  if (s.shape === 'cylinder') {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', overflow: 'visible', pointerEvents: 'none' }} height={nodeData.h}>
          <rect x={s.strokeWidth/2} y={12} width={nodeData.w - s.strokeWidth} height={nodeData.h - 24} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
          <ellipse cx={nodeData.w/2} cy={nodeData.h - 12} rx={nodeData.w/2 - s.strokeWidth/2} ry={12} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />
          <ellipse cx={nodeData.w/2} cy={12} rx={nodeData.w/2 - s.strokeWidth/2} ry={12} fill={s.stroke} stroke={s.stroke} strokeWidth={s.strokeWidth} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', textAlign: 'center', padding: 4, paddingTop: 28 }}>
          {s.icon && <span style={{ fontSize: 14 }}>{s.icon}</span>}
          <span style={{ fontSize: s.fontSize, fontWeight: s.fontWeight, color: s.textColor }}>
            {nodeData.label || meta.label}
          </span>
        </div>
        {handles}
        {selectionRing}
      </div>
    );
  }

  return null;
});

DiagramNode.displayName = 'DiagramNode';
export default DiagramNode;
