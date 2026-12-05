/**
 * Tall tower cabinets (FEATURES.md #17): zones stacked bottom to top, each with a height in cm, always adding up to
 * the tower's box (its height above the plinth). Appliances keep a real, fixed size; doors, drawers and open shelves
 * ("flexible" zones) share what is left.
 */
import type { KitchenItem, TallZoneConfig, TallZoneType } from '../types';
import { makeZone } from './defaults';
import { boxHeight } from './geometry';
import { t } from './i18n';

/** The sizes (cm, opening height) an appliance zone can have; the first is its default. */
export const APPLIANCE_ZONE_CM: Partial<Record<TallZoneType, number[]>> = {
  oven: [60, 45],
  microwave: [38, 45],
  coffee: [45],
};

/** No door, drawer or shelf zone gets lower than this. */
export const MIN_ZONE_CM = 10;

export const isFixedZone = (z: TallZoneConfig) => z.type in APPLIANCE_ZONE_CM;

const round1 = (v: number) => Math.round(v * 10) / 10;

/** A zone of a new type: an appliance gets its default size, drawers a drawer count. */
export function retypeZone(z: TallZoneConfig, type: TallZoneType): TallZoneConfig {
  const sizes = APPLIANCE_ZONE_CM[type];
  return {
    id: z.id,
    type,
    heightCm: sizes ? sizes[0] : z.heightCm,
    ...(type === 'drawers' ? { drawerCount: z.drawerCount ?? 3 } : {}),
    ...(type === 'door' ? (z.flap ? { flap: true } : { doorCount: z.doorCount ?? 1 }) : {}),
    ...((type === 'door' || type === 'open') && z.shelfCount !== undefined ? { shelfCount: z.shelfCount } : {}),
  };
}

/**
 * Zones resized to fill a box of `box` cm: appliances keep their size, flexible zones share the rest in proportion
 * to their current heights. Zones with `pinned` ids keep their height too, when there is room. Returns a sentence
 * when the appliances don't fit.
 */
export function fitZones(zones: TallZoneConfig[], box: number, pinned: string[] = []): TallZoneConfig[] | string {
  if (!zones.length) return [makeZone('door', round1(box))];
  const fixed = zones.filter(isFixedZone).reduce((s, z) => s + z.heightCm, 0);
  const flex = zones.filter((z) => !isFixedZone(z));
  if (fixed + MIN_ZONE_CM * flex.length > box + 0.05)
    return t('The appliances need {cm} cm, but the tower has {box} cm above its plinth.', {
      cm: round1(fixed + MIN_ZONE_CM * flex.length),
      box: round1(box),
    });
  if (!flex.length) {
    // Only appliances: whatever is left over becomes a door at the top.
    const rest = round1(box - fixed);
    return rest < 0.5 ? zones : [...zones, makeZone('door', Math.max(rest, MIN_ZONE_CM))];
  }
  // Pinned flexible zones keep their height while the others still get at least the minimum.
  const pin = flex.filter((z) => pinned.includes(z.id));
  const free = flex.filter((z) => !pinned.includes(z.id));
  const pinnedSum = pin.reduce((s, z) => s + z.heightCm, 0);
  const share = free.length ? box - fixed - pinnedSum : 0;
  const keep = free.length ? share >= MIN_ZONE_CM * free.length - 0.05 : Math.abs(box - fixed - pinnedSum) < 0.05;
  const sized = new Map<string, number>();
  if (keep) {
    pin.forEach((z) => sized.set(z.id, z.heightCm));
    spread(free, share).forEach((h, id) => sized.set(id, h));
  } else spread(flex, box - fixed).forEach((h, id) => sized.set(id, h));
  const next = zones.map((z) => (sized.has(z.id) ? { ...z, heightCm: sized.get(z.id)! } : z));
  // Rounding leftovers go to the last flexible zone, so the total is exact.
  const diff = round1(box - next.reduce((s, z) => s + z.heightCm, 0));
  if (diff !== 0) {
    const last = [...next].reverse().find((z) => !isFixedZone(z) && !(keep && pinned.includes(z.id) && free.length));
    if (last) last.heightCm = round1(last.heightCm + diff);
  }
  return next;
}

/** `total` cm shared among `zones` in proportion to their heights, none under the minimum (by id). */
function spread(zones: TallZoneConfig[], total: number): Map<string, number> {
  const out = new Map<string, number>();
  let rest = [...zones];
  let left = total;
  // Zones that would end up under the minimum get the minimum; the others share what remains.
  for (let guard = 0; guard < zones.length; guard++) {
    const weight = rest.reduce((s, z) => s + Math.max(z.heightCm, 0.1), 0);
    const small = rest.filter((z) => (Math.max(z.heightCm, 0.1) / weight) * left < MIN_ZONE_CM);
    if (!small.length) break;
    small.forEach((z) => out.set(z.id, MIN_ZONE_CM));
    left -= MIN_ZONE_CM * small.length;
    rest = rest.filter((z) => !small.includes(z));
  }
  const weight = rest.reduce((s, z) => s + Math.max(z.heightCm, 0.1), 0);
  rest.forEach((z) => out.set(z.id, round1((Math.max(z.heightCm, 0.1) / weight) * left)));
  return out;
}

