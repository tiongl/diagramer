import type { NodeData, Port } from '../types';
import { META } from '../meta/registry';

// ─────────────────────────────────────────────────────────────
// Obstacle-aware routing helpers
// ─────────────────────────────────────────────────────────────

type Rect = { x: number; y: number; w: number; h: number };

/** True if an axis-aligned segment doesn't pass through any rect interior. */
function segClear(x1: number, y1: number, x2: number, y2: number, rects: Rect[]): boolean {
  const EPS = 0.5;
  for (const r of rects) {
    if (Math.abs(y1 - y2) < EPS) {
      // Horizontal segment at y = y1
      const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
      if (y1 > r.y + EPS && y1 < r.y + r.h - EPS && lo < r.x + r.w - EPS && hi > r.x + EPS) return false;
    } else {
      // Vertical segment at x = x1
      const lo = Math.min(y1, y2), hi = Math.max(y1, y2);
      if (x1 > r.x + EPS && x1 < r.x + r.w - EPS && lo < r.y + r.h - EPS && hi > r.y + EPS) return false;
    }
  }
  return true;
}

function pathClear(pts: Array<[number, number]>, rects: Rect[]): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    if (!segClear(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], rects)) return false;
  }
  return true;
}

function ancestorIds(allNodes: Record<string, NodeData>, id: string): Set<string> {
  const set = new Set<string>();
  let cur = allNodes[id]?.parentId;
  while (cur) { set.add(cur); cur = allNodes[cur]?.parentId; }
  return set;
}

/**
 * Returns padded obstacle rects for all nodes that are NOT src, NOT tgt, and
 * NOT an ancestor of src or tgt (ancestors must be "passable" for cross-container edges).
 */
function obstacleRects(
  allNodes: Record<string, NodeData>,
  srcId: string, tgtId: string,
  pad = 10,
): Rect[] {
  const srcAnc = ancestorIds(allNodes, srcId);
  const tgtAnc = ancestorIds(allNodes, tgtId);
  return Object.values(allNodes)
    .filter(n => n.id !== srcId && n.id !== tgtId && !srcAnc.has(n.id) && !tgtAnc.has(n.id))
    .map(n => ({ x: n.x - pad, y: n.y - pad, w: n.w + pad * 2, h: n.h + pad * 2 }));
}

/**
 * Validate that a route's first and last segments don't reverse the port stub directions.
 *
 * Rule 1 – source: the first route segment must not go OPPOSITE to the stub tangent.
 *   e.g. if the stub exits rightward (stx=1), the first horizontal segment must not go left.
 *   A perpendicular first segment is always OK.
 *
 * Rule 2 – target: the last route segment approaches stub-end b, then b→ep continues
 *   inward.  The approach must not require a 180° reversal at b.
 *   b→ep direction = (-etx, -ety).  So the approach must also go in (-etx, -ety) direction
 *   (or be perpendicular).
 */
function routeDirectionValid(
  route: Array<[number, number]>,
  stx: number, sty: number,
  etx: number, ety: number,
): boolean {
  const n = route.length;
  if (n < 2) return false;

  // First segment
  const fdx = route[1][0] - route[0][0];
  const fdy = route[1][1] - route[0][1];
  if (stx !== 0 && Math.abs(fdy) < 0.5 && stx * fdx < 0) return false; // horizontal reversal
  if (sty !== 0 && Math.abs(fdx) < 0.5 && sty * fdy < 0) return false; // vertical reversal

  // Last segment (approach to b)
  const ldx = route[n - 1][0] - route[n - 2][0];
  const ldy = route[n - 1][1] - route[n - 2][1];
  // b→ep goes in (-etx,-ety) direction; approach must also go that way (not +etx/+ety)
  if (etx !== 0 && Math.abs(ldy) < 0.5 && etx * ldx > 0) return false;
  if (ety !== 0 && Math.abs(ldx) < 0.5 && ety * ldy > 0) return false;

  return true;
}

/**
 * Find an obstacle-avoiding orthogonal route from stub-end (ax,ay) to stub-end (bx,by).
 * Port tangents (stx,sty) / (etx,ety) are used to filter out routes that double-back
 * on themselves at the source or target stub.
 * Tries candidates in priority order; first direction-valid + obstacle-clear route wins.
 */
