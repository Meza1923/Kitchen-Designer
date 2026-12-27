/**
 * Colours (#24, decision 28): which colour every paintable part of the kitchen gets in 3D.
 *
 * A cabinet front takes, in order: its own door / drawer colour (`partColours[k]`), the cabinet's colour
 * (`frontColour`), the colour of all the cabinets (`colours.cabinets`), then the built-in white. The countertop and the
 * floor have one colour each. (Owner, 2026-12-16: one colour for all cabinets, no separate base / wall / tower ones.)
 */
import type {
  HandleDefaults,
  HandleFinish,
  KitchenItem,
  Paint,
  ProjectColours,
  ProjectData,
  TextureKind,
} from '../types';
import { boxHeight } from './geometry';
import { frontPanels } from './fronts';

/** Surfaces painted once for the whole project that can be clicked in 3D. */
export type Area = 'countertop' | 'floor' | 'walls' | 'backsplash';
/** The kitchen colours set once for the whole project. */
export type ColourKey = Area | 'cabinets';

/** Out-of-the-box colours (the look of the 3D view before #24). The backsplash default is used once one is added. */
export const DEFAULT_PAINTS: Record<ColourKey, Paint> = {
  countertop: { hex: '#d6d3d1' },
  floor: { hex: '#e7e5e4' },
  cabinets: { hex: '#ffffff' },
  walls: { hex: '#f5f5f4' },
  backsplash: { hex: '#f3efe6', texture: 'tiles' },
};

/** Material looks each surface offers (#25); the first entry of the panel is always "Plain". */
export const TEXTURES_FOR: Record<ColourKey, TextureKind[]> = {
  countertop: ['marble', 'quartz', 'concrete', 'wood'],
  floor: ['planks', 'tiles', 'concrete'],
  cabinets: ['wood'],
  walls: [],
  backsplash: ['tiles', 'marble'],
};
export const TEXTURE_LABELS: Record<TextureKind, string> = {
  wood: 'Wood',
  marble: 'Marble',
  quartz: 'Quartz',
  concrete: 'Concrete',
  planks: 'Wood planks',
  tiles: 'Tiles',
};

/** Handle finishes (#25); brushed steel unless chosen. */
export const HANDLE_FINISHES: { id: HandleFinish; label: string; hex: string }[] = [
  { id: 'steel', label: 'Brushed steel', hex: '#b8bcc2' },
  { id: 'chrome', label: 'Chrome', hex: '#e5e7eb' },
  { id: 'black', label: 'Matte black', hex: '#1f2328' },
  { id: 'brass', label: 'Brass', hex: '#c6a15b' },
];
export const handleFinish = (c: ProjectColours | undefined): HandleFinish => c?.handles ?? 'steel';
export const doorStyle = (c: ProjectColours | undefined) => c?.doorStyle ?? 'flat';
export const ledStrips = (c: ProjectColours | undefined) => c?.ledStrips ?? true;
export const pendants = (c: ProjectColours | undefined) => c?.pendants ?? true;
/** Whether the kitchen has a backsplash (#25). */
export const hasBacksplash = (c: ProjectColours | undefined) => !!c?.backsplash;
/**
 * The backsplash's colour, or null when the kitchen has none: the countertop's colour and material unless it has a
 * colour of its own (owner, 2026-12-16).
 */
export const backsplashPaint = (c: ProjectColours | undefined): Paint | null =>
  !c?.backsplash ? null : c.backsplashOwn ? c.backsplash : paintOf(c, 'countertop');
/** Backsplash height above the countertop (cm), or null for "up to the wall cabinets". */
export const backsplashHeight = (c: ProjectColours | undefined): number | null => c?.backsplashHeightCm ?? null;
/** Ready-made backsplash heights (cm): a low upstand, a half height and a typical full one. */
export const BACKSPLASH_HEIGHTS = [10, 30, 60];

/** Typical kitchen colours offered as swatches (the colour picker covers everything else). Names are translated. */
export const PALETTE: { name: string; hex: string }[] = [
  { name: 'White', hex: '#ffffff' },
  { name: 'Off-white', hex: '#f3efe6' },
  { name: 'Cashmere', hex: '#d9cfc1' },
  { name: 'Light grey', hex: '#d1d5db' },
  { name: 'Stone grey', hex: '#a8a29e' },
  { name: 'Concrete', hex: '#8f9193' },
  { name: 'Anthracite', hex: '#3f4549' },
  { name: 'Black', hex: '#1c1c1e' },
  { name: 'Navy', hex: '#1f3550' },
  { name: 'Petrol blue', hex: '#2f5d6b' },
  { name: 'Sage green', hex: '#9fae8f' },
  { name: 'Forest green', hex: '#34493b' },
  { name: 'Light oak', hex: '#d2b48c' },
  { name: 'Oak', hex: '#b08a5a' },
  { name: 'Walnut', hex: '#6b4a33' },
  { name: 'Terracotta', hex: '#b4673f' },
];

