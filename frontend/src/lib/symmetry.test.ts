import { describe, expect, it } from 'vitest';
import type { KitchenItem, ProjectData, WallSide } from '../types';
import { createItem, createRoomWalls, DEFAULT_ROOM } from './defaults';
import { normalizeWall } from './geometry';
import { applyAllFixes } from './rules';
import { symmetryIssues } from './symmetry';

const room = { ...DEFAULT_ROOM };
const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const project = (layout: Partial<Record<WallSide, Partial<KitchenItem>[]>>): ProjectData => {
  const walls = createRoomWalls(room).map((w) => normalizeWall({ ...w, items: (layout[w.side!] ?? []).map(item) }));
  return { room, walls, activeWallId: walls[0].id };
};
const north = (data: ProjectData) => data.walls.find((w) => w.side === 'north')!;
const byId = (data: ProjectData, id: string) => north(data).items.find((i) => i.id === id)!;
const fix = (data: ProjectData, rule: string) => {
  const v = symmetryIssues(data).find((x) => x.rule === rule);
  expect(v).toBeDefined();
  const out = v!.fix!.apply(data);
  if (typeof out === 'string') throw new Error(out);
  return out;
};

describe('symmetry (#20)', () => {
  it('a row of 59 / 61 / 60 cm base cabinets becomes 3 × 60, keeping the total', () => {
    const data = project({
      north: [
        { id: 'a', x: 0, width: 59 },
        { id: 'b', x: 59, width: 61 },
        { id: 'c', x: 120, width: 60 },
      ],
    });
    const fixed = fix(data, 'sym_widths');
    expect(['a', 'b', 'c'].map((id) => [byId(fixed, id).x, byId(fixed, id).width])).toEqual([
      [0, 60],
      [60, 60],
      [120, 60],
    ]);
    expect(symmetryIssues(fixed)).toEqual([]);
  });

  it('a 60 next to an 80 is a design choice, not listed', () => {
    const data = project({
      north: [
        { x: 0, width: 60 },
        { x: 60, width: 80 },
      ],
    });
    expect(symmetryIssues(data).filter((v) => v.rule === 'sym_widths')).toEqual([]);
  });

  it('wall cabinet tops at 215 / 215 / 217 line up at 215; a tower grows to meet them', () => {
    const data = project({
      north: [
        { id: 'u1', category: 'upper_cabinet', x: 0, y: 145 },
        { id: 'u2', category: 'upper_cabinet', x: 60, y: 145 },
        { id: 'u3', category: 'upper_cabinet', x: 120, y: 147 },
        { id: 't', category: 'tall_cabinet', x: 200, height: 213 },
      ],
    });
    const fixed = fix(data, 'sym_tops');
    expect(['u1', 'u2', 'u3'].map((id) => byId(fixed, id).y)).toEqual([145, 145, 145]);
    expect(byId(fixed, 't').height).toBe(215);
    const zones = byId(fixed, 't').tallZones!;
    expect(zones.reduce((s, z) => s + z.heightCm, 0)).toBeCloseTo(205); // the zones still fill the box
  });

  it('centres a sink on its cabinet and a hood over the cooktop', () => {
    const data = project({
      north: [
        { id: 'b1', x: 0, width: 80 },
        { id: 'sink', category: 'sink', x: 13, width: 60 },
        { id: 'b2', x: 80, width: 60 },
        { id: 'hob', category: 'stove', x: 80, width: 60 },
        { id: 'hood', category: 'hood', x: 83, width: 60 },
      ],
    });
    const issues = symmetryIssues(data).filter((v) => v.rule === 'sym_centre');
    expect(issues).toHaveLength(2);
    const { data: fixed, applied, failed } = applyAllFixes(data, symmetryIssues);
    expect([applied, failed]).toEqual([2, []]);
    expect([byId(fixed, 'sink').x, byId(fixed, 'hood').x]).toEqual([10, 80]);
  });

  it('refuses a repair that would make elements overlap, and says why', () => {
    // The wall cabinet is 3 cm left of the base below; centring it would push it into its neighbour.
    const data = project({
      north: [
        { id: 'b', x: 3, width: 60 },
        { id: 'u1', category: 'upper_cabinet', x: 0, y: 145, width: 60 },
        { id: 'u2', category: 'upper_cabinet', x: 60, y: 145, width: 60 },
      ],
    });
    const v = symmetryIssues(data).find((x) => x.rule === 'sym_centre')!;
    expect(v.fix!.apply(data)).toMatch(/overlap/);
  });
});

describe('symmetry: one finding per cause', () => {
  it('a wall cabinet hung 2 cm too high is listed once (its top), not also for its bottom', () => {
    const data = project({
      north: [
        { category: 'upper_cabinet', x: 0, y: 145 },
        { category: 'upper_cabinet', x: 60, y: 147 },
        { category: 'upper_cabinet', x: 120, y: 145 },
      ],
    });
    expect(symmetryIssues(data).map((v) => v.rule)).toEqual(['sym_tops']);
  });
});

describe('symmetry: review findings R24, R25', () => {
  it('R24: a wall cabinet is compared with the base it mostly sits over, not the first one it touches', () => {
    const data = project({
      north: [
        { id: 'b1', x: 0, width: 60 },
        { id: 'b2', x: 60, width: 60 },
        { id: 'u2', category: 'upper_cabinet', x: 58, y: 145, width: 60 },
      ],
    });
    const v = symmetryIssues(data).find((x) => x.rule === 'sym_centre');
    expect(v?.items.map((r) => r.itemId)).toEqual(['u2', 'b2']);
    const fixed = v!.fix!.apply(data) as ProjectData;
    expect(byId(fixed, 'u2').x).toBe(60);
  });

  it('R25: a tower is never shrunk below what its appliances need; the repair says why', () => {
    const data = project({
      north: [
        {
          id: 't',
          category: 'tall_cabinet',
          x: 0,
          height: 215,
          tallZones: [
            { id: 'o', type: 'oven', heightCm: 60 },
            { id: 'm', type: 'microwave', heightCm: 45 },
            { id: 'c', type: 'coffee', heightCm: 45 },
            { id: 'o2', type: 'oven', heightCm: 45 },
            { id: 'x', type: 'door', heightCm: 10 },
          ],
        },
        { category: 'upper_cabinet', x: 60, y: 141 },
        { category: 'upper_cabinet', x: 120, y: 141 },
      ],
    });
    const v = symmetryIssues(data).find((x) => x.rule === 'sym_tops')!;
    expect(v.fix!.label).toMatch(/211/);
    expect(v.fix!.apply(data)).toMatch(/appliances need/);
  });

  it('R25: a repair that would push a wall cabinet below the floor is refused', () => {
    // A tall wall cabinet from the floor (top 152) next to two whose tops are at 150: lining up would need y = -2.
    const data = project({
      north: [
        { category: 'upper_cabinet', x: 0, y: 0, height: 152 },
        { category: 'upper_cabinet', x: 60, y: 80, height: 70 },
        { category: 'upper_cabinet', x: 120, y: 80, height: 70 },
      ],
    });
    const v = symmetryIssues(data).find((x) => x.rule === 'sym_tops')!;
    expect(v.fix!.apply(data)).toMatch(/floor or the ceiling/);
  });
});
