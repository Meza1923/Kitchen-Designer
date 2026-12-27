/**
 * Symmetry checks (FEATURES.md #20): small differences that look like mistakes, each with a one-click repair.
 * Listed in the problems list's "Symmetry" tab only; nothing is drawn. Differences from 0.5 cm up to 5 cm count;
 * bigger ones are taken as intentional (owner, 2026-12-05).
 *
 * - widths: units of one kind standing side by side with slightly different widths
 * - tops / bottoms: wall cabinets and towers whose tops (or wall cabinets whose bottoms) almost line up
 * - centre: a hood over the cooktop, a sink or cooktop on its cabinet, a wall cabinet over a base of the same width
 */
import type { ElementCategory, KitchenItem, ProjectData, WallRun } from '../types';
import type { Violation } from './rules';
import { itemName, liveRuns, ref } from './rules/core';
import { boxHeight, carriesCountertop, computeOverlaps, fmt, round1 } from './geometry';
import { fitZones } from './tower';
import { runName, t } from './i18n';

/** Differences up to this are listed; bigger ones are a design choice. */
export const SYMMETRY_MAX_CM = 5;
/** Differences under this are measuring noise. */
const MIN_CM = 0.5;

const right = (i: KitchenItem) => i.x + i.width;
const top = (i: KitchenItem) => i.y + i.height;
const centre = (i: KitchenItem) => i.x + i.width / 2;
const off = (d: number) => Math.abs(d) >= MIN_CM && Math.abs(d) <= SYMMETRY_MAX_CM;
const list = (vs: number[]) => vs.map(fmt).join(' / ');

/** The lowest a cabinet may get from a height repair. */
const MIN_HEIGHT_CM = 10;

/**
 * The project with run `runId`'s items changed, or a sentence when the change can't be made (`change` returns one
 * for an item), or would push something past the wall's ends, the floor or the ceiling, make a cabinet too low, or
 * make elements overlap that didn't before (review finding R25).
 */
function changeRun(
  data: ProjectData,
  runId: string,
  change: (i: KitchenItem) => KitchenItem | string,
): ProjectData | string {
  const run = data.walls.find((w) => w.id === runId);
  if (!run) return t('the wall is gone');
  const items = run.items.map(change);
  const refused = items.find((i): i is string => typeof i === 'string');
  if (refused) return refused;
  const next: WallRun = { ...run, items: items as KitchenItem[] };
  const changed = next.items.filter((i, k) => i !== run.items[k]);
  if (changed.some((i) => i.x < -0.05 || right(i) > run.widthCm + 0.05))
    return t('it would go past the end of the wall');
  if (changed.some((i) => i.y < -0.05 || top(i) > run.heightCm + 0.05))
    return t('it would go past the floor or the ceiling');
  if (changed.some((i) => i.height < MIN_HEIGHT_CM)) return t('a cabinet would get too low');
  if (computeOverlaps(next).length > computeOverlaps(run).length) return t('it would overlap a neighbouring element');
  return { ...data, walls: data.walls.map((w) => (w.id === runId ? next : w)) };
}

const issue = (
  run: WallRun,
  rule: string,
  items: KitchenItem[],
  message: string,
  label: string,
  apply: (data: ProjectData) => ProjectData | string,
): Violation => ({
  rule,
  severity: 'info',
  badge: t('SYMMETRY'),
  message,
  items: items.map((i) => ref(run, i)),
  fix: { label, apply },
});

