import { useEffect } from 'react';
import './App.css';
import { useDiagramStore } from './store/diagramStore';
import { allDescendants } from './utils/nodeUtils';
import Header from './components/Header/Header';
import Sidebar from './components/Sidebar/Sidebar';
import FlowCanvas from './components/FlowCanvas/FlowCanvas';
import RightPanel from './components/RightPanel/RightPanel';
import HelpModal from './components/HelpModal/HelpModal';
import { rfInstanceRef } from './rfInstance';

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
          rfInstanceRef.current?.fitView({ nodes: [{ id: s.selected }], padding: 0.2 });
          store.setStatus('Zoomed to selection', 1200);
        } else {
          rfInstanceRef.current?.fitView({ padding: 0.1 });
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
        <FlowCanvas />
        <RightPanel />
      </div>
      <HelpModal />
    </div>
  );
}

export default App;
