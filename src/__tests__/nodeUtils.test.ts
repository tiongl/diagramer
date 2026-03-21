import { describe, it, expect } from 'vitest';
import { getChildren, allDescendants, renderOrder, findDropTarget } from '../utils/nodeUtils';
import type { NodeData } from '../types';

function makeNode(id: string, type: string, parentId: string | null = null, x = 0, y = 0, w = 100, h = 100): NodeData {
  return { id, type, label: '', x, y, w, h, parentId };
}

const nodes: Record<string, NodeData> = {
  sys1: makeNode('sys1', 'System', null, 0, 0, 800, 600),
  proc1: makeNode('proc1', 'Process', 'sys1', 10, 10, 400, 300),
  proc2: makeNode('proc2', 'Process', 'sys1', 500, 10, 200, 200),
  t1: makeNode('t1', 'Task', 'proc1', 20, 50, 120, 56),
  t2: makeNode('t2', 'Task', 'proc1', 200, 50, 120, 56),
  t3: makeNode('t3', 'Task', 'proc2', 510, 20, 120, 56),
};

describe('getChildren', () => {
  it('returns only direct children', () => {
    const children = getChildren(nodes, 'sys1');
    expect(children.map(n => n.id).sort()).toEqual(['proc1', 'proc2']);
  });

  it('returns empty array for leaf nodes', () => {
    expect(getChildren(nodes, 't1')).toHaveLength(0);
  });
});

describe('allDescendants', () => {
  it('returns all recursive descendants', () => {
    const desc = allDescendants(nodes, 'sys1');
    expect(desc.sort()).toEqual(['proc1', 'proc2', 't1', 't2', 't3'].sort());
  });

  it('returns proc1 children only', () => {
    const desc = allDescendants(nodes, 'proc1');
    expect(desc.sort()).toEqual(['t1', 't2'].sort());
  });

  it('returns empty for leaf', () => {
    expect(allDescendants(nodes, 't1')).toHaveLength(0);
  });
});

describe('renderOrder', () => {
  it('sorts containers before leaves at same depth', () => {
    const order = renderOrder(nodes);
    const ids = order.map(n => n.id);
    // sys1 should come before proc1, proc2 which come before tasks
    expect(ids.indexOf('sys1')).toBeLessThan(ids.indexOf('proc1'));
    expect(ids.indexOf('proc1')).toBeLessThan(ids.indexOf('t1'));
  });
});

describe('findDropTarget', () => {
  it('finds the smallest valid container at a point', () => {
    // proc1 is at (10,10) 400x300, sys1 is at (0,0) 800x600
    // Point (50,100) is inside both. proc1 is smaller, so proc1 should win
    // but only if proc1 can contain 'Task'
    const target = findDropTarget(nodes, 'Task', 50, 100, '');
    expect(target).toBe('proc1');
  });

  it('returns null when no valid container at point', () => {
    const target = findDropTarget(nodes, 'Task', 9999, 9999, '');
    expect(target).toBeNull();
  });

  it('excludes the specified id', () => {
    // Exclude proc1, so sys1 should not contain Task either (sys1 cannot contain Task)
    const target = findDropTarget(nodes, 'Task', 50, 100, 'proc1');
    // sys1 cannot contain Task, so null
    expect(target).toBeNull();
  });
});
