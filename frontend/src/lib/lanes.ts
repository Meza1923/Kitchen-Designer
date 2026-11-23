/**
 * Lane (0, 1, …) for each span so that spans sharing a lane don't overlap: labels or dimension lines that would sit
 * on top of each other move to the next lane.
 */
export function lanes(spans: { x0: number; x1: number }[], gap = 2): number[] {
  const ends: number[] = [];
  const out = new Array<number>(spans.length);
  spans
    .map((sp, k) => ({ ...sp, k }))
    .sort((a, b) => a.x0 - b.x0)
    .forEach((sp) => {
      let lane = ends.findIndex((e) => e + gap <= sp.x0);
      if (lane < 0) lane = ends.push(-Infinity) - 1;
      ends[lane] = sp.x1;
      out[sp.k] = lane;
    });
  return out;
}
