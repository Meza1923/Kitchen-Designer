import type { PointerEvent as ReactPointerEvent } from 'react';
import type { HandleDefaults, KitchenItem, WallRun } from '../types';
import { computeCountertops, computeGaps, fmt, isJoint, itemsInLayer, layerOf, type Gap } from '../lib/geometry';
import { severityByItem, type CornerGhost, type Violation } from '../lib/rules';
import { FONT, INK, ItemShape, itemBounds, THIN, type ShapeContext } from './ItemShape';
import { runName, t } from '../lib/i18n';
import { CATEGORY_LABELS } from '../lib/defaults';
import { canMoveDivider, zoneHeights } from '../lib/tower';
import { lanes } from '../lib/lanes';

export const PAD = { left: 80, right: 80, top: 90, bottom: 120 };
export const WARN = '#dc2626';
export const AMBER = '#d97706';
export const SELECT = '#2563eb';
const MUTED = '#64748b';

/** Room left above an island's countertop (or its tallest element) in its elevation. */
const ISLAND_HEADROOM_CM = 20;

/**
 * Height (cm) the elevation shows: the wall up to the ceiling, or for an island side (no wall, no ceiling) just the
 * island with some room above it.
 */
export function elevationHeight(wall: WallRun, island?: { top: number }): number {
  if (!island) return wall.heightCm;
  const tallest = Math.max(island.top, ...wall.items.map((i) => i.y + i.height));
  return Math.min(wall.heightCm, Math.ceil(tallest + ISLAND_HEADROOM_CM));
}

export function drawingSize(wall: WallRun, scale: number, island?: { top: number }) {
  return {
    width: wall.widthCm * scale + PAD.left + PAD.right,
    height: elevationHeight(wall, island) * scale + PAD.top + PAD.bottom,
  };
}

const textWidth = (s: string, size: number) => s.length * size * 0.62;

export function Label({
  x,
  y,
  text,
  size = 9,
  fill = MUTED,
  weight = 400,
  anchor = 'middle',
  rotate,
}: {
  x: number;
  y: number;
  text: string;
  size?: number;
  fill?: string;
  weight?: number;
  anchor?: 'start' | 'middle' | 'end';
  rotate?: number;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontFamily={FONT}
      fill={fill}
      fontWeight={weight}
      textAnchor={anchor}
      dominantBaseline="middle"
      transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined}
      style={{ pointerEvents: 'none', userSelect: 'none' }}
    >
      {t(text)}
    </text>
  );
}

/** Horizontal architectural dimension line with slash ticks and optional extension lines. */
export function DimH({
  x0,
  x1,
  y,
  label,
  color = MUTED,
  extFrom,
}: {
  x0: number;
  x1: number;
  y: number;
  label: string;
  color?: string;
  extFrom?: number;
}) {
  const narrow = textWidth(label, 9) + 4 > x1 - x0;
  return (
    <g stroke={color} strokeWidth={0.9}>
      {extFrom !== undefined && (
        <>
          <line x1={x0} y1={extFrom} x2={x0} y2={y + (y > extFrom ? 4 : -4)} strokeDasharray="2 2" />
          <line x1={x1} y1={extFrom} x2={x1} y2={y + (y > extFrom ? 4 : -4)} strokeDasharray="2 2" />
        </>
      )}
      <line x1={x0} y1={y} x2={x1} y2={y} />
      <line x1={x0 - 3} y1={y + 3} x2={x0 + 3} y2={y - 3} strokeWidth={1.4} />
      <line x1={x1 - 3} y1={y + 3} x2={x1 + 3} y2={y - 3} strokeWidth={1.4} />
      <Label x={(x0 + x1) / 2} y={narrow ? y + 9 : y - 6} text={label} fill={color} size={narrow ? 8 : 9} />
    </g>
  );
}

export function DimV({
  x,
  y0,
  y1,
  label,
  color = MUTED,
  extFrom,
}: {
  x: number;
  y0: number;
  y1: number;
  label: string;
  color?: string;
  extFrom?: number;
}) {
  return (
    <g stroke={color} strokeWidth={0.9}>
      {extFrom !== undefined && (
        <>
          <line x1={extFrom} y1={y0} x2={x + (x > extFrom ? 4 : -4)} y2={y0} strokeDasharray="2 2" />
          <line x1={extFrom} y1={y1} x2={x + (x > extFrom ? 4 : -4)} y2={y1} strokeDasharray="2 2" />
        </>
      )}
      <line x1={x} y1={y0} x2={x} y2={y1} />
      <line x1={x - 3} y1={y0 + 3} x2={x + 3} y2={y0 - 3} strokeWidth={1.4} />
      <line x1={x - 3} y1={y1 + 3} x2={x + 3} y2={y1 - 3} strokeWidth={1.4} />
      <Label x={x - 7} y={(y0 + y1) / 2} text={label} fill={color} rotate={-90} />
    </g>
  );
}

