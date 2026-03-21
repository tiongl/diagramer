import type { MetaModel } from '../types';
export const flowchartMeta: MetaModel = {
  info: { name: 'Flowchart', version: '1.0', description: 'General-purpose flowchart with decisions, processes and IO.' },
  nodeTypes: {
    StartEnd: { label: 'Start / End', description: 'Start or end terminal.', style: { shape: 'circle', icon: '◎', fill: '#dcfce7', stroke: '#15803d', textColor: '#14532d', strokeWidth: 2.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 10 }, behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 96, defaultH: 48, minW: 64, minH: 32 } },
    Process: { label: 'Process', description: 'A processing step.', style: { shape: 'rect', icon: '▭', fill: '#eff6ff', stroke: '#2563eb', textColor: '#1e40af', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '500', fontSize: 11 }, behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 140, defaultH: 52, minW: 80, minH: 36 } },
    Decision: { label: 'Decision', description: 'A yes/no branch point.', style: { shape: 'diamond', icon: '◆', fill: '#fefce8', stroke: '#ca8a04', textColor: '#854d0e', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '500', fontSize: 10 }, behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 112, defaultH: 72, minW: 72, minH: 48 } },
    IO: { label: 'Input / Output', description: 'Data input or output step.', style: { shape: 'rect', icon: '⇄', fill: '#fdf4ff', stroke: '#a21caf', textColor: '#701a75', strokeWidth: 1.5, strokeDash: '6,3', cornerRadius: 4, fontWeight: '500', fontSize: 11 }, behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 140, defaultH: 52, minW: 80, minH: 36 } },
    Subprocess: { label: 'Sub-process', description: 'A named group of steps.', style: { shape: 'container', icon: '▤', fill: '#f8fafc', stroke: '#64748b', textColor: '#334155', strokeWidth: 1, strokeDash: '6,3', cornerRadius: 8, fontWeight: '600', fontSize: 11, headerHeight: 24 }, behavior: { isContainer: true, canContain: ['Process', 'Decision', 'IO', 'StartEnd'], resizable: true, defaultW: 280, defaultH: 180, minW: 160, minH: 100 } },
    Connector: { label: 'Connector', description: 'On-page or off-page connector.', style: { shape: 'circle', icon: '○', fill: '#fff', stroke: '#374151', textColor: '#111827', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '500', fontSize: 9 }, behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 40, defaultH: 40, minW: 32, minH: 32 } },
  },
  linkTypes: {
    Flow: { label: 'Flow', description: 'Normal flow arrow.', style: { stroke: '#374151', strokeWidth: 1.5, strokeDash: 'none', markerEnd: 'filled', labelBg: '#ffffff' }, rules: { allowedFrom: ['StartEnd','Process','Decision','IO','Subprocess','Connector'], allowedTo: ['StartEnd','Process','Decision','IO','Subprocess','Connector'] } },
    DashedFlow: { label: 'Annotated Flow', description: 'Dashed optional or annotated flow.', style: { stroke: '#6b7280', strokeWidth: 1.5, strokeDash: '6,3', markerEnd: 'open', labelBg: '#f9fafb' }, rules: { allowedFrom: ['StartEnd','Process','Decision','IO','Subprocess','Connector'], allowedTo: ['StartEnd','Process','Decision','IO','Subprocess','Connector'] } },
  },
  canvasRules: { rootCanContain: ['StartEnd','Process','Decision','IO','Subprocess','Connector'], gridSize: 8 },
};
