import { describe, expect, it, vi } from 'vitest';
import type { KitchenItem, ProjectData, WallSide } from '../types';
import { createItem, createRoomWalls, DEFAULT_ROOM } from './defaults';
import { backOffset, fridgeFrontDiff } from './geometry';
import { countertopRects, offsetStretch, planFootprint, syncRoom, wallFrame } from './plan';
import { cornerGhosts } from './rules';
import { elevationMeta, planMeta, printPdf, runSummaryRows } from './export';

const room = { ...DEFAULT_ROOM }; // 400 × 300, north wall along y = 0
const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const project = (
  layout: Partial<Record<WallSide, Partial<KitchenItem>[]>>,
  offsets: Partial<Record<WallSide, number>> = {},
): ProjectData => {
  const walls = createRoomWalls(room).map((w) => ({
    ...w,
    items: (layout[w.side!] ?? []).map(item),
    ...(offsets[w.side!] !== undefined && { wallOffsetCm: offsets[w.side!] }),
  }));
  return syncRoom({ room, walls, activeWallId: walls[0].id });
};
const north = (d: ProjectData) => d.walls.find((w) => w.side === 'north')!;
const rectOf = (d: ProjectData, id: string) => {
  const run = d.walls.find((w) => w.items.some((i) => i.id === id))!;
  return planFootprint(
    d,
    run,
    run.items.find((i) => i.id === id)!,
  );
};

describe('distance from the wall (#23)', () => {
  const d = project(
    {
      north: [
        { id: 'base', x: 0 },
        { id: 'sink', category: 'sink', x: 0 },
        { id: 'tower', category: 'tall_cabinet', x: 60 },
        { id: 'fridge', category: 'fridge', x: 120 },
        { id: 'upper', category: 'upper_cabinet', x: 0 },
      ],
    },
    { north: 10 },
  );

  it('keeps the setting through room sync', () => {
    expect(north(d).wallOffsetCm).toBe(10);
  });

  it('moves floor units and counter appliances off the wall; fridge and wall cabinets stay on it', () => {
    expect(rectOf(d, 'base')).toMatchObject({ y: 10, h: 60 });
    expect(rectOf(d, 'tower')).toMatchObject({ y: 10, h: 60 });
    expect(rectOf(d, 'sink').y).toBe(10);
    expect(rectOf(d, 'fridge')).toMatchObject({ y: 0, h: 65 });
    expect(rectOf(d, 'upper')).toMatchObject({ y: 0, h: 35 });
  });

  it('the countertop reaches back to the wall', () => {
    const [top] = countertopRects(wallFrame(d.room, north(d)), north(d));
    expect(top).toMatchObject({ y: 0, h: 72 }); // 10 + 60 + 2
  });

  it('tells how the fridge front compares with the cabinet fronts', () => {
    const run = north(d);
    const fridge = run.items.find((i) => i.id === 'fridge')!;
    expect(fridgeFrontDiff(run, fridge)).toBe(-5); // 65 vs 10 + 60
    const flat = project({ north: [{ x: 0 }, { id: 'f', category: 'fridge', x: 60 }] });
    expect(fridgeFrontDiff(north(flat), north(flat).items[1])).toBe(5); // sticks out 5 cm against the wall
    const alone = project({ north: [{ id: 'f', category: 'fridge', x: 0 }] });
    expect(fridgeFrontDiff(north(alone), north(alone).items[0])).toBeNull();
  });

  it('applies to walls only, and is 0 when not set', () => {
    const run = north(project({ north: [{ x: 0 }] }));
    expect(backOffset(run, run.items[0])).toBe(0);
    expect(backOffset({ ...run, kind: 'island', wallOffsetCm: 10 }, run.items[0])).toBe(0);
  });

  it('a corner unit standing off its wall shows that far from the corner on the next wall', () => {
    const c = project({ north: [{ id: 'n', x: 0 }] }, { north: 10 });
    const west = c.walls.find((w) => w.side === 'west')!;
    // The west wall runs south → north, so the north-west corner is at its end (x = 300).
    expect(cornerGhosts(c, west).map((g) => [g.x0, g.x1])).toEqual([[230, 290]]);
  });

  it('labels the gap on the widest unbroken stretch of cabinets, never over a fridge (review R27)', () => {
    const split = project(
      {
        north: [{ category: 'tall_cabinet', x: 0 }, { category: 'fridge', x: 60 }, { x: 150 }, { x: 210 }],
      },
      { north: 10 },
    );
    expect(offsetStretch(north(split))).toEqual([150, 270]);
    expect(offsetStretch(north(project({ north: [{ x: 0 }] })))).toBeNull(); // no offset, no label
  });

  it('the PDF wall list names the distance from the wall', () => {
    const rows = runSummaryRows(project({ north: [{ x: 0 }] }, { north: 10 }));
    expect(rows[0].config).toContain('cabinets 10 cm from the wall');
    expect(rows[1].config).not.toContain('from the wall');
  });

  it('the PDF sheet headers name the distance from the wall (review R28)', () => {
    const p = project({ north: [{ x: 0 }], east: [{ x: 0 }] }, { north: 10 });
    expect(elevationMeta(p, north(p))).toMatch(/countertop 3 cm thick · cabinets 10 cm from the wall$/);
    expect(
      elevationMeta(
        p,
        p.walls.find((w) => w.side === 'east')!,
      ),
    ).not.toContain('from the wall');
    expect(planMeta(p)).toBe('Room 400 × 300 cm · ceiling 260 cm · Wall A: cabinets 10 cm from the wall');
    expect(planMeta(project({}))).toBe('Room 400 × 300 cm · ceiling 260 cm');
  });

  it('the printed PDF itself carries the distance on the plan and the wall sheet (review R28)', () => {
    let html = '';
    const open = vi.fn(() => ({ document: { write: (s: string) => (html += s), close: () => {} } }));
    vi.stubGlobal('window', { open });
    try {
      printPdf('Test', project({ north: [{ x: 0 }] }, { north: 10 }));
    } finally {
      vi.unstubAllGlobals();
    }
    // In the plan sheet's header and in Wall A's; the plan drawing also labels the gap.
    expect(html.match(/cabinets 10 cm from the wall/g)).toHaveLength(2);
    expect(html).toContain('10 cm gap behind the cabinets');
  });
});