export function Badge({ x, y, text: raw, color = WARN }: { x: number; y: number; text: string; color?: string }) {
  const text = t(raw);
  const w = textWidth(text, 9) + 10;
  return (
    <g style={{ pointerEvents: 'none' }}>
      <rect x={x - w / 2} y={y - 8} width={w} height={16} rx={3} fill={color} />
      <Label x={x} y={y + 0.5} text={text} fill="#ffffff" weight={700} />
    </g>
  );
}

function GapWarning({ gap, H, S }: { gap: Gap; H: number; S: number }) {
  const x = gap.x0 * S;
  const w = Math.max(gap.width * S, 2);
  const yTop = (H - gap.y1) * S;
  const h = (gap.y1 - gap.y0) * S;
  return (
    <g>
      <rect x={x} y={yTop} width={w} height={h} fill="url(#amberHatch)" stroke={AMBER} strokeWidth={1.25} />
      <line x1={x + w / 2} y1={yTop} x2={x + w / 2} y2={yTop - 14} stroke={AMBER} strokeWidth={1} />
      <Badge x={x + w / 2} y={yTop - 22} text={t('! GAP: {w} cm (<10cm)', { w: gap.width.toFixed(1) })} color={AMBER} />
    </g>
  );
}

export interface DrawingProps {
  wall: WallRun;
  scale: number;
  selectedId?: string | null;
  interactive?: boolean;
  onItemPointerDown?: (e: ReactPointerEvent, item: KitchenItem) => void;
  /** Rule violations for the project (see lib/rules.ts); only those touching this run are drawn. */
  violations: Violation[];
  /** Island ends (#14): the end's profile drawn behind everything, up to `top` cm. */
  backdrop?: { kind: 'panel' | 'waterfall'; top: number };
  /** An island side (#15): no wall or ceiling, and the island's countertop drawn right across at `top` cm. */
  island?: { top: number; thickness: number };
  /** Units of the neighbouring walls standing in this wall's corners: drawn light, not editable. */
  ghosts?: CornerGhost[];
  /** Tall cabinet (#17): the picked zone of the selected tower. */
  zoneId?: string | null;
  /** Tall cabinet (#17): the line above zone `k` of the selected tower grabbed, to resize the zones. */
  onZoneDividerPointerDown?: (e: ReactPointerEvent, item: KitchenItem, k: number) => void;
  /** A clean sheet (PDF): no warning marks or colours. */
  plain?: boolean;
  /** The project's door handle positions (#18). */
  handleDefaults?: HandleDefaults;
}

/** A chain dimension's label span (px), for `lanes`. */
const dimSpan = (x0: number, x1: number, label: string) => {
  const w = Math.max(x1 - x0, textWidth(label, 9) + 4);
  const c = (x0 + x1) / 2;
  return { x0: Math.min(x0, c - w / 2), x1: Math.max(x1, c + w / 2) };
};

