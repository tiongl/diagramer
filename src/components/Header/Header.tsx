import React, { useRef } from 'react';
import { useDiagramStore } from '../../store/diagramStore';
import { DIAGRAM_REGISTRY } from '../../meta/registry';

const Header: React.FC = () => {
  const store = useDiagramStore();
  const {
    undoStack, redoStack, showAllLabels, edgeRouting, zoom, nodes, edges,
    statusMsg, diagramType,
  } = store;

  const fileInputRef = useRef<HTMLInputElement>(null);

  function fitToScreen() {
    const ns = Object.values(nodes);
    if (!ns.length) { store.setPanZoom({ x: 40, y: 40 }, 1); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ns.forEach(n => {
      x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y);
      x1 = Math.max(x1, n.x + n.w); y1 = Math.max(y1, n.y + n.h);
    });
    const wrap = document.querySelector('.canvas-wrap') as HTMLElement;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const pad = 56;
    const sz = Math.min(1.5, Math.max(0.1, Math.min(
      (rect.width - pad * 2) / (x1 - x0),
      (rect.height - pad * 2) / (y1 - y0)
    )));
    store.setPanZoom({ x: pad - x0 * sz, y: pad - y0 * sz }, sz);
  }

  function zoomToSelection() {
    const selected = useDiagramStore.getState().selected;
    if (!selected || !nodes[selected]) { fitToScreen(); return; }
    const n = nodes[selected];
    const wrap = document.querySelector('.canvas-wrap') as HTMLElement;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const pad = 80;
    const sz = Math.min(2, Math.max(0.2, Math.min(
      (rect.width - pad * 2) / Math.max(1, n.w),
      (rect.height - pad * 2) / Math.max(1, n.h)
    )));
    store.setPanZoom(
      { x: rect.width / 2 - (n.x + n.w / 2) * sz, y: rect.height / 2 - (n.y + n.h / 2) * sz },
      sz
    );
    store.setStatus('Zoomed to selection', 1200);
  }

  function handleExport() {
    const json = store.exportDiagram();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = 'model.json';
    a.click();
  }

  function handleImport() {
    fileInputRef.current?.click();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const d = JSON.parse(ev.target!.result as string);
        const nodeArr = Object.values(d.nodes || {}) as Parameters<typeof store.importDiagram>[0]['nodes'];
        const edgeArr = Object.values(d.edges || {}) as Parameters<typeof store.importDiagram>[0]['edges'];
        store.importDiagram({ nodes: nodeArr, edges: edgeArr, nextId: d.nextId });
        fitToScreen();
        store.setStatus('✓ Imported', 2000);
      } catch (err) {
        alert('Invalid JSON: ' + (err as Error).message);
      }
    };
    r.readAsText(f);
    // Reset so same file can be imported again
    e.target.value = '';
  }

  function handleClearAll() {
    if (!confirm('Clear all?')) return;
    store.clearAll();
  }

  const nn = Object.keys(nodes).length;
  const ne = Object.keys(edges).length;

  return (
    <div className="header">
      <span className="header-title">🔷 Visual Model Editor</span>
      <select
        className="diagram-type-select"
        value={diagramType}
        onChange={e => {
          const newType = e.target.value;
          const config = DIAGRAM_REGISTRY.find(d => d.id === newType);
          if (config && confirm(`Switch to ${config.label} diagram? Current work will be replaced with a sample.`)) {
            store.switchDiagramType(newType);
          }
        }}
      >
        {DIAGRAM_REGISTRY.map(d => (
          <option key={d.id} value={d.id}>{d.icon} {d.label}</option>
        ))}
      </select>
      <div className="header-sep" />
      <button className="hbtn" onClick={() => store.undo()} disabled={undoStack.length === 0}>
        ↩ Undo
      </button>
      <button className="hbtn" onClick={() => store.redo()} disabled={redoStack.length === 0}>
        ↪ Redo
      </button>
      <div className="header-sep" />
      <button className="hbtn" onClick={fitToScreen}>⊡ Fit</button>
      <button className="hbtn" onClick={zoomToSelection}>⊙ Focus</button>
      <button className="hbtn" onClick={() => { store.relayout(); store.setStatus('⚡ Diagram re-laid out', 1500); }}>
        ⚡ Relayout
      </button>
      <button
        className="hbtn"
        title="Toggle bezier / orthogonal edge routing"
        onClick={() => store.toggleEdgeRouting()}
        style={edgeRouting === 'orthogonal' ? { background: 'rgba(99,102,241,0.3)', borderColor: '#818cf8' } : {}}
      >
        {edgeRouting === 'orthogonal' ? '╔ Ortho' : '⌒ Bezier'}
      </button>
      <button className="hbtn" onClick={() => store.setPanZoom({ x: 40, y: 40 }, 1)}>1:1</button>

      <div className="header-right">
        <span className="zoom-display">{Math.round(zoom * 100)}%</span>
        <div className="header-sep" />
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>
          📦 {nn} node{nn !== 1 ? 's' : ''} &nbsp; 🔗 {ne} edge{ne !== 1 ? 's' : ''}
        </span>
        <div className="header-sep" />
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {statusMsg}
        </span>
        <div className="header-sep" />
        <button
          className="hbtn"
          id="labels-toggle-btn"
          onClick={() => { store.toggleAllLabels(); store.setStatus(showAllLabels ? 'Edge labels hidden' : 'Edge labels visible', 1200); }}
          style={showAllLabels ? { background: 'rgba(59,130,246,0.3)', borderColor: '#60a5fa' } : {}}
        >
          ☰ Labels
        </button>
        <button className="hbtn danger" onClick={handleClearAll}>🗑 Clear</button>
        <button className="hbtn" onClick={handleExport}>⬇ Export</button>
        <button className="hbtn" onClick={handleImport}>⬆ Import</button>
        <button className="hbtn" onClick={() => store.toggleHelp()}>? Help</button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
    </div>
  );
};

export default Header;
