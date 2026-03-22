import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { META } from '../../meta/registry';
import { useDiagramStore } from '../../store/diagramStore';

function renderEndMarker(type: string, color: string, markerEnd: string) {
  const id = `marker-end-${type}`;
  switch (markerEnd) {
    case 'filled':
      return <marker key={id} id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
      </marker>;
    case 'open':
      return <marker key={id} id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10" fill="none" stroke={color} strokeWidth="1.5" />
      </marker>;
    case 'hollow-triangle':
      return <marker key={id} id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="white" stroke={color} strokeWidth="1.5" />
      </marker>;
    default:
      return null;
  }
}

function renderStartMarker(type: string, color: string, markerStart: string) {
  const id = `marker-start-${type}`;
  switch (markerStart) {
    case 'hollow-diamond':
      return <marker key={id} id={id} viewBox="0 0 10 10" refX="0" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 5 L 5 0 L 10 5 L 5 10 z" fill="white" stroke={color} strokeWidth="1" />
      </marker>;
    case 'filled-diamond':
      return <marker key={id} id={id} viewBox="0 0 10 10" refX="0" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M 0 5 L 5 0 L 10 5 L 5 10 z" fill={color} />
      </marker>;
    default:
      return null;
  }
}

const MarkerDefs: React.FC = () => {
  const diagramType = useDiagramStore(s => s.diagramType);
  const [rfSvg, setRfSvg] = useState<SVGSVGElement | null>(null);

  useEffect(() => {
    const tryFind = () => {
      const svg = document.querySelector('.react-flow__edges') as SVGSVGElement | null;
      if (svg) {
        setRfSvg(svg);
      } else {
        setTimeout(tryFind, 100);
      }
    };
    tryFind();
  }, [diagramType]);

  const markers: React.ReactNode[] = [];
  Object.entries(META.linkTypes).forEach(([type, lm]) => {
    const ls = lm.style;
    if (ls.markerEnd && ls.markerEnd !== 'none') {
      markers.push(renderEndMarker(type, ls.stroke, ls.markerEnd));
    }
    if (ls.markerStart) {
      markers.push(renderStartMarker(type, ls.stroke, ls.markerStart));
    }
  });

  const defsContent = <defs>{markers}</defs>;

  return (
    <>
      <svg style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
        {defsContent}
      </svg>
      {rfSvg && createPortal(defsContent, rfSvg)}
    </>
  );
};

export default MarkerDefs;