/** The full schematic elevation of one wall, in px, with its origin at the top-left of the padded sheet. */
export function Drawing({
  wall,
  scale: S,
  selectedId,
  interactive,
  onItemPointerDown,
  violations,
  backdrop,
  island,
  ghosts = [],
  zoneId,
  onZoneDividerPointerDown,
  plain,
  handleDefaults,
}: DrawingProps) {
  const H = elevationHeight(wall, island);
  const W = wall.widthCm * S;
  const Hpx = H * S;
  const ctx: ShapeContext = { wallHeightCm: H, scale: S, countertopCm: wall.countertopThicknessCm, handleDefaults };

  // The measured empty stretches leave out what the walls around the corners take up; gaps against those aren't
  // flagged here (the corner rules judge them).
  const ghostUnits: KitchenItem[] = ghosts.map((g, k) => ({
    ...g.item,
    id: `ghost-${k}`,
    x: g.x0,
    width: g.x1 - g.x0,
  }));
  const withGhosts = ghostUnits.length ? { ...wall, items: [...wall.items, ...ghostUnits] } : wall;
  const nearGhost = (g: Gap) =>
    ghostUnits.some((u) => Math.abs(u.x - g.x1) < 0.5 || Math.abs(u.x + u.width - g.x0) < 0.5);
  // Only gaps beside one of this wall's own units are measured: an empty wall up to a corner unit of the next wall
  // says nothing (and an upper gap measured at two heights printed two numbers on top of each other).
  const touchesOwn = (g: Gap) =>
    wall.items.some((u) => Math.abs(u.x + u.width - g.x0) < 0.5 || Math.abs(u.x - g.x1) < 0.5);
  const measured = (layer: 'floor' | 'upper') =>
    computeGaps(withGhosts, layer)
      .filter(touchesOwn)
      .map((g) => (plain || nearGhost(g) ? { ...g, warning: false } : g));
  const floorGaps = measured('floor');
  const upperGaps = measured('upper');
  // Gap warnings keep their own dimension-style marker; every other violation is framed / hatched generically.
  const shown = violations.filter(
    (v) =>
      !plain &&
      v.severity !== 'info' &&
      v.rule !== 'narrow_gap' &&
      (v.wallArea?.runId === wall.id || v.items.some((i) => i.runId === wall.id)),
  );
  const flagged = severityByItem(shown);
  // An island's countertop is one piece over all its sides (#15), drawn below instead of per unit.
  const countertops = island ? [] : computeCountertops(wall);
  const floor = itemsInLayer(wall, 'floor').sort((a, b) => a.x - b.x);
  const upper = itemsInLayer(wall, 'upper').sort((a, b) => a.x - b.x);
  // Size labels and chain dimensions that would overlap (a shelf under a wall cabinet, a narrow unit) are stacked.
  const sizeText = (i: KitchenItem) => `${i.label ? t(i.label) + ' ' : ''}${fmt(i.width)}×${fmt(i.height)}`;
  const labelSpans = (items: KitchenItem[]) =>
    lanes(
      items.map((i) => {
        const c = (i.x + i.width / 2) * S;
        const w = textWidth(sizeText(i), 8);
        return { x0: c - w / 2, x1: c + w / 2 };
      }),
      6,
    );
  const floorLabelled = floor.filter((i) => !isJoint(i)); // a partition carries its own name
  const floorLabelLanes = labelSpans(floorLabelled);
  const upperLabelLanes = labelSpans(upper);
  const upperChain = [
    ...upper.map((i) => ({ key: i.id, x0: i.x, x1: i.x + i.width, width: i.width, color: MUTED })),
    ...upperGaps.map((g, k) => ({
      key: `gap-${k}`,
      x0: g.x0,
      x1: g.x1,
      width: g.width,
      color: g.warning ? AMBER : '#94a3b8',
    })),
  ].filter((d, k, all) => all.findIndex((o) => Math.abs(o.x0 - d.x0) < 0.05 && Math.abs(o.x1 - d.x1) < 0.05) === k);
  const upperChainLanes = lanes(
    upperChain.map((d) => dimSpan(d.x0 * S, d.x1 * S, fmt(d.width))),
    -1, // chain dimensions that only share an end tick stay on one line
  );
  const counter = itemsInLayer(wall, 'counter');
  const electrical = itemsInLayer(wall, 'electrical');
  const selected = wall.items.find((i) => i.id === selectedId);

  const renderItem = (item: KitchenItem) =>
    isJoint(item) ? (
      // Where a partition wall meets this wall (#10): its cut section, full height, not selectable.
      <g key={item.id} data-joint style={{ pointerEvents: 'none' }}>
        <rect
          x={item.x * S}
          y={(H - item.y - item.height) * S}
          width={item.width * S}
          height={item.height * S}
          fill="url(#hatch)"
          stroke={INK}
          strokeWidth={1.75}
        />
        <Label
          x={(item.x + item.width / 2) * S}
          y={(H - item.height / 2) * S}
          text="PARTITION"
          size={8}
          weight={700}
          rotate={-90}
        />
      </g>
    ) : (
      <g
        key={item.id}
        data-item-id={item.id}
        style={
          interactive
            ? {
                cursor:
                  ['upper', 'electrical'].includes(layerOf(item.category)) && item.category !== 'door'
                    ? 'move'
                    : 'ew-resize',
              }
            : undefined
        }
        onPointerDown={onItemPointerDown ? (e) => onItemPointerDown(e, item) : undefined}
      >
        <ItemShape item={item} ctx={ctx} />
      </g>
    );

  // Dimension rows (px, relative to the wall's top-left corner).
  const rowFloorLabels = Hpx + 16;
  const rowFloorChain = Hpx + 40;
  const rowCountertop = Hpx + 66;
  const rowUpperLabels = -14;
  const rowUpperChain = -36;
  const rowTotal = -66;
  const counterTopPx = island
    ? island.top
    : countertops.length
      ? Math.max(...countertops.map((c) => c.y + c.thickness))
      : null;

  return (
    <g>
      <defs>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="#ffffff" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="#64748b" strokeWidth="1.2" />
        </pattern>
        <pattern id="warnHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#fee2e2" />
          <line x1="0" y1="0" x2="0" y2="6" stroke={WARN} strokeWidth="2" />
        </pattern>
        <pattern id="amberHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#fee2e2" />
          <line x1="0" y1="0" x2="0" y2="6" stroke={AMBER} strokeWidth="2" />
        </pattern>
        <pattern id="ground" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#94a3b8" strokeWidth="1" />
        </pattern>
      </defs>

      <g transform={`translate(${PAD.left} ${PAD.top})`}>
        {/* Wall, ceiling and floor (an island side has only the floor) */}
        {!island && (
          <>
            <rect
              x={0}
              y={0}
              width={W}
              height={Hpx}
              fill="#ffffff"
              fillOpacity={0.55}
              stroke="#94a3b8"
              strokeWidth={1}
            />
            <line x1={-12} y1={0} x2={W + 12} y2={0} stroke={THIN} strokeWidth={1} strokeDasharray="10 4 2 4" />
            <Label x={W + 14} y={0} text="CEILING" anchor="start" size={8} />
          </>
        )}
        <rect x={-12} y={Hpx} width={W + 24} height={8} fill="url(#ground)" />
        <line x1={-12} y1={Hpx} x2={W + 12} y2={Hpx} stroke={INK} strokeWidth={2.5} />
        <Label x={W + 14} y={Hpx + 1} text="FFL ±0" anchor="start" size={8} />
        {!island && (
          <>
            <line x1={0} y1={0} x2={0} y2={Hpx} stroke={INK} strokeWidth={2} />
            <line x1={W} y1={0} x2={W} y2={Hpx} stroke={INK} strokeWidth={2} />
          </>
        )}

        {backdrop && (
          <g data-backdrop={backdrop.kind} style={{ pointerEvents: 'none' }}>
            <rect
              x={0}
              y={(H - backdrop.top) * S}
              width={W}
              height={backdrop.top * S}
              fill={backdrop.kind === 'waterfall' ? '#cbd5e1' : '#ffffff'}
              stroke={INK}
              strokeWidth={1.75}
            />
            <Label
              x={W / 2}
              y={(H - backdrop.top / 2) * S}
              text={backdrop.kind === 'waterfall' ? 'WATERFALL' : 'END PANEL'}
              size={9}
              weight={700}
            />
          </g>
        )}
        {/* Units of the walls around the corners, seen from the side: light and dashed, owned by the other wall */}
        {ghosts.map((g, k) => (
          <g key={`ghost-${k}`} data-corner-ghost={g.item.id} style={{ pointerEvents: 'none' }}>
            <rect
              x={g.x0 * S}
              y={(H - g.y1) * S}
              width={(g.x1 - g.x0) * S}
              height={(g.y1 - g.y0) * S}
              fill="url(#hatch)"
              fillOpacity={0.5}
              stroke={THIN}
              strokeWidth={1.25}
              strokeDasharray="5 3"
            />
            {g.countertop && (
              <rect
                x={g.x0 * S}
                y={(H - g.countertop.y1) * S}
                width={(g.x1 - g.x0) * S}
                height={(g.countertop.y1 - g.countertop.y0) * S}
                fill="#cbd5e1"
                stroke={THIN}
                strokeWidth={1}
              />
            )}
            {(g.x1 - g.x0) * S > 14 && (
              <Label
                x={((g.x0 + g.x1) / 2) * S}
                y={(H - (g.y0 + g.y1) / 2) * S}
                text={`${runName(g.wall).toUpperCase()} · ${t(CATEGORY_LABELS[g.item.category]).toUpperCase()}`}
                size={7}
                weight={700}
                fill={THIN}
                rotate={-90}
              />
            )}
          </g>
        ))}
        {/* Elements, back to front */}
        {floor.map(renderItem)}
        {itemsInLayer(wall, 'seat').map(renderItem)}
        {countertops.map((c, i) => (
          <rect
            key={i}
            x={c.x * S}
            y={(H - c.y - c.thickness) * S}
            width={c.width * S}
            height={c.thickness * S}
            fill="#cbd5e1"
            stroke={INK}
            strokeWidth={1.75}
            style={{ pointerEvents: 'none' }}
          />
        ))}
        {island && (
          <g data-island-top style={{ pointerEvents: 'none' }}>
            <rect
              x={0}
              y={(H - island.top) * S}
              width={W}
              height={island.thickness * S}
              fill="#cbd5e1"
              stroke={INK}
              strokeWidth={1.75}
            />
            <Label
              x={W / 2}
              y={(H - island.top) * S - 8}
              text={t('COUNTERTOP {cm}', { cm: fmt(wall.widthCm) })}
              size={8}
            />
          </g>
        )}
        {upper.map(renderItem)}
        {counter.map(renderItem)}
        {electrical.map(renderItem)}

        {/* Validation */}
        {[...floorGaps, ...upperGaps]
          .filter((g) => g.warning)
          .map((g, i) => (
            <GapWarning key={i} gap={g} H={H} S={S} />
          ))}
        {wall.items
          .filter((i) => flagged.has(i.id))
          .map((i) => {
            const b = itemBounds(i, ctx);
            return (
              <rect
                key={i.id}
                x={b.x - 2}
                y={b.y - 2}
                width={b.w + 4}
                height={b.h + 4}
                fill="none"
                stroke={flagged.get(i.id) === 'error' ? WARN : AMBER}
                strokeWidth={2}
                strokeDasharray="6 3"
                style={{ pointerEvents: 'none' }}
              />
            );
          })}
        {(() => {
          // Several problems on one element: stack their badges upwards.
          const stacked = new Map<string, number>();
          return shown.map((v, k) => {
            const color = v.severity === 'error' ? WARN : AMBER;
            if (v.wallArea?.runId === wall.id) {
              const a = v.wallArea;
              return (
                <g key={k} style={{ pointerEvents: 'none' }}>
                  <rect
                    x={a.x0 * S}
                    y={(H - a.y1) * S}
                    width={Math.max((a.x1 - a.x0) * S, 2)}
                    height={(a.y1 - a.y0) * S}
                    fill={`url(#${v.severity === 'error' ? 'warnHatch' : 'amberHatch'})`}
                    fillOpacity={0.7}
                  />
                  <Badge x={((a.x0 + a.x1) / 2) * S} y={(H - (a.y0 + a.y1) / 2) * S} text={v.badge} color={color} />
                </g>
              );
            }
            // Plan-only problems (corner clashes, door swings) get their badge in the plan; here the frame is enough.
            const first = wall.items.find((i) => v.items.some((r) => r.runId === wall.id && r.itemId === i.id));
            if (!first || v.planArea) return null;
            const b = itemBounds(first, ctx);
            const n = stacked.get(first.id) ?? 0;
            stacked.set(first.id, n + 1);
            return <Badge key={k} x={b.x + b.w / 2} y={b.y - 12 - n * 18} text={v.badge} color={color} />;
          });
        })()}

        {/* Upper chain (above the wall) */}
        {upper.map((i, k) => (
          <Label
            key={i.id}
            x={(i.x + i.width / 2) * S}
            y={rowUpperLabels - Math.min(upperLabelLanes[k], 1) * 10}
            text={sizeText(i)}
            size={8}
          />
        ))}
        {upperChain.map((d, k) => (
          <DimH
            key={d.key}
            x0={d.x0 * S}
            x1={d.x1 * S}
            y={rowUpperChain - Math.min(upperChainLanes[k], 1) * 14}
            label={fmt(d.width)}
            color={d.color}
          />
        ))}
        <DimH
          x0={0}
          x1={W}
          // An island has no ceiling to measure along: its length goes below, where a wall's countertop row is.
          y={island ? rowCountertop : rowTotal}
          label={t(island ? 'ISLAND SIDE {cm} cm' : 'WALL {cm} cm', { cm: fmt(wall.widthCm) })}
          color={INK}
          extFrom={island ? Hpx + 4 : -4}
        />

        {/* Floor chain (below the wall) */}
        {floorLabelled.map((i, k) => (
          <Label
            key={i.id}
            x={(i.x + i.width / 2) * S}
            y={rowFloorLabels + Math.min(floorLabelLanes[k], 1) * 9}
            text={sizeText(i)}
            size={8}
          />
        ))}
        {floor.map((i) => (
          <DimH
            key={i.id}
            x0={i.x * S}
            x1={(i.x + i.width) * S}
            y={rowFloorChain}
            label={fmt(i.width)}
            extFrom={Hpx + 26}
          />
        ))}
        {floorGaps.map((g, i) => (
          <DimH
            key={i}
            x0={g.x0 * S}
            x1={g.x1 * S}
            y={rowFloorChain}
            label={fmt(g.width)}
            color={g.warning ? AMBER : '#94a3b8'}
          />
        ))}
        {countertops.map((c, i) => (
          <DimH
            key={i}
            x0={c.x * S}
            x1={(c.x + c.width) * S}
            y={rowCountertop}
            label={t('COUNTERTOP {cm}', { cm: fmt(c.width) })}
            color={THIN}
          />
        ))}

        {/* Vertical dimensions */}
        {!island && <DimV x={-36} y0={0} y1={Hpx} label={t('H {cm} cm', { cm: fmt(H) })} color={INK} extFrom={-4} />}
        {counterTopPx !== null && (
          <DimV
            x={W + 62}
            y0={(H - counterTopPx) * S}
            y1={Hpx}
            label={t('CT {cm}', { cm: fmt(counterTopPx) })}
            extFrom={W + 4}
          />
        )}

        {/* Selection */}
        {selected &&
          interactive &&
          (() => {
            const b = itemBounds(selected, ctx);
            return (
              <rect
                x={b.x - 3}
                y={b.y - 3}
                width={b.w + 6}
                height={b.h + 6}
                fill="none"
                stroke={SELECT}
                strokeWidth={2}
                style={{ pointerEvents: 'none' }}
              />
            );
          })()}

        {/* The selected tower's zones (#17): heights in cm, the picked zone, and the lines between zones to drag */}
        {selected?.category === 'tall_cabinet' &&
          interactive &&
          (() => {
            const zones = selected.tallZones ?? [];
            const heights = zoneHeights(selected);
            const x0 = selected.x * S;
            const w = selected.width * S;
            let bottom = selected.y + (selected.hasToeKick ? selected.toeKickHeight : 0);
            const spans = heights.map((h) => {
              const span = { y0: bottom, y1: bottom + h };
              bottom += h;
              return span;
            });
            const sy = (cm: number) => (H - cm) * S;
            return (
              <g>
                {zones.map((z, k) => (
                  <g key={z.id} style={{ pointerEvents: 'none' }}>
                    {z.id === zoneId && (
                      <rect
                        x={x0 + 1}
                        y={sy(spans[k].y1) + 1}
                        width={w - 2}
                        height={(spans[k].y1 - spans[k].y0) * S - 2}
                        fill={SELECT}
                        fillOpacity={0.08}
                        stroke={SELECT}
                        strokeWidth={1.5}
                        strokeDasharray="5 3"
                      />
                    )}
                    <text
                      x={x0 + w + 8}
                      y={sy((spans[k].y0 + spans[k].y1) / 2) + 3}
                      fontFamily={FONT}
                      fontSize={9}
                      fontWeight={700}
                      fill={SELECT}
                    >
                      {fmt(heights[k])}
                    </text>
                  </g>
                ))}
                {onZoneDividerPointerDown &&
                  zones.slice(0, -1).map((z, k) =>
                    canMoveDivider(zones, k) ? (
                      <g
                        key={z.id}
                        style={{ cursor: 'ns-resize' }}
                        onPointerDown={(e) => onZoneDividerPointerDown(e, selected, k)}
                      >
                        <rect x={x0} y={sy(spans[k].y1) - 5} width={w} height={10} fill="transparent" />
                        <line
                          x1={x0 + w * 0.3}
                          y1={sy(spans[k].y1)}
                          x2={x0 + w * 0.7}
                          y2={sy(spans[k].y1)}
                          stroke={SELECT}
                          strokeWidth={3}
                          strokeLinecap="round"
                        />
                      </g>
                    ) : null,
                  )}
              </g>
            );
          })()}
      </g>
    </g>
  );
}
