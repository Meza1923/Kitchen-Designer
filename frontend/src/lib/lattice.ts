/**
 * The slats of a diamond lattice (#21) inside a rectangle, already cut to it. Computed rather than drawn through an
 * SVG clipPath: a clipPath needs a document-unique id, and the PDF puts every wall's drawing in one document, where
 * ids from separate renders collided and one wall's lattice was clipped to another's (review finding R26).
 */
export type Segment = [x1: number, y1: number, x2: number, y2: number];

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Segment from (x, y) in direction (dx, dy) cut to `r` (Liang–Barsky), or null when it misses it. */
function cut(x: number, y: number, dx: number, dy: number, r: Rect): Segment | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  for (const [p, q] of [
    [-dx, x - r.x],
    [dx, r.x + r.w - x],
    [-dy, y - r.y],
    [dy, r.y + r.h - y],
  ]) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  if (t1 - t0 < 1e-6) return null;
  return [x + t0 * dx, y + t0 * dy, x + t1 * dx, y + t1 * dy];
}

/** Both diagonal directions, a slat every `step` (measured along the bottom edge), cut to `r`. */
export function latticeSlats(r: Rect, step: number): Segment[] {
  const out: Segment[] = [];
  const n = Math.ceil((r.w + r.h) / step) + 1;
  for (let k = 0; k < n; k++) {
    const c = r.x - r.h + k * step; // where the slat crosses the bottom edge's line, extended
    for (const dy of [-1, 1]) {
      const s = cut(c, dy < 0 ? r.y + r.h : r.y, 1, dy, r);
      if (s) out.push(s);
    }
  }
  return out;
}
