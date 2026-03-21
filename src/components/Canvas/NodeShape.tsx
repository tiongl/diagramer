import React from 'react';
import type { NodeData, NodeTypeDef } from '../../types';
import { META } from '../../meta/registry';
import { portPositions } from '../../utils/geometry';

interface NodeShapeProps {
  node: NodeData;
  meta: NodeTypeDef;
  isSelected: boolean;
  isInSelectionSet: boolean;
  isGhosted: boolean;
  hoveredNodeId: string | null;
  hoveredPortId: string | null;
  connectingValidIds: Set<string>;
  connectingHoveredId: string | null;
  isConnecting: boolean;
  onMouseDown: (e: React.MouseEvent, nodeId: string) => void;
  onPortMouseDown: (e: React.MouseEvent, nodeId: string, portId: string) => void;
}

/** Individual resize grip (one of 8 per selected node). */
function ResizeGrip({
  hx, hy, dir, nodeId, stroke, cursor,
}: {
  hx: number; hy: number; dir: string; nodeId: string; stroke: string; cursor: string;
}) {
  const S = 4; // half-size of visible square
  return (
    <g>
      {/* Transparent hit area */}
      <rect
        x={hx - 8} y={hy - 8} width={16} height={16}
        fill="transparent" stroke="none"
        className="resize-handle"
        data-id={nodeId}
        data-dir={dir}
        style={{ cursor, pointerEvents: 'all' }}
      />
      {/* Visible square handle */}
      <rect
        x={hx - S} y={hy - S} width={S * 2} height={S * 2}
        rx={1}
        fill="white" stroke={stroke} strokeWidth={1.5}
        style={{ pointerEvents: 'none' }}
      />
    </g>
  );
}

/** 8 resize handles shown when a node is the sole selected item. */
function ResizeHandles({ node, stroke }: { node: NodeData; stroke: string }) {
  const { x, y, w, h } = node;
  const handles: { dir: string; hx: number; hy: number; cursor: string }[] = [
    { dir: 'nw', hx: x,       hy: y,       cursor: 'nw-resize' },
    { dir: 'n',  hx: x + w/2, hy: y,       cursor: 'n-resize'  },
    { dir: 'ne', hx: x + w,   hy: y,       cursor: 'ne-resize' },
    { dir: 'e',  hx: x + w,   hy: y + h/2, cursor: 'e-resize'  },
    { dir: 'se', hx: x + w,   hy: y + h,   cursor: 'se-resize' },
    { dir: 's',  hx: x + w/2, hy: y + h,   cursor: 's-resize'  },
    { dir: 'sw', hx: x,       hy: y + h,   cursor: 'sw-resize' },
    { dir: 'w',  hx: x,       hy: y + h/2, cursor: 'w-resize'  },
  ];
  return (
    <>
      {handles.map(h => (
        <ResizeGrip key={h.dir} {...h} nodeId={node.id} stroke={stroke} />
      ))}
    </>
  );
}

function ShapeBody({ node, s }: { node: NodeData; s: NodeTypeDef['style'] }) {
  const { x, y, w, h } = node;

  if (s.shape === 'container') {
    const headerH = s.headerHeight ?? 26;
    return (
      <g style={{ pointerEvents: 'none' }}>
        <rect
          x={x} y={y} width={w} height={h}
          rx={s.cornerRadius} ry={s.cornerRadius}
          fill={s.fill} stroke={s.stroke}
          strokeWidth={s.strokeWidth}
          strokeDasharray={s.strokeDash === 'none' ? undefined : s.strokeDash}
        />
        <rect x={x} y={y} width={w} height={headerH}
          rx={s.cornerRadius} ry={s.cornerRadius}
          fill={s.stroke + '1a'} stroke="none"
        />
        <rect x={x} y={y + headerH - 4} width={w} height={4}
          fill={s.stroke + '1a'} stroke="none"
        />
        <text x={x + 9} y={y + headerH / 2} fontSize={13}
          dominantBaseline="middle" style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {s.icon}
        </text>
        <text x={x + 26} y={y + headerH / 2}
          fontSize={s.fontSize} fontWeight={s.fontWeight} fill={s.textColor}
          dominantBaseline="middle" style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {(node.label || node.type).slice(0, 26)}
        </text>
        {/* resize handle rendered by NodeShape wrapper */}
      </g>
    );
  }

  if (s.shape === 'rect') {
    const cx = x + w / 2, cy = y + h / 2;
    return (
      <g style={{ pointerEvents: 'none' }}>
        <rect x={x} y={y} width={w} height={h}
          rx={s.cornerRadius} ry={s.cornerRadius}
          fill={s.fill} stroke={s.stroke}
          strokeWidth={s.strokeWidth}
          strokeDasharray={s.strokeDash === 'none' ? undefined : s.strokeDash}
        />
        <text x={cx - w / 2 + 9} y={cy} fontSize={13}
          dominantBaseline="middle" style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {s.icon}
        </text>
        <text x={cx + 4} y={cy} fontSize={s.fontSize} fontWeight={s.fontWeight}
          fill={s.textColor} textAnchor="middle" dominantBaseline="middle"
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {(node.label || node.type).slice(0, 16)}
        </text>
        <text x={x + w - 4} y={y + h - 4} fontSize={8}
          fill={s.stroke + '88'} textAnchor="end"
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {node.type}
        </text>
      </g>
    );
  }

  if (s.shape === 'diamond') {
    const cx = x + w / 2, cy = y + h / 2;
    return (
      <g style={{ pointerEvents: 'none' }}>
        <polygon
          points={`${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}`}
          fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth}
        />
        <text x={cx} y={cy - 9} fontSize={11} textAnchor="middle"
          dominantBaseline="middle" fill={s.stroke}
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {s.icon}
        </text>
        <text x={cx} y={cy + 6} fontSize={s.fontSize} fontWeight={s.fontWeight}
          fill={s.textColor} textAnchor="middle" dominantBaseline="middle"
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {(node.label || node.type).slice(0, 10)}
        </text>
      </g>
    );
  }

  if (s.shape === 'circle') {
    const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2 - 1;
    return (
      <g style={{ pointerEvents: 'none' }}>
        <circle cx={cx} cy={cy} r={r}
          fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth}
        />
        <text x={cx} y={cy} fontSize={14} textAnchor="middle" dominantBaseline="middle"
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {s.icon}
        </text>
        <text x={cx} y={cy + r + 13} fontSize={10} textAnchor="middle" fill="#475569"
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {node.label || node.type}
        </text>
      </g>
    );
  }

  if (s.shape === 'cylinder') {
    const rx = w / 2, ry = 10, cx = x + rx;
    return (
      <g style={{ pointerEvents: 'none' }}>
        <rect x={x} y={y + ry} width={w} height={h - ry}
          fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth}
        />
        <ellipse cx={cx} cy={y + h} rx={rx} ry={ry}
          fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth}
        />
        <ellipse cx={cx} cy={y + ry} rx={rx} ry={ry}
          fill={s.stroke + '33'} stroke={s.stroke} strokeWidth={s.strokeWidth}
        />
        <text x={cx} y={y + ry + (h - ry) / 2 - 7} fontSize={14}
          textAnchor="middle" dominantBaseline="middle"
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {s.icon}
        </text>
        <text x={cx} y={y + ry + (h - ry) / 2 + 8} fontSize={s.fontSize}
          fontWeight={s.fontWeight} fill={s.textColor} textAnchor="middle"
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {(node.label || node.type).slice(0, 14)}
        </text>
      </g>
    );
  }

  return null;
}

