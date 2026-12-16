import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { KitchenItem, ProjectData } from '../types';
import { createItem, createRoomWalls, DEFAULT_ROOM } from './defaults';
import { syncRoom } from './plan';
import { buildKitchen } from './scene3d';
import {
  areaPaint,
  cabinetPaint,
  DEFAULT_PAINTS,
  isPaintable,
  frontParts,
  partPaint,
  partPatch,
  withColours,
} from './colours';

const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const project = (items: Partial<KitchenItem>[], extra: Partial<ProjectData> = {}): ProjectData => {
  const walls = createRoomWalls(DEFAULT_ROOM).map((w) => (w.side === 'north' ? { ...w, items: items.map(item) } : w));
  return syncRoom({ room: DEFAULT_ROOM, walls, activeWallId: walls[0].id, ...extra });
};
const RED = { hex: '#aa0000' };
const BLUE = { hex: '#0000aa', finish: 'gloss' as const };
const GREEN = { hex: '#00aa00' };

describe('colours (#24)', () => {
  it('a front takes its own colour, then the cabinet, then all the cabinets, then white', () => {
    const colours = { cabinets: RED };
    const base = item({ frontType: 'drawers', drawerCount: 3, drawerSplitPcts: [20, 40, 40] });
    expect(cabinetPaint(undefined, base)).toEqual(DEFAULT_PAINTS.cabinets);
    // One colour for every cabinet, base, wall or tower (owner, 2026-12-16).
    for (const category of ['base_cabinet', 'upper_cabinet', 'tall_cabinet'] as const)
      expect(cabinetPaint(colours, item({ category }))).toEqual(RED);
    const own = { ...base, frontColour: BLUE, partColours: { '2': GREEN } };
    expect(partPaint(colours, own, 0)).toEqual(BLUE);
    expect(partPaint(colours, own, 2)).toEqual(GREEN);
  });

  it('knows which elements are painted with the cabinets', () => {
    expect(isPaintable(item({ category: 'tall_cabinet' }))).toBe(true);
    expect(isPaintable(item({ category: 'dishwasher' }))).toBe(true);
    expect(isPaintable(item({ category: 'filler' }))).toBe(true);
    expect(isPaintable(item({ category: 'fridge' }))).toBe(false);
    // Drawn without the colours in 3D, so not paintable (review R29).
    expect(isPaintable(item({ category: 'dishwasher', dishwasherFront: 'visible' }))).toBe(false);
    expect(isPaintable(item({ category: 'corner_blocker' }))).toBe(false);
  });

  it('lists the paintable fronts, skipping appliance fronts in a tower', () => {
    const drawers = item({ frontType: 'drawers', drawerCount: 3, drawerSplitPcts: [20, 40, 40] });
    expect(frontParts(drawers).map((p) => [p.index, p.kind, p.n])).toEqual([
      [0, 'Drawer', 1],
      [1, 'Drawer', 2],
      [2, 'Drawer', 3],
    ]);
    // Default tower: drawers, oven, door → the oven isn't paintable.
    // Default tower, bottom to top: 3 drawers (0–2), the oven (3, not paintable), a door (4).
    expect(frontParts(item({ category: 'tall_cabinet' })).map((p) => [p.index, p.kind])).toEqual([
      [0, 'Drawer'],
      [1, 'Drawer'],
      [2, 'Drawer'],
      [4, 'Door'],
    ]);
    expect(frontParts(item({ category: 'dishwasher' }))).toEqual([{ index: 0, kind: 'Front', n: 1 }]);
  });

  it('patches the project and the item, dropping colours set back to the default', () => {
    const d = withColours(project([]), { countertop: RED, floor: GREEN });
    expect(areaPaint(d.colours, 'countertop')).toEqual(RED);
    expect(withColours(withColours(d, { countertop: undefined }), { floor: undefined }).colours).toBeUndefined();
    const i = item({ partColours: { '0': RED } });
    expect(partPatch(i, 1, GREEN)).toEqual({ partColours: { '0': RED, '1': GREEN } });
    expect(partPatch(i, 0, undefined)).toEqual({ partColours: undefined });
  });

  it('the 3D model paints fronts, countertop and floor, and tags them for picking', () => {
    const d = project([{ id: 'b', x: 0, doorCount: 2, partColours: { '1': BLUE } }], {
      colours: { cabinets: RED, countertop: GREEN, floor: { hex: '#123456' } },
    });
    const meshes: THREE.Mesh[] = [];
    buildKitchen(d, null).traverse((o) => o instanceof THREE.Mesh && meshes.push(o));
    const hex = (m: THREE.Mesh) => '#' + (m.material as THREE.MeshStandardMaterial).color.getHexString();
    const front = (k: number) => meshes.find((m) => m.userData.itemId === 'b' && m.userData.part === k)!;
    expect(hex(front(0))).toBe('#aa0000');
    expect(hex(front(1))).toBe('#0000aa');
    expect((front(1).material as THREE.MeshStandardMaterial).roughness).toBeLessThan(0.5); // gloss
    expect(hex(meshes.find((m) => m.userData.area === 'countertop')!)).toBe('#00aa00');
    expect(hex(meshes.find((m) => m.userData.area === 'floor')!)).toBe('#123456');
  });
});
