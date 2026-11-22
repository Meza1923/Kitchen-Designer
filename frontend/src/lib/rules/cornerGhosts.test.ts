import { describe, expect, it } from 'vitest';
import type { KitchenItem, ProjectData, WallSide } from '../../types';
import { createItem, createRoomWalls, DEFAULT_ROOM } from '../defaults';
import { syncRoom } from '../plan';
import { cornerGhosts } from '.';

const room = { ...DEFAULT_ROOM };
const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const project = (layout: Partial<Record<WallSide, Partial<KitchenItem>[]>>): ProjectData => {
  const walls = createRoomWalls(room).map((w) => ({ ...w, items: (layout[w.side!] ?? []).map(item) }));
  return syncRoom({ room, walls, activeWallId: walls[0].id });
};
const ghosts = (d: ProjectData, side: WallSide) =>
  cornerGhosts(
    d,
    d.walls.find((w) => w.side === side)!,
  ).map((g) => [g.wall, g.item.id, g.x0, g.x1, g.y0, g.y1]);

describe('corner units show on both walls (bug, 2026-11-22)', () => {
  it('a unit in the north-west corner shows on the west wall too, and the other way round', () => {
    // On the north wall at x 0 (its west end); seen from the west wall, its 60 cm depth at the west wall's north end.
    const d = project({ north: [{ id: 'n', x: 0 }], west: [{ id: 'w', x: 240 }] });
    expect(ghosts(d, 'west')).toEqual([['Wall A', 'n', 240, 300, 0, 87]]);
    expect(ghosts(d, 'north')).toEqual([['Wall D', 'w', 0, 60, 0, 87]]);
  });

  it("includes wall cabinets and the countertop; units away from the corner don't show", () => {
    const d = project({
      north: [
        { id: 'u', category: 'upper_cabinet', x: 340 },
        { id: 'b', x: 340 },
        { id: 'far', x: 100 },
      ],
    });
    const east = cornerGhosts(
      d,
      d.walls.find((w) => w.side === 'east')!,
    );
    expect(east.map((g) => [g.item.id, g.x0, g.x1])).toEqual([
      ['u', 0, 35],
      ['b', 0, 60],
    ]);
    expect(east.find((g) => g.item.id === 'b')!.countertop).toEqual({ y0: 87, y1: 90 });
  });
});
