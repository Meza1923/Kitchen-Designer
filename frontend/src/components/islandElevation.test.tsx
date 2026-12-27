import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { KitchenItem, WallRun } from '../types';
import { createIsland, createItem, createRoomWalls, DEFAULT_ROOM } from '../lib/defaults';
import { Drawing, drawingSize, elevationHeight } from './Drawing';

const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const walls = createRoomWalls(DEFAULT_ROOM);
const island: WallRun = {
  ...createIsland(DEFAULT_ROOM, walls),
  widthCm: 180,
  items: [item({ x: 0 }), item({ x: 60 })],
};
const top = { top: 90, thickness: 3 };

describe('island elevation', () => {
  it('shows only the island and a little room above it, not the ceiling height', () => {
    expect(elevationHeight(island, top)).toBe(110);
    expect(drawingSize(island, 2, top).height).toBeLessThan(drawingSize(island, 2).height);
    expect(elevationHeight(walls[0])).toBe(DEFAULT_ROOM.heightCm);
  });

  it('has no wall-height dimension; its length and countertop height are measured instead', () => {
    const svg = renderToStaticMarkup(<Drawing wall={island} scale={2} violations={[]} island={top} />);
    expect(svg).not.toMatch(/H \d+ cm/);
    expect(svg).toContain('ISLAND SIDE 180 cm');
    expect(svg).toContain('CT 90');
    const wallSvg = renderToStaticMarkup(<Drawing wall={walls[0]} scale={2} violations={[]} />);
    expect(wallSvg).toMatch(/H \d+ cm/);
  });
});
