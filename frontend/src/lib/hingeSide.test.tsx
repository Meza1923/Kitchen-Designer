import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { KitchenItem } from '../types';
import { createItem } from './defaults';
import { describeItem } from './export';
import { frontPanels } from './scene3d';
import { ItemShape } from '../components/ItemShape';

const item = (p: Partial<KitchenItem>): KitchenItem => ({ ...createItem(p.category ?? 'base_cabinet'), ...p });

/** The door's swing mark: the apex (hinge edge) and the open edge x, from the elevation SVG. */
function swing(i: KitchenItem) {
  const markup = renderToStaticMarkup(
    <svg>
      <ItemShape item={i} ctx={{ wallHeightCm: 260, scale: 2, countertopCm: 3 }} />
    </svg>,
  );
  const pts = [...markup.matchAll(/<polyline points="([^"]+)"/g)].map((m) =>
    m[1].split(' ').map((p) => Number(p.split(',')[0])),
  );
  expect(pts).toHaveLength(1);
  const [open, apex] = pts[0];
  return { open, apex };
}

describe('hinge side of one-door cabinets (#22)', () => {
  it('a one-door base or wall cabinet is hinged left unless set to right', () => {
    for (const category of ['base_cabinet', 'upper_cabinet'] as const) {
      const left = swing(item({ category }));
      expect(left.apex).toBeLessThan(left.open);
      const right = swing(item({ category, doorHinge: 'right' }));
      expect(right.apex).toBeGreaterThan(right.open);
    }
  });

  it('two-door cabinets keep one door hinged on each side', () => {
    const panels = frontPanels(item({ doorCount: 2, doorHinge: 'right' }), 0, 60, 0, 77);
    expect(panels.map((p) => p.hinge)).toEqual(['left', 'right']);
  });

  it('the 3D door follows the hinge side', () => {
    expect(frontPanels(item({}), 0, 60, 0, 77).map((p) => p.hinge)).toEqual(['left']);
    expect(frontPanels(item({ doorHinge: 'right' }), 0, 60, 0, 77).map((p) => p.hinge)).toEqual(['right']);
  });

  it('the schedule names the hinge side of a one-door cabinet', () => {
    expect(describeItem(item({ doorHinge: 'right' }))).toContain('1 door, hinge right');
    expect(describeItem(item({}))).toContain('1 door, hinge left');
    expect(describeItem(item({ doorCount: 2 }))).toContain('2 doors');
  });
});