/** Units of one kind side by side whose widths differ a little: make them equal, keeping their total length. */
function widths(run: WallRun): Violation[] {
  const KINDS: ElementCategory[] = ['base_cabinet', 'upper_cabinet', 'tall_cabinet'];
  return KINDS.flatMap((cat) => {
    const units = run.items.filter((i) => i.category === cat).sort((a, b) => a.x - b.x);
    // Rows of touching units whose widths stay within the tolerance of each other.
    const rows: KitchenItem[][] = [];
    for (const u of units) {
      const row = rows[rows.length - 1];
      const prev = row?.[row.length - 1];
      const widthsSoFar = row?.map((i) => i.width) ?? [];
      const fits =
        prev &&
        Math.abs(u.x - right(prev)) < MIN_CM &&
        Math.max(...widthsSoFar, u.width) - Math.min(...widthsSoFar, u.width) <= SYMMETRY_MAX_CM;
      if (fits) row.push(u);
      else rows.push([u]);
    }
    return rows
      .filter((row) => row.length > 1)
      .filter((row) => off(Math.max(...row.map((i) => i.width)) - Math.min(...row.map((i) => i.width))))
      .map((row) => {
        const x0 = row[0].x;
        const total = right(row[row.length - 1]) - x0;
        const w = round1(total / row.length);
        const ids = row.map((i) => i.id);
        return issue(
          run,
          'sym_widths',
          row,
          t('{n} × {item} side by side on {run} have different widths ({list} cm).', {
            n: row.length,
            item: itemName(row[0]),
            run: runName(run.name),
            list: list(row.map((i) => i.width)),
          }),
          t('Make them all {cm} cm', { cm: fmt(w) }),
          (data) =>
            changeRun(data, run.id, (i) => {
              const k = ids.indexOf(i.id);
              if (k < 0) return i;
              const width = k === ids.length - 1 ? round1(total - w * (ids.length - 1)) : w;
              return { ...i, x: round1(x0 + w * k), width };
            }),
        );
      });
  });
}

/**
 * Tower `i` at `height`, its zones refitted; a sentence when its appliances don't fit any more (review finding R25:
 * the old zones must not be kept on a shorter tower).
 */
function towerTo(i: KitchenItem, height: number): KitchenItem | string {
  const resized = { ...i, height };
  if (!i.tallZones?.length) return resized;
  const zones = fitZones(i.tallZones, boxHeight(resized));
  return typeof zones === 'string' ? zones : { ...resized, tallZones: zones };
}

/** Groups of values (by item) whose neighbours differ by at most the tolerance and that aren't all equal. */
function clusters(items: KitchenItem[], value: (i: KitchenItem) => number): KitchenItem[][] {
  const sorted = [...items].sort((a, b) => value(a) - value(b));
  const out: KitchenItem[][] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && value(i) - value(last[last.length - 1]) <= SYMMETRY_MAX_CM) last.push(i);
    else out.push([i]);
  }
  return out.filter((c) => c.length > 1 && value(c[c.length - 1]) - value(c[0]) >= MIN_CM);
}

