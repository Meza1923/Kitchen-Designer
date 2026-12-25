import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { KitchenItem, ProjectColours, ProjectData } from '../types';
import { createIsland, createItem, createRoomWalls, DEFAULT_ROOM } from './defaults';
import { syncRoom } from './plan';
import { buildKitchen } from './scene3d';
import { worldUVs, TILE_CM } from './materials3d';
import {
  backsplashHeight,
  backsplashPaint,
  doorStyle,
  handleFinish,
  ledStrips,
  pendants,
  samePaint,
  withColours,
} from './colours';

const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });

/** A north wall with two base cabinets and one wall cabinet over the first, plus an island with a cabinet. */
function project(colours?: ProjectColours): ProjectData {
  const walls = createRoomWalls(DEFAULT_ROOM).map((w) =>
    w.side === 'north'
      ? {
          ...w,
          items: [
            item({ id: 'b1', x: 0 }),
            item({ id: 'b2', x: 60 }),
            item({ id: 'u1', category: 'upper_cabinet', x: 0, y: 145 }),
          ],
        }
      : w,
  );
  const island = { ...createIsland(DEFAULT_ROOM, walls), items: [item({ id: 'i1', x: 0 })] };
  return syncRoom({ room: DEFAULT_ROOM, walls: [...walls, island], activeWallId: walls[0].id, colours });
}

const all = (root: THREE.Object3D) => {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => out.push(o));
  return out;
};
const meshes = (root: THREE.Object3D) => all(root).filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
const hex = (m: THREE.Mesh) => '#' + (m.material as THREE.MeshStandardMaterial).color.getHexString();