/**
 * Whether an element is painted with the cabinets: cabinets, their fronts and the panels between them. Not appliances,
 * walls, a visible dishwasher (its own stainless door) or a corner blocker (hidden dead space, drawn hatched; R29).
 */
export function isPaintable(i: KitchenItem): boolean {
  switch (i.category) {
    case 'base_cabinet':
    case 'upper_cabinet':
    case 'tall_cabinet':
    case 'trash_cabinet':
    case 'under_counter_oven':
    case 'shelf':
    case 'filler':
    case 'end_panel':
      return true;
    case 'dishwasher':
      return i.dishwasherFront !== 'visible';
    default:
      return false;
  }
}

export const paintOf = (colours: ProjectColours | undefined, key: ColourKey): Paint =>
  colours?.[key] ?? DEFAULT_PAINTS[key];
export const areaPaint = (colours: ProjectColours | undefined, area: Area): Paint => paintOf(colours, area);

/** The colour of a whole cabinet (its sides, and fronts without a colour of their own). */
export function cabinetPaint(colours: ProjectColours | undefined, i: KitchenItem): Paint {
  return i.frontColour ?? paintOf(colours, 'cabinets');
}

/** The colour of front `k` of a cabinet. */
export function partPaint(colours: ProjectColours | undefined, i: KitchenItem, k: number): Paint {
  return i.partColours?.[String(k)] ?? cabinetPaint(colours, i);
}

export const hexToNumber = (hex: string) => parseInt(hex.slice(1), 16);
export const samePaint = (a: Paint, b: Paint) =>
  a.hex.toLowerCase() === b.hex.toLowerCase() &&
  (a.finish ?? 'matte') === (b.finish ?? 'matte') &&
  (a.texture ?? null) === (b.texture ?? null);

/** One paintable front of a cabinet, as listed in the colour panel. */
export interface FrontPart {
  index: number;
  /** 'Door' | 'Drawer' | 'Flap' | 'Front' (translated where shown). */
  kind: 'Door' | 'Drawer' | 'Flap' | 'Front';
  /** 1-based number among the cabinet's fronts of the same kind, top to bottom / left to right. */
  n: number;
}

/**
 * The fronts of a cabinet that can be painted one by one (appliance fronts in a tower aren't). Indexes match the panel
 * order of `frontPanels`, which the 3D model uses for picking. A dishwasher or pull-out trash has one front (0).
 */
export function frontParts(i: KitchenItem, handles?: HandleDefaults): FrontPart[] {
  if (i.category === 'trash_cabinet' || (i.category === 'dishwasher' && i.dishwasherFront !== 'visible'))
    return [{ index: 0, kind: 'Front', n: 1 }];
  const tk = i.hasToeKick ? i.toeKickHeight : 0;
  const panels = frontPanels(i, i.x, i.x + i.width, i.y + tk, i.y + tk + boxHeight(i), handles);
  const counts: Record<string, number> = {};
  return panels.flatMap((p, index) => {
    if (p.appliance) return [];
    const kind = p.handle === 'drawer' ? 'Drawer' : p.handle === 'flap' ? 'Flap' : 'Door';
    counts[kind] = (counts[kind] ?? 0) + 1;
    return [{ index, kind, n: counts[kind] }];
  });
}

/** Project with the kitchen colours patched (a missing value goes back to the default). */
export function withColours(d: ProjectData, patch: Partial<ProjectColours>): ProjectData {
  const colours: ProjectColours = { ...d.colours, ...patch };
  for (const k of Object.keys(colours) as (keyof ProjectColours)[]) if (colours[k] === undefined) delete colours[k];
  return { ...d, colours: Object.keys(colours).length ? colours : undefined };
}

/** An item patch giving front `k` its own colour, or (paint undefined) handing it back to the cabinet's colour. */
export function partPatch(i: KitchenItem, k: number, paint: Paint | undefined): Partial<KitchenItem> {
  const parts = { ...i.partColours };
  if (paint) parts[String(k)] = paint;
  else delete parts[String(k)];
  return { partColours: Object.keys(parts).length ? parts : undefined };
}
