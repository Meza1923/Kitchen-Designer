import { describe, expect, it } from 'vitest';
import type { KitchenItem, ProjectData, WallSide } from '../../types';
import { createItem, createRoomWalls, DEFAULT_ROOM } from '../defaults';
import { syncRoom } from '../plan';
import { checkProject, projectProblems, violationKey } from '.';

const room = { ...DEFAULT_ROOM };
const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const project = (layout: Partial<Record<WallSide, Partial<KitchenItem>[]>>, silenced?: string[]): ProjectData => {
  const walls = createRoomWalls(room).map((w) => ({ ...w, items: (layout[w.side!] ?? []).map(item) }));
  return syncRoom({ room, walls, activeWallId: walls[0].id, ...(silenced && { silenced }) });
};
const rules = (d: ProjectData) => checkProject(d).map((v) => [v.rule, v.severity, v.badge]);
const fridge = { category: 'fridge' as const, id: 'f', width: 90 };

describe('fridge gaps (#16)', () => {
  it('5 cm or more beside a fridge is fine: no narrow-gap warning', () => {
    const d = project({ north: [{ x: 100 }, { ...fridge, x: 165 }, { x: 260 }] });
    expect(rules(d).filter(([r]) => r === 'narrow_gap' || r === 'fridge_gap')).toEqual([]);
  });

  it('under 5 cm on a side, against a cabinet or a wall, is a warning', () => {
    const flush = project({ north: [{ x: 100 }, { ...fridge, x: 160 }, { x: 253 }] });
    expect(
      checkProject(flush)
        .filter((v) => v.rule === 'fridge_gap')
        .map((v) => v.message),
    ).toEqual([
      'Fridge on Wall A (X 160) has 0 cm beside it on the left: a fridge needs at least 5 cm on each side for air and for its doors.',
      'Fridge on Wall A (X 160) has 3 cm beside it on the right: a fridge needs at least 5 cm on each side for air and for its doors.',
    ]);
    // In the corner against the west wall: 0 cm on the left.
    const corner = project({ north: [{ ...fridge, x: 0 }] });
    expect(
      checkProject(corner)
        .filter((v) => v.rule === 'fridge_gap')
        .map((v) => v.severity),
    ).toEqual(['warning']);
  });
});

describe('dishwasher by a corner (#16)', () => {
  it('is a warning, not an error', () => {
    const d = project({ west: [{ x: 240 }, { x: 180 }], north: [{ category: 'dishwasher', x: 60 }] });
    const dw = checkProject(d).filter((v) => v.rule === 'R1' || v.rule === 'R3');
    expect(dw.length).toBeGreaterThan(0);
    expect(dw.every((v) => v.severity === 'warning')).toBe(true);
  });
});

describe('silencing warnings (#16)', () => {
  it('moves a silenced warning out of the shown problems; errors can never be silenced', () => {
    const d = project({
      north: [{ x: 100 }, { ...fridge, x: 160 }, { x: 253 }, { id: 'a', x: 300 }, { id: 'b', x: 320 }],
    });
    const warning = checkProject(d).find((v) => v.rule === 'fridge_gap')!;
    const error = checkProject(d).find((v) => v.severity === 'error')!; // the overlapping units
    const quiet = { ...d, silenced: [violationKey(warning), violationKey(error)] };
    const { shown, silenced } = projectProblems(quiet);
    expect(silenced.map(violationKey)).toEqual([violationKey(warning)]);
    expect(shown.map(violationKey)).toContain(violationKey(error));
    expect(shown.map(violationKey)).not.toContain(violationKey(warning));
  });

  it("keys don't depend on the language or the message", () => {
    const d = project({ north: [{ ...fridge, x: 0 }] });
    expect(violationKey(checkProject(d).find((v) => v.rule === 'fridge_gap')!)).toBe(`fridge_gap|f|${d.walls[0].id}@0`);
  });
});
