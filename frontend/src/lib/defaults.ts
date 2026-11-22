import type {
  ElementCategory,
  FridgeType,
  KitchenItem,
  ProjectData,
  Room,
  TallZoneConfig,
  TallZoneType,
  WallRun,
  WallSide,
} from '../types';
import { nearestInside, rectInOutline, roomOutline, segments } from './outline';

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const CATEGORY_LABELS: Record<ElementCategory, string> = {
  base_cabinet: 'Base Cabinet',
  upper_cabinet: 'Upper Wall Cabinet',
  tall_cabinet: 'Tall Tower Cabinet',
  corner_blocker: 'Corner Blocker',
  filler: 'Filler',
  shelf: 'Open Wall Shelf',
  fridge: 'Fridge',
  washing_machine: 'Washing Machine',
  under_counter_oven: 'Under-Counter Oven',
  sink: 'Sink',
  stove: 'Stove (Cooktop)',
  water_bar: 'Water Bar',
  coffee_machine: 'Coffee Machine',
  window: 'Window',
  door: 'Door',
  socket: 'Socket',
  power_socket: 'Power Socket 16A',
  stool: 'Stool',
  dishwasher: 'Dishwasher',
  trash_cabinet: 'Pull-out Trash',
  hood: 'Range Hood',
  end_panel: 'End Panel',
  column: 'Column / pipe box',
  partition_joint: 'Partition wall',
};

export const FRIDGE_TYPE_LABELS: Record<FridgeType, string> = {
  side_by_side: 'Side-by-side',
  french_door: 'French door',
  top_bottom: 'Top / bottom',
};

/** Default width per fridge type (cm). */
export const FRIDGE_WIDTHS: Record<FridgeType, number> = { side_by_side: 90, french_door: 90, top_bottom: 60 };

export const TALL_ZONE_LABELS: Record<TallZoneType, string> = {
  drawers: 'Drawers',
  oven: 'Built-in Oven',
  microwave: 'Microwave',
  coffee: 'Coffee Machine',
  door: 'Cabinet Door',
  open: 'Open Shelf',
};

export const WIDTH_PRESETS = [30, 40, 45, 60, 80, 90, 100, 120];
export const FILLER_WIDTH_PRESETS = [2, 3, 5, 7, 10];

/** Shelves an open cabinet starts with when none are set. */
export const defaultOpenShelves = (c: ElementCategory) => (c === 'upper_cabinet' ? 2 : 1);
export const DEPTH_PRESETS = [35, 45, 60, 65];

export const SIDE_LABELS: Record<WallSide, string> = { north: 'North', east: 'East', south: 'South', west: 'West' };
export const WALL_SIDES: WallSide[] = ['north', 'east', 'south', 'west'];

export const DEFAULT_ROOM: Room = { widthCm: 400, depthCm: 300, heightCm: 260 };

export const DEFAULT_BASE_HEIGHT = 87;

interface Spec {
  width: number;
  height: number;
  depth: number;
  y: number;
  toeKick: number;
}

const SPECS: Record<ElementCategory, Spec> = {
  base_cabinet: { width: 60, height: 87, depth: 60, y: 0, toeKick: 10 },
  upper_cabinet: { width: 60, height: 70, depth: 35, y: 145, toeKick: 0 },
  tall_cabinet: { width: 60, height: 215, depth: 60, y: 0, toeKick: 10 },
  corner_blocker: { width: 65, height: 87, depth: 60, y: 0, toeKick: 10 },
  filler: { width: 5, height: 87, depth: 60, y: 0, toeKick: 10 },
  // Open wall shelf: height is the board thickness, y its underside.
  shelf: { width: 80, height: 4, depth: 25, y: 150, toeKick: 0 },
  fridge: { width: 90, height: 185, depth: 65, y: 0, toeKick: 0 },
  washing_machine: { width: 60, height: 85, depth: 60, y: 0, toeKick: 0 },
  under_counter_oven: { width: 60, height: 87, depth: 60, y: 0, toeKick: 10 },
  sink: { width: 60, height: 20, depth: 45, y: DEFAULT_BASE_HEIGHT, toeKick: 0 },
  stove: { width: 60, height: 5, depth: 52, y: DEFAULT_BASE_HEIGHT, toeKick: 0 },
  water_bar: { width: 30, height: 45, depth: 40, y: DEFAULT_BASE_HEIGHT, toeKick: 0 },
  coffee_machine: { width: 35, height: 40, depth: 40, y: DEFAULT_BASE_HEIGHT, toeKick: 0 },
  window: { width: 120, height: 100, depth: 0, y: 105, toeKick: 0 },
  door: { width: 90, height: 210, depth: 0, y: 0, toeKick: 0 },
  // Wall sockets: y is the plate's bottom edge; the default centre height is 110 cm.
  socket: { width: 8, height: 8, depth: 0, y: 106, toeKick: 0 },
  power_socket: { width: 9, height: 9, depth: 0, y: 105.5, toeKick: 0 },
  stool: { width: 40, height: 75, depth: 40, y: 0, toeKick: 0 },
  dishwasher: { width: 60, height: 87, depth: 60, y: 0, toeKick: 10 },
  trash_cabinet: { width: 45, height: 87, depth: 60, y: 0, toeKick: 10 },
  hood: { width: 60, height: 50, depth: 50, y: 155, toeKick: 0 },
  end_panel: { width: 2, height: 87, depth: 62, y: 0, toeKick: 0 },
  column: { width: 30, height: 260, depth: 30, y: 0, toeKick: 0 },
  partition_joint: { width: 10, height: 260, depth: 0, y: 0, toeKick: 0 },
};

