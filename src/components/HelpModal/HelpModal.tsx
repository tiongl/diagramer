import React from 'react';
import { useDiagramStore } from '../../store/diagramStore';

const SHORTCUTS: [string, string][] = [
  ['Navigation', ''],
  ['Pan canvas', 'Alt + Drag  /  Middle Mouse'],
  ['Zoom in / out', 'Scroll Wheel'],
  ['Fit all to screen', '⊡ Fit button'],
  ['Zoom to selection', 'F'],
  ['', ''],
  ['Editing', ''],
  ['Delete selected', 'Delete  /  Backspace'],
  ['Undo', 'Ctrl + Z'],
  ['Redo', 'Ctrl + Y  /  Ctrl + Shift + Z'],
  ['Duplicate selected', 'Ctrl + D'],
  ['Copy', 'Ctrl + C'],
  ['Paste', 'Ctrl + V'],
  ['Select all nodes', 'Ctrl + A'],
  ['Cancel / deselect', 'Escape'],
  ['', ''],
  ['Labels', ''],
  ['Edit node label', 'Double-click node'],
  ['Edit edge label', 'Double-click edge midpoint'],
  ['', ''],
  ['Other', ''],
  ['Show this help', '?  /  Ctrl + /'],
  ['Toggle all edge labels', 'Labels button in header'],
];

const HelpModal: React.FC = () => {
  const helpOpen = useDiagramStore(s => s.helpOpen);
  const toggleHelp = useDiagramStore(s => s.toggleHelp);

  if (!helpOpen) return null;

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.55)', zIndex: 10000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
      onClick={e => { if (e.target === e.currentTarget) toggleHelp(); }}
    >
      <div style={{
        background: 'white', borderRadius: 12, padding: '24px 28px',
        maxWidth: 480, width: '90%', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        maxHeight: '80vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>⌨️ Keyboard Shortcuts</h2>
          <button
            onClick={toggleHelp}
            style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#94a3b8', padding: '2px 6px' }}
          >
            ✕
          </button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <tbody>
            {SHORTCUTS.map(([action, key], i) => {
              if (!action && !key) {
                return <tr key={i}><td colSpan={2} style={{ padding: '4px 0' }} /></tr>;
              }
              if (!key) {
                return (
                  <tr key={i}>
                    <td colSpan={2} style={{
                      padding: '6px 0 3px',
                      fontWeight: 700, color: '#64748b', fontSize: 10,
                      textTransform: 'uppercase', letterSpacing: '0.06em',
                      borderTop: '1px solid #f1f5f9',
                    }}>
                      {action}
                    </td>
                  </tr>
                );
              }
              return (
                <tr key={i}>
                  <td style={{ padding: '4px 12px 4px 0', color: '#1e293b', width: '55%' }}>{action}</td>
                  <td style={{ padding: '4px 0', textAlign: 'right' }}>
                    <span style={{
                      background: '#f1f5f9', border: '1px solid #e2e8f0',
                      borderRadius: 4, padding: '2px 7px',
                      fontFamily: 'monospace', fontSize: 11, color: '#475569',
                    }}>
                      {key}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default HelpModal;
