import { memo } from 'react';
import { BaseEdge, EdgeLabelRenderer, getBezierPath, getSmoothStepPath, type EdgeProps, type Edge } from '@xyflow/react';
import { META } from '../../meta/registry';
import { useDiagramStore } from '../../store/diagramStore';
import type { DiagramEdgeData } from './conversion';

const DiagramEdge = memo(({
  id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected,
}: EdgeProps<Edge<DiagramEdgeData>>) => {
  if (!data) return null;
  const { edgeData } = data;
  const lm = META.linkTypes[edgeData.type];
  if (!lm) return null;
  const ls = lm.style;

  const edgeRouting = useDiagramStore(s => s.edgeRouting);
  const showAllLabels = useDiagramStore(s => s.showAllLabels);

  const pathFn = edgeRouting === 'orthogonal' ? getSmoothStepPath : getBezierPath;
  const [edgePath, labelX, labelY] = pathFn({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });

  const showLabel = !!(edgeData.label || (selected && !edgeData.label) || showAllLabels);

  return (
    <>
      <path d={edgePath} fill="none" strokeWidth={12} stroke="transparent" />
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: ls.stroke,
          strokeWidth: ls.strokeWidth,
          strokeDasharray: ls.strokeDash !== 'none' ? ls.strokeDash : undefined,
        }}
        markerEnd={ls.markerEnd !== 'none' ? `url(#marker-end-${edgeData.type})` : undefined}
        markerStart={ls.markerStart ? `url(#marker-start-${edgeData.type})` : undefined}
      />
      {showLabel && (
        <EdgeLabelRenderer>
          <div style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            background: ls.labelBg || 'white',
            padding: '2px 6px',
            borderRadius: 4,
            fontSize: 11,
            border: `1px solid ${ls.stroke}44`,
            color: ls.stroke,
            pointerEvents: 'all',
            cursor: 'pointer',
          }}>
            {edgeData.label || (selected ? '+ label' : edgeData.type)}
          </div>
        </EdgeLabelRenderer>
      )}
      {selected && (
        <path d={edgePath} fill="none" stroke="#3b82f6" strokeWidth={ls.strokeWidth + 4} strokeOpacity={0.25} />
      )}
    </>
  );
});

DiagramEdge.displayName = 'DiagramEdge';
export default DiagramEdge;
