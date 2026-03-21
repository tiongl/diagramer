import React from 'react';
import type { EdgeData, NodeData, LinkTypeDef } from '../../types';
import { edgePath, orthogonalPath, edgeMidpoint } from '../../utils/geometry';

interface EdgeShapeProps {
  edge: EdgeData;
  src: NodeData;
  tgt: NodeData;
  meta: LinkTypeDef;
  isSelected: boolean;
  showAllLabels: boolean;
  routing: 'bezier' | 'orthogonal';
  allNodes: Record<string, NodeData>;
  /** Pre-computed SVG path (from computeAllEdgePaths). Falls back to live computation if absent. */
  precomputedPath?: string;
  /** Pre-computed label midpoint. Falls back to live computation if absent. */
  precomputedMid?: { x: number; y: number };
  onMouseDown: (e: React.MouseEvent, edgeId: string) => void;
  onDoubleClick: (e: React.MouseEvent, edgeId: string) => void;
}

const EdgeShape: React.FC<EdgeShapeProps> = ({
  edge, src, tgt, meta, isSelected, showAllLabels, routing, allNodes,
  precomputedPath, precomputedMid,
  onMouseDown, onDoubleClick,
}) => {
  const ls = meta.style;
  const d = precomputedPath ?? (routing === 'orthogonal' ? orthogonalPath(src, tgt, allNodes) : edgePath(src, tgt, allNodes));
  const mid = precomputedMid ?? edgeMidpoint(src, tgt, allNodes);
  const strokeW = isSelected ? ls.strokeWidth + 1 : ls.strokeWidth;
  const labelText = edge.label || '';
  const labelW = Math.max(32, labelText.length * 6.5 + 14);
  const labelH = 16;
  const showLabel = isSelected || !!labelText || showAllLabels;

  return (
    <g
      className="edge-group"
      data-id={edge.id}
      style={{ pointerEvents: 'all' }}
      onMouseDown={e => onMouseDown(e, edge.id)}
    >
      {/* Selection halo */}
      {isSelected && (
        <path
          d={d}
          stroke="#93c5fd" strokeWidth={strokeW + 5}
          fill="none"
          strokeDasharray={ls.strokeDash === 'none' ? undefined : ls.strokeDash}
          opacity={0.4}
          style={{ pointerEvents: 'none' }}
        />
      )}

      {/* Visible path */}
      <path
        d={d}
        stroke={ls.stroke} strokeWidth={strokeW}
        fill="none"
        strokeDasharray={ls.strokeDash === 'none' ? undefined : ls.strokeDash}
        markerEnd={ls.markerEnd !== 'none' ? `url(#marker-${edge.type})` : undefined}
        markerStart={ls.markerStart ? `url(#marker-start-${edge.type})` : undefined}
        style={{ pointerEvents: 'none' }}
      />

      {/* Wide hit path */}
      <path
        d={d}
        stroke="transparent" strokeWidth={12}
        fill="none"
        className="edge-hit"
        data-id={edge.id}
        style={{ cursor: 'pointer' }}
      />

      {/* Edge label */}
      <g
        className="edge-label-hit"
        data-id={edge.id}
        style={{ cursor: 'text' }}
        transform={`translate(${mid.x},${mid.y})`}
        onDoubleClick={e => { e.stopPropagation(); onDoubleClick(e, edge.id); }}
      >
        {showLabel ? (
          <>
            <rect
              x={-labelW / 2} y={-labelH / 2} width={labelW} height={labelH}
              rx={4}
              fill={ls.labelBg || 'white'}
              stroke={isSelected ? ls.stroke : ls.stroke + '66'}
              strokeWidth={isSelected ? 1.5 : 1}
            />
            <text
              x={0} y={1}
              textAnchor="middle" dominantBaseline="middle"
              fontSize={10} fill={!labelText ? ls.stroke + (isSelected ? '77' : '44') : ls.stroke}
              fontWeight="500"
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {labelText || (isSelected ? '+ label' : (showAllLabels ? edge.type : ''))}
            </text>
          </>
        ) : (
          <rect x={-18} y={-8} width={36} height={16} rx={4} fill="transparent" stroke="none" />
        )}
      </g>
    </g>
  );
};

export default EdgeShape;