/** The value most items share (ties: the highest). */
function mostCommon(values: number[]): number {
  const counts = new Map<number, number>();
  values.forEach((v) => counts.set(round1(v), (counts.get(round1(v)) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

/** Wall cabinets and towers whose tops almost line up; wall cabinets whose bottoms almost line up. */
function heights(run: WallRun): Violation[] {
  const tall = run.items.filter((i) => i.category === 'upper_cabinet' || i.category === 'tall_cabinet');
  const uppers = run.items.filter((i) => i.category === 'upper_cabinet');
  // Where lining up the tops moves a wall cabinet into place, its bottom follows: listed once, under the tops.
  const topTarget = new Map<string, number>();
  clusters(tall, top).forEach((group) => {
    const target = mostCommon(group.map(top));
    group.forEach((i) => topTarget.set(i.id, target));
  });
  const fixedByTops = (group: KitchenItem[], target: number) =>
    group.every((i) => {
      const tt = topTarget.get(i.id);
      return tt !== undefined && Math.abs(tt - top(i) - (target - i.y)) < 0.05;
    });
  const tops = clusters(tall, top).map((group) => {
    const target = mostCommon(group.map(top));
    const ids = group.map((i) => i.id);
    return issue(
      run,
      'sym_tops',
      group,
      t('The tops of {n} cabinets on {run} are at slightly different heights ({list} cm).', {
        n: group.length,
        run: runName(run.name),
        list: list(group.map(top)),
      }),
      t('Line up the tops at {cm} cm', { cm: fmt(target) }),
      (data) =>
        changeRun(data, run.id, (i) => {
          if (!ids.includes(i.id) || Math.abs(top(i) - target) < 0.05) return i;
          // A wall cabinet moves; a tower grows or shrinks (its zones follow).
          return i.category === 'tall_cabinet'
            ? towerTo(i, round1(target - i.y))
            : { ...i, y: round1(target - i.height) };
        }),
    );
  });
  const bottoms = clusters(uppers, (i) => i.y)
    .filter((group) => !fixedByTops(group, mostCommon(group.map((i) => i.y))))
    .map((group) => {
      const target = mostCommon(group.map((i) => i.y));
      const ids = group.map((i) => i.id);
      return issue(
        run,
        'sym_bottoms',
        group,
        t('The bottoms of {n} wall cabinets on {run} are at slightly different heights ({list} cm).', {
          n: group.length,
          run: runName(run.name),
          list: list(group.map((i) => i.y)),
        }),
        t('Line up the bottoms at {cm} cm', { cm: fmt(target) }),
        // The top stays where it is: the cabinet gets taller or shorter.
        (data) =>
          changeRun(data, run.id, (i) =>
            ids.includes(i.id) && Math.abs(i.y - target) >= 0.05
              ? { ...i, y: target, height: round1(top(i) - target) }
              : i,
          ),
      );
    });
  return [...tops, ...bottoms];
}

/** `item` moved so its centre is on `target`'s centre. */
const centreOn = (run: WallRun, item: KitchenItem, target: KitchenItem, message: string, label: string): Violation => {
  const d = centre(target) - centre(item);
  return issue(run, 'sym_centre', [item, target], message, label, (data) =>
    changeRun(data, run.id, (i) => (i.id === item.id ? { ...i, x: round1(i.x + d) } : i)),
  );
};

/** Of `candidates`, the one whose centre is closest to `item`'s (review finding R24: not just the first one found). */
const nearest = (item: KitchenItem, candidates: KitchenItem[]) =>
  [...candidates].sort((a, b) => Math.abs(centre(a) - centre(item)) - Math.abs(centre(b) - centre(item)))[0];

/** A hood over the cooktop, a sink or cooktop on its cabinet, a wall cabinet over a base cabinet of the same width. */
function centring(run: WallRun): Violation[] {
  const out: Violation[] = [];
  const overlapping = (a: KitchenItem, b: KitchenItem) => a.x < right(b) && b.x < right(a);
  for (const hood of run.items.filter((i) => i.category === 'hood')) {
    const stove = nearest(
      hood,
      run.items.filter((s) => s.category === 'stove' && overlapping(s, hood)),
    );
    if (stove && off(centre(stove) - centre(hood)))
      out.push(
        centreOn(
          run,
          hood,
          stove,
          t('The hood on {run} is {cm} cm off the centre of the cooktop.', {
            run: runName(run.name),
            cm: fmt(Math.abs(centre(stove) - centre(hood))),
          }),
          t('Centre it over the cooktop'),
        ),
      );
  }
  for (const item of run.items.filter((i) => i.category === 'sink' || i.category === 'stove')) {
    const under = run.items.find(
      (c) => carriesCountertop(c) && c.x <= centre(item) && right(c) >= centre(item) && c.width >= item.width,
    );
    if (under && off(centre(under) - centre(item)))
      out.push(
        centreOn(
          run,
          item,
          under,
          t('The {item} on {run} is {cm} cm off the centre of the cabinet below.', {
            item: itemName(item),
            run: runName(run.name),
            cm: fmt(Math.abs(centre(under) - centre(item))),
          }),
          t('Centre it on the cabinet'),
        ),
      );
  }
  for (const upper of run.items.filter((i) => i.category === 'upper_cabinet')) {
    const base = nearest(
      upper,
      run.items.filter(
        (b) => b.category === 'base_cabinet' && overlapping(b, upper) && Math.abs(b.width - upper.width) < MIN_CM,
      ),
    );
    if (base && off(centre(base) - centre(upper)))
      out.push(
        centreOn(
          run,
          upper,
          base,
          t('A wall cabinet on {run} is {cm} cm off the base cabinet below it.', {
            run: runName(run.name),
            cm: fmt(Math.abs(centre(base) - centre(upper))),
          }),
          t('Line it up with the cabinet below'),
        ),
      );
  }
  return out;
}

/** Every symmetry finding in the project. */
export function symmetryIssues(data: ProjectData): Violation[] {
  return liveRuns(data).flatMap((run) => [...widths(run), ...heights(run), ...centring(run)]);
}
