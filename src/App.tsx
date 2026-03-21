import { useEffect } from 'react';
import './App.css';
import { useDiagramStore } from './store/diagramStore';
import { allDescendants } from './utils/nodeUtils';
import Header from './components/Header/Header';
import Sidebar from './components/Sidebar/Sidebar';
import Canvas from './components/Canvas/Canvas';
import RightPanel from './components/RightPanel/RightPanel';
import HelpModal from './components/HelpModal/HelpModal';

function App() {
  const store = useDiagramStore();

  useEffect(() => {
    store.loadSample();
    store.setStatus('Sample loaded — drag from palette · hover node ports to connect · double-click to edit labels', 5000);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as Element).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === '?' || ((e.ctrlKey || e.metaKey) && e.key === '/')) {
        e.preventDefault(); store.toggleHelp(); return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        const s = useDiagramStore.getState();
        const nodes = s.nodes;
        if (s.selected && nodes[s.selected]) {
          const n = nodes[s.selected];
          const wrap = document.querySelector('.canvas-wrap') as HTMLElement;
          if (wrap) {
            const rect = wrap.getBoundingClientRect();
            const pad = 80;
            const sz = Math.min(2, Math.max(0.2, Math.min(
              (rect.width - pad * 2) / Math.max(1, n.w),
              (rect.height - pad * 2) / Math.max(1, n.h)
            )));
            store.setPanZoom(
              { x: rect.width / 2 - (n.x + n.w / 2) * sz, y: rect.height / 2 - (n.y + n.h / 2) * sz }, sz
            );
            store.setStatus('Zoomed to selection', 1200);
          }
        } else {
          const ns = Object.values(nodes);
          if (!ns.length) { store.setPanZoom({ x: 40, y: 40 }, 1); return; }
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          ns.forEach(nd => { x0=Math.min(x0,nd.x); y0=Math.min(y0,nd.y); x1=Math.max(x1,nd.x+nd.w); y1=Math.max(y1,nd.y+nd.h); });
          const wrap = document.querySelector('.canvas-wrap') as HTMLElement;
          if (wrap) {
            const rect = wrap.getBoundingClientRect();
            const pad = 56;
            const sz = Math.min(1.5, Math.max(0.1, Math.min((rect.width-pad*2)/(x1-x0),(rect.height-pad*2)/(y1-y0))));
            store.setPanZoom({ x: pad - x0 * sz, y: pad - y0 * sz }, sz);
          }
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault();
        const s = useDiagramStore.getState();
        const nodeIds = Object.keys(s.nodes);
        store.setSelectionSet(new Set(nodeIds));
        store.setSelected(nodeIds[0] || null, nodeIds.length ? 'node' : null);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const s = useDiagramStore.getState();
        const selectionSet = s.selectionSet instanceof Set ? s.selectionSet : new Set<string>();
        if (selectionSet.size > 1) {
          store.pushUndo();
          useDiagramStore.setState(st => {
            const ss = st.selectionSet instanceof Set ? st.selectionSet : new Set<string>();
            const toDelete = new Set<string>();
            ss.forEach(id => { toDelete.add(id); allDescendants(st.nodes, id).forEach(did => toDelete.add(did)); });
            const nodes = { ...st.nodes };
            const edges = { ...st.edges };
            toDelete.forEach(id => delete nodes[id]);
            Object.keys(edges).forEach(eid => { if (toDelete.has(edges[eid].sourceId) || toDelete.has(edges[eid].targetId)) delete edges[eid]; });
            return { nodes, edges, selectionSet: new Set<string>(), selected: null, selectedType: null };
          });
        } else { store.deleteSelected(); }
        return;
      }
      if (e.key === 'Escape') { store.setSelected(null, null); store.setSelectionSet(new Set()); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') { e.preventDefault(); store.copySelected(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') { e.preventDefault(); store.pasteClipboard(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') { e.preventDefault(); store.copySelected(); store.pasteClipboard(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') { e.preventDefault(); store.undo(); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) { e.preventDefault(); store.redo(); return; }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <Header />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Sidebar />
        <Canvas />
        <RightPanel />
      </div>
      <HelpModal />
    </div>
  );
}

export default App;
