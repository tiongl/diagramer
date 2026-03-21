import { describe, it, expect } from 'vitest';
import {
  portPositions, clampToParent, isEscapingParent,
  edgePath, hitNode, snapToGrid,
} from '../utils/geometry';
import type { NodeData } from '../types';

function makeNode(overrides: Partial<NodeData> = {}): NodeData {
  return {
    id: 'n1', type: 'Task', label: '', x: 100, y: 100, w: 120, h: 56, parentId: null,
    ...overrides,
  };
}

describe('portPositions', () => {
  it('returns 4 ports at midpoints for rect node', () => {
    const node = makeNode({ type: 'Task', x: 0, y: 0, w: 120, h: 56 });
    const ports = portPositions(node);
    expect(ports).toHaveLength(4);
    expect(ports.find(p => p.id === 'top')).toEqual({ id: 'top', x: 60, y: 0 });
    expect(ports.find(p => p.id === 'right')).toEqual({ id: 'right', x: 120, y: 28 });
    expect(ports.find(p => p.id === 'bottom')).toEqual({ id: 'bottom', x: 60, y: 56 });
    expect(ports.find(p => p.id === 'left')).toEqual({ id: 'left', x: 0, y: 28 });
  });

  it('returns radius-based ports for circle node', () => {
    const node = makeNode({ type: 'StartEvent', x: 0, y: 0, w: 48, h: 48 });
    const ports = portPositions(node);
    expect(ports).toHaveLength(4);
    const r = 24;
    const cx = 24, cy = 24;
    expect(ports.find(p => p.id === 'top')).toEqual({ id: 'top', x: cx, y: cy - r });
    expect(ports.find(p => p.id === 'right')).toEqual({ id: 'right', x: cx + r, y: cy });
  });
});

describe('clampToParent', () => {
  it('clamps node within parent bounds', () => {
    const parent: NodeData = { id: 'p', type: 'Process', label: '', x: 0, y: 0, w: 300, h: 200, parentId: null };
    const node = makeNode({ type: 'Task', x: 0, y: 0, w: 120, h: 56 });
    // headerHeight for Process is 26, pad=6
    const result = clampToParent(node, parent, -100, -100);
    expect(result.x).toBe(6);           // parent.x + pad
    expect(result.y).toBe(26 + 6);      // parent.y + headerH + pad
  });

  it('clamps to max bounds', () => {
    const parent: NodeData = { id: 'p', type: 'Process', label: '', x: 0, y: 0, w: 300, h: 200, parentId: null };
    const node = makeNode({ type: 'Task', x: 0, y: 0, w: 120, h: 56 });
    const result = clampToParent(node, parent, 9999, 9999);
    expect(result.x).toBe(300 - 120 - 6);
    expect(result.y).toBe(200 - 56 - 6);
  });
});

describe('isEscapingParent', () => {
  const parent: NodeData = { id: 'p', type: 'Process', label: '', x: 0, y: 0, w: 300, h: 200, parentId: null };

  it('returns false when node center is inside parent', () => {
    const node = makeNode({ x: 100, y: 100, w: 120, h: 56 });
    expect(isEscapingParent(node, parent)).toBe(false);
  });

  it('returns true when node center is > 24px outside parent', () => {
    const node = makeNode({ x: -200, y: 100, w: 120, h: 56 }); // cx = -200+60 = -140
    expect(isEscapingParent(node, parent)).toBe(true);
  });
});

describe('edgePath', () => {
  it('returns a string starting with M', () => {
    const src = makeNode({ x: 0, y: 0, w: 120, h: 56 });
    const tgt = makeNode({ id: 'n2', x: 200, y: 0, w: 120, h: 56 });
    const path = edgePath(src, tgt);
    expect(typeof path).toBe('string');
    expect(path.startsWith('M')).toBe(true);
    expect(path).toContain('C');
  });
});

describe('hitNode', () => {
  it('rect: inside returns true', () => {
    const node = makeNode({ x: 0, y: 0, w: 120, h: 56 });
    expect(hitNode(node, 60, 28)).toBe(true);
  });

  it('rect: outside returns false', () => {
    const node = makeNode({ x: 0, y: 0, w: 120, h: 56 });
    expect(hitNode(node, 200, 200)).toBe(false);
  });

  it('circle: inside ellipse returns true', () => {
    const node = makeNode({ type: 'StartEvent', x: 0, y: 0, w: 48, h: 48 });
    expect(hitNode(node, 24, 24)).toBe(true);
  });

  it('circle: outside ellipse returns false', () => {
    const node = makeNode({ type: 'StartEvent', x: 0, y: 0, w: 48, h: 48 });
    expect(hitNode(node, 0, 0)).toBe(false); // corner, outside circle
  });

  it('diamond: center returns true', () => {
    const node = makeNode({ type: 'Decision', x: 0, y: 0, w: 96, h: 68 });
    expect(hitNode(node, 48, 34)).toBe(true);
  });

  it('diamond: corner returns false', () => {
    const node = makeNode({ type: 'Decision', x: 0, y: 0, w: 96, h: 68 });
    expect(hitNode(node, 0, 0)).toBe(false);
  });
});

describe('snapToGrid', () => {
  it('snaps to nearest multiple', () => {
    expect(snapToGrid(13, 8)).toBe(16);
    expect(snapToGrid(11, 8)).toBe(8);
    expect(snapToGrid(0, 8)).toBe(0);
    expect(snapToGrid(100, 8)).toBe(104);
  });
});
