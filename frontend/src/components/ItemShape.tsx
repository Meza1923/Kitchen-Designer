import type { ReactNode } from 'react';
import type { HandleDefaults, HandlePosition, KitchenItem, TallZoneConfig } from '../types';
import { handleAt } from '../lib/handles';
import { latticeSlats } from '../lib/lattice';
import { boxHeight, fmt, fridgeDoors, isVegStorage, layerOf, toScreenY, ventDrawers } from '../lib/geometry';
import { zoneHeights } from '../lib/tower';
import { t } from '../lib/i18n';

export const INK = '#1e293b';
export const THIN = '#475569';
export const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const OUTLINE = { fill: '#ffffff', stroke: INK, strokeWidth: 1.75 };
const LINE = { stroke: THIN, strokeWidth: 1, fill: 'none' };
const HIDDEN = { stroke: THIN, strokeWidth: 1, fill: 'none', strokeDasharray: '4 3' };
const SWING = { stroke: '#94a3b8', strokeWidth: 0.75, fill: 'none', strokeDasharray: '5 4' };

/** Gap between adjacent fronts, in px. */
const REVEAL = 1.5;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ShapeContext {
  wallHeightCm: number;
  scale: number;
  countertopCm: number;
  /** The project's door handle positions (#18). */
  handleDefaults?: HandleDefaults;
}

/** Bounding box (px) of everything drawn for the item, used for hit-testing and highlight outlines. */
export function itemBounds(item: KitchenItem, ctx: ShapeContext): Box {
  const { wallHeightCm: H, scale: S, countertopCm: t } = ctx;
  const x = item.x * S;
  const w = item.width * S;
  if (item.category === 'sink') {
    const surface = (H - item.y - t) * S;
    const bottom = (H - item.y + item.height) * S;
    const faucetTop = item.hasFaucet ? surface - 32 * S : surface;
    return { x, y: faucetTop, w, h: bottom - faucetTop };
  }
  if (layerOf(item.category) === 'counter') {
    // Cooktop, water bar, coffee machine: stand on the countertop surface.
    const surface = (H - item.y - t) * S;
    return { x, y: surface - item.height * S, w, h: item.height * S };
  }
  return { x, y: toScreenY(H, item.y, item.height, S), w, h: item.height * S };
}

const Txt = ({
  x,
  y,
  size = 9,
  children,
  weight = 400,
  fill = THIN,
}: {
  x: number;
  y: number;
  size?: number;
  children: ReactNode;
  weight?: number;
  fill?: string;
}) => (
  <text
    x={x}
    y={y}
    fontSize={size}
    fontFamily={FONT}
    fontWeight={weight}
    fill={fill}
    stroke="#ffffff"
    strokeWidth={3}
    paintOrder="stroke"
    textAnchor="middle"
    dominantBaseline="middle"
    style={{ pointerEvents: 'none', userSelect: 'none' }}
  >
    {typeof children === 'string' ? t(children.trim()) : children}
  </text>
);

/** Appliance bar handle (like the fridge's): a rounded tube on two stand-offs, horizontal from x0 to x1. */
function HBar({ x0, x1, y, bar = 3.5 }: { x0: number; x1: number; y: number; bar?: number }) {
  return (
    <g>
      {[x0 + 2, x1 - 2].map((sx) => (
        <line key={sx} x1={sx} y1={y - 1} x2={sx} y2={y + bar + 1} stroke={INK} strokeWidth={1.5} />
      ))}
      <rect x={x0} y={y} width={x1 - x0} height={bar} rx={bar / 2} fill="#e2e8f0" stroke={INK} strokeWidth={1.25} />
    </g>
  );
}

/** A small control display (dark screen) centred at cx in a control strip. */
const Display = ({ cx, cy, w, h }: { cx: number; cy: number; w: number; h: number }) => (
  <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={1.5} fill="#1e293b" stroke={INK} strokeWidth={0.75} />
);

/** A lift-up flap (#19): hinged at the top, so its opening marks meet there; a horizontal handle along the bottom. */
function Flap({ b }: { b: Box }) {
  const cx = b.x + b.w / 2;
  const len = Math.min(b.w * 0.4, 30);
  const hy = b.y + b.h - 6;
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} {...LINE} />
      <polyline points={`${b.x},${b.y + b.h} ${cx},${b.y} ${b.x + b.w},${b.y + b.h}`} {...SWING} />
      <line x1={cx - len / 2} y1={hy} x2={cx + len / 2} y2={hy} stroke={INK} strokeWidth={2} />
    </g>
  );
}

function Door({
  b,
  hinge,
  handleAt,
  lattice,
}: {
  b: Box;
  hinge: 'left' | 'right';
  handleAt: HandlePosition;
  /** A lattice door (#21): the drawing scale; the panel replaces the opening marks. */
  lattice?: number;
}) {
  const hx = hinge === 'left' ? b.x + b.w - 5 : b.x + 5;
  const hy =
    handleAt === 'top' ? b.y + 6 : handleAt === 'bottom' ? b.y + b.h - 6 - Math.min(16, b.h * 0.25) : b.y + b.h / 2 - 8;
  const len = Math.min(16, b.h * 0.25);
  const apexX = hinge === 'left' ? b.x : b.x + b.w;
  const openX = hinge === 'left' ? b.x + b.w : b.x;
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} {...LINE} />
      {lattice ? (
        <Lattice b={b} scale={lattice} />
      ) : (
        <polyline points={`${openX},${b.y} ${apexX},${b.y + b.h / 2} ${openX},${b.y + b.h}`} {...SWING} />
      )}
      <line x1={hx} y1={hy} x2={hx} y2={hy + len} stroke={INK} strokeWidth={2} />
    </g>
  );
}

/** The lattice panel's rails (cm): sides and bottom, and the top rail that carries the handle. */
const LATTICE_RAIL_CM = 5;

