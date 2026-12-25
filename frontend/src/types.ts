export type ElementCategory =
  | 'base_cabinet'
  | 'upper_cabinet'
  | 'tall_cabinet'
  | 'corner_blocker'
  | 'filler'
  | 'shelf'
  | 'fridge'
  | 'washing_machine'
  | 'under_counter_oven'
  | 'sink'
  | 'stove'
  | 'water_bar'
  | 'coffee_machine'
  | 'window'
  | 'door'
  | 'socket'
  | 'power_socket'
  /** A chair at an island (#14). */
  | 'stool'
  // Phase C of the design rules (#5)
  | 'dishwasher'
  | 'trash_cabinet'
  | 'hood'
  | 'end_panel'
  /** Column or pipe box against a wall (FEATURES.md #6 phase 2): any width, depth, Y and height. */
  | 'column'
  /** Derived, not user-editable: where a partition wall meets its host wall (FEATURES.md #10). */
  | 'partition_joint';

export type TallZoneType = 'door' | 'drawers' | 'oven' | 'microwave' | 'coffee' | 'open';

/** Side-by-side: 2 doors next to each other · French door: 2 on top, 2 below · Top/bottom: fridge above, freezer below. */
export type FridgeType = 'side_by_side' | 'french_door' | 'top_bottom';

export type HandlePosition = 'top' | 'middle' | 'bottom';

/** A flat colour (#24): hex "#rrggbb", matte (missing) or gloss. */
export interface Paint {
  hex: string;
  finish?: 'matte' | 'gloss';
  /** A material look drawn over the colour (#25); missing means a plain colour. */
  texture?: TextureKind;
}

/** Material looks (#25), generated in code: fronts wood; countertop marble / quartz / concrete / wood; floor planks /
 * tiles / concrete; backsplash tiles / marble. */
export type TextureKind = 'wood' | 'marble' | 'quartz' | 'concrete' | 'planks' | 'tiles';
export type HandleFinish = 'chrome' | 'steel' | 'black' | 'brass';

/** The kitchen's colours (#24), shown in 3D; missing ones use the built-in defaults (lib/colours.ts). */
export interface ProjectColours {
  countertop?: Paint;
  floor?: Paint;
  /** All the cabinets (fronts and sides); any cabinet or single front can have its own colour. */
  cabinets?: Paint;
  /** #25: the room's walls. */
  walls?: Paint;
  /** #25: a backsplash on the wall between the countertop and the wall cabinets; missing means none. */
  backsplash?: Paint;
  /** #25: true = the backsplash has its own colour (`backsplash`); missing = the countertop's colour and material. */
  backsplashOwn?: boolean;
  /** #25: backsplash height above the countertop (cm), never past the wall cabinets; missing = up to them. */
  backsplashHeightCm?: number;
  /** #25: handle finish (missing: brushed steel). */
  handles?: HandleFinish;
  /** #25: door style of every cabinet front (missing: flat). */
  doorStyle?: 'flat' | 'shaker';
  /** #25: LED strips under the wall cabinets (missing: on). */
  ledStrips?: boolean;
  /** #25: pendant lights over each island (missing: on). */
  pendants?: boolean;
}

/** Project-wide door handle positions per cabinet kind (#18); missing means base top, wall bottom, tower middle. */
export interface HandleDefaults {
  base?: HandlePosition;
  upper?: HandlePosition;
  tall?: HandlePosition;
}

export interface TallZoneConfig {
  id: string;
  type: TallZoneType;
  /** Height in cm (#17). A tower's zones add up to its box; appliances keep a real size, the others share the rest. */
  heightCm: number;
  /** Before #17: share of the box in %. Converted to `heightCm` on load. */
  heightPct?: number;
  drawerCount?: number; // Used if type === 'drawers'
  doorCount?: 1 | 2; // Door zones; missing means 1
  shelfCount?: number; // Door and open zones (0–5); missing means none
  /** Door zones (#19): one lift-up flap hinged at the top instead of hinged doors. */
  flap?: boolean;
}

export interface KitchenItem {
  id: string;
  category: ElementCategory;
  label?: string;
  x: number; // cm from left wall edge
  y: number; // cm from floor (0 for base/tall/appliances, >0 for upper/window)
  width: number; // cm
  height: number; // cm
  depth: number; // cm, from the wall (or island back line) into the room

  // Cabinet specific properties
  hasToeKick: boolean;
  toeKickHeight: number; // Default 10cm or 12cm

  // For counter-bearing units (base cabinet, under-counter oven, corner blocker): leave out the countertop slab
  noCountertop?: boolean;

  // For 'base_cabinet' and 'upper_cabinet'
  frontType: 'doors' | 'drawers' | 'open'; // 'open' = no doors, shelves visible
  doorCount: 1 | 2;
  drawerCount: number; // 1 to 5
  drawerSplitPcts: number[]; // Array of percentages summing to 100, top to bottom
  shelfCount?: number; // shelves inside the cabinet (0–5); missing means none

  // For 'tall_cabinet' (Tower / Built-in), stacked bottom to top
  tallZones?: TallZoneConfig[];

