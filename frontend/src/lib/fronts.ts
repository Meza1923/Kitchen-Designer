/** The front panels of a cabinet (doors, drawers, tower zones), shared by the 3D model and the colour panel (#24). */
import type { HandleDefaults, HandlePosition, KitchenItem } from '../types';
import { handleAt } from './handles';
import { isVegStorage, ventDrawers } from './geometry';
import { zoneHeights } from './tower';

const GAP = 0.3; // reveal between fronts (cm)

export interface Panel {
  a0: number;
  a1: number;
  y0: number;
  y1: number;
  color?: number;
  /** Optional dark window inset as fractions of the panel. */
  window?: { fa0: number; fa1: number; fy0: number; fy1: number };
  /** Built-in appliance front instead of a cabinet panel (#12). */
  appliance?: 'oven' | 'microwave' | 'coffee';
  /** Door handles (#18) by position; drawers and flaps (#19) get a horizontal bar near their top / bottom edge. */
  handle?: HandlePosition | 'drawer' | 'flap';
  hinge?: 'left' | 'right';
  /** Vegetable storage (#21): a framed front with a ventilated lattice panel. */
  vent?: boolean;
}

/** Front panels (doors / drawers / zones) of a cabinet box spanning a0..a1 × y0..y1. */
export function frontPanels(
  item: KitchenItem,
  a0: number,
  a1: number,
  y0: number,
  y1: number,
  handles?: HandleDefaults,
): Panel[] {
  const g = GAP;
  const doors = (count: number, handle: Panel['handle'], ya = y0, yb = y1, hinge: Panel['hinge'] = 'left'): Panel[] =>
    count === 2
      ? [
          { a0: a0 + g, a1: (a0 + a1) / 2 - g / 2, y0: ya + g, y1: yb - g, handle, hinge: 'left' },
          { a0: (a0 + a1) / 2 + g / 2, a1: a1 - g, y0: ya + g, y1: yb - g, handle, hinge: 'right' },
        ]
      : [{ a0: a0 + g, a1: a1 - g, y0: ya + g, y1: yb - g, handle, hinge }];
  const drawers = (pcts: number[], ya = y0, yb = y1): Panel[] => {
    const total = pcts.reduce((s, p) => s + p, 0) || 1;
    let top = yb;
    return pcts.map((p) => {
      const h = ((yb - ya) * p) / total;
      const panel: Panel = { a0: a0 + g, a1: a1 - g, y0: top - h + g / 2, y1: top - g / 2, handle: 'drawer' };
      top -= h;
      return panel;
    });
  };

  switch (item.category) {
    case 'base_cabinet':
    case 'upper_cabinet':
      if (item.frontType === 'open') return [];
      if (item.frontType === 'drawers') {
        const pcts =
          item.drawerSplitPcts.length === item.drawerCount ? item.drawerSplitPcts : Array(item.drawerCount).fill(1);
        const vents = ventDrawers(item);
        return drawers(pcts).map((p, k) => (vents.includes(k) ? { ...p, vent: true } : p));
      }
      return doors(item.doorCount, handleAt(item, handles), y0, y1, item.doorHinge ?? 'left').map((p) =>
        isVegStorage(item) ? { ...p, vent: true } : p,
      );
    case 'tall_cabinet': {
      const zones = item.tallZones ?? [];
      const heights = zoneHeights(item);
      const total = heights.reduce((s, h) => s + h, 0) || 1;
      let bottom = y0;
      return zones.flatMap((z, k) => {
        const h = ((y1 - y0) * heights[k]) / total;
        const ya = bottom;
        const yb = bottom + h;
        bottom = yb;
        switch (z.type) {
          case 'drawers':
            return drawers(Array(Math.max(1, z.drawerCount ?? 3)).fill(1), ya, yb);
          case 'door':
            if (z.flap) return [{ a0: a0 + g, a1: a1 - g, y0: ya + g, y1: yb - g, handle: 'flap' }];
            return doors(z.doorCount ?? 1, handleAt(item, handles), ya, yb, item.doorHinge ?? 'left');
          case 'oven':
          case 'microwave':
          case 'coffee':
            return [{ a0: a0 + g, a1: a1 - g, y0: ya + g, y1: yb - g, appliance: z.type }];
          case 'open':
            return [];
        }
      });
    }
    case 'under_counter_oven':
      return [{ a0: a0 + g, a1: a1 - g, y0: y0 + g, y1: y1 - g, appliance: 'oven' }];
    default:
      return [];
  }
}
