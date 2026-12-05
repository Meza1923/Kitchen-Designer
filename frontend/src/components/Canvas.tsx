import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { HandleDefaults, KitchenItem, TallZoneConfig, WallRun } from '../types';
import type { Violation } from '../lib/rules';
import { canMoveVertically, clampY, round1, snapX } from '../lib/geometry';
import { Drawing, drawingSize, elevationHeight, PAD } from './Drawing';
import { GridBackground, useShiftHeld, useViewport, ZoomControls } from './viewport';
import { runName, t } from '../lib/i18n';
import type { CornerGhost } from '../lib/rules';
import { moveDivider, zoneAt } from '../lib/tower';

export const SCALE = 2; // px per cm at 100% zoom

interface ItemDrag {
  id: string;
  start: DOMPoint;
  startX: number;
  startY: number;
  moved: boolean;
}

/** The line above zone `k` of a tower being dragged (#17). */
interface ZoneDrag {
  id: string;
  k: number;
  start: DOMPoint;
  zones: TallZoneConfig[];
}

interface Props {
  wall: WallRun;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMoveItem: (id: string, pos: { x: number; y: number }) => void;
  violations: Violation[];
  /** Island ends (#14): the end profile drawn behind the elements. */
  backdrop?: { kind: 'panel' | 'waterfall'; top: number };
  /** An island side (#15): its countertop, and no wall. */
  island?: { top: number; thickness: number };
  /** Units of the neighbouring walls in this wall's corners. */
  ghosts?: CornerGhost[];
  /** Tall cabinet (#17): the picked zone, picking one, and resizing the zones by dragging the lines between them. */
  zoneId?: string | null;
  onZone?: (itemId: string, zoneId: string | null) => void;
  onUpdateItem?: (id: string, patch: Partial<KitchenItem>) => void;
  /** The project's door handle positions (#18). */
  handleDefaults?: HandleDefaults;
}

/** Interactive front elevation of one wall run. */
export function Canvas({
  wall,
  selectedId,
  onSelect,
  onMoveItem,
  violations,
  backdrop,
  island,
  ghosts,
  zoneId,
  onZone,
  onUpdateItem,
  handleDefaults,
}: Props) {
  const vp = useViewport(
    drawingSize(wall, SCALE, island),
    `${wall.id}:${wall.widthCm}:${elevationHeight(wall, island)}`,
  );
  const shiftHeld = useShiftHeld();
  const drag = useRef<ItemDrag | null>(null);
  const zoneDrag = useRef<ZoneDrag | null>(null);
  const wallRef = useRef(wall);
  wallRef.current = wall;

  const onItemPointerDown = (e: ReactPointerEvent, item: KitchenItem) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect(item.id);
    if (item.category === 'tall_cabinet' && onZone) {
      // The zone under the pointer (cm from the floor) is picked too.
      const p = vp.toSvg(e.clientX, e.clientY);
      const k = zoneAt(item, elevationHeight(wallRef.current, island) - (p.y - PAD.top) / SCALE);
      onZone(item.id, k >= 0 ? (item.tallZones?.[k]?.id ?? null) : null);
    }
    vp.svgRef.current!.setPointerCapture(e.pointerId);
    drag.current = { id: item.id, start: vp.toSvg(e.clientX, e.clientY), startX: item.x, startY: item.y, moved: false };
  };

  const onZoneDividerPointerDown = (e: ReactPointerEvent, item: KitchenItem, k: number) => {
    if (e.button !== 0 || !item.tallZones) return;
    e.stopPropagation();
    vp.svgRef.current!.setPointerCapture(e.pointerId);
    zoneDrag.current = { id: item.id, k, start: vp.toSvg(e.clientX, e.clientY), zones: item.tallZones };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    if (vp.movePan(e)) return;
    const z = zoneDrag.current;
    if (z) {
      // Up is positive; whole cm unless Shift (freeform, 0.5 cm).
      const raw = -(vp.toSvg(e.clientX, e.clientY).y - z.start.y) / SCALE;
      const delta = e.shiftKey ? Math.round(raw * 2) / 2 : Math.round(raw);
      const next = moveDivider(z.zones, z.k, delta);
      if (next) onUpdateItem?.(z.id, { tallZones: next });
      return;
    }
    const d = drag.current;
    if (!d) return;
    const p = vp.toSvg(e.clientX, e.clientY);
    const dxPx = p.x - d.start.x;
    const dyPx = p.y - d.start.y;
    if (!d.moved && Math.hypot(dxPx, dyPx) < 3) return;
    d.moved = true;
    const w = wallRef.current;
    const item = w.items.find((i) => i.id === d.id);
    if (!item) return;
    const x = snapX(w, item, d.startX + dxPx / SCALE, !e.shiftKey);
    const y = canMoveVertically(item.category) ? round1(clampY(w, item, Math.round(d.startY - dyPx / SCALE))) : item.y;
    if (x !== item.x || y !== item.y) onMoveItem(item.id, { x, y });
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    drag.current = null;
    zoneDrag.current = null;
    if (vp.endPan(e)) onSelect(null);
    else if (vp.svgRef.current?.hasPointerCapture(e.pointerId)) vp.svgRef.current.releasePointerCapture(e.pointerId);
  };

  return (
    <div ref={vp.wrapRef} className="relative h-full w-full overflow-hidden bg-[#f8fafc]" dir="ltr">
      <svg
        ref={vp.svgRef}
        className="h-full w-full touch-none select-none"
        viewBox={vp.viewBox}
        onPointerDown={vp.startPan}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <GridBackground id="elevGrid" cell={10 * SCALE} originX={PAD.left} originY={PAD.top} />
        <Drawing
          wall={wall}
          scale={SCALE}
          selectedId={selectedId}
          interactive
          onItemPointerDown={onItemPointerDown}
          violations={violations}
          backdrop={backdrop}
          island={island}
          ghosts={ghosts}
          zoneId={zoneId}
          onZoneDividerPointerDown={onUpdateItem ? onZoneDividerPointerDown : undefined}
          handleDefaults={handleDefaults}
        />
      </svg>
      <ZoomControls zoom={vp.zoom} onZoom={(f) => vp.zoomAt(f)} onFit={vp.fit} />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-white/90 px-2 py-1 font-mono text-[11px] text-slate-500 shadow-sm">
        <span className="font-semibold text-slate-700">
          {t('ELEVATION')} · {runName(wall.name)}
        </span>
        {' · '}
        {shiftHeld ? (
          <span className="font-semibold text-amber-600">{t('SNAP OFF · freeform 1 cm')}</span>
        ) : (
          t('snap 3 cm · Shift = freeform')
        )}
      </div>
    </div>
  );
}
