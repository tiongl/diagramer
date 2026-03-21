import React from 'react';
import type { NodeData } from '../../types';
import { META } from '../../meta/registry';

interface HighlightLayerProps {
  nodes: Record<string, NodeData>;
  validContainerIds: string[];
  activeTargetId: string | null;
}

const HighlightLayer: React.FC<HighlightLayerProps> = ({ nodes, validContainerIds, activeTargetId }) => {
  return (
    <>
      {validContainerIds.map(id => {
        const n = nodes[id];
        if (!n) return null;
        const s = META.nodeTypes[n.type]?.style;
        if (!s) return null;
        const isActive = n.id === activeTargetId;
        const color = s.stroke;
        const r = (s.cornerRadius || 0) + 3;
        const pad = isActive ? 4 : 2;

        return (
          <g key={id} className={isActive ? 'hl-active' : ''}>
            <rect
              x={n.x - pad} y={n.y - pad} width={n.w + pad * 2} height={n.h + pad * 2}
              rx={r} fill={color} opacity={isActive ? 0.14 : 0.06}
              className="hl-fill"
              style={{ pointerEvents: 'none' }}
            />
            <rect
              x={n.x - pad} y={n.y - pad} width={n.w + pad * 2} height={n.h + pad * 2}
              rx={r} fill="none" stroke={color}
              strokeWidth={isActive ? 3 : 2}
              strokeDasharray="9,5"
              strokeDashoffset={0}
              className="hl-ring"
              style={{ pointerEvents: 'none' }}
            />
            {isActive && (
              <>
                <rect
                  x={n.x + n.w / 2 - 44} y={n.y + n.h / 2 - 11}
                  width={88} height={22}
                  rx={11} fill={color} opacity={0.92}
                  style={{ pointerEvents: 'none' }}
                />
                <text
                  x={n.x + n.w / 2} y={n.y + n.h / 2 + 1}
                  textAnchor="middle" dominantBaseline="middle"
                  fontSize={11} fill="white"
                  className="hl-label"
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  ↓ Drop here
                </text>
              </>
            )}
          </g>
        );
      })}
    </>
  );
};

export default HighlightLayer;
