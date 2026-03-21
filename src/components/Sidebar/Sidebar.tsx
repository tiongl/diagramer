import React from 'react';
import { useDiagramStore } from '../../store/diagramStore';
import { META } from '../../meta/registry';

const PaletteItem: React.FC<{ type: string }> = ({ type }) => {
  const m = META.nodeTypes[type];
  const s = m.style;
  const b = m.behavior;

  return (
    <div
      className="palette-item"
      draggable
      title={m.description || type}
      style={{ background: s.fill, borderColor: s.stroke }}
      onDragStart={e => {
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('nodeType', type);
        // Custom ghost
        const ghost = document.createElement('div');
        ghost.style.cssText = `
          position:fixed;left:-9999px;top:-9999px;
          background:${s.fill};border:2px dashed ${s.stroke};
          color:${s.textColor};width:90px;height:36px;border-radius:7px;
          font-size:11px;font-weight:600;padding:0 8px;gap:5px;
          display:flex;align-items:center;
          opacity:.9;`;
        ghost.innerHTML = `<span>${s.icon}</span><span>${m.label}</span>`;
        document.body.appendChild(ghost);
        e.dataTransfer.setDragImage(ghost, 45, 18);
        setTimeout(() => document.body.removeChild(ghost), 0);
      }}
    >
      <span style={{ fontSize: 14 }}>{s.icon}</span>
      <span className="pi-name" style={{ color: s.textColor }}>{m.label}</span>
      {b.isContainer && <span className="pi-badge">container</span>}
    </div>
  );
};

function chipFor(type: string) {
  const m = META.nodeTypes[type];
  if (!m) return <span className="chip" key={type}>{type}</span>;
  const s = m.style;
  return (
    <span key={type} className="chip"
      style={{ background: s.fill, color: s.textColor, borderColor: s.stroke }}>
      {type}
    </span>
  );
}

const Sidebar: React.FC = () => {
  const activeLinkType = useDiagramStore(s => s.activeLinkType);
  const setActiveLinkType = useDiagramStore(s => s.setActiveLinkType);

  return (
    <div className="sidebar">
      <div className="sidebar-scroll">
        {/* Meta info */}
        <div className="sb-section">
          <div className="sb-title">Meta Model</div>
          <div className="sb-meta-info">
            <strong>{META.info.name}</strong> v{META.info.version}
            <br />{META.info.description}
          </div>
        </div>

        {/* Node palette */}
        <div className="sb-section">
          <div className="sb-title">Node Types</div>
          {Object.keys(META.nodeTypes).map(type => (
            <PaletteItem key={type} type={type} />
          ))}
        </div>

        {/* Link type selector */}
        <div className="sb-section">
          <div className="sb-title">
            Edge Type <span style={{ color: '#cbd5e1', fontWeight: 400 }}>(active)</span>
          </div>
          {Object.entries(META.linkTypes).map(([type, lm]) => {
            const ls = lm.style;
            return (
              <div
                key={type}
                className={`lt-option${type === activeLinkType ? ' active' : ''}`}
                title={lm.description || type}
                onClick={() => setActiveLinkType(type)}
              >
                <span className="lt-radio" />
                <svg width={30} height={12} style={{ flexShrink: 0, overflow: 'visible' }}>
                  <line x1={0} y1={6} x2={23} y2={6}
                    stroke={ls.stroke} strokeWidth={ls.strokeWidth}
                    strokeDasharray={ls.strokeDash === 'none' ? undefined : ls.strokeDash}
                    markerEnd={`url(#marker-${type})`}
                  />
                </svg>
                <span className="lt-name">{lm.label}</span>
              </div>
            );
          })}
        </div>

        {/* Containment rules */}
        <div className="sb-section">
          <div className="sb-title">Containment Rules</div>
          {Object.entries(META.nodeTypes)
            .filter(([, m]) => m.behavior.isContainer)
            .map(([type, m]) => (
              <div key={type} className="rule-item">
                <div className="rule-head">
                  <span style={{ fontSize: 12 }}>{m.style.icon}</span>
                  <span style={{ color: m.style.stroke }}>{type}</span>
                </div>
                <div>{m.behavior.canContain.map(t => chipFor(t))}</div>
              </div>
            ))}
        </div>

        {/* Edge rules */}
        <div className="sb-section">
          <div className="sb-title">Edge Rules</div>
          {Object.entries(META.linkTypes).map(([type, lm]) => {
            const ls = lm.style;
            return (
              <div key={type} className="rule-item">
                <div className="rule-head">
                  <svg width={18} height={10} style={{ flexShrink: 0, overflow: 'visible' }}>
                    <line x1={0} y1={5} x2={13} y2={5}
                      stroke={ls.stroke} strokeWidth={ls.strokeWidth}
                      strokeDasharray={ls.strokeDash === 'none' ? undefined : ls.strokeDash}
                      markerEnd={`url(#marker-${type})`}
                    />
                  </svg>
                  <span style={{ color: ls.stroke }}>{lm.label}</span>
                </div>
                <div>From: {lm.rules.allowedFrom.map(t => chipFor(t))}</div>
                <div>To: {lm.rules.allowedTo.map(t => chipFor(t))}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