/** The lattice opening inside a front `b` (px): a solid frame with a wider top rail for the handle (#21). */
function latticeOpening(b: Box, scale: number): Box {
  const rail = Math.min(LATTICE_RAIL_CM * scale, b.w * 0.15);
  const topRail = Math.min(Math.max(7 * scale, b.h * 0.24), b.h * 0.4);
  return { x: b.x + rail, y: b.y + topRail, w: b.w - 2 * rail, h: b.h - topRail - Math.min(rail, b.h * 0.15) };
}

/**
 * Vegetable storage (#21): a ventilated lattice (diamond trellis) panel set into a front, like a cane or wooden
 * lattice drawer: crossing diagonal slats every 3 cm, clipped to the opening.
 */
function Lattice({ b, scale }: { b: Box; scale: number }) {
  const o = latticeOpening(b, scale);
  if (o.w < 6 || o.h < 6) return null;
  return (
    <g data-lattice>
      <rect x={o.x} y={o.y} width={o.w} height={o.h} fill="#e2e8f0" />
      {latticeSlats(o, 3 * scale).map(([x1, y1, x2, y2], k) => (
        <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#64748b" strokeWidth={1.1} />
      ))}
      <rect x={o.x} y={o.y} width={o.w} height={o.h} fill="none" stroke={INK} strokeWidth={1} />
    </g>
  );
}

function Drawers({
  b,
  pcts,
  scale,
  vents = [],
}: {
  b: Box;
  pcts: number[];
  scale: number;
  /** Ventilated drawers (#21), 0 = top. */
  vents?: number[];
}) {
  const total = pcts.reduce((s, p) => s + p, 0) || 1;
  let y = b.y;
  return (
    <g>
      {pcts.map((p, i) => {
        const h = (p / total) * b.h;
        const face = { x: b.x, y, w: b.w, h };
        y += h;
        const pullY = vents.includes(i)
          ? (face.y + latticeOpening(face, scale).y) / 2
          : face.y + Math.min(face.h / 2, 8);
        const pullW = Math.min(face.w * 0.35, 30);
        return (
          <g key={i}>
            <rect
              x={face.x}
              y={face.y + (i ? REVEAL / 2 : 0)}
              width={face.w}
              height={face.h - (i ? REVEAL / 2 : 0) - (i < pcts.length - 1 ? REVEAL / 2 : 0)}
              {...LINE}
            />
            {/* A vegetable drawer (#21): a lattice panel under the handle, no size label. */}
            {vents.includes(i) && <Lattice b={face} scale={scale} />}
            <line
              x1={face.x + face.w / 2 - pullW / 2}
              y1={pullY}
              x2={face.x + face.w / 2 + pullW / 2}
              y2={pullY}
              stroke={INK}
              strokeWidth={2}
            />
            {!vents.includes(i) && face.h > 18 && (
              <Txt x={face.x + face.w / 2} y={face.y + face.h / 2 + (face.h > 26 ? 4 : 2)} size={face.h > 24 ? 9 : 7.5}>
                {fmt(face.h / scale)} cm
              </Txt>
            )}
          </g>
        );
      })}
    </g>
  );
}

function Plinth({ x, w, bottom, h }: { x: number; w: number; bottom: number; h: number }) {
  if (h <= 0) return null;
  return <rect x={x + 3} y={bottom - h} width={w - 6} height={h} fill="#e2e8f0" stroke={THIN} strokeWidth={1} />;
}

function frontsBox(item: KitchenItem, ctx: ShapeContext): { outer: Box; fronts: Box; plinth: number } {
  const S = ctx.scale;
  const outer = itemBounds(item, ctx);
  const plinth = item.hasToeKick ? item.toeKickHeight * S : 0;
  const fronts = {
    x: outer.x + REVEAL,
    y: outer.y + REVEAL,
    w: outer.w - 2 * REVEAL,
    h: boxHeight(item) * S - 2 * REVEAL,
  };
  return { outer, fronts, plinth };
}

/** Shelf boards at equal spacing inside box `b`: solid when the cabinet is open, dashed (hidden) behind doors. */
function Shelves({ b, count, hidden }: { b: Box; count: number; hidden: boolean }) {
  return (
    <g>
      {Array.from({ length: count }, (_, k) => {
        const y = b.y + (b.h * (k + 1)) / (count + 1);
        return hidden ? (
          <line key={k} x1={b.x + 3} y1={y} x2={b.x + b.w - 3} y2={y} {...HIDDEN} />
        ) : (
          <rect key={k} x={b.x} y={y - 1.5} width={b.w} height={3} fill="#ffffff" stroke={INK} strokeWidth={1} />
        );
      })}
    </g>
  );
}

function CabinetFronts({
  item,
  b,
  scale,
  handles,
}: {
  item: KitchenItem;
  b: Box;
  scale: number;
  handles?: HandleDefaults;
}) {
  const shelves = item.shelfCount ?? 0;
  if (item.frontType === 'open') {
    return (
      <g>
        <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#e2e8f0" stroke={THIN} strokeWidth={1} />
        <Shelves b={b} count={shelves} hidden={false} />
      </g>
    );
  }
  if (item.frontType === 'drawers') {
    const pcts =
      item.drawerSplitPcts.length === item.drawerCount ? item.drawerSplitPcts : Array(item.drawerCount).fill(1);
    return <Drawers b={b} pcts={pcts} scale={scale} vents={ventDrawers(item)} />;
  }
  const handle = handleAt(item, handles);
  // A vegetable cupboard (#21): its doors get lattice panels.
  const veg = isVegStorage(item);
  if (item.doorCount === 2) {
    const half = (b.w - REVEAL) / 2;
    const left = { ...b, w: half };
    const right = { ...b, x: b.x + half + REVEAL, w: half };
    return (
      <g>
        <Door b={left} hinge="left" handleAt={handle} lattice={veg ? scale : undefined} />
        <Door b={right} hinge="right" handleAt={handle} lattice={veg ? scale : undefined} />
        {!veg && <Shelves b={b} count={shelves} hidden />}
      </g>
    );
  }
  return (
    <g>
      <Door b={b} hinge={item.doorHinge ?? 'left'} handleAt={handle} lattice={veg ? scale : undefined} />
      {!veg && <Shelves b={b} count={shelves} hidden />}
    </g>
  );
}