/** A tower's zones fitted to its box (unchanged when they already fit, or when the appliances can't fit). */
export function fitTower(item: KitchenItem): KitchenItem {
  if (item.category !== 'tall_cabinet' || !item.tallZones) return item;
  const box = boxHeight(item);
  const sum = item.tallZones.reduce((s, z) => s + z.heightCm, 0);
  if (Math.abs(sum - box) < 0.05) return item;
  const next = fitZones(item.tallZones, box);
  return typeof next === 'string' ? item : { ...item, tallZones: next };
}

/** Zone heights (cm, bottom to top) as drawn: the stored heights, scaled to the box if they don't add up. */
export function zoneHeights(item: KitchenItem): number[] {
  const zones = item.tallZones ?? [];
  const box = boxHeight(item);
  const raw = zones.map((z) => (z.heightCm > 0 ? z.heightCm : ((z.heightPct ?? 0) / 100) * box));
  const sum = raw.reduce((s, h) => s + h, 0);
  return sum > 0 ? raw.map((h) => (h / sum) * box) : raw;
}

/** Index of the zone at `yCm` from the floor, or -1 (the plinth, or outside the tower). */
export function zoneAt(item: KitchenItem, yCm: number): number {
  let bottom = item.y + (item.hasToeKick ? item.toeKickHeight : 0);
  const hs = zoneHeights(item);
  for (let k = 0; k < hs.length; k++) {
    if (yCm >= bottom && yCm < bottom + hs[k]) return k;
    bottom += hs[k];
  }
  return -1;
}

/**
 * The line between zone `k` and zone `k + 1` moved up by `delta` cm: the nearest flexible zone below grows, the
 * nearest one above shrinks (appliances in between keep their size and move along). Null when it can't move.
 */
export function moveDivider(zones: TallZoneConfig[], k: number, delta: number): TallZoneConfig[] | null {
  const below = [...zones.slice(0, k + 1)].reverse().find((z) => !isFixedZone(z));
  const above = zones.slice(k + 1).find((z) => !isFixedZone(z));
  if (!below || !above) return null;
  const d = Math.min(Math.max(delta, MIN_ZONE_CM - below.heightCm), above.heightCm - MIN_ZONE_CM);
  if (Math.abs(d) < 0.05) return zones;
  return zones.map((z) =>
    z.id === below.id
      ? { ...z, heightCm: round1(z.heightCm + d) }
      : z.id === above.id
        ? { ...z, heightCm: round1(z.heightCm - d) }
        : z,
  );
}

/** Whether the line above zone `k` can be dragged (there is a flexible zone on both sides of it). */
export const canMoveDivider = (zones: TallZoneConfig[], k: number) =>
  zones.slice(0, k + 1).some((z) => !isFixedZone(z)) && zones.slice(k + 1).some((z) => !isFixedZone(z));

/** Zone `id` set to `heightCm`: the other flexible zones give or take the difference. */
export function setZoneHeight(
  zones: TallZoneConfig[],
  id: string,
  heightCm: number,
  box: number,
): TallZoneConfig[] | string {
  return fitZones(
    zones.map((z) => (z.id === id ? { ...z, heightCm } : z)),
    box,
    [id],
  );
}

export type TowerPreset = 'oven_drawers' | 'oven_microwave' | 'oven_coffee' | 'pantry';

export const TOWER_PRESET_LABELS: Record<TowerPreset, string> = {
  oven_drawers: 'Oven + drawers',
  oven_microwave: 'Oven + microwave',
  oven_coffee: 'Oven + coffee machine',
  pantry: 'Pantry',
};

/** Drawers under the oven: puts the oven's bottom at about 85 cm on a 10 cm plinth. */
const UNDER_OVEN_CM = 75;

/** The zones of a ready-made tower, fitted to `item`'s box (bottom to top). */
export function towerPreset(item: KitchenItem, preset: TowerPreset): TallZoneConfig[] | string {
  const wide = item.width >= 80;
  const zones: Record<TowerPreset, TallZoneConfig[]> = {
    oven_drawers: [makeZone('drawers', UNDER_OVEN_CM), makeZone('oven', 60), makeZone('door', 40)],
    oven_microwave: [
      makeZone('drawers', UNDER_OVEN_CM, { drawerCount: 2 }),
      makeZone('oven', 60),
      makeZone('microwave', 38),
      makeZone('door', 30, { flap: true }), // a lift-up flap over the appliances (#19)
    ],
    oven_coffee: [
      makeZone('drawers', UNDER_OVEN_CM, { drawerCount: 2 }),
      makeZone('oven', 60),
      makeZone('coffee', 45),
      makeZone('door', 30, { flap: true }),
    ],
    pantry: [
      makeZone('door', 125, { doorCount: wide ? 2 : 1, shelfCount: 4 }),
      makeZone('door', 80, { doorCount: wide ? 2 : 1, shelfCount: 1 }),
    ],
  };
  // The drawers under the oven keep their height; the top cupboard takes up the difference.
  const under = zones[preset][0];
  return fitZones(zones[preset], boxHeight(item), preset === 'pantry' ? [] : [under.id]);
}