const NodeShape: React.FC<NodeShapeProps> = ({
  node, meta, isSelected, isInSelectionSet, isGhosted,
  hoveredNodeId, hoveredPortId,
  connectingValidIds, connectingHoveredId, isConnecting,
  onMouseDown, onPortMouseDown,
}) => {
  const { x, y, w, h } = node;
  const s = meta.style;
  const ports = portPositions(node);
  const isHovered = hoveredNodeId === node.id;

  // Selection ring
  const selRing = isSelected ? (
    s.shape === 'circle' ? (
      <circle
        cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) / 2 - 1 + 5}
        fill="none" stroke="#3b82f6" strokeWidth={1.5} strokeDasharray="4,2"
        style={{ pointerEvents: 'none' }}
      />
    ) : (
      <rect
        x={x - 4} y={y - 4} width={w + 8} height={h + 8}
        rx={(s.cornerRadius || 0) + 3} ry={(s.cornerRadius || 0) + 3}
        fill="none" stroke="#3b82f6" strokeWidth={2} strokeDasharray="5,3"
        style={{ pointerEvents: 'none' }}
      />
    )
  ) : null;

  // Multi-select ring
  const multiRing = isInSelectionSet && !isSelected ? (
    <rect
      x={x - 4} y={y - 4} width={w + 8} height={h + 8}
      rx={4} fill="none" stroke="#4285f4" strokeWidth={2} strokeDasharray="6 3"
      style={{ pointerEvents: 'none' }}
    />
  ) : null;

  return (
    <g
      data-id={node.id}
      style={{ pointerEvents: 'all', opacity: isGhosted ? 0.35 : 1 }}
      onMouseDown={e => onMouseDown(e, node.id)}
    >
      {selRing}
      <ShapeBody node={node} s={s} />

      {/* 8-direction resize handles — shown when this node is selected */}
      {isSelected && <ResizeHandles node={node} stroke={s.stroke} />}

      {/* Invisible hit area */}
      <rect
        x={x - 4} y={y - 4} width={w + 8} height={h + 8}
        fill="transparent" stroke="none"
        className="node-hit"
        data-id={node.id}
      />

      {/* Port circles */}
      {ports.map(p => {
        const isPortHovered = isHovered && hoveredPortId === p.id;
        const isConnectingValid = isConnecting && connectingValidIds.has(node.id);
        const isConnectingHovered = isConnecting && connectingHoveredId === node.id;

        let opacity = 0;
        let r = 4;
        if (isConnectingValid) {
          opacity = isConnectingHovered ? 1 : 0.5;
          r = 5;
        } else if (isHovered) {
          opacity = isPortHovered ? 1 : 0.35;
          r = isPortHovered ? 5 : 4;
        }

        return (
          <g key={p.id} data-node={node.id} data-port={p.id}
            style={{ pointerEvents: 'all' }}
            onMouseDown={e => { e.stopPropagation(); onPortMouseDown(e, node.id, p.id); }}
          >
            <circle
              cx={p.x} cy={p.y} r={9}
              fill="transparent" stroke="none"
              className="port-hit"
              data-node={node.id} data-port={p.id}
            />
            <circle
              cx={p.x} cy={p.y} r={r}
              fill="white" stroke={s.stroke} strokeWidth={1.5}
              className="port-vis"
              data-node={node.id} data-port={p.id}
              style={{ opacity, transition: 'opacity 0.12s', pointerEvents: 'none' }}
            />
          </g>
        );
      })}

      {multiRing}
    </g>
  );
};

export default NodeShape;

// Re-export META for convenience
export { META };