export const SOCKET_HEIGHT_PRESETS = [30, 60, 110, 120];

/** Plate width for a socket with `n` outlets (8 cm single plate, +7 cm per extra outlet). */
export const socketWidth = (n: number) => 8 + 7 * (n - 1);

export function socketName(item: Pick<KitchenItem, 'category' | 'socketCount'>): string {
  if (item.category === 'power_socket') return 'Power socket 16A';
  return `${['Single', 'Double', 'Triple', 'Quadruple'][(item.socketCount ?? 1) - 1]} socket`;
}

export const defaultDepth = (c: ElementCategory) => SPECS[c].depth;

export const equalSplit = (count: number): number[] => {
  const base = Math.floor((100 / count) * 100) / 100;
  const pcts = Array.from({ length: count }, () => base);
  pcts[count - 1] = Math.round((100 - base * (count - 1)) * 100) / 100;
  return pcts;
};

/** A tall-cabinet zone `heightCm` high (#17: see lib/tower.ts). */
export const makeZone = (
  type: TallZoneType,
  heightCm: number,
  extra: Partial<TallZoneConfig> = {},
): TallZoneConfig => ({
  id: uid(),
  type,
  heightCm,
  ...(type === 'drawers' ? { drawerCount: 3 } : {}),
  ...extra,
});

export function createItem(category: ElementCategory): KitchenItem {
  const s = SPECS[category];
  const item: KitchenItem = {
    id: uid(),
    category,
    x: 0,
    y: s.y,
    width: s.width,
    height: s.height,
    depth: s.depth,
    hasToeKick: s.toeKick > 0,
    toeKickHeight: s.toeKick > 0 ? s.toeKick : 10,
    frontType: 'doors',
    doorCount: 1,
    drawerCount: 3,
    drawerSplitPcts: equalSplit(3),
  };
  if (category === 'tall_cabinet') {
    // Oven + drawers (#17): the oven's bottom at 85 cm, a cupboard above it (box 205 cm on a 10 cm plinth).
    item.tallZones = [makeZone('drawers', 75), makeZone('oven', 60), makeZone('door', 70)];
  }
  if (category === 'sink') {
    item.sinkBowls = 1;
    item.hasFaucet = true;
  }
  if (category === 'stove') item.burnerCount = 4;
  if (category === 'fridge') item.fridgeType = 'side_by_side';
  if (category === 'socket') item.socketCount = 1;
  if (category === 'door') {
    item.doorHinge = 'left';
    item.doorSwing = 'in';
  }
  return item;
}

/** Wall letters in outline order: A, B, … Z, then AA, AB, … */
export const wallLetter = (i: number): string =>
  i < 26 ? String.fromCharCode(65 + i) : wallLetter(Math.floor(i / 26) - 1) + wallLetter(i % 26);

/** One wall per segment of the room outline, lettered clockwise from the first corner (a rectangle: A–D = N/E/S/W). */
export function createRoomWalls(room: Room): WallRun[] {
  return segments(roomOutline(room)).map((seg) => ({
    id: uid(),
    name: `Wall ${wallLetter(seg.index)}`,
    kind: 'wall',
    side: seg.side,
    segment: seg.index,
    widthCm: Math.round(seg.length * 10) / 10,
    heightCm: room.heightCm,
    countertopThicknessCm: 3,
    items: [],
  }));
}

/** A new island centred in the room. */
export function createIsland(room: Room, existing: WallRun[]): WallRun {
  // Count islands, not their sides (review finding R22).
  const n = existing.filter((w) => w.kind === 'island' && (!w.face || w.face === 'a')).length;
  const widthCm = Math.min(240, Math.max(60, room.widthCm - 120));
  const depthCm = 90;
  return {
    id: uid(),
    name: n ? `Island ${n + 1}` : 'Island',
    kind: 'island',
    widthCm,
    heightCm: room.heightCm,
    countertopThicknessCm: 3,
    items: [],
    ...islandSpot(room, widthCm, depthCm),
    depthCm,
    rotationDeg: 0,
  };
}

/** Centred in the room; in an L or U room, the nearest spot to the centre that is actually inside it. */
function islandSpot(room: Room, w: number, h: number): { planX: number; planY: number } {
  const centre = { x: Math.round((room.widthCm - w) / 2), y: Math.round((room.depthCm - h) / 2) };
  const outline = roomOutline(room);
  const spot = rectInOutline(outline, { ...centre, w, h }) ? centre : (nearestInside(outline, w, h, centre) ?? centre);
  return { planX: spot.x, planY: spot.y };
}

export function createProjectData(): ProjectData {
  const room = { ...DEFAULT_ROOM };
  const walls = createRoomWalls(room);
  return { room, walls, activeWallId: walls[0].id };
}
