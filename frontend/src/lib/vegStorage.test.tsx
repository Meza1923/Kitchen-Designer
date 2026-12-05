import { describe, expect, it } from 'vitest';
import type { KitchenItem, ProjectData, WallSide } from '../types';
import { createItem, createRoomWalls, DEFAULT_ROOM } from './defaults';
import { describeItem } from './export';
import { isVegStorage, normalizeWall, ventDrawers } from './geometry';
import { checkProject } from './rules';
import { latticeSlats } from './lattice';
import { renderToStaticMarkup } from 'react-dom/server';
import { ItemShape } from '../components/ItemShape';

const room = { ...DEFAULT_ROOM };
const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const project = (layout: Partial<Record<WallSide, Partial<KitchenItem>[]>>): ProjectData => {
  const walls = createRoomWalls(room).map((w) => normalizeWall({ ...w, items: (layout[w.side!] ?? []).map(item) }));
  return { room, walls, activeWallId: walls[0].id };
};
const r20 = (data: ProjectData) => checkProject(data).filter((v) => v.rule === 'R20');

describe('vegetable storage (#21)', () => {
  it('a door cupboard is vegetable storage when ventilated; a drawer cabinet when one of its drawers is', () => {
    expect(isVegStorage(item({ ventilated: true }))).toBe(true);
    expect(isVegStorage(item({}))).toBe(false);
    const drawers = item({ frontType: 'drawers', drawerCount: 3, ventDrawers: [2] });
    expect([isVegStorage(drawers), ventDrawers(drawers)]).toEqual([true, [2]]);
    // A drawer that no longer exists (the cabinet went from 3 drawers to 2) doesn't count.
    expect(isVegStorage({ ...drawers, drawerCount: 2 })).toBe(false);
    // Wall cabinets aren't vegetable storage.
    expect(isVegStorage(item({ category: 'upper_cabinet', ventilated: true }))).toBe(false);
  });

  it('is described in the export', () => {
    expect(describeItem(item({ frontType: 'drawers', drawerCount: 3, ventDrawers: [1, 2] }))).toContain(
      'lattice vegetable drawer(s) 2, 3',
    );
  });

  it('warns when it stands against an oven or dishwasher, or under the cooktop', () => {
    const byDishwasher = project({
      north: [
        { x: 0, ventilated: true },
        { category: 'dishwasher', x: 60 },
      ],
    });
    expect(r20(byDishwasher)).toHaveLength(1);
    expect(r20(byDishwasher)[0].severity).toBe('warning');
    const underHob = project({
      north: [
        { x: 0, ventilated: true },
        { category: 'stove', x: 0 },
      ],
    });
    expect(r20(underHob)).toHaveLength(1);
    const apart = project({
      north: [{ x: 0, ventilated: true }, { x: 60 }, { category: 'dishwasher', x: 120 }],
    });
    expect(r20(apart)).toEqual([]);
  });
});

describe('lattice slats (#21, review finding R26)', () => {
  it('are cut to the opening, in both directions, without an SVG clipPath', () => {
    const r = { x: 10, y: 20, w: 60, h: 30 };
    const slats = latticeSlats(r, 6);
    const inside = (x: number, y: number) =>
      x >= r.x - 1e-9 && x <= r.x + r.w + 1e-9 && y >= r.y - 1e-9 && y <= r.y + r.h + 1e-9;
    expect(slats.length).toBeGreaterThan(10);
    expect(slats.every(([x1, y1, x2, y2]) => inside(x1, y1) && inside(x2, y2))).toBe(true);
    expect(new Set(slats.map(([x1, y1, x2, y2]) => Math.sign((y2 - y1) / (x2 - x1)))).size).toBe(2);
  });

  it('two walls in one PDF each keep their own lattice (no shared ids)', () => {
    const markup = renderToStaticMarkup(
      <svg>
        <ItemShape item={item({ ventilated: true })} ctx={{ wallHeightCm: 260, scale: 2, countertopCm: 3 }} />
      </svg>,
    );
    expect(markup).not.toContain('clipPath');
    expect(markup).toContain('data-lattice');
  });
});