/** Front of a coffee machine (freestanding or built-in) inside box `b`. */
function CoffeeFront({ b, framed }: { b: Box; framed: boolean }) {
  const cx = b.x + b.w / 2;
  const panel = Math.min(b.h * 0.24, 22);
  const head = { x: cx - b.w * 0.18, y: b.y + panel + 3, w: b.w * 0.36, h: Math.min(6, b.h * 0.08) };
  const cupW = Math.min(b.w * 0.22, 14);
  const cupH = Math.min(b.h * 0.2, 14);
  const trayY = b.y + b.h - Math.min(6, b.h * 0.08);
  return (
    <g>
      {framed && <rect x={b.x} y={b.y} width={b.w} height={b.h} {...LINE} />}
      <line x1={b.x} y1={b.y + panel} x2={b.x + b.w} y2={b.y + panel} {...LINE} />
      {[0.2, 0.8].map((f) => (
        <circle key={f} cx={b.x + b.w * f} cy={b.y + panel / 2} r={Math.min(2.5, panel / 4)} {...LINE} />
      ))}
      <rect x={head.x} y={head.y} width={head.w} height={head.h} {...LINE} />
      <line x1={cx - 3} y1={head.y + head.h} x2={cx - 3} y2={head.y + head.h + 4} stroke={INK} strokeWidth={1.25} />
      <line x1={cx + 3} y1={head.y + head.h} x2={cx + 3} y2={head.y + head.h + 4} stroke={INK} strokeWidth={1.25} />
      <path
        d={`M ${cx - cupW / 2} ${trayY - cupH} h ${cupW} l -2 ${cupH} h ${-(cupW - 4)} Z`}
        fill="#ffffff"
        stroke={INK}
        strokeWidth={1.25}
      />
      <line x1={b.x + 4} y1={trayY} x2={b.x + b.w - 4} y2={trayY} stroke={INK} strokeWidth={1.5} />
      <Txt x={cx} y={b.y + panel / 2} size={b.w > 70 ? 8 : 6.5} weight={700}>
        COFFEE
      </Txt>
    </g>
  );
}

/**
 * Countertop water bar / coffee machine, matching the 3D model: head with controls, a recessed dispensing
 * alcove between side walls, nozzle (water) or twin spouts (coffee), a slotted drip tray and a glass / cup.
 */
function CounterAppliance({ b, coffee }: { b: Box; coffee: boolean }) {
  const cx = b.x + b.w / 2;
  const headH = b.h * (coffee ? 0.32 : 0.36);
  const headY = b.y + headH; // bottom of the head, in SVG y
  const side = Math.max(2.5, b.w * 0.1);
  const trayH = Math.max(2, b.h * 0.05);
  const alcove = { x: b.x + side, y: headY, w: b.w - 2 * side, h: b.y + b.h - trayH - headY };
  const cupW = Math.min(alcove.w * 0.38, coffee ? 16 : 12);
  const cupH = Math.min(alcove.h * (coffee ? 0.32 : 0.45), coffee ? 14 : 20);
  const cupY = alcove.y + alcove.h - cupH;
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} {...OUTLINE} />
      {coffee && (
        <rect
          x={b.x + b.w * 0.12}
          y={b.y - 2}
          width={b.w * 0.43}
          height={3}
          rx={1.5}
          fill="#e2e8f0"
          stroke={INK}
          strokeWidth={1}
        />
      )}
      {/* Head: display (coffee) or touch strip with buttons (water) */}
      <line x1={b.x} y1={headY} x2={b.x + b.w} y2={headY} stroke={INK} strokeWidth={1.25} />
      {coffee ? (
        <>
          <rect
            x={cx - b.w * 0.22}
            y={b.y + headH * 0.3}
            width={b.w * 0.44}
            height={headH * 0.4}
            rx={1.5}
            fill="#e0f2fe"
            stroke={INK}
            strokeWidth={1}
          />
          {[0.12, 0.88].map((f) => (
            <circle key={f} cx={b.x + b.w * f} cy={b.y + headH * 0.5} r={Math.min(2.5, b.w * 0.04)} {...LINE} />
          ))}
        </>
      ) : (
        <>
          <rect x={alcove.x} y={b.y + headH * 0.3} width={alcove.w} height={headH * 0.32} rx={1.5} fill={INK} />
          {[-0.25, 0, 0.25].map((f) => (
            <circle key={f} cx={cx + f * alcove.w} cy={b.y + headH * 0.46} r={1.1} fill="#e0f2fe" />
          ))}
        </>
      )}
      {/* Alcove */}
      <rect x={alcove.x} y={alcove.y} width={alcove.w} height={alcove.h} fill="#e2e8f0" stroke={THIN} strokeWidth={1} />
      {coffee ? (
        <>
          <rect x={cx - 4} y={headY} width={8} height={3} fill="#ffffff" stroke={INK} strokeWidth={1} />
          {[-1.8, 1.8].map((dx) => (
            <line key={dx} x1={cx + dx} y1={headY + 3} x2={cx + dx} y2={headY + 6} stroke={INK} strokeWidth={1.25} />
          ))}
        </>
      ) : (
        <line x1={cx} y1={headY} x2={cx} y2={headY + 4} stroke={INK} strokeWidth={2} />
      )}
      {coffee ? (
        <g>
          <path
            d={`M ${cx - cupW / 2} ${cupY} h ${cupW} l -1.5 ${cupH} h ${-(cupW - 3)} Z`}
            fill="#ffffff"
            stroke={INK}
            strokeWidth={1.25}
          />
          <path
            d={`M ${cx + cupW / 2 - 0.5} ${cupY + cupH * 0.25} q ${cupW * 0.3} 0 ${cupW * 0.3} ${cupH * 0.3} t ${-cupW * 0.35} ${cupH * 0.3}`}
            fill="none"
            stroke={INK}
            strokeWidth={1.25}
          />
        </g>
      ) : (
        <path
          d={`M ${cx - cupW / 2} ${cupY} h ${cupW} l -1.5 ${cupH} h ${-(cupW - 3)} Z`}
          fill="#bae6fd"
          fillOpacity={0.6}
          stroke={INK}
          strokeWidth={1.25}
        />
      )}
      {/* Drip tray with slots */}
      <rect
        x={alcove.x - 1}
        y={b.y + b.h - trayH}
        width={alcove.w + 2}
        height={trayH}
        fill="#cbd5e1"
        stroke={INK}
        strokeWidth={1}
      />
      <Txt x={cx} y={b.y + headH * 0.18 + 2} size={b.w > 70 ? 7 : 5.5} weight={700}>
        {coffee ? 'COFFEE' : 'WATER'}
      </Txt>
    </g>
  );
}

