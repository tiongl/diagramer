import { memo } from 'react';
import { META } from '../../meta/registry';
import { useDiagramStore } from '../../store/diagramStore';

function EndMarker({ type, color, markerEnd }: { type: string; color: string; markerEnd: string }) {
  const id = `marker-end-${type}`;
  switch (markerEnd) {
    case 'filled':
      return <marker id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
      </marker>;
    case 'open':
      return <marker id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10" fill="none" stroke={color} strokeWidth="1.5" />
      </marker>;
    case 'hollow-triangle':
      return <marker id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="white" stroke={color} strokeWidth="1.5" />
      </marker>;
    default:
      return null;
  }
}

function StartMarker({ type, color, markerStart }: { type: string; color: string; markerStart: string }) {
  const id = `marker-start-${type}`;
  switch (markerStart) {
    case 'hollow-diamond':
      return <marker id={id} viewBox="0 0 10 10" refX="0" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 5 L 5 0 L 10 5 L 5 10 z" fill="white" stroke={color} strokeWidth="1" />
      </marker>;
    case 'filled-diamond':
      return <marker id={id} viewBox="0 0 10 10" refX="0" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 5 L 5 0 L 10 5 L 5 10 z" fill={color} />
      </marker>;
    default:
      return null;
  }
}

const MarkerDefs = memo(() => {
  // Re-render when diagram type changes so markers update for the new type's link styles
  useDiagramStore(s => s.diagramType);

  return (
    <svg
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      aria-hidden="true"
    >
      <defs>
        {Object.entries(META.linkTypes).map(([type, lm]) => {
          const ls = lm.style;
          return (
            <g key={type}>
              {ls.markerEnd && ls.markerEnd !== 'none' && (
                <EndMarker type={type} color={ls.stroke} markerEnd={ls.markerEnd} />
              )}
              {ls.markerStart && (
                <StartMarker type={type} color={ls.stroke} markerStart={ls.markerStart} />
              )}
            </g>
          );
        })}
      </defs>
    </svg>
  );
});

MarkerDefs.displayName = 'MarkerDefs';
export default MarkerDefs;