function findRoute(
  ax: number, ay: number,
  bx: number, by: number,
  rects: Rect[],
  stx: number, sty: number,
  etx: number, ety: number,
): Array<[number, number]> {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const BYPASS = 32;

  const allY = [ay, by, ...rects.flatMap(r => [r.y, r.y + r.h])];
  const allX = [ax, bx, ...rects.flatMap(r => [r.x, r.x + r.w])];
  const topY   = Math.min(...allY) - BYPASS;
  const botY   = Math.max(...allY) + BYPASS;
  const leftX  = Math.min(...allX) - BYPASS;
  const rightX = Math.max(...allX) + BYPASS;

  const candidates: Array<Array<[number, number]>> = [
    [[ax, ay], [bx, ay], [bx, by]],               // 1 bend H→V
    [[ax, ay], [ax, by], [bx, by]],               // 1 bend V→H
    [[ax, ay], [mx, ay], [mx, by], [bx, by]],     // 2 bends via x-mid
    [[ax, ay], [ax, my], [bx, my], [bx, by]],     // 2 bends via y-mid
    [[ax, ay], [ax, topY], [bx, topY], [bx, by]], // bypass above
    [[ax, ay], [ax, botY], [bx, botY], [bx, by]], // bypass below
    [[ax, ay], [leftX, ay], [leftX, by], [bx, by]], // bypass left
    [[ax, ay], [rightX, ay], [rightX, by], [bx, by]], // bypass right
  ];

  // 1st pass: direction-valid AND obstacle-clear
  for (const c of candidates) {
    if (routeDirectionValid(c, stx, sty, etx, ety) && pathClear(c, rects)) return c;
  }
  // 2nd pass: direction-valid (ignore obstacles — still no double-backs)
  for (const c of candidates) {
    if (routeDirectionValid(c, stx, sty, etx, ety)) return c;
  }
  return candidates[0]; // absolute fallback
}

/**
 * Render an array of polyline waypoints as a smooth path with rounded corners
 * (using quadratic bezier arcs). Used for bezier edge mode with obstacle avoidance.
 */
