import type { MetaModel } from '../types';

export const bpmnMeta: MetaModel = {
  info: {
    name: 'BPMN Process Diagram',
    version: '1.0',
    description: 'Business processes, tasks, decisions and data flows.',
  },

  nodeTypes: {
    System: {
      label: 'System',
      description: 'Top-level system boundary.',
      style: {
        shape: 'container',
        icon: '🖥',
        fill: '#dbeafe', stroke: '#3b82f6', textColor: '#1d4ed8',
        strokeWidth: 1, strokeDash: '8,4', cornerRadius: 10,
        fontWeight: '700', fontSize: 12, headerHeight: 26,
      },
      behavior: {
        isContainer: true,
        canContain: ['Process', 'DataStore', 'ExternalEntity'],
        resizable: true,
        defaultW: 400, defaultH: 280, minW: 200, minH: 140,
      },
    },

    Process: {
      label: 'Process',
      description: 'A group of tasks and control-flow elements.',
      style: {
        shape: 'container',
        icon: '⚙',
        fill: '#dcfce7', stroke: '#16a34a', textColor: '#166534',
        strokeWidth: 1, strokeDash: '7,4', cornerRadius: 9,
        fontWeight: '700', fontSize: 12, headerHeight: 26,
      },
      behavior: {
        isContainer: true,
        canContain: ['Task', 'Decision', 'StartEvent', 'EndEvent', 'SubProcess'],
        resizable: true,
        defaultW: 320, defaultH: 230, minW: 180, minH: 120,
      },
    },

    SubProcess: {
      label: 'Sub-Process',
      description: 'A collapsed sub-process with its own inner flow.',
      style: {
        shape: 'container',
        icon: '📦',
        fill: '#fefce8', stroke: '#ca8a04', textColor: '#854d0e',
        strokeWidth: 1, strokeDash: '6,4', cornerRadius: 8,
        fontWeight: '600', fontSize: 11, headerHeight: 24,
      },
      behavior: {
        isContainer: true,
        canContain: ['Task', 'Decision', 'StartEvent', 'EndEvent'],
        resizable: true,
        defaultW: 250, defaultH: 180, minW: 150, minH: 100,
      },
    },

    Task: {
      label: 'Task',
      description: 'An atomic unit of work.',
      style: {
        shape: 'rect',
        icon: '📋',
        fill: '#fff7ed', stroke: '#ea580c', textColor: '#9a3412',
        strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 7,
        fontWeight: '500', fontSize: 11,
      },
      behavior: {
        isContainer: false, canContain: [], resizable: false,
        defaultW: 120, defaultH: 56, minW: 80, minH: 36,
      },
    },

    Decision: {
      label: 'Decision',
      description: 'A gateway that branches the flow.',
      style: {
        shape: 'diamond',
        icon: '◆',
        fill: '#fdf4ff', stroke: '#a21caf', textColor: '#701a75',
        strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0,
        fontWeight: '500', fontSize: 10,
      },
      behavior: {
        isContainer: false, canContain: [], resizable: false,
        defaultW: 96, defaultH: 68, minW: 64, minH: 48,
      },
    },

    StartEvent: {
      label: 'Start',
      description: 'The starting point of a process flow.',
      style: {
        shape: 'circle',
        icon: '▶',
        fill: '#f0fdf4', stroke: '#15803d', textColor: '#14532d',
        strokeWidth: 2, strokeDash: 'none', cornerRadius: 0,
        fontWeight: '600', fontSize: 10,
      },
      behavior: {
        isContainer: false, canContain: [], resizable: false,
        defaultW: 48, defaultH: 48, minW: 36, minH: 36,
      },
    },

    EndEvent: {
      label: 'End',
      description: 'The terminal point of a process flow.',
      style: {
        shape: 'circle',
        icon: '⏹',
        fill: '#fff1f2', stroke: '#be123c', textColor: '#9f1239',
        strokeWidth: 3, strokeDash: 'none', cornerRadius: 0,
        fontWeight: '600', fontSize: 10,
      },
      behavior: {
        isContainer: false, canContain: [], resizable: false,
        defaultW: 48, defaultH: 48, minW: 36, minH: 36,
      },
    },

    DataStore: {
      label: 'Data Store',
      description: 'A persistent repository accessed by processes.',
      style: {
        shape: 'cylinder',
        icon: '🗄',
        fill: '#f5f3ff', stroke: '#7c3aed', textColor: '#5b21b6',
        strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0,
        fontWeight: '500', fontSize: 11,
      },
      behavior: {
        isContainer: false, canContain: [], resizable: false,
        defaultW: 90, defaultH: 68, minW: 64, minH: 48,
      },
    },

    ExternalEntity: {
      label: 'External Entity',
      description: 'An actor or system outside this system boundary.',
      style: {
        shape: 'rect',
        icon: '🌐',
        fill: '#ecfeff', stroke: '#0e7490', textColor: '#164e63',
        strokeWidth: 2, strokeDash: '4,3', cornerRadius: 4,
        fontWeight: '600', fontSize: 11,
      },
      behavior: {
        isContainer: false, canContain: [], resizable: false,
        defaultW: 110, defaultH: 56, minW: 80, minH: 36,
      },
    },
  },

  linkTypes: {
    SequenceFlow: {
      label: 'Sequence Flow',
      description: 'Ordered control flow between activities.',
      style: {
        stroke: '#374151', strokeWidth: 1.5, strokeDash: 'none',
        markerEnd: 'filled', labelBg: '#ffffff',
      },
      rules: {
        allowedFrom: ['StartEvent', 'Task', 'Decision', 'SubProcess'],
        allowedTo: ['Task', 'Decision', 'EndEvent', 'SubProcess'],
      },
    },

    DataFlow: {
      label: 'Data Flow',
      description: 'Data exchange between elements.',
      style: {
        stroke: '#7c3aed', strokeWidth: 1.5, strokeDash: '7,4',
        markerEnd: 'filled', labelBg: '#f5f3ff',
      },
      rules: {
        allowedFrom: ['Task', 'Process', 'SubProcess', 'ExternalEntity'],
        allowedTo: ['DataStore', 'Task', 'Process', 'ExternalEntity'],
      },
    },

    MessageFlow: {
      label: 'Message Flow',
      description: 'Message exchange across system boundaries.',
      style: {
        stroke: '#2563eb', strokeWidth: 1.5, strokeDash: '5,3',
        markerEnd: 'open', labelBg: '#eff6ff',
      },
      rules: {
        allowedFrom: ['Process', 'ExternalEntity', 'Task'],
        allowedTo: ['Process', 'ExternalEntity', 'Task'],
      },
    },

    Dependency: {
      label: 'Dependency',
      description: 'Dependency or association between elements.',
      style: {
        stroke: '#d97706', strokeWidth: 1.5, strokeDash: '4,3',
        markerEnd: 'open', labelBg: '#fffbeb',
      },
      rules: {
        allowedFrom: ['Process', 'Task', 'SubProcess', 'System'],
        allowedTo: ['Process', 'Task', 'SubProcess', 'System', 'ExternalEntity'],
      },
    },
  },

  canvasRules: {
    rootCanContain: ['System', 'Process', 'DataStore', 'ExternalEntity'],
    gridSize: 8,
  },
};

export { bpmnMeta as META };
