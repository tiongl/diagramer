import React from 'react';
import { useDiagramStore } from '../../store/diagramStore';
import { META } from '../../meta/registry';
import { getChildren } from '../../utils/nodeUtils';

const RightPanel: React.FC = () => {
  const store = useDiagramStore();
  const { nodes, edges, selected, selectedType } = store;

  if (!selected) {
    return (
      <div className="right-panel">
        <div className="rp-scroll">
          <div className="empty-state">
            <div className="empty-icon">🖱️</div>
            <div className="empty-text">
              Click a node or edge to inspect it.<br /><br />
              <b>Drag</b> from palette to add nodes.<br />
              <b>Hover</b> a node → drag a port to connect.<br />
              <b>Double-click</b> a node or edge to edit its label.
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (selectedType === 'node') {
    const node = nodes[selected];
    if (!node) return <div className="right-panel" />;
    const m = META.nodeTypes[node.type];
    const { style: s, behavior: b } = m;
    const parent = node.parentId ? nodes[node.parentId] : null;
    const children = getChildren(nodes, node.id);
    const connected = Object.values(edges).filter(
      e => e.sourceId === node.id || e.targetId === node.id
    );

    return (
      <div className="right-panel">
        <div className="rp-scroll">
          <div className="rp-section">
            <div className="rp-title">Node</div>
            <div className="prop-row">
              <div className="prop-label">Type</div>
              <span className="type-badge"
                style={{ background: s.fill, color: s.textColor, border: `1px solid ${s.stroke}` }}>
                {s.icon} {node.type}
              </span>
            </div>
            <div className="prop-row">
              <div className="prop-label">Label</div>
              <input
                className="prop-input"
                value={node.label || ''}
                placeholder={`${m.label}…`}
                onChange={e => {
                  useDiagramStore.setState(st => ({
                    nodes: { ...st.nodes, [node.id]: { ...st.nodes[node.id], label: e.target.value } }
                  }));
                }}
              />
            </div>
            <div className="prop-row">
              <div className="prop-label">Position</div>
              <div className="prop-display">x {Math.round(node.x)}, y {Math.round(node.y)}</div>
            </div>
            <div className="prop-row" style={{ marginBottom: 0 }}>
              <div className="prop-label">Size</div>
              <div className="prop-display">{Math.round(node.w)} × {Math.round(node.h)}</div>
            </div>
          </div>

          {parent && (
            <div className="rp-section">
              <div className="rp-title">Container</div>
              <div className="prop-display">
                <span style={{ fontSize: 12 }}>{META.nodeTypes[parent.type]?.style.icon}</span>
                {' '}{parent.label || parent.type}{' '}
                <span style={{ color: '#94a3b8' }}>({parent.type})</span>
              </div>
            </div>
          )}

          {b.isContainer && (
            <div className="rp-section">
              <div className="rp-title">Children ({children.length})</div>
              {children.length === 0 ? (
                <div style={{ fontSize: 11, color: '#94a3b8' }}>Empty</div>
              ) : children.map(c => {
                const cm = META.nodeTypes[c.type];
                return (
                  <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '3px 0', fontSize: 11 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: cm?.style.stroke, display: 'inline-block' }} />
                    {c.label || cm?.label || c.type}
                    <span style={{ color: '#94a3b8' }}>({c.type})</span>
                  </div>
                );
              })}
              <div style={{ marginTop: 6 }}>
                <div className="prop-label">Accepts</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 3 }}>
                  {b.canContain.map(t => {
                    const tm = META.nodeTypes[t];
                    return (
                      <span key={t} className="chip"
                        style={{ background: tm?.style.fill, color: tm?.style.textColor, borderColor: tm?.style.stroke }}>
                        {t}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="rp-section">
            <div className="rp-title">Connections ({connected.length})</div>
            {connected.length === 0 ? (
              <div style={{ fontSize: 11, color: '#94a3b8' }}>None</div>
            ) : connected.map(e => {
              const isOut = e.sourceId === node.id;
              const other = nodes[isOut ? e.targetId : e.sourceId];
              const om = other ? META.nodeTypes[other.type] : null;
              const lm = META.linkTypes[e.type];
              return (
                <div key={e.id} className="conn-item">
                  <span style={{ color: lm?.style.stroke, fontWeight: 700 }}>{isOut ? '→' : '←'}</span>
                  <span style={{ flex: 1 }}>{other ? (other.label || om?.label || other.type) : '?'}</span>
                  <span style={{ fontSize: 10, color: '#94a3b8' }}>{e.type}</span>
                </div>
              );
            })}
          </div>

          <div className="rp-section">
            <div className="prop-label" style={{ marginBottom: 5 }}>Description</div>
            <div className="prop-display" style={{ fontSize: 11, color: '#64748b' }}>{m.description || '—'}</div>
          </div>

          <div className="rp-section">
            <button className="del-btn" onClick={() => store.deleteSelected()}>🗑 Delete Node</button>
          </div>
        </div>
      </div>
    );
  }

  if (selectedType === 'edge') {
    const edge = edges[selected];
    if (!edge) return <div className="right-panel" />;
    const lm = META.linkTypes[edge.type];
    const ls = lm?.style;
    const src = nodes[edge.sourceId];
    const tgt = nodes[edge.targetId];
    const sm = src ? META.nodeTypes[src.type] : null;
    const tm = tgt ? META.nodeTypes[tgt.type] : null;

    return (
      <div className="right-panel">
        <div className="rp-scroll">
          <div className="rp-section">
            <div className="rp-title">Edge</div>
            <div className="prop-row">
              <div className="prop-label">Type</div>
              <span className="type-badge"
                style={{ background: ls?.stroke + '18', color: ls?.stroke, border: `1px solid ${ls?.stroke}44` }}>
                {edge.type}
              </span>
            </div>
            <div className="prop-row">
              <div className="prop-label">Label</div>
              <input
                className="prop-input"
                value={edge.label || ''}
                placeholder="Label…"
                onChange={e => {
                  useDiagramStore.setState(st => ({
                    edges: { ...st.edges, [edge.id]: { ...st.edges[edge.id], label: e.target.value } }
                  }));
                }}
              />
            </div>
          </div>

          <div className="rp-section">
            <div className="rp-title">From → To</div>
            <div className="prop-display" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 5 }}>
              <span style={{ fontSize: 13 }}>{sm?.style.icon}</span>
              <span style={{ fontWeight: 500 }}>{src ? (src.label || sm?.label || src.type) : '?'}</span>
              <span style={{ color: '#94a3b8', fontSize: 10 }}>({src?.type})</span>
            </div>
            <div style={{ marginLeft: 10, color: '#94a3b8', fontSize: 12, marginBottom: 4 }}>
              ↓ <span style={{ color: ls?.stroke }}>{edge.type}</span>
            </div>
            <div className="prop-display" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ fontSize: 13 }}>{tm?.style.icon}</span>
              <span style={{ fontWeight: 500 }}>{tgt ? (tgt.label || tm?.label || tgt.type) : '?'}</span>
              <span style={{ color: '#94a3b8', fontSize: 10 }}>({tgt?.type})</span>
            </div>
          </div>

          <div className="rp-section">
            <div className="prop-label" style={{ marginBottom: 4 }}>Visual style</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <svg width={40} height={12}>
                <line x1={0} y1={6} x2={32} y2={6}
                  stroke={ls?.stroke} strokeWidth={ls?.strokeWidth}
                  strokeDasharray={ls?.strokeDash === 'none' ? undefined : ls?.strokeDash}
                  markerEnd={`url(#marker-${edge.type})`}
                />
              </svg>
              <span style={{ fontSize: 10, color: '#64748b' }}>
                {ls?.strokeDash !== 'none' ? 'dashed' : 'solid'}, {ls?.markerEnd} arrow
              </span>
            </div>
          </div>

          {lm?.description && (
            <div className="rp-section">
              <div className="prop-label" style={{ marginBottom: 4 }}>Description</div>
              <div className="prop-display" style={{ fontSize: 11, color: '#64748b' }}>{lm.description}</div>
            </div>
          )}

          <div className="rp-section">
            <button className="del-btn" onClick={() => store.deleteSelected()}>🗑 Delete Edge</button>
          </div>
        </div>
      </div>
    );
  }

  return <div className="right-panel" />;
};

export default RightPanel;
