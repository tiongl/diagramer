/**
 * routing.test.ts
 *
 * Comprehensive tests for edge routing in geometry.ts:
 *   - orthogonalPath: axis-aligned segments, no direction reversals, obstacle avoidance
 *   - edgePath: produces valid paths, detouring with obstacles
 *   - edgeMidpoint: midpoint lies within expected bounding box
 *
 * Key regression: the "double-back" bug where the route first goes in the
 * OPPOSITE direction to the port stub before turning correct — e.g. source
 * exits right, route immediately turns left 10px then right again before
 * continuing.  All direction-reversal tests guard against this.
 */

import { describe, it, expect } from 'vitest';
import { edgePath, orthogonalPath, edgeMidpoint } from '../utils/geometry';
import type { NodeData } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function node(
  id: string, x: number, y: number,
  w = 80, h = 40,
  type: NodeData['type'] = 'Task',
): NodeData {
  return { id, type, label: '', x, y, w, h, parentId: null };
}

/**
 * Parse every M/L coordinate pair from an orthogonal path (only works for
 * paths that don't contain C/Q — i.e. orthogonalPath output).
 */
function parsePoints(d: string): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const re = /[ML]\s*([-\d.]+)\s+([-\d.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d)) !== null) pts.push([parseFloat(m[1]), parseFloat(m[2])]);
  return pts;
}

/**
 * Returns true if ANY consecutive triple of points forms a 180° direction
 * reversal (i.e. the dot product of the two segment vectors is negative).
 * This catches "go left then right" or "go up then down" artifacts.
 */
function hasReversal(pts: Array<[number, number]>): boolean {
  for (let i = 0; i < pts.length - 2; i++) {
    const dx1 = pts[i + 1][0] - pts[i][0], dy1 = pts[i + 1][1] - pts[i][1];
    const dx2 = pts[i + 2][0] - pts[i + 1][0], dy2 = pts[i + 2][1] - pts[i + 1][1];
    if (dx1 * dx2 + dy1 * dy2 < -0.01) return true;
  }
  return false;
}

/**
 * Returns true if every segment between consecutive points is strictly
 * horizontal or strictly vertical (no diagonal segments).
 */
function isAxisAligned(pts: Array<[number, number]>): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = Math.abs(pts[i + 1][0] - pts[i][0]);
    const dy = Math.abs(pts[i + 1][1] - pts[i][1]);
    if (dx > 0.5 && dy > 0.5) return false;
  }
  return true;
}

/**
 * Minimal recreation of the obstacle-intersection test from geometry.ts,
 * used to verify the route actually avoids a specific rect.
 */
function segmentHitsRect(
  x1: number, y1: number, x2: number, y2: number,
  rx: number, ry: number, rw: number, rh: number,
): boolean {
  const EPS = 0.5;
  if (Math.abs(y1 - y2) < EPS) {
    const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
    return y1 > ry + EPS && y1 < ry + rh - EPS && lo < rx + rw - EPS && hi > rx + EPS;
  }
  const lo = Math.min(y1, y2), hi = Math.max(y1, y2);
  return x1 > rx + EPS && x1 < rx + rw - EPS && lo < ry + rh - EPS && hi > ry + EPS;
}

function pathHitsRect(
  pts: Array<[number, number]>,
  rx: number, ry: number, rw: number, rh: number,
): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    if (segmentHitsRect(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], rx, ry, rw, rh)) {
      return true;
    }
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// orthogonalPath
// ─────────────────────────────────────────────────────────────────────────────

describe('orthogonalPath — axis alignment', () => {
  it('horizontal layout produces only axis-aligned segments', () => {
    const d = orthogonalPath(node('s', 0, 100), node('t', 300, 100));
    expect(isAxisAligned(parsePoints(d))).toBe(true);
  });

  it('vertical layout produces only axis-aligned segments', () => {
    const d = orthogonalPath(node('s', 100, 0), node('t', 100, 300));
    expect(isAxisAligned(parsePoints(d))).toBe(true);
  });

  it('diagonal layout produces only axis-aligned segments', () => {
    const d = orthogonalPath(node('s', 0, 0), node('t', 300, 300));
    expect(isAxisAligned(parsePoints(d))).toBe(true);
  });
});

