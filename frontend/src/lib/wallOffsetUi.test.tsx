import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { KitchenItem, ProjectData } from '../types';
import { createItem, createRoomWalls, DEFAULT_ROOM } from './defaults';
import { syncRoom } from './plan';
import { PlanDrawing } from '../components/PlanDrawing';
import { Inspector } from '../components/Inspector';

const room = { ...DEFAULT_ROOM };
const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });
const project = (offset?: number): ProjectData => {
  const walls = createRoomWalls(room).map((w) =>
    w.side === 'north'
      ? {
          ...w,
          wallOffsetCm: offset,
          items: [item({ id: 'f', category: 'fridge', x: 0 }), item({ x: 90 }), item({ x: 150 })],
        }
      : w,
  );
  return syncRoom({ room, walls, activeWallId: walls[0].id });
};
const noop = () => {};
const inspectFridge = (d: ProjectData, withUpdate: boolean) => {
  const wall = d.walls[0];
  return renderToStaticMarkup(
    <Inspector
      wall={wall}
      walls={d.walls}
      room={d.room}
      item={wall.items[0]}
      onChange={noop}
      onMoveToWall={noop}
      onDuplicate={noop}
      onDelete={noop}
      problems={[]}
      onFix={noop}
      onUpdateWall={withUpdate ? noop : undefined}
    />,
  );
};

describe('distance from the wall: plan label and Line up (#23 improvements)', () => {
  it('labels the gap behind the cabinets in the plan, only when there is one', () => {
    const plan = (d: ProjectData) => renderToStaticMarkup(<PlanDrawing data={d} scale={2} violations={[]} plain />);
    expect(plan(project(10))).toContain('data-wall-offset="10"');
    expect(plan(project(10))).toContain('10 cm gap behind the cabinets');
    expect(plan(project())).not.toContain('data-wall-offset');
  });

  it('offers a one-click Line up for a fridge that sticks out', () => {
    // A 65 cm fridge beside 60 cm cabinets against the wall: 5 cm lines it up.
    expect(inspectFridge(project(), true)).toContain('data-line-up="5"');
    // Without a wall updater the hint text stays.
    expect(inspectFridge(project(), false)).not.toContain('data-line-up');
    // Already pulled out far enough: nothing to line up.
    expect(inspectFridge(project(10), true)).not.toContain('data-line-up');
  });
});
