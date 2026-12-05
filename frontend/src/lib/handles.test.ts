import { describe, expect, it } from 'vitest';
import type { ProjectData } from '../types';
import { createItem, createProjectData } from './defaults';
import { handleAt, setHandleDefault } from './handles';
import { hingeEdges, openReach } from './rules/core';
import { retypeZone, towerPreset } from './tower';

describe('door handle position (#18)', () => {
  it('old projects look as before: base top, wall bottom, tower middle', () => {
    expect(['base_cabinet', 'upper_cabinet', 'tall_cabinet'].map((c) => handleAt(createItem(c as never)))).toEqual([
      'top',
      'bottom',
      'middle',
    ]);
  });

  it("a cabinet's own choice wins over the project default", () => {
    const base = createItem('base_cabinet');
    expect(handleAt(base, { base: 'middle' })).toBe('middle');
    expect(handleAt({ ...base, handlePosition: 'bottom' }, { base: 'middle' })).toBe('bottom');
  });

  it('"use for all" sets the default and clears the own choices of that kind only', () => {
    const data = createProjectData();
    const own = { ...createItem('base_cabinet'), handlePosition: 'bottom' as const };
    const wallCab = { ...createItem('upper_cabinet'), handlePosition: 'top' as const };
    const withItems: ProjectData = {
      ...data,
      walls: data.walls.map((w, k) => (k === 0 ? { ...w, items: [own, wallCab] } : w)),
    };
    const next = setHandleDefault(withItems, 'base', 'middle');
    expect(next.handleDefaults).toEqual({ base: 'middle' });
    const [b, u] = next.walls[0].items;
    expect(['handlePosition' in b, u.handlePosition]).toEqual([false, 'top']);
    expect(handleAt(b, next.handleDefaults)).toBe('middle');
  });
});

describe('flap door in the tower (#19)', () => {
  it('the oven + microwave tower has a flap on top', () => {
    const zones = towerPreset(createItem('tall_cabinet'), 'oven_microwave');
    if (typeof zones === 'string') throw new Error(zones);
    expect(zones.map((z) => [z.type, !!z.flap])).toEqual([
      ['drawers', false],
      ['oven', false],
      ['microwave', false],
      ['door', true],
    ]);
  });

  it('a tower whose only door zone is a flap has no hinge edge', () => {
    const t = createItem('tall_cabinet');
    const flapOnly = { ...t, tallZones: t.tallZones!.map((z) => (z.type === 'door' ? { ...z, flap: true } : z)) };
    expect(hingeEdges(t)).toEqual(['start']);
    expect(hingeEdges(flapOnly)).toEqual([]);
    expect(openReach(flapOnly)).toBeLessThan(openReach(t));
  });

  it('changing a flap zone to another type and back keeps it a flap only as a door', () => {
    const flap = { id: 'z', type: 'door' as const, heightCm: 30, flap: true };
    expect(retypeZone(flap, 'door').flap).toBe(true);
    expect(retypeZone(flap, 'open').flap).toBeUndefined();
  });
});
