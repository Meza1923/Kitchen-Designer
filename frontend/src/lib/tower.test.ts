import { describe, expect, it } from 'vitest';
import type { KitchenItem, TallZoneConfig } from '../types';
import { createItem, makeZone } from './defaults';
import { boxHeight } from './geometry';
import { migrateProjectData } from './migrate';
import { createProjectData } from './defaults';
import {
  canMoveDivider,
  fitTower,
  fitZones,
  moveDivider,
  retypeZone,
  setZoneHeight,
  towerPreset,
  zoneAt,
  zoneHeights,
} from './tower';

const tower = (p: Partial<KitchenItem> = {}): KitchenItem => ({ ...createItem('tall_cabinet'), ...p });
const cm = (zones: TallZoneConfig[] | string) => {
  if (typeof zones === 'string') throw new Error(zones);
  return zones.map((z) => [z.type, z.heightCm]);
};
const total = (zones: TallZoneConfig[]) => Math.round(zones.reduce((s, z) => s + z.heightCm, 0) * 10) / 10;

describe('tall tower zones in cm (#17)', () => {
  it('a new tower: drawers, a 60 cm oven at 85 cm from the floor, a cupboard; adding up to the box', () => {
    const t = tower();
    expect(boxHeight(t)).toBe(205);
    expect(cm(t.tallZones!)).toEqual([
      ['drawers', 75],
      ['oven', 60],
      ['door', 70],
    ]);
    expect(zoneAt(t, 86)).toBe(1); // the oven starts at 10 (plinth) + 75
    expect(zoneAt(t, 5)).toBe(-1); // the plinth
  });

  it('a taller or shorter tower keeps the oven at 60 cm; the doors and drawers share the change', () => {
    const taller = fitTower(tower({ height: 235 }));
    expect(taller.tallZones![1].heightCm).toBe(60);
    expect(total(taller.tallZones!)).toBe(225);
    const shorter = fitTower(tower({ hasToeKick: false }));
    expect(shorter.tallZones![1].heightCm).toBe(60);
    expect(total(shorter.tallZones!)).toBe(215);
  });

  it('refuses when the appliances do not fit', () => {
    const zones = [makeZone('oven', 60), makeZone('microwave', 45), makeZone('door', 20)];
    expect(fitZones(zones, 100)).toMatch(/appliances need 115 cm/);
  });

  it('only appliances: the rest becomes a door at the top', () => {
    expect(cm(fitZones([makeZone('oven', 60)], 100))).toEqual([
      ['oven', 60],
      ['door', 40],
    ]);
  });

  it('a zone set to a height: the other doors and drawers give or take the difference', () => {
    const t = tower();
    const [drawers] = t.tallZones!;
    expect(cm(setZoneHeight(t.tallZones!, drawers.id, 85, 205))).toEqual([
      ['drawers', 85],
      ['oven', 60],
      ['door', 60],
    ]);
  });

  it('turning a zone into an appliance gives it the appliance size', () => {
    const t = tower();
    const next = fitZones(
      t.tallZones!.map((z, k) => (k === 2 ? retypeZone(z, 'microwave') : z)),
      205,
    );
    // Only the drawers are flexible now: they take the rest.
    expect(cm(next)).toEqual([
      ['drawers', 107],
      ['oven', 60],
      ['microwave', 38],
    ]);
  });

  it('dragging the line above the drawers moves the oven up; the cupboard shrinks', () => {
    const t = tower();
    // Line 0 (drawers | oven) and line 1 (oven | door) both have a flexible zone on each side.
    expect([canMoveDivider(t.tallZones!, 0), canMoveDivider(t.tallZones!, 1)]).toEqual([true, true]);
    expect(cm(moveDivider(t.tallZones!, 0, 10)!)).toEqual([
      ['drawers', 85],
      ['oven', 60],
      ['door', 60],
    ]);
    // Never below 10 cm.
    expect(cm(moveDivider(t.tallZones!, 1, 100)!)).toEqual([
      ['drawers', 135],
      ['oven', 60],
      ['door', 10],
    ]);
    // Two appliances on top of each other: no flexible zone above the line, so it doesn't move.
    const stacked = [makeZone('drawers', 100), makeZone('oven', 60), makeZone('microwave', 45)];
    expect(canMoveDivider(stacked, 1)).toBe(false);
    expect(moveDivider(stacked, 1, 5)).toBeNull();
  });

  it('ready-made towers fit the box, with the oven at 85 cm', () => {
    const t = tower();
    expect(cm(towerPreset(t, 'oven_microwave'))).toEqual([
      ['drawers', 75],
      ['oven', 60],
      ['microwave', 38],
      ['door', 32],
    ]);
    const pantry = towerPreset(tower({ width: 90 }), 'pantry');
    if (typeof pantry === 'string') throw new Error(pantry);
    expect(total(pantry)).toBe(205);
    expect(pantry.map((z) => z.doorCount)).toEqual([2, 2]);
  });

  it('old projects: zones in % become cm', () => {
    const data = createProjectData();
    const old = {
      ...data,
      walls: data.walls.map((w, k) =>
        k === 0
          ? {
              ...w,
              items: [
                {
                  ...tower(),
                  tallZones: [
                    { id: 'a', type: 'drawers', heightPct: 40, drawerCount: 3 },
                    { id: 'b', type: 'oven', heightPct: 28 },
                    { id: 'c', type: 'door', heightPct: 32 },
                  ],
                },
              ],
            }
          : w,
      ),
    } as unknown as Parameters<typeof migrateProjectData>[0];
    const zones = migrateProjectData(old).walls[0].items[0].tallZones!;
    expect(zones.map((z) => [z.id, z.heightCm, 'heightPct' in z])).toEqual([
      ['a', 82, false],
      ['b', 57.4, false],
      ['c', 65.6, false],
    ]);
    expect(zoneHeights({ ...tower(), tallZones: zones })).toEqual([82, 57.4, 65.6].map((h) => expect.closeTo(h, 5)));
  });
});