describe('realistic 3D (#25)', () => {
  it('defaults: steel handles, flat doors, LED strips and pendants on, no backsplash', () => {
    expect(handleFinish(undefined)).toBe('steel');
    expect(doorStyle(undefined)).toBe('flat');
    expect(ledStrips(undefined)).toBe(true);
    expect(pendants(undefined)).toBe(true);
    expect(backsplashPaint(undefined)).toBeNull();
    // Switching a light off is stored (false is kept, only undefined is dropped).
    expect(withColours(project(), { ledStrips: false }).colours).toEqual({ ledStrips: false });
    expect(samePaint({ hex: '#ffffff' }, { hex: '#ffffff', texture: 'wood' })).toBe(false);
  });

  it('the Colours mode draws no outlines and no grid; Structure keeps both', () => {
    const lines = (realistic: boolean) =>
      all(buildKitchen(project(), null, null, { realistic })).filter((o) => o instanceof THREE.LineSegments);
    expect(lines(false).length).toBeGreaterThan(0);
    // The grid is a LineSegments too, so nothing at all is outlined in the realistic look.
    expect(lines(true)).toHaveLength(0);
    // The selected cabinet is still outlined in blue.
    const picked = all(buildKitchen(project(), 'b1', null, { realistic: true })).filter(
      (o) => o instanceof THREE.LineSegments,
    );
    expect(picked.length).toBeGreaterThan(0);
  });

  it('paints the walls and adds a backsplash up to the wall cabinets, or 60 cm where there are none', () => {
    const d = project({ walls: { hex: '#336699' }, backsplash: { hex: '#eeeeee', texture: 'tiles' } });
    const ms = meshes(buildKitchen(d, null));
    expect(ms.filter((m) => m.userData.area === 'walls').map(hex)).toContain('#336699');
    const splash = ms.filter((m) => m.userData.area === 'backsplash');
    expect(splash).toHaveLength(2); // under the wall cabinet, and beside it
    const heights = splash
      .map((m) => {
        m.geometry.computeBoundingBox();
        const box = m.geometry.boundingBox!;
        return Math.round(box.max.y - box.min.y);
      })
      .sort((a, b) => a - b);
    expect(heights).toEqual([55, 60]); // countertop top at 90 → wall cabinet at 145; 60 cm where there's none
    expect(meshes(buildKitchen(project(), null)).some((m) => m.userData.area === 'backsplash')).toBe(false);
  });

  it('adds LED strips under wall cabinets and pendants over the island, each switchable', () => {
    const count = (colours?: ProjectColours) => {
      const o = all(buildKitchen(project(colours), null));
      return {
        led: o.filter((x) => x instanceof THREE.RectAreaLight).length,
        pendant: o.filter((x) => x instanceof THREE.PointLight).length,
      };
    };
    const on = count();
    expect(on.led).toBe(1);
    expect(on.pendant).toBeGreaterThan(0);
    expect(count({ ledStrips: false, pendants: false })).toEqual({ led: 0, pendant: 0 });
  });

  it('shaker doors are a frame and a recessed panel, all tagged with the front, and handles take the finish', () => {
    const fronts = (colours?: ProjectColours) =>
      meshes(buildKitchen(project(colours), null)).filter((m) => m.userData.itemId === 'b1' && m.userData.part === 0);
    // The flat door is one panel (plus its handle); a shaker door is 2 rails, 2 stiles and the panel.
    expect(fronts({ doorStyle: 'shaker' }).length).toBe(fronts().length + 4);
    const brass = meshes(buildKitchen(project({ handles: 'brass' }), null));
    // Metal finishes (toned down to 0.27 without an environment map); painted fronts are 0.
    const metal = (m: THREE.Mesh) => (m.material as THREE.MeshStandardMaterial).metalness;
    const handles = brass.filter((m) => m.userData.itemId === 'b1' && metal(m) > 0.2);
    expect(handles.length).toBeGreaterThan(0);
    expect(new Set(handles.map(hex)).size).toBe(1);
    const steel = meshes(buildKitchen(project(), null)).filter((m) => m.userData.itemId === 'b1' && metal(m) > 0.2);
    expect(hex(handles[0])).not.toBe(hex(steel[0]));
  });

  it('maps textures in real cm: one tile spans its size on every face', () => {
    const g = new THREE.BoxGeometry(TILE_CM.quartz, 10, TILE_CM.quartz);
    worldUVs(g, TILE_CM.quartz);
    const uv = g.getAttribute('uv');
    const us: number[] = [];
    for (let i = 0; i < uv.count; i++) us.push(uv.getX(i));
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(1);
  });

  it('the backsplash stops under a window and hides with its wall (review R30)', () => {
    const walls = createRoomWalls(DEFAULT_ROOM).map((w) =>
      w.side === 'north'
        ? { ...w, items: [item({ id: 'b1', x: 0 }), item({ id: 'w1', category: 'window', x: 0, width: 60, y: 105 })] }
        : w,
    );
    const d = syncRoom({
      room: DEFAULT_ROOM,
      walls,
      activeWallId: walls[0].id,
      colours: { backsplash: { hex: '#eeeeee' } },
    });
    const splash = meshes(buildKitchen(d, null)).filter((m) => m.userData.area === 'backsplash');
    expect(splash).toHaveLength(1);
    splash[0].geometry.computeBoundingBox();
    const box = splash[0].geometry.boundingBox!;
    expect(Math.round(box.max.y - box.min.y)).toBe(15); // countertop top 90 → windowsill 105
    // Its parent is the wall's group, which the dollhouse view hides.
    let p: THREE.Object3D | null = splash[0];
    while (p && !p.userData.wall) p = p.parent;
    expect(p).not.toBeNull();
  });

  it('an LED strip on an east or west wall runs along the wall (review R31)', () => {
    const walls = createRoomWalls(DEFAULT_ROOM).map((w) =>
      w.side === 'east'
        ? { ...w, items: [item({ id: 'u1', category: 'upper_cabinet', x: 0, y: 145, width: 120 })] }
        : w,
    );
    const d = syncRoom({ room: DEFAULT_ROOM, walls, activeWallId: walls[1].id });
    const root = buildKitchen(d, null);
    root.updateMatrixWorld(true);
    const light = all(root).find((o): o is THREE.RectAreaLight => o instanceof THREE.RectAreaLight)!;
    // Local X (the light's width) points along world Z, the east wall's direction.
    const x = new THREE.Vector3(1, 0, 0).transformDirection(light.matrixWorld);
    expect(Math.abs(x.z)).toBeCloseTo(1);
    expect(Math.abs(x.x)).toBeCloseTo(0);
  });

  it('an integrated dishwasher gets a shaker front too (review R32)', () => {
    const walls = createRoomWalls(DEFAULT_ROOM).map((w) =>
      w.side === 'north' ? { ...w, items: [item({ id: 'dw', category: 'dishwasher', x: 0 })] } : w,
    );
    const front = (colours?: ProjectColours) =>
      meshes(buildKitchen(syncRoom({ room: DEFAULT_ROOM, walls, activeWallId: walls[0].id, colours }), null)).filter(
        (m) => m.userData.itemId === 'dw' && m.userData.part === 0,
      ).length;
    expect(front({ doorStyle: 'shaker' })).toBe(front() + 4);
  });

  it('the backsplash takes the countertop colour unless it has its own, and stops at the chosen height (owner)', () => {
    const counter = { hex: '#334455', texture: 'marble' as const };
    const own = { hex: '#aa0000', texture: 'tiles' as const };
    expect(backsplashPaint({ countertop: counter, backsplash: own })).toEqual(counter);
    expect(backsplashPaint({ countertop: counter, backsplash: own, backsplashOwn: true })).toEqual(own);
    expect(backsplashHeight({ backsplash: own })).toBeNull();

    const splash = (colours: ProjectColours) =>
      meshes(buildKitchen(project(colours), null))
        .filter((m) => m.userData.area === 'backsplash')
        .map((m) => {
          m.geometry.computeBoundingBox();
          const box = m.geometry.boundingBox!;
          return { h: Math.round(box.max.y - box.min.y), hex: hex(m) };
        })
        .sort((a, b) => a.h - b.h);
    // Plain colours here (a texture's colour is in its map, which tests don't draw).
    const plain = { countertop: { hex: '#334455' }, backsplash: { hex: '#aa0000' } };
    expect(splash(plain).map((s) => s.hex)).toEqual(['#334455', '#334455']);
    expect(splash({ ...plain, backsplashOwn: true }).map((s) => s.hex)).toEqual(['#aa0000', '#aa0000']);
    // 10 cm everywhere; 100 cm is capped by the wall cabinet (55 cm above the countertop) and reaches 100 elsewhere.
    expect(splash({ ...plain, backsplashHeightCm: 10 }).map((s) => s.h)).toEqual([10, 10]);
    expect(splash({ ...plain, backsplashHeightCm: 100 }).map((s) => s.h)).toEqual([55, 100]);
  });
});