function TallZone({
  zone,
  b,
  scale,
  hinge,
  handle,
}: {
  zone: TallZoneConfig;
  b: Box;
  scale: number;
  hinge: 'left' | 'right';
  handle: HandlePosition;
}) {
  const cx = b.x + b.w / 2;
  switch (zone.type) {
    case 'door': {
      const shelves = <Shelves b={b} count={zone.shelfCount ?? 0} hidden />;
      if (zone.flap)
        return (
          <g>
            <Flap b={b} />
            {shelves}
          </g>
        );
      if (zone.doorCount === 2) {
        const half = (b.w - REVEAL) / 2;
        return (
          <g>
            <Door b={{ ...b, w: half }} hinge="left" handleAt={handle} />
            <Door b={{ ...b, x: b.x + half + REVEAL, w: half }} hinge="right" handleAt={handle} />
            {shelves}
          </g>
        );
      }
      return (
        <g>
          <Door b={b} hinge={hinge} handleAt={handle} />
          {shelves}
        </g>
      );
    }
    case 'drawers':
      return <Drawers b={b} pcts={Array(Math.max(1, zone.drawerCount ?? 3)).fill(1)} scale={scale} />;
    case 'oven': {
      const strip = Math.min(b.h * 0.18, 14);
      const win = { x: b.x + b.w * 0.14, y: b.y + strip + 12, w: b.w * 0.72, h: b.h - strip - 20 };
      return (
        <g>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} {...LINE} />
          <line x1={b.x} y1={b.y + strip} x2={b.x + b.w} y2={b.y + strip} {...LINE} />
          {[0.2, 0.8].map((f) => (
            <circle key={f} cx={b.x + b.w * f} cy={b.y + strip / 2} r={Math.min(3, strip / 3)} {...LINE} />
          ))}
          <HBar x0={b.x + b.w * 0.15} x1={b.x + b.w * 0.85} y={b.y + strip + 3} bar={3} />
          {win.h > 6 && (
            <rect
              x={win.x}
              y={win.y}
              width={win.w}
              height={win.h}
              rx={3}
              fill="#f1f5f9"
              stroke={THIN}
              strokeWidth={1}
            />
          )}
          <Display cx={cx} cy={b.y + strip / 2} w={Math.min(b.w * 0.3, 22)} h={Math.min(strip * 0.55, 7)} />
        </g>
      );
    }
    case 'microwave': {
      const win = { x: b.x + 5, y: b.y + 5, w: b.w * 0.64, h: b.h - 10 };
      const panelX = win.x + win.w + 5;
      return (
        <g>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} {...LINE} />
          <rect x={win.x} y={win.y} width={win.w} height={win.h} rx={2} fill="#f1f5f9" stroke={THIN} strokeWidth={1} />
          <line x1={panelX - 2} y1={b.y} x2={panelX - 2} y2={b.y + b.h} {...LINE} />
          {[0.3, 0.55].map((f) => (
            <rect
              key={f}
              x={panelX + 2}
              y={b.y + b.h * f - 2}
              width={Math.max(4, b.x + b.w - panelX - 7)}
              height={4}
              {...LINE}
            />
          ))}
          <Txt x={win.x + win.w / 2} y={win.y + win.h / 2} size={8} weight={700}>
            MW
          </Txt>
        </g>
      );
    }
    case 'coffee':
      return <CoffeeFront b={b} framed />;
    case 'open':
      return (
        <g>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#e2e8f0" stroke={THIN} strokeWidth={1} />
          <Shelves b={b} count={zone.shelfCount ?? 0} hidden={false} />
        </g>
      );
  }
}