  // For 'sink'
  sinkBowls?: 1 | 2;
  hasFaucet?: boolean;

  // For 'stove'
  burnerCount?: 4 | 5;
  cooktopType?: 'electric' | 'induction' | 'gas'; // missing means electric (R8: gas needs 75 cm above it)

  // For 'dishwasher' (#11): behind a cabinet front, or its own stainless front. Missing means integrated.
  dishwasherFront?: 'integrated' | 'visible';

  // For 'stool' (#14): bar stool (seat 75 cm) or counter stool (seat 65 cm). Missing means bar.
  stoolType?: 'bar' | 'counter';

  // For 'fridge' (missing means side-by-side)
  fridgeType?: FridgeType;

  // For 'door': hinge side as seen from inside the room, and swing direction.
  // doorHinge also sets the hinge of a tall cabinet's door zones, of a top/bottom (single-door) fridge,
  // and of a one-door base or wall cabinet (#22). Missing means left.
  doorHinge?: 'left' | 'right';
  doorSwing?: 'in' | 'out';

  // For 'socket': outlets on the plate
  socketCount?: 1 | 2 | 3 | 4;

  /** Cabinet doors (#18): where the handle sits; missing means the project's default for this kind of cabinet. */
  handlePosition?: HandlePosition;

  /** Vegetable storage (#21), base cabinets with doors: a ventilated cupboard with wire baskets. */
  ventilated?: boolean;
  /** Vegetable storage (#21), base cabinets with drawers: the ventilated drawers (0 = the top one). */
  ventDrawers?: number[];
  /** Colours (#24): the whole cabinet (fronts and sides), overriding its kind's default. */
  frontColour?: Paint;
  /** Colours (#24): single doors / drawers by their index in `frontPanels`, overriding the cabinet's colour. */
  partColours?: Record<string, Paint>;
}

/** A side of an island (#14), or a face of a partition ('a' / 'b'). */
export type IslandFace = 'a' | 'b' | 'left' | 'right';
export type EndProfile = 'none' | 'panel' | 'waterfall';

export type WallSide = 'north' | 'east' | 'south' | 'west';
export type Rotation = 0 | 90 | 180 | 270;

export interface WallRun {
  id: string;
  name: string; // e.g., "Wall A", "Island"
  kind: 'wall' | 'island' | 'partition';
  side?: WallSide; // walls only: the compass side it faces
  segment?: number; // walls only: index of its room-outline segment (missing: derived from `side`)
  removed?: boolean; // walls only: open side of the room (no wall, no items)
  widthCm: number; // run length; for walls derived from the room
  heightCm: number; // ceiling height, synced from the room
  countertopThicknessCm: number; // Default 3
  // Walls only (#23): floor units and counter appliances stand this far from the wall (cm), the countertop reaches
  // back to the wall, and fridges, wall cabinets and sockets stay on it. Missing means 0.
  wallOffsetCm?: number;
  items: KitchenItem[];

  // Islands (#15): side A holds the countertop — top-left in plan (cm), length (widthCm), depth and rotation.
  // Partition faces: derived from the host (lib/partition.ts): planX/planY = the face's start point, rotationDeg = the
  // direction it runs in (0 = east, 90 = south, 180 = west, 270 = north).
  planX?: number;
  planY?: number;
  depthCm?: number;
  rotationDeg?: Rotation;

  // Partition faces (FEATURES.md #10): a partition wall is two runs, side A and side B, sharing partitionId.
  // Two-sided islands (#9): side B is a second island run with face 'b' and hostId = its side-A island; its
  // position, length and rotation are derived from side A (lib/plan.ts → syncIslandBacks), its depthCm is its own.
  partitionId?: string;
  face?: IslandFace; // partitions: 'a' / 'b'; islands: 'b' (back), 'left' / 'right' (ends), missing = front
  hostId?: string; // partition: the wall it stands on, at 90° (T-joint); island side B: its side-A island
  hostX?: number; // partitions: cm along the host wall to the side-A face

  // Island side A only (#14, #15): the profile at each end of the island. (The overhang is computed.)
  leftProfile?: EndProfile;
  rightProfile?: EndProfile;
}

export interface PlanPoint {
  x: number;
  y: number;
}

export interface Room {
  widthCm: number; // plan X extent (bounding box of the outline)
  depthCm: number; // plan Y extent (bounding box of the outline)
  heightCm: number; // ceiling
  /** Corner points clockwise, 90° corners, bounding box from (0, 0). Missing: the widthCm × depthCm rectangle. */
  outline?: PlanPoint[];
}

export interface ProjectData {
  room: Room;
  walls: WallRun[];
  activeWallId: string;
  /** Warnings the user silenced (#16): their `violationKey`s. Errors can't be silenced. */
  silenced?: string[];
  /** Door handle positions per cabinet kind (#18). */
  handleDefaults?: HandleDefaults;
  /** The kitchen's colours (#24). */
  colours?: ProjectColours;
}

export interface ProjectSummary {
  id: string;
  name: string;
  updated_at: string;
}

export interface ProjectRecord extends ProjectSummary {
  data: ProjectData;
  created_at: string;
}
