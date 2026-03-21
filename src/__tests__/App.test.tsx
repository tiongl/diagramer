import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import { useDiagramStore } from '../store/diagramStore';
import { META } from '../meta/registry';

beforeEach(() => {
  useDiagramStore.setState({
    nodes: {},
    edges: {},
    selected: null,
    selectedType: null,
    selectionSet: new Set(),
    nextId: 1,
    undoStack: [],
    redoStack: [],
    clipboard: null,
    showAllLabels: false,
    pan: { x: 40, y: 40 },
    zoom: 1,
    helpOpen: false,
    statusMsg: 'Ready',
    diagramType: 'bpmn',
  });
});

describe('App rendering', () => {
  it('renders header with app title', () => {
    render(<App />);
    expect(screen.getByText(/Visual Model Editor/i)).toBeTruthy();
  });

  it('renders sidebar with node types from META', () => {
    render(<App />);
    // Check that at least one node type label appears (e.g. Task)
    const taskItems = screen.getAllByText('Task');
    expect(taskItems.length).toBeGreaterThan(0);
  });

  it('renders canvas SVG', () => {
    const { container } = render(<App />);
    const svg = container.querySelector('#svg-canvas');
    expect(svg).toBeTruthy();
  });

  it('help modal hidden by default', () => {
    render(<App />);
    // Help modal content only shown when open
    expect(screen.queryByText('Keyboard Shortcuts')).toBeNull();
  });

  it('help modal appears after clicking help button', () => {
    render(<App />);
    const helpBtn = screen.getByText('? Help');
    fireEvent.click(helpBtn);
    expect(screen.getByText('⌨️ Keyboard Shortcuts')).toBeTruthy();
  });

  it('renders all META node types in sidebar', () => {
    render(<App />);
    for (const [, m] of Object.entries(META.nodeTypes)) {
      const els = screen.getAllByText(m.label);
      expect(els.length).toBeGreaterThan(0);
    }
  });
});