export function ItemShape({ item, ctx }: { item: KitchenItem; ctx: ShapeContext }) {
  const S = ctx.scale;
  const ob = itemBounds(item, ctx);
  const cx = ob.x + ob.w / 2;

  switch (item.category) {
    case 'base_cabinet':
    case 'upper_cabinet': {
      const { outer, fronts, plinth } = frontsBox(item, ctx);
      return (
        <g>
          <rect x={outer.x} y={outer.y} width={outer.w} height={outer.h - plinth} {...OUTLINE} />
          <Plinth x={outer.x} w={outer.w} bottom={outer.y + outer.h} h={plinth} />
          <CabinetFronts item={item} b={fronts} scale={S} handles={ctx.handleDefaults} />
        </g>
      );
    }
    case 'tall_cabinet': {
      const { outer, fronts, plinth } = frontsBox(item, ctx);
      const zones = item.tallZones ?? [];
      const heights = zoneHeights(item);
      const box = heights.reduce((s, h) => s + h, 0) || 1;
      let bottom = fronts.y + fronts.h;
      return (
        <g>
          <rect x={outer.x} y={outer.y} width={outer.w} height={outer.h - plinth} {...OUTLINE} />
          <Plinth x={outer.x} w={outer.w} bottom={outer.y + outer.h} h={plinth} />
          {zones.map((z, k) => {
            const h = (heights[k] / box) * fronts.h;
            bottom -= h;
            const b = { x: fronts.x, y: bottom + REVEAL / 2, w: fronts.w, h: h - REVEAL };
            return (
              <TallZone
                key={z.id}
                zone={z}
                b={b}
                scale={S}
                hinge={item.doorHinge ?? 'left'}
                handle={handleAt(item, ctx.handleDefaults)}
              />
            );
          })}
        </g>
      );
    }
    case 'stool': {
      // A chair at the island (#14), side view: round seat, a column, a foot ring and a round base.
      const seat = Math.min(5, ob.h * 0.08);
      const ring = ob.y + ob.h * 0.62;
      return (
        <g>
          <rect
            x={ob.x}
            y={ob.y}
            width={ob.w}
            height={seat}
            rx={seat / 2}
            fill="#334155"
            stroke={INK}
            strokeWidth={1.25}
          />
          <line x1={cx} y1={ob.y + seat} x2={cx} y2={ob.y + ob.h - 2} stroke={INK} strokeWidth={2} />
          <line x1={ob.x + ob.w * 0.18} y1={ring} x2={ob.x + ob.w * 0.82} y2={ring} stroke={INK} strokeWidth={1.5} />
          <rect x={ob.x + ob.w * 0.12} y={ob.y + ob.h - 2} width={ob.w * 0.76} height={2} rx={1} fill={INK} />
        </g>
      );
    }
    case 'dishwasher':
    case 'trash_cabinet': {
      // One full-height front with a bar handle along the top (dishwasher: integrated panel; trash: pull-out).
      const { outer, fronts, plinth } = frontsBox(item, ctx);
      const dw = item.category === 'dishwasher';
      if (dw && item.dishwasherFront === 'visible') {
        // Its own appliance door (#11): rounded, a control strip with a display and a bar handle, like the fridge.
        const strip = Math.min(fronts.h * 0.13, 16);
        return (
          <g>
            <rect x={outer.x} y={outer.y} width={outer.w} height={outer.h - plinth} rx={3} {...OUTLINE} />
            <Plinth x={outer.x} w={outer.w} bottom={outer.y + outer.h} h={plinth} />
            <rect
              x={fronts.x}
              y={fronts.y}
              width={fronts.w}
              height={strip}
              rx={2}
              fill="#334155"
              stroke={INK}
              strokeWidth={1}
            />
            <Display
              cx={fronts.x + fronts.w * 0.72}
              cy={fronts.y + strip / 2}
              w={Math.min(fronts.w * 0.3, 22)}
              h={Math.min(strip * 0.5, 7)}
            />
            <rect
              x={fronts.x}
              y={fronts.y + strip + 1}
              width={fronts.w}
              height={fronts.h - strip - 1}
              rx={3}
              fill="#f8fafc"
              stroke={INK}
              strokeWidth={1.25}
            />
            <HBar x0={fronts.x + fronts.w * 0.2} x1={fronts.x + fronts.w * 0.8} y={fronts.y + strip + 5} />
            <Txt x={cx} y={fronts.y + fronts.h * 0.6} size={8} weight={700}>
              DW
            </Txt>
          </g>
        );
      }
      return (
        <g>
          <rect x={outer.x} y={outer.y} width={outer.w} height={outer.h - plinth} {...OUTLINE} />
          <Plinth x={outer.x} w={outer.w} bottom={outer.y + outer.h} h={plinth} />
          <rect x={fronts.x} y={fronts.y} width={fronts.w} height={fronts.h} {...LINE} />
          <line
            x1={fronts.x + fronts.w * 0.25}
            y1={fronts.y + 6}
            x2={fronts.x + fronts.w * 0.75}
            y2={fronts.y + 6}
            stroke={INK}
            strokeWidth={2.5}
          />
          {dw && <line x1={fronts.x} y1={fronts.y + 14} x2={fronts.x + fronts.w} y2={fronts.y + 14} {...HIDDEN} />}
          <Txt x={cx} y={fronts.y + fronts.h / 2 + 3} size={8} weight={700}>
            {dw ? 'DW' : 'TRASH'}
          </Txt>
        </g>
      );
    }
    case 'end_panel':
      // A plain side panel closing the end of a run.
      return <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} fill="#e2e8f0" stroke={INK} strokeWidth={1.75} />;
    case 'hood': {
      // Chimney hood: a canopy (the element) and its chimney up to the ceiling.
      const chimneyW = ob.w * 0.36;
      return (
        <g>
          {ob.y > 0 && (
            <rect
              x={cx - chimneyW / 2}
              y={0}
              width={chimneyW}
              height={ob.y + ob.h * 0.4}
              {...LINE}
              strokeDasharray="6 3"
            />
          )}
          <polygon
            points={`${cx - chimneyW / 2},${ob.y} ${cx + chimneyW / 2},${ob.y} ${ob.x + ob.w},${ob.y + ob.h * 0.75} ${ob.x + ob.w},${ob.y + ob.h} ${ob.x},${ob.y + ob.h} ${ob.x},${ob.y + ob.h * 0.75}`}
            {...OUTLINE}
          />
          <Txt x={cx} y={ob.y + ob.h * 0.62} size={8} weight={700}>
            HOOD
          </Txt>
        </g>
      );
    }
    case 'column':
      // Column or pipe box (#6 phase 2): a hatched building element, labelled along its long side.
      return (
        <g>
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} fill="url(#hatch)" stroke={INK} strokeWidth={1.75} />
          {ob.w >= 14 && ob.h >= 40 && (
            <g transform={ob.h > ob.w ? `rotate(-90 ${cx} ${ob.y + ob.h / 2})` : undefined}>
              <rect
                x={cx - 30}
                y={ob.y + ob.h / 2 - 7}
                width={60}
                height={14}
                fill="#ffffff"
                stroke={THIN}
                strokeWidth={0.75}
              />
              <Txt x={cx} y={ob.y + ob.h / 2 + 3} size={7} weight={700}>
                {item.label ? t(item.label).toUpperCase() : 'COLUMN'}
              </Txt>
            </g>
          )}
        </g>
      );
    case 'shelf':
      // Open wall shelf: a floating board on concealed fixings, so nothing is drawn outside its outline.
      return (
        <g>
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} fill="#f1f5f9" stroke={INK} strokeWidth={1.5} />
          <line x1={ob.x + 2} y1={ob.y + ob.h / 2} x2={ob.x + ob.w - 2} y2={ob.y + ob.h / 2} {...HIDDEN} />
        </g>
      );
    case 'filler': {
      // A plain panel flush with the cabinet fronts: no doors, no handle.
      const { outer, plinth } = frontsBox(item, ctx);
      return (
        <g>
          <rect
            x={outer.x}
            y={outer.y}
            width={outer.w}
            height={outer.h - plinth}
            fill="#f1f5f9"
            stroke={INK}
            strokeWidth={1.5}
          />
          <Plinth x={outer.x} w={outer.w} bottom={outer.y + outer.h} h={plinth} />
        </g>
      );
    }
    case 'corner_blocker': {
      const { outer, plinth } = frontsBox(item, ctx);
      const midY = outer.y + (outer.h - plinth) / 2;
      return (
        <g>
          <rect
            x={outer.x}
            y={outer.y}
            width={outer.w}
            height={outer.h - plinth}
            fill="url(#hatch)"
            stroke={INK}
            strokeWidth={1.75}
          />
          <Plinth x={outer.x} w={outer.w} bottom={outer.y + outer.h} h={plinth} />
          <rect
            x={cx - Math.min(outer.w / 2 - 4, 58)}
            y={midY - 14}
            width={Math.min(outer.w - 8, 116)}
            height={28}
            fill="#ffffff"
            stroke={THIN}
            strokeWidth={0.75}
          />
          <Txt x={cx} y={midY - 6} size={outer.w > 120 ? 9 : 7} weight={700}>
            CORNER
          </Txt>
          <Txt x={cx} y={midY + 6} size={outer.w > 120 ? 9 : 7} weight={700}>
            INTERSECTION
          </Txt>
        </g>
      );
    }
    case 'fridge': {
      // Appliance cues (vs. a cabinet): rounded doors with a seal line, tubular bar handles on stand-offs,
      // hinge caps on top and a ventilation grille at the bottom.
      const gap = 2 * REVEAL;
      const grille = Math.max(6, Math.min(ob.h * 0.045, 14));
      const ax = ob.x + REVEAL;
      const aw = ob.w - 2 * REVEAL;
      const top = ob.y + REVEAL;
      const h = ob.h - 2 * REVEAL - grille;
      const doors = fridgeDoors(item.fridgeType, item.doorHinge).map((d) => {
        const x = ax + d.fx0 * aw + (d.fx0 > 0 ? gap / 2 : 0);
        const y = top + (1 - d.fy1) * h + (d.fy1 < 1 ? gap / 2 : 0);
        const w = ax + d.fx1 * aw - (d.fx1 < 1 ? gap / 2 : 0) - x;
        const dh = top + (1 - d.fy0) * h - (d.fy0 > 0 ? gap / 2 : 0) - y;
        const bar = Math.max(2.5, Math.min(w * 0.05, 4.5));
        const inset = Math.min(w * 0.12, 9);
        const hx = d.hinge === 'left' ? x + w - inset - bar : x + inset;
        const len = Math.min(dh * (d.handle === 'middle' ? 0.45 : 0.55), h * 0.4);
        const end = Math.min(dh * 0.08, 14);
        const hy = d.handle === 'top' ? y + end : d.handle === 'bottom' ? y + dh - end - len : y + (dh - len) / 2;
        return { ...d, x, y, w, dh, hx, hy, len, bar };
      });
      const slots = Math.max(3, Math.floor((ob.w * 0.6) / 5));
      const slotY = top + h + REVEAL;
      return (
        <g>
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} rx={4} {...OUTLINE} />
          {doors.map((d, i) => (
            <g key={i}>
              <rect x={d.x} y={d.y} width={d.w} height={d.dh} rx={3} fill="#f8fafc" stroke={INK} strokeWidth={1.25} />
              <rect
                x={d.x + 2.5}
                y={d.y + 2.5}
                width={Math.max(0, d.w - 5)}
                height={Math.max(0, d.dh - 5)}
                rx={2}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth={0.75}
              />
              {/* Stand-offs, then the bar itself */}
              {[d.hy + 1.5, d.hy + d.len - 1.5].map((sy) => (
                <line key={sy} x1={d.hx - 1} y1={sy} x2={d.hx + d.bar + 1} y2={sy} stroke={INK} strokeWidth={1.5} />
              ))}
              <rect
                x={d.hx}
                y={d.hy}
                width={d.bar}
                height={d.len}
                rx={d.bar / 2}
                fill="#e2e8f0"
                stroke={INK}
                strokeWidth={1.25}
              />
              {d.fy1 === 1 && (
                <rect
                  x={d.hinge === 'left' ? d.x + 3 : d.x + d.w - 11}
                  y={ob.y - 0.5}
                  width={8}
                  height={3}
                  rx={1}
                  fill={INK}
                />
              )}
            </g>
          ))}
          {Array.from({ length: slots }, (_, i) => {
            const sx = cx - ((slots - 1) * 5) / 2 + i * 5;
            return (
              <line
                key={i}
                x1={sx}
                y1={slotY + grille * 0.2}
                x2={sx}
                y2={slotY + grille * 0.75}
                stroke={THIN}
                strokeWidth={1.25}
              />
            );
          })}
          <Txt x={cx} y={top + 14} size={8} weight={700}>
            FRIDGE
          </Txt>
        </g>
      );
    }
    case 'washing_machine': {
      const panel = Math.min(ob.h * 0.16, 16 * (S / 2));
      const bodyH = ob.h - panel;
      const r = Math.min(ob.w, bodyH) * 0.36;
      const cy = ob.y + panel + bodyH / 2;
      return (
        <g>
          {/* Appliance cues (#12): rounded body, a dark control strip with dial and display, a chrome door ring
              around dark glass, and the door's pull. */}
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} rx={4} {...OUTLINE} />
          <rect
            x={ob.x + 3}
            y={ob.y + 3}
            width={ob.w - 6}
            height={panel - 5}
            rx={2}
            fill="#334155"
            stroke={INK}
            strokeWidth={1}
          />
          <circle
            cx={ob.x + ob.w * 0.2}
            cy={ob.y + panel / 2 + 0.5}
            r={Math.min(5, panel / 3)}
            fill="#e2e8f0"
            stroke={INK}
            strokeWidth={1}
          />
          <Display
            cx={ob.x + ob.w * 0.55}
            cy={ob.y + panel / 2 + 0.5}
            w={Math.min(ob.w * 0.28, 22)}
            h={Math.min(panel * 0.4, 7)}
          />
          <circle cx={cx} cy={cy} r={r} fill="#e2e8f0" stroke={INK} strokeWidth={1.75} />
          <circle cx={cx} cy={cy} r={r * 0.78} fill="#475569" stroke={INK} strokeWidth={1} />
          <circle cx={cx - r * 0.25} cy={cy - r * 0.25} r={r * 0.22} fill="#64748b" stroke="none" />
          <rect
            x={cx + r * 0.88}
            y={cy - 6}
            width={4}
            height={12}
            rx={2}
            fill="#e2e8f0"
            stroke={INK}
            strokeWidth={1.25}
          />
        </g>
      );
    }
    case 'under_counter_oven': {
      const { outer, fronts, plinth } = frontsBox(item, ctx);
      const strip = Math.min(fronts.h * 0.16, 22);
      const door = { x: fronts.x, y: fronts.y + strip + REVEAL, w: fronts.w, h: fronts.h - strip - REVEAL };
      const win = { x: door.x + door.w * 0.12, y: door.y + 16, w: door.w * 0.76, h: door.h - 26 };
      return (
        <g>
          <rect x={outer.x} y={outer.y} width={outer.w} height={outer.h - plinth} {...OUTLINE} />
          <Plinth x={outer.x} w={outer.w} bottom={outer.y + outer.h} h={plinth} />
          <rect x={fronts.x} y={fronts.y} width={fronts.w} height={strip} {...LINE} />
          {[0.15, 0.3, 0.7, 0.85].map((f) => (
            <circle
              key={f}
              cx={fronts.x + fronts.w * f}
              cy={fronts.y + strip / 2}
              r={Math.min(3.5, strip / 3)}
              {...LINE}
            />
          ))}
          <Display cx={cx} cy={fronts.y + strip / 2} w={Math.min(fronts.w * 0.28, 26)} h={Math.min(strip * 0.5, 8)} />
          <rect
            x={door.x}
            y={door.y}
            width={door.w}
            height={door.h}
            rx={3}
            fill="#f8fafc"
            stroke={INK}
            strokeWidth={1.25}
          />
          <HBar x0={door.x + door.w * 0.12} x1={door.x + door.w * 0.88} y={door.y + 4} />
          {win.h > 6 && (
            <rect
              x={win.x}
              y={win.y}
              width={win.w}
              height={win.h}
              rx={4}
              fill="#f1f5f9"
              stroke={THIN}
              strokeWidth={1}
            />
          )}
        </g>
      );
    }
    case 'sink': {
      const surface = (ctx.wallHeightCm - item.y - ctx.countertopCm) * S;
      const underside = (ctx.wallHeightCm - item.y) * S;
      const depth = item.height * S;
      const inset = Math.min(4 * S, ob.w / 6);
      const bowls = item.sinkBowls ?? 1;
      const divider = bowls === 2 ? 3 * S : 0;
      const bowlW = (ob.w - 2 * inset - divider) / bowls;
      const faucetX = cx - 6 * S;
      return (
        <g>
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} fill="transparent" />
          {Array.from({ length: bowls }, (_, i) => (
            <path
              key={i}
              d={`M ${ob.x + inset + i * (bowlW + divider)} ${underside} v ${depth - 4} q 0 4 4 4 h ${bowlW - 8} q 4 0 4 -4 v ${-(depth - 4)}`}
              {...HIDDEN}
              stroke={INK}
            />
          ))}
          <line x1={ob.x + inset} y1={surface} x2={ob.x + ob.w - inset} y2={surface} stroke={INK} strokeWidth={2.5} />
          <Txt x={cx} y={underside + depth + 8} size={7.5}>
            SINK
          </Txt>
          {item.hasFaucet && (
            <g>
              <rect
                x={faucetX - 2.5 * S}
                y={surface - 2 * S}
                width={5 * S}
                height={2 * S}
                fill="#ffffff"
                stroke={INK}
                strokeWidth={1.25}
              />
              <path
                d={`M ${faucetX} ${surface - 2 * S} V ${surface - 26 * S} A ${6 * S} ${6 * S} 0 0 1 ${faucetX + 12 * S} ${surface - 26 * S} V ${surface - 20 * S}`}
                fill="none"
                stroke={INK}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <line
                x1={faucetX}
                y1={surface - 14 * S}
                x2={faucetX + 3.5 * S}
                y2={surface - 16 * S}
                stroke={INK}
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      );
    }
    case 'stove': {
      const n = item.burnerCount ?? 4;
      const r = Math.max(2.5, Math.min(ob.h * 0.36, ob.w / n / 3));
      return (
        <g>
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} fill="#ffffff" stroke={INK} strokeWidth={1.75} />
          {Array.from({ length: n }, (_, i) => {
            const bx = ob.x + ((i + 0.5) / n) * ob.w;
            const by = ob.y + ob.h / 2;
            return (
              <g key={i}>
                <circle cx={bx} cy={by} r={r} {...LINE} />
                <line x1={bx - r - 2} y1={by} x2={bx + r + 2} y2={by} {...LINE} />
                <line x1={bx} y1={by - r - 2} x2={bx} y2={by + r + 2} {...LINE} />
              </g>
            );
          })}
          <Txt x={cx} y={ob.y - 7} size={7.5}>
            {{ electric: 'COOKTOP', induction: 'INDUCTION', gas: 'GAS COOKTOP' }[item.cooktopType ?? 'electric']}
          </Txt>
        </g>
      );
    }
    case 'water_bar':
    case 'coffee_machine':
      return <CounterAppliance b={ob} coffee={item.category === 'coffee_machine'} />;
    case 'door': {
      const trim = 2.5 * S;
      const hingeLeft = item.doorHinge !== 'right';
      const leaf = { x: ob.x + REVEAL, y: ob.y + REVEAL, w: ob.w - 2 * REVEAL, h: ob.h - REVEAL };
      const apexX = hingeLeft ? leaf.x : leaf.x + leaf.w;
      const openX = hingeLeft ? leaf.x + leaf.w : leaf.x;
      const handleY = ob.y + ob.h - 105 * S;
      const handleX = hingeLeft ? leaf.x + leaf.w - 6 : leaf.x + 6;
      return (
        <g>
          <path
            d={`M ${ob.x - trim} ${ob.y + ob.h} V ${ob.y - trim} H ${ob.x + ob.w + trim} V ${ob.y + ob.h}`}
            fill="#ffffff"
            stroke={INK}
            strokeWidth={1.5}
          />
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} fill="#ffffff" stroke={INK} strokeWidth={1.75} />
          <rect x={leaf.x} y={leaf.y} width={leaf.w} height={leaf.h} {...LINE} />
          <polyline
            points={`${openX},${leaf.y} ${apexX},${leaf.y + leaf.h / 2} ${openX},${leaf.y + leaf.h}`}
            {...SWING}
          />
          <line
            x1={handleX}
            y1={handleY}
            x2={handleX + (hingeLeft ? -12 : 12)}
            y2={handleY}
            stroke={INK}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <circle cx={handleX} cy={handleY} r={2.5} fill="#ffffff" stroke={INK} strokeWidth={1.25} />
          <Txt x={cx} y={ob.y + 18} size={9} weight={700}>
            DOOR
          </Txt>
          <Txt x={cx} y={ob.y + 30} size={7}>
            {item.doorSwing === 'out' ? 'OPENS OUT' : 'OPENS IN'}
          </Txt>
        </g>
      );
    }
    case 'socket':
    case 'power_socket': {
      const power = item.category === 'power_socket';
      const n = power ? 1 : (item.socketCount ?? 1);
      const cell = ob.w / n;
      const r = Math.min(cell, ob.h) * 0.34;
      return (
        <g>
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} rx={2} fill="#ffffff" stroke={INK} strokeWidth={1.25} />
          {Array.from({ length: n }, (_, i) => {
            const sx = ob.x + cell * (i + 0.5);
            const sy = ob.y + ob.h / 2;
            return (
              <g key={i}>
                <circle
                  cx={sx}
                  cy={sy}
                  r={r}
                  fill={power ? '#fee2e2' : '#f8fafc'}
                  stroke={power ? '#b91c1c' : INK}
                  strokeWidth={power ? 1.5 : 1}
                />
                <circle cx={sx - r * 0.42} cy={sy} r={Math.max(0.8, r * 0.14)} fill={INK} />
                <circle cx={sx + r * 0.42} cy={sy} r={Math.max(0.8, r * 0.14)} fill={INK} />
              </g>
            );
          })}
          {power && (
            <Txt x={cx} y={ob.y - 6} size={6.5} weight={700} fill="#b91c1c">
              16A
            </Txt>
          )}
          <Txt x={cx} y={ob.y + ob.h + 6} size={6}>{`h ${fmt(item.y + item.height / 2)}`}</Txt>
        </g>
      );
    }
    case 'window': {
      const f = Math.min(5 * S, ob.w / 5, ob.h / 5);
      const inner = { x: ob.x + f, y: ob.y + f, w: ob.w - 2 * f, h: ob.h - 2 * f };
      const sill = 2 * S;
      return (
        <g>
          <rect x={ob.x} y={ob.y} width={ob.w} height={ob.h} {...OUTLINE} />
          <rect
            x={inner.x}
            y={inner.y}
            width={inner.w}
            height={inner.h}
            fill="#f1f5f9"
            stroke={INK}
            strokeWidth={1.25}
          />
          <line
            x1={inner.x + inner.w / 2}
            y1={inner.y}
            x2={inner.x + inner.w / 2}
            y2={inner.y + inner.h}
            stroke={INK}
            strokeWidth={1.25}
          />
          <line
            x1={inner.x}
            y1={inner.y + inner.h / 2}
            x2={inner.x + inner.w}
            y2={inner.y + inner.h / 2}
            stroke={INK}
            strokeWidth={1.25}
          />
          {[0, 1].map((col) => (
            <line
              key={col}
              x1={inner.x + (col * inner.w) / 2 + inner.w * 0.08}
              y1={inner.y + inner.h * 0.4}
              x2={inner.x + (col * inner.w) / 2 + inner.w * 0.2}
              y2={inner.y + inner.h * 0.1}
              stroke="#94a3b8"
              strokeWidth={0.75}
            />
          ))}
          <rect
            x={ob.x - 3 * S}
            y={ob.y + ob.h}
            width={ob.w + 6 * S}
            height={sill}
            fill="#ffffff"
            stroke={INK}
            strokeWidth={1.25}
          />
        </g>
      );
    }
  }
}