describe('orthogonalPath — no direction reversals (double-back bug)', () => {
  it('simple left-to-right: source right → target left', () => {
    // Most common case — should never double-back
    const d = orthogonalPath(node('s', 0, 100), node('t', 300, 100));
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('target directly above: source top → target bottom', () => {
    const d = orthogonalPath(node('s', 100, 200), node('t', 100, 0));
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('target directly below: source bottom → target top', () => {
    const d = orthogonalPath(node('s', 100, 0), node('t', 100, 300));
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('target upper-left: regression for double-back bug', () => {
    // Regression: source at (200,100) exits RIGHT port; target at (300,60) selects
    // LEFT port (closest). Old code would route H→V: go LEFT to bx=276 first
    // (reversing the rightward stub), then UP. The fix rejects that candidate.
    const src = node('s', 200, 100, 80, 40);
    const tgt = node('t', 300, 60, 80, 40);
    const d = orthogonalPath(src, tgt);
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('target lower-right, source exits bottom', () => {
    const src = node('s', 100, 0, 80, 40);
    const tgt = node('t', 300, 200, 80, 40);
    const d = orthogonalPath(src, tgt);
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('target upper-right: source bottom, target left', () => {
    const src = node('s', 0, 200, 80, 40);
    const tgt = node('t', 200, 0, 80, 40);
    const d = orthogonalPath(src, tgt);
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('source exits left, target to the left', () => {
    const src = node('s', 300, 100, 80, 40);
    const tgt = node('t', 0, 100, 80, 40);
    const d = orthogonalPath(src, tgt);
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('source exits left, target lower-left', () => {
    const src = node('s', 400, 50, 80, 40);
    const tgt = node('t', 0, 200, 80, 40);
    const d = orthogonalPath(src, tgt);
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('all 4 cardinal directions produce valid paths', () => {
    const center = node('c', 200, 200, 80, 40);
    const right  = node('r', 400, 200, 80, 40);
    const left   = node('l', 0, 200, 80, 40);
    const above  = node('a', 200, 0, 80, 40);
    const below  = node('b', 200, 400, 80, 40);

    for (const tgt of [right, left, above, below]) {
      const d = orthogonalPath(center, tgt);
      expect(hasReversal(parsePoints(d))).toBe(false);
    }
  });
});

describe('orthogonalPath — obstacle avoidance', () => {
  it('routes around obstacle directly between source and target', () => {
    const src = node('s', 0, 100);
    const tgt = node('t', 400, 100);
    // Obstacle sits exactly in the direct horizontal path
    const obs = node('obs', 160, 80, 80, 60);
    const allNodes = { s: src, t: tgt, obs };

    const d = orthogonalPath(src, tgt, allNodes);
    const pts = parsePoints(d);

    // Route must still be axis-aligned
    expect(isAxisAligned(pts)).toBe(true);
    // Route must not pass through the obstacle (padded by 10px in geometry.ts)
    expect(pathHitsRect(pts, obs.x, obs.y, obs.w, obs.h)).toBe(false);
  });

  it('differs from unobstructed path when obstacle is present', () => {
    const src = node('s', 0, 100);
    const tgt = node('t', 400, 100);
    const obs  = node('obs', 160, 80, 80, 60);

    const plain  = orthogonalPath(src, tgt);
    const detour = orthogonalPath(src, tgt, { s: src, t: tgt, obs });

    expect(detour).not.toEqual(plain);
  });

  it('no reversal even when obstacle forces a detour', () => {
    const src = node('s', 0, 100);
    const tgt = node('t', 400, 100);
    const obs = node('obs', 160, 80, 80, 60);
    const d = orthogonalPath(src, tgt, { s: src, t: tgt, obs });
    expect(hasReversal(parsePoints(d))).toBe(false);
  });

  it('does not treat src or tgt ancestor containers as obstacles', () => {
    // A container that is the parent of src should be passable
    const container = node('c', 0, 0, 500, 300, 'Process');
    const src = { ...node('s', 50, 100), parentId: 'c' };
    const tgt = node('t', 400, 100);
    const allNodes = { c: container, s: src, t: tgt };

    // Should not crash and should produce a valid path
    const d = orthogonalPath(src, tgt, allNodes);
    expect(d.startsWith('M')).toBe(true);
    expect(hasReversal(parsePoints(d))).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// edgePath
// ─────────────────────────────────────────────────────────────────────────────

describe('edgePath', () => {
  it('starts with M for simple horizontal layout', () => {
    const d = edgePath(node('s', 0, 100), node('t', 300, 100));
    expect(d.startsWith('M')).toBe(true);
  });

  it('uses cubic bezier (C) for simple unobstructed case', () => {
    // With no obstacles and a clean 1-bend route, edgePath should use the
    // classic smooth S-curve (C command), not a polyline
    const d = edgePath(node('s', 0, 100), node('t', 300, 100));
    expect(d).toContain('C');
  });

  it('detouring path differs from straight path when obstacle present', () => {
    const src = node('s', 0, 100);
    const tgt = node('t', 400, 100);
    const obs  = node('obs', 160, 80, 80, 60);

    const plain  = edgePath(src, tgt);
    const detour = edgePath(src, tgt, { s: src, t: tgt, obs });

    expect(detour).not.toEqual(plain);
  });

  it('produces valid path string for all relative positions', () => {
    const center = node('c', 200, 200, 80, 40);
    const targets = [
      node('r', 400, 200), node('l', 0, 200),
      node('u', 200, 0),   node('d', 200, 400),
      node('ur', 400, 0),  node('ul', 0, 0),
      node('dr', 400, 400),node('dl', 0, 400),
    ];
    for (const tgt of targets) {
      const d = edgePath(center, tgt);
      expect(d.startsWith('M')).toBe(true);
      expect(d.length).toBeGreaterThan(5);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// edgeMidpoint
// ─────────────────────────────────────────────────────────────────────────────

describe('edgeMidpoint', () => {
  it('horizontal edge: midpoint y matches port y', () => {
    const src = node('s', 0, 100);   // right port at (80, 120)
    const tgt = node('t', 300, 100); // left port at (300, 120)
    const mid = edgeMidpoint(src, tgt);
    // Both ports are at y=120; midpoint should share that y
    expect(mid.y).toBeCloseTo(120, 0);
    expect(mid.x).toBeGreaterThan(80);
    expect(mid.x).toBeLessThan(300);
  });

  it('midpoint lies within expanded bounding box of src and tgt', () => {
    const src = node('s', 0, 0);
    const tgt = node('t', 300, 200);
    const mid = edgeMidpoint(src, tgt);
    const MARGIN = 60; // allow for stubs / bypass routes
    expect(mid.x).toBeGreaterThan(src.x - MARGIN);
    expect(mid.x).toBeLessThan(tgt.x + tgt.w + MARGIN);
    expect(mid.y).toBeGreaterThan(src.y - MARGIN);
    expect(mid.y).toBeLessThan(tgt.y + tgt.h + MARGIN);
  });

  it('midpoint shifts when obstacle causes a detour', () => {
    const src = node('s', 0, 100);
    const tgt = node('t', 400, 100);
    const obs  = node('obs', 160, 80, 80, 60);

    const plain  = edgeMidpoint(src, tgt);
    const detour = edgeMidpoint(src, tgt, { s: src, t: tgt, obs });

    // Midpoint should move when the route detours
    const dist = Math.hypot(detour.x - plain.x, detour.y - plain.y);
    expect(dist).toBeGreaterThan(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// computeAllEdgePaths — overlap prevention
// ─────────────────────────────────────────────────────────────────────────────

import { computeAllEdgePaths } from '../utils/geometry';
import type { EdgeData } from '../types';

function edge(id: string, sourceId: string, targetId: string, type = 'Flow'): EdgeData {
  return { id, type, label: '', sourceId, targetId };
}

describe('computeAllEdgePaths', () => {
  it('produces a path and midpoint for every edge', () => {
    const nodes = {
      a: node('a', 0, 100),
      b: node('b', 300, 100),
    };
    const edges = { e1: edge('e1', 'a', 'b') };
    const result = computeAllEdgePaths(edges, nodes, 'bezier');
    expect(result.size).toBe(1);
    const r = result.get('e1')!;
    expect(r.path).toMatch(/^M/);
    expect(typeof r.mid.x).toBe('number');
    expect(typeof r.mid.y).toBe('number');
  });

  it('two edges between same pair get different paths (fan-out)', () => {
    const nodes = {
      a: node('a', 0, 100),
      b: node('b', 300, 100),
    };
    const edges = {
      e1: edge('e1', 'a', 'b'),
      e2: edge('e2', 'a', 'b', 'Sequence'),
    };
    const result = computeAllEdgePaths(edges, nodes, 'bezier');
    const p1 = result.get('e1')!.path;
    const p2 = result.get('e2')!.path;
    expect(p1).not.toBe(p2); // paths must differ due to fan-out
  });

  it('opposite-direction edges also get different paths', () => {
    const nodes = {
      a: node('a', 0, 100),
      b: node('b', 300, 100),
    };
    const edges = {
      e1: edge('e1', 'a', 'b'),
      e2: edge('e2', 'b', 'a'),
    };
    const result = computeAllEdgePaths(edges, nodes, 'orthogonal');
    const p1 = result.get('e1')!.path;
    const p2 = result.get('e2')!.path;
    expect(p1).not.toBe(p2);
  });

  it('missing src or tgt nodes are silently skipped', () => {
    const nodes = { a: node('a', 0, 100) };
    const edges = { e1: edge('e1', 'a', 'missing') };
    const result = computeAllEdgePaths(edges, nodes, 'bezier');
    expect(result.has('e1')).toBe(false);
  });

  it('works with orthogonal routing', () => {
    const nodes = {
      a: node('a', 0, 0),
      b: node('b', 300, 200),
    };
    const edges = { e1: edge('e1', 'a', 'b') };
    const result = computeAllEdgePaths(edges, nodes, 'orthogonal');
    const p = result.get('e1')!.path;
    expect(p).toMatch(/^M/);
    // Orthogonal path uses only L commands (no C or Q)
    expect(p).not.toContain('C');
  });
});