function smoothPath(pts: Array<[number, number]>, radius: number): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]} ${pts[0][1]}`;

  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const dx1 = cx - px, dy1 = cy - py;
    const dx2 = nx - cx, dy2 = ny - cy;
    const len1 = Math.hypot(dx1, dy1), len2 = Math.hypot(dx2, dy2);
    if (len1 < 0.1 || len2 < 0.1) continue;
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const bfx = cx - (dx1 / len1) * r, bfy = cy - (dy1 / len1) * r;
    const afx = cx + (dx2 / len2) * r, afy = cy + (dy2 / len2) * r;
    d += ` L${bfx} ${bfy} Q${cx} ${cy} ${afx} ${afy}`;
  }

  const last = pts[pts.length - 1];
  d += ` L${last[0]} ${last[1]}`;
  return d;
}

export function portPositions(node: NodeData): Port[] {
  const { x, y, w, h } = node;
  const shape = META.nodeTypes[node.type]?.style.shape;
  if (shape === 'circle') {
    const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2;
    return [
      { id: 'top',    x: cx,     y: cy - r },
      { id: 'right',  x: cx + r, y: cy     },
      { id: 'bottom', x: cx,     y: cy + r },
      { id: 'left',   x: cx - r, y: cy     },
    ];
  }
  return [
    { id: 'top',    x: x + w / 2, y: y         },
    { id: 'right',  x: x + w,     y: y + h / 2 },
    { id: 'bottom', x: x + w / 2, y: y + h     },
    { id: 'left',   x: x,         y: y + h / 2 },
  ];
}

export function closestPort(node: NodeData, tx: number, ty: number): Port {
  let best: Port | null = null;
  let bestD = Infinity;
  portPositions(node).forEach(p => {
    const d = Math.hypot(p.x - tx, p.y - ty);
    if (d < bestD) { bestD = d; best = p; }
  });
  return best!;
}

/** Unit tangent vector for each port direction (outgoing from source, incoming to target). */
function portTangent(id: Port['id']): [number, number] {
  if (id === 'right')  return [1, 0];
  if (id === 'left')   return [-1, 0];
  if (id === 'bottom') return [0, 1];
  return [0, -1]; // 'top'
}

export function edgePath(src: NodeData, tgt: NodeData, allNodes: Record<string, NodeData> = {}): string {
  const sp = closestPort(src, tgt.x + tgt.w / 2, tgt.y + tgt.h / 2);
  const ep = closestPort(tgt, src.x + src.w / 2, src.y + src.h / 2);
  const STUB = 24;
  const [stx, sty] = portTangent(sp.id);
  const [etx, ety] = portTangent(ep.id);
  const ax = sp.x + stx * STUB, ay = sp.y + sty * STUB;
  const bx = ep.x + etx * STUB, by = ep.y + ety * STUB;

  const rects = obstacleRects(allNodes, src.id, tgt.id);
  const route = findRoute(ax, ay, bx, by, rects, stx, sty, etx, ety);

  // For a simple direction-valid 1-bend route with no obstacles, use classic cubic bezier
  if (rects.length === 0 && route.length === 3 && routeDirectionValid(route, stx, sty, etx, ety)) {
    const dist = Math.hypot(ep.x - sp.x, ep.y - sp.y);
    const cpLen = Math.max(30, dist * 0.45);
    const c1x = sp.x + stx * cpLen, c1y = sp.y + sty * cpLen;
    const c2x = ep.x + etx * cpLen, c2y = ep.y + ety * cpLen;
    return `M${sp.x} ${sp.y} C${c1x} ${c1y},${c2x} ${c2y},${ep.x} ${ep.y}`;
  }

  // Obstacle-detouring: smooth rounded corners through waypoints
  const pts: Array<[number, number]> = [[sp.x, sp.y], ...route, [ep.x, ep.y]];
  return smoothPath(pts, 16);
}

export function orthogonalPath(src: NodeData, tgt: NodeData, allNodes: Record<string, NodeData> = {}): string {
  const sp = closestPort(src, tgt.x + tgt.w / 2, tgt.y + tgt.h / 2);
  const ep = closestPort(tgt, src.x + src.w / 2, src.y + src.h / 2);
  const STUB = 24;
  const [stx, sty] = portTangent(sp.id);
  const [etx, ety] = portTangent(ep.id);

  const ax = sp.x + stx * STUB, ay = sp.y + sty * STUB;
  // bx/by must be OUTSIDE the target node: use + (outward tangent) so the
  // last segment enters inward through the boundary, not through the node body.
  const bx = ep.x + etx * STUB, by = ep.y + ety * STUB;

  const rects = obstacleRects(allNodes, src.id, tgt.id);
  const route = findRoute(ax, ay, bx, by, rects, stx, sty, etx, ety);

  const pts: Array<[number, number]> = [[sp.x, sp.y], ...route, [ep.x, ep.y]];
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
}

export function edgeMidpoint(src: NodeData, tgt: NodeData, allNodes: Record<string, NodeData> = {}): { x: number; y: number } {
  const sp = closestPort(src, tgt.x + tgt.w / 2, tgt.y + tgt.h / 2);
  const ep = closestPort(tgt, src.x + src.w / 2, src.y + src.h / 2);
  const STUB = 24;
  const [stx, sty] = portTangent(sp.id);
  const [etx, ety] = portTangent(ep.id);
  const ax = sp.x + stx * STUB, ay = sp.y + sty * STUB;
  const bx = ep.x + etx * STUB, by = ep.y + ety * STUB;

  const rects = obstacleRects(allNodes, src.id, tgt.id);
  const route = findRoute(ax, ay, bx, by, rects, stx, sty, etx, ety);
  const pts: Array<[number, number]> = [[sp.x, sp.y], ...route, [ep.x, ep.y]];

  // Find the geometric midpoint along the polyline by total arc length
  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l);
    totalLen += l;
  }
  let half = totalLen / 2;
  for (let i = 0; i < segLens.length; i++) {
    if (half <= segLens[i]) {
      const t = half / segLens[i];
      return {
        x: pts[i][0] + t * (pts[i + 1][0] - pts[i][0]),
        y: pts[i][1] + t * (pts[i + 1][1] - pts[i][1]),
      };
    }
    half -= segLens[i];
  }
  return { x: (sp.x + ep.x) / 2, y: (sp.y + ep.y) / 2 };
}

export function clampToParent(
  node: NodeData,
  parent: NodeData,
  newX: number,
  newY: number
): { x: number; y: number } {
  const ps = META.nodeTypes[parent.type]?.style;
  const headerH = ps?.headerHeight ?? 0;
  const pad = 6;
  return {
    x: Math.max(parent.x + pad, Math.min(parent.x + parent.w - node.w - pad, newX)),
    y: Math.max(parent.y + headerH + pad, Math.min(parent.y + parent.h - node.h - pad, newY)),
  };
}

export function isEscapingParent(node: NodeData, parent: NodeData, margin = 24): boolean {
  const cx = node.x + node.w / 2, cy = node.y + node.h / 2;
  return (
    cx < parent.x - margin ||
    cx > parent.x + parent.w + margin ||
    cy < parent.y - margin ||
    cy > parent.y + parent.h + margin
  );
}

export function hitNode(node: NodeData, cx: number, cy: number): boolean {
  const { x, y, w, h } = node;
  const shape = META.nodeTypes[node.type]?.style.shape;
  if (shape === 'circle') {
    const rx = w / 2, ry = h / 2;
    return ((cx - (x + rx)) ** 2) / (rx ** 2) + ((cy - (y + ry)) ** 2) / (ry ** 2) <= 1;
  }
  if (shape === 'diamond') {
    const cx2 = x + w / 2, cy2 = y + h / 2;
    return Math.abs(cx - cx2) / (w / 2) + Math.abs(cy - cy2) / (h / 2) <= 1;
  }
  return cx >= x && cx <= x + w && cy >= y && cy <= y + h;
}

export function snapToGrid(v: number, gridSize: number): number {
  return Math.round(v / gridSize) * gridSize;
}
