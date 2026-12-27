/**
 * Where a cabinet door's handle sits (FEATURES.md #18): the cabinet's own choice, else the project's default for its
 * kind, else the built-in one (base top, wall bottom, tower middle: how doors were always drawn).
 */
import type { HandleDefaults, HandlePosition, KitchenItem, ProjectData } from '../types';

export type HandleKind = keyof HandleDefaults;

export const BUILT_IN_HANDLES: Record<HandleKind, HandlePosition> = { base: 'top', upper: 'bottom', tall: 'middle' };

export const HANDLE_LABELS: Record<HandlePosition, string> = { top: 'Top', middle: 'Middle', bottom: 'Bottom' };

export const HANDLE_KIND_LABELS: Record<HandleKind, string> = {
  base: 'base cabinets',
  upper: 'wall cabinets',
  tall: 'tall cabinets',
};

/** Which kind of cabinet `item` is for its door handles, or null when it has no cabinet doors. */
export function handleKind(item: KitchenItem): HandleKind | null {
  switch (item.category) {
    case 'base_cabinet':
      return 'base';
    case 'upper_cabinet':
      return 'upper';
    case 'tall_cabinet':
      return 'tall';
    default:
      return null;
  }
}

/** The handle position the project gives `kind` when a cabinet doesn't choose its own. */
export const defaultHandle = (kind: HandleKind, defaults?: HandleDefaults): HandlePosition =>
  defaults?.[kind] ?? BUILT_IN_HANDLES[kind];

/** Where `item`'s door handles are drawn. */
export function handleAt(item: KitchenItem, defaults?: HandleDefaults): HandlePosition {
  const kind = handleKind(item);
  return item.handlePosition ?? (kind ? defaultHandle(kind, defaults) : 'middle');
}

/** `pos` becomes the project's default for every cabinet of `kind`; their own choices are cleared so all follow it. */
export function setHandleDefault(data: ProjectData, kind: HandleKind, pos: HandlePosition): ProjectData {
  return {
    ...data,
    handleDefaults: { ...data.handleDefaults, [kind]: pos },
    walls: data.walls.map((w) => ({
      ...w,
      items: w.items.map((i) => {
        if (handleKind(i) !== kind || i.handlePosition === undefined) return i;
        const { handlePosition: _own, ...rest } = i;
        return rest;
      }),
    })),
  };
}
