import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Copy, Lock, Plus, Trash2, Unlock, X } from 'lucide-react';
import type {
  FridgeType,
  HandleDefaults,
  HandlePosition,
  KitchenItem,
  Room,
  TallZoneConfig,
  TallZoneType,
  WallRun,
} from '../types';
import { defaultHandle, HANDLE_KIND_LABELS, HANDLE_LABELS, handleKind, type HandleKind } from '../lib/handles';
import { wallDirection } from '../lib/outline';
import type { Violation } from '../lib/rules';
import { ProblemsList } from './ProblemsList';
import {
  CATEGORY_LABELS,
  DEPTH_PRESETS,
  equalSplit,
  FRIDGE_TYPE_LABELS,
  FILLER_WIDTH_PRESETS,
  defaultOpenShelves,
  FRIDGE_WIDTHS,
  makeZone,
  SOCKET_HEIGHT_PRESETS,
  socketName,
  socketWidth,
  TALL_ZONE_LABELS,
  WIDTH_PRESETS,
} from '../lib/defaults';
import {
  boxHeight,
  fmt,
  fridgeFrontDiff,
  hasCabinetFronts,
  hasToeKickOption,
  isVegStorage,
  ventDrawers,
  isCounterBearing,
  isElectrical,
  isWallMounted,
  isWallOnly,
  layerOf,
  round1,
} from '../lib/geometry';
import { directionName, runName, t, t as tr } from '../lib/i18n';
import { STOOL_SEAT_CM } from '../lib/plan';
import {
  APPLIANCE_ZONE_CM,
  fitZones,
  isFixedZone,
  MIN_ZONE_CM,
  retypeZone,
  setZoneHeight,
  TOWER_PRESET_LABELS,
  towerPreset,
  zoneHeights,
  type TowerPreset,
} from '../lib/tower';

export function NumField({
  value,
  onChange,
  min,
  max,
  step = 1,
  disabled,
  suffix = 'cm',
  className = '',
  commitOnBlur = false,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  suffix?: string;
  className?: string;
  /** Apply only on Enter / leaving the field, not while typing (for edits that move many things, like the room size). */
  commitOnBlur?: boolean;
}) {
  const [draft, setDraft] = useState(String(round1(value)));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(String(round1(value)));
  }, [value, focused]);

  // While typing, only in-range values are applied; on blur the value is clamped.
  const commit = (s: string, clamp: boolean) => {
    const n = parseFloat(s);
    if (!Number.isFinite(n)) return;
    const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
    if (!clamp && clamped !== n) return;
    if (round1(clamped) !== round1(value)) onChange(round1(clamped));
  };

  return (
    <div className={`relative ${className}`} dir="ltr">
      <input
        type="number"
        className="field pr-8 font-mono disabled:bg-slate-100 disabled:text-slate-400"
        value={draft}
        step={step}
        min={min}
        max={max}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          commit(draft, true);
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          if (!commitOnBlur) commit(e.target.value, false);
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
          {t(suffix)}
        </span>
      )}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-b border-slate-200 px-4 py-3">
    <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-700">{t(title)}</h3>
    <div className="space-y-2.5">{children}</div>
  </section>
);

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <span className="label">{t(label)}</span>
    {children}
  </div>
);

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  render,
}: {
  options: T[];
  value: T | null;
  onChange: (v: T) => void;
  render?: (v: T) => ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button key={String(o)} className={`chip ${o === value ? 'chip-active' : ''}`} onClick={() => onChange(o)}>
          {(() => {
            const shown = render ? render(o) : o;
            return typeof shown === 'string' ? t(shown) : shown;
          })()}
        </button>
      ))}
    </div>
  );
}

/**
 * Door handle position (#18): the project's default for this kind of cabinet, or the cabinet's own choice, which can
 * then become the default for all of them.
 */
function HandleField({
  item,
  defaults,
  onChange,
  onDefault,
}: {
  item: KitchenItem;
  defaults?: HandleDefaults;
  onChange: (patch: Partial<KitchenItem>) => void;
  onDefault?: (kind: HandleKind, pos: HandlePosition) => void;
}) {
  const kind = handleKind(item);
  if (!kind) return null;
  const projectDefault = defaultHandle(kind, defaults);
  const own = item.handlePosition;
  return (
    <Field label="Handle">
      <Chips
        options={['default', 'top', 'middle', 'bottom'] as ('default' | HandlePosition)[]}
        value={own ?? 'default'}
        onChange={(v) => onChange({ handlePosition: v === 'default' ? undefined : v })}
        render={(v) =>
          v === 'default'
            ? t('Default ({pos})', { pos: t(HANDLE_LABELS[projectDefault]).toLowerCase() })
            : HANDLE_LABELS[v]
        }
      />
      {own && own !== projectDefault && onDefault && (
        <button className="mt-1 text-xs text-blue-600 hover:underline" onClick={() => onDefault(kind, own)}>
          {t('Use {pos} for all {kind}', {
            pos: t(HANDLE_LABELS[own]).toLowerCase(),
            kind: t(HANDLE_KIND_LABELS[kind]),
          })}
        </button>
      )}
    </Field>
  );
}

const sum = (xs: number[]) => round1(xs.reduce((s, x) => s + x, 0));

const normalizePcts = (pcts: number[]): number[] => {
  const total = pcts.reduce((s, p) => s + p, 0);
  if (total <= 0) return equalSplit(pcts.length);
  const scaled = pcts.map((p) => round1((p / total) * 100));
  scaled[scaled.length - 1] = round1(100 - sum(scaled.slice(0, -1)));
  return scaled;
};

const DRAWER_PRESETS: { label: string; pcts: (n: number) => number[]; count?: number }[] = [
  { label: 'Equal Split', pcts: (n) => equalSplit(n) },
  { label: '1 Thin + 2 Deep (20/40/40)', pcts: () => [20, 40, 40], count: 3 },
  { label: '2 Thin + 1 Deep (25/25/50)', pcts: () => [25, 25, 50], count: 3 },
];

function SumBadge({ total, onNormalize }: { total: number; onNormalize: () => void }) {
  const ok = Math.abs(total - 100) < 0.05;
  return (
    <div
      className={`flex items-center justify-between rounded px-2 py-1 text-xs ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}
    >
      <span className="font-mono">
        Σ {fmt(total)}% {ok ? '✓' : '≠ 100%'}
      </span>
      {!ok && (
        <button className="font-semibold underline" onClick={onNormalize}>
          {t('Normalize')}
        </button>
      )}
    </div>
  );
}

/**
 * Vegetable storage (#21), base cabinets: a ventilated cupboard (doors), or which drawers are ventilated, for onions,
 * potatoes and other produce that needs air.
 */
function VegField({ item, onChange }: { item: KitchenItem; onChange: (p: Partial<KitchenItem>) => void }) {
  if (item.category !== 'base_cabinet' || item.frontType === 'open') return null;
  if (item.frontType === 'doors')
    return (
      <Field label="Vegetable storage">
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={!!item.ventilated}
            onChange={(e) => onChange({ ventilated: e.target.checked || undefined })}
          />
          {t('Lattice doors (ventilated)')}
        </label>
      </Field>
    );
  const on = ventDrawers(item);
  const toggle = (k: number) => {
    const next = on.includes(k) ? on.filter((x) => x !== k) : [...on, k].sort((a, b) => a - b);
    onChange({ ventDrawers: next.length ? next : undefined });
  };
  return (
    <Field label="Vegetable drawers (lattice front)">
      <div className="flex flex-wrap items-center gap-1">
        {Array.from({ length: item.drawerCount }, (_, k) => (
          <button key={k} className={`chip ${on.includes(k) ? 'chip-active' : ''}`} onClick={() => toggle(k)}>
            {k + 1}
          </button>
        ))}
        <span className="text-xs text-slate-400">{t('1 = top')}</span>
      </div>
    </Field>
  );
}

function DrawerConfig({ item, onChange }: { item: KitchenItem; onChange: (p: Partial<KitchenItem>) => void }) {
  const usable = boxHeight(item);
  const pcts = item.drawerSplitPcts.length === item.drawerCount ? item.drawerSplitPcts : equalSplit(item.drawerCount);
  const setPct = (i: number, v: number) => onChange({ drawerSplitPcts: pcts.map((p, j) => (j === i ? v : p)) });
  return (
    <>
      <Field label="Number of drawers">
        <Chips
          options={[1, 2, 3, 4, 5]}
          value={item.drawerCount}
          onChange={(n) => onChange({ drawerCount: n, drawerSplitPcts: equalSplit(n) })}
        />
      </Field>
      <Field label="Height distribution">
        <div className="flex flex-col gap-1">
          {DRAWER_PRESETS.map((p) => (
            <button
              key={p.label}
              className="chip text-left"
              onClick={() => {
                const n = p.count ?? item.drawerCount;
                onChange({ drawerCount: n, drawerSplitPcts: p.pcts(n) });
              }}
            >
              {t(p.label)}
            </button>
          ))}
        </div>
      </Field>
      <Field label={t('Drawer faces, top → bottom (box {cm} cm)', { cm: fmt(usable) })}>
        <div className="space-y-1">
          {pcts.map((p, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className="w-5 font-mono text-xs text-slate-400">#{i + 1}</span>
              <NumField
                className="flex-1"
                value={p}
                suffix="%"
                min={1}
                max={100}
                step={0.5}
                onChange={(v) => setPct(i, v)}
              />
              <NumField
                className="flex-1"
                value={(p / 100) * usable}
                min={1}
                max={usable}
                step={0.5}
                onChange={(v) => setPct(i, round1((v / usable) * 100))}
              />
            </div>
          ))}
          <SumBadge total={sum(pcts)} onNormalize={() => onChange({ drawerSplitPcts: normalizePcts(pcts) })} />
        </div>
      </Field>
    </>
  );
}

function TallZones({
  item,
  onChange,
  zoneId,
  onZone,
}: {
  item: KitchenItem;
  onChange: (p: Partial<KitchenItem>) => void;
  /** The zone picked in the drawing (or here), highlighted. */
  zoneId?: string | null;
  onZone?: (id: string) => void;
}) {
  const zones = item.tallZones ?? [];
  const box = boxHeight(item);
  const heights = zoneHeights(item);
  const [error, setError] = useState<string | null>(null);
  const cards = useRef(new Map<string, HTMLDivElement>());
  useEffect(() => {
    if (zoneId) cards.current.get(zoneId)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [zoneId]);
  const set = (next: TallZoneConfig[] | string) => {
    if (typeof next === 'string') return setError(next);
    setError(null);
    onChange({ tallZones: next });
  };
  const fit = (next: TallZoneConfig[]) => set(fitZones(next, box));
  const patch = (id: string, p: Partial<TallZoneConfig>) => fit(zones.map((z) => (z.id === id ? { ...z, ...p } : z)));
  const move = (idx: number, dir: 1 | -1) => {
    const next = [...zones];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    set(next);
  };
  const zoneName = (idx: number) =>
    idx === 0
      ? t('Bottom')
      : idx === zones.length - 1
        ? t('Top')
        : zones.length === 3
          ? t('Middle')
          : t('Zone {n}', { n: idx + 1 });
  const flexCount = zones.filter((z) => !isFixedZone(z)).length;

  // Listed top to bottom to match the drawing; the array is stored bottom to top.
  const ordered = zones.map((z, idx) => ({ z, idx })).reverse();
  return (
    <>
      <Field label="Ready-made towers">
        <div className="flex flex-wrap gap-1">
          {(Object.keys(TOWER_PRESET_LABELS) as TowerPreset[]).map((p) => (
            <button key={p} className="chip" onClick={() => set(towerPreset(item, p))}>
              {t(TOWER_PRESET_LABELS[p])}
            </button>
          ))}
        </div>
      </Field>
      {ordered.map(({ z, idx }) => {
        const sizes = APPLIANCE_ZONE_CM[z.type];
        const focused = z.id === zoneId;
        return (
          <div
            key={z.id}
            ref={(el) => {
              if (el) cards.current.set(z.id, el);
              else cards.current.delete(z.id);
            }}
            onClick={() => onZone?.(z.id)}
            className={`space-y-1.5 rounded border p-2 ${focused ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-slate-50'}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                {t('{zone} zone', { zone: zoneName(idx) })}
                <span className="ml-1.5 font-mono font-normal text-slate-500">{fmt(heights[idx])} cm</span>
              </span>
              <div className="flex gap-0.5 text-slate-500">
                <button title={t('Move up')} className="rounded p-0.5 hover:bg-slate-200" onClick={() => move(idx, 1)}>
                  <ArrowUp size={13} />
                </button>
                <button
                  title={t('Move down')}
                  className="rounded p-0.5 hover:bg-slate-200"
                  onClick={() => move(idx, -1)}
                >
                  <ArrowDown size={13} />
                </button>
                <button
                  title={t('Remove zone')}
                  className="rounded p-0.5 hover:bg-red-100 hover:text-red-600 disabled:opacity-30"
                  disabled={zones.length <= 1}
                  onClick={() => fit(zones.filter((x) => x.id !== z.id))}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
            <select
              className="field"
              value={z.type}
              onChange={(e) =>
                fit(zones.map((x) => (x.id === z.id ? retypeZone(x, e.target.value as TallZoneType) : x)))
              }
            >
              {(Object.keys(TALL_ZONE_LABELS) as TallZoneType[]).map((type) => (
                <option key={type} value={type}>
                  {tr(TALL_ZONE_LABELS[type])}
                </option>
              ))}
            </select>
            {sizes ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{t('Opening')}</span>
                <Chips
                  options={sizes}
                  value={sizes.find((h) => Math.abs(h - z.heightCm) < 0.05) ?? null}
                  onChange={(h) => patch(z.id, { heightCm: h })}
                  render={(h) => `${h} cm`}
                />
              </div>
            ) : flexCount > 1 ? (
              <NumField
                value={heights[idx]}
                min={MIN_ZONE_CM}
                max={box}
                step={0.5}
                commitOnBlur
                onChange={(v) => set(setZoneHeight(zones, z.id, v, box))}
              />
            ) : (
              <p className="text-[11px] text-slate-500">{t('Fills the rest of the tower.')}</p>
            )}
            {z.type === 'drawers' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{t('Drawers')}</span>
                <Chips
                  options={[1, 2, 3, 4, 5]}
                  value={z.drawerCount ?? 3}
                  onChange={(n) => patch(z.id, { drawerCount: n })}
                />
              </div>
            )}
            {z.type === 'door' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{t('Front')}</span>
                {/* Hinged doors (1 or 2) or one lift-up flap (#19). */}
                <Chips
                  options={['1', '2', 'flap'] as ('1' | '2' | 'flap')[]}
                  value={z.flap ? 'flap' : (String(z.doorCount ?? 1) as '1' | '2')}
                  onChange={(v) =>
                    patch(
                      z.id,
                      v === 'flap'
                        ? { flap: true, doorCount: undefined }
                        : { flap: undefined, doorCount: v === '2' ? 2 : 1 },
                    )
                  }
                  render={(v) => (v === 'flap' ? 'Flap' : v === '2' ? t('{n} Doors', { n: 2 }) : '1 Door')}
                />
              </div>
            )}
            {(z.type === 'door' || z.type === 'open') && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{t('Shelves')}</span>
                <Chips
                  options={[0, 1, 2, 3, 4, 5]}
                  value={z.shelfCount ?? 0}
                  onChange={(n) => patch(z.id, { shelfCount: n })}
                />
              </div>
            )}
          </div>
        );
      })}
      <button className="btn w-full justify-center" onClick={() => fit([...zones, makeZone('door', 30)])}>
        <Plus size={14} /> {t('Add zone on top')}
      </button>
      {error && <p className="rounded bg-red-50 px-2 py-1 text-xs text-red-700">{error}</p>}
      <p className="text-[11px] text-slate-400">
        {t('Appliances keep their real size. Drag the lines between zones in the drawing to resize them.')}
      </p>
    </>
  );
}

/** Where the fridge's front is compared with the cabinet fronts of its wall (#23). */
function FridgeFront({
  wall,
  item,
  onUpdateWall,
}: {
  wall: WallRun;
  item: KitchenItem;
  onUpdateWall?: (patch: Partial<WallRun>) => void;
}) {
  const diff = fridgeFrontDiff(wall, item);
  if (diff === null) return null;
  const cm = fmt(Math.abs(diff));
  const offset = round1((wall.wallOffsetCm ?? 0) + diff);
  return (
    <div data-fridge-front={diff}>
      <span className="label">{t('Front')}</span>
      <p className={`text-xs ${diff > 0.5 ? 'font-semibold text-amber-700' : 'text-slate-600'}`}>
        {Math.abs(diff) <= 0.5
          ? t('Flush with the cabinet fronts')
          : diff > 0
            ? t('Sticks out {cm} cm past the cabinet fronts', { cm })
            : t('Sits back {cm} cm from the cabinet fronts', { cm })}
      </p>
      {wall.kind === 'wall' &&
        diff > 0.5 &&
        offset <= 50 &&
        (onUpdateWall ? (
          <button
            className="btn mt-1.5"
            data-line-up={offset}
            title={t('Moves all cabinets on this wall {cm} cm from the wall; the fridge stays against it.', {
              cm: fmt(offset),
            })}
            onClick={() => onUpdateWall({ wallOffsetCm: offset })}
          >
            {t('Line up: cabinets {cm} cm from the wall', { cm: fmt(offset) })}
          </button>
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">
            {t('To line it up, set this wall\'s "From wall" to {cm} cm (in the bar above).', { cm: fmt(offset) })}
          </p>
        ))}
    </div>
  );
}

interface Props {
  wall: WallRun;
  walls: WallRun[];
  room: Room;
  item: KitchenItem;
  onChange: (patch: Partial<KitchenItem>) => void;
  onMoveToWall: (wallId: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** Rule violations involving this item. */
  problems: Violation[];
  onFix: (v: Violation) => void;
  /** Silence one of the element's warnings (#16). */
  onSilence?: (v: Violation) => void;
  /** Tall cabinet (#17): the zone picked in the drawing, and picking one here. */
  zoneId?: string | null;
  onZone?: (id: string) => void;
  /** The project's door handle positions, and making one the default for a kind of cabinet (#18). */
  handleDefaults?: HandleDefaults;
  onHandleDefault?: (kind: HandleKind, pos: HandlePosition) => void;
  /** Change the element's wall (#23: the fridge's "Line up" sets the wall's distance from the wall). */
  onUpdateWall?: (patch: Partial<WallRun>) => void;
}

export function Inspector({
  wall,
  walls,
  room,
  item,
  onChange,
  onMoveToWall,
  onDuplicate,
  onDelete,
  problems,
  onFix,
  onSilence,
  zoneId,
  onZone,
  handleDefaults,
  onHandleDefault,
  onUpdateWall,
}: Props) {
  const [yUnlocked, setYUnlocked] = useState(false);
  useEffect(() => setYUnlocked(false), [item.id]);
  const layer = layerOf(item.category);
  const widthPresets = item.category === 'filler' ? FILLER_WIDTH_PRESETS : WIDTH_PRESETS;
  const fromRight = round1(wall.widthCm - item.x - item.width);
  const maxX = Math.max(0, wall.widthCm - item.width);

  return (
    <div>
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
          {t(CATEGORY_LABELS[item.category])}
        </div>
        <input
          className="field mt-1.5"
          placeholder={t('Label (optional, e.g. B1)')}
          value={item.label ?? ''}
          onChange={(e) => onChange({ label: e.target.value || undefined })}
        />
        {problems.length > 0 && (
          <div className="mt-3">
            <ProblemsList
              violations={problems}
              title="Problems with this element"
              onFix={onFix}
              onSilence={onSilence}
            />
          </div>
        )}
      </div>

      <Section title="Position & Size">
        <Field label="Wall / run">
          <select className="field" value={wall.id} onChange={(e) => onMoveToWall(e.target.value)}>
            {walls
              .filter(
                (w) =>
                  !w.removed &&
                  (!isWallOnly(item.category) || w.kind !== 'island') &&
                  // Chairs belong at an island (review finding R19).
                  (item.category !== 'stool' || w.kind === 'island'),
              )
              .map((w) => (
                <option key={w.id} value={w.id}>
                  {runName(w.name)} ·{' '}
                  {w.kind === 'wall'
                    ? directionName(wallDirection(room, w))
                    : w.kind === 'partition'
                      ? t('Partition')
                      : t('Island')}
                </option>
              ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="X from left">
            <NumField value={item.x} min={0} max={maxX} onChange={(x) => onChange({ x })} />
          </Field>
          <Field label="From right wall">
            <NumField
              value={fromRight}
              min={0}
              max={maxX}
              onChange={(v) => onChange({ x: round1(wall.widthCm - item.width - v) })}
            />
          </Field>
        </div>
        {!isElectrical(item.category) && (
          <Field label="Y elevation (from floor)">
            {item.category === 'door' ? (
              <div className="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-500">
                {t('0 cm · doors stand on the floor')}
              </div>
            ) : layer === 'upper' ? (
              <NumField
                value={item.y}
                min={0}
                max={Math.max(0, wall.heightCm - item.height)}
                onChange={(y) => onChange({ y })}
              />
            ) : layer === 'counter' ? (
              <div className="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-500">
                {t('{cm} cm · auto-snapped to countertop', { cm: fmt(item.y) })}
              </div>
            ) : (
              <div className="flex gap-1.5">
                <NumField
                  className="flex-1"
                  value={item.y}
                  min={0}
                  max={wall.heightCm - item.height}
                  disabled={!yUnlocked}
                  onChange={(y) => onChange({ y })}
                />
                <button
                  className="btn"
                  title={yUnlocked ? t('Lock to floor (Y = 0)') : t('Unlock elevation')}
                  onClick={() => {
                    if (yUnlocked) onChange({ y: 0 });
                    setYUnlocked(!yUnlocked);
                  }}
                >
                  {yUnlocked ? <Unlock size={14} /> : <Lock size={14} />}
                </button>
              </div>
            )}
          </Field>
        )}
        {!isElectrical(item.category) && (
          <>
            <Field label="Width">
              <Chips
                options={widthPresets}
                value={widthPresets.includes(item.width) ? item.width : null}
                onChange={(width) => onChange({ width })}
              />
              <NumField
                className="mt-1.5"
                value={item.width}
                min={item.category === 'filler' ? 1 : 5}
                max={wall.widthCm}
                onChange={(width) => onChange({ width })}
              />
            </Field>
            <Field
              label={
                item.category === 'sink' ? 'Basin depth (vertical)' : item.category === 'shelf' ? 'Thickness' : 'Height'
              }
            >
              <NumField value={item.height} min={1} max={wall.heightCm} onChange={(height) => onChange({ height })} />
            </Field>
          </>
        )}
        {!isWallMounted(item.category) && (
          <Field label="Depth from wall (plan)">
            <Chips
              options={DEPTH_PRESETS}
              value={DEPTH_PRESETS.includes(item.depth) ? item.depth : null}
              onChange={(depth) => onChange({ depth })}
            />
            <NumField
              className="mt-1.5"
              value={item.depth}
              min={5}
              max={150}
              onChange={(depth) => onChange({ depth })}
            />
          </Field>
        )}
        {hasToeKickOption(item.category) && (
          <Field label="Toe-kick (plinth)">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={item.hasToeKick}
                  onChange={(e) => onChange({ hasToeKick: e.target.checked })}
                />
                {t('Enabled')}
              </label>
              <NumField
                className="flex-1"
                value={item.toeKickHeight}
                min={1}
                max={item.height - 5}
                disabled={!item.hasToeKick}
                onChange={(toeKickHeight) => onChange({ toeKickHeight })}
              />
            </div>
          </Field>
        )}
        {isCounterBearing(item.category) && (
          <Field label="Countertop">
            <label className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={!item.noCountertop}
                onChange={(e) => onChange({ noCountertop: e.target.checked ? undefined : true })}
              />
              {t('Has countertop')}
            </label>
          </Field>
        )}
      </Section>

      {hasCabinetFronts(item.category) && (
        <Section title="Cabinet Fronts">
          <Chips
            options={['doors', 'drawers', 'open'] as KitchenItem['frontType'][]}
            value={item.frontType}
            onChange={(frontType) =>
              onChange(
                frontType === 'open' && item.shelfCount === undefined
                  ? { frontType, shelfCount: defaultOpenShelves(item.category) }
                  : { frontType },
              )
            }
            render={(v) => ({ doors: 'Doors', drawers: 'Drawers', open: 'Open' })[v]}
          />
          {item.frontType === 'drawers' ? (
            <DrawerConfig item={item} onChange={onChange} />
          ) : (
            <>
              {item.frontType === 'doors' && (
                <Field label="Doors">
                  <Chips
                    options={[1, 2] as (1 | 2)[]}
                    value={item.doorCount}
                    onChange={(doorCount) => onChange({ doorCount })}
                    render={(n) => (n > 1 ? t('{n} Doors', { n }) : t('1 Door'))}
                  />
                </Field>
              )}
              {item.frontType === 'doors' && item.doorCount === 1 && (
                <Field label="Door hinge side">
                  <Chips
                    options={['left', 'right'] as ('left' | 'right')[]}
                    value={item.doorHinge ?? 'left'}
                    onChange={(doorHinge) => onChange({ doorHinge })}
                    render={(v) => (v === 'left' ? 'Left' : 'Right')}
                  />
                </Field>
              )}
              {item.frontType === 'doors' && (
                <HandleField item={item} defaults={handleDefaults} onChange={onChange} onDefault={onHandleDefault} />
              )}
              {!isVegStorage(item) && (
                <Field label="Shelves inside">
                  <Chips
                    options={[0, 1, 2, 3, 4, 5]}
                    value={item.shelfCount ?? 0}
                    onChange={(shelfCount) => onChange({ shelfCount: shelfCount || undefined })}
                  />
                </Field>
              )}
            </>
          )}
          <VegField item={item} onChange={onChange} />
        </Section>
      )}

      {item.category === 'tall_cabinet' && (
        <Section title={t('Tower zones (box {cm} cm)', { cm: fmt(boxHeight(item)) })}>
          <TallZones item={item} onChange={onChange} zoneId={zoneId} onZone={onZone} />
          {item.tallZones?.some((z) => z.type === 'door' && !z.flap) && (
            <HandleField item={item} defaults={handleDefaults} onChange={onChange} onDefault={onHandleDefault} />
          )}
          {item.tallZones?.some((z) => z.type === 'door' && !z.flap && z.doorCount !== 2) && (
            <Field label="Door hinge side">
              <Chips
                options={['left', 'right'] as ('left' | 'right')[]}
                value={item.doorHinge ?? 'left'}
                onChange={(doorHinge) => onChange({ doorHinge })}
                render={(v) => (v === 'left' ? 'Left' : 'Right')}
              />
            </Field>
          )}
        </Section>
      )}

      {item.category === 'sink' && (
        <Section title="Sink">
          <Field label="Bowls">
            <Chips
              options={[1, 2] as (1 | 2)[]}
              value={item.sinkBowls ?? 1}
              onChange={(sinkBowls) => onChange({ sinkBowls })}
              render={(n) => (n > 1 ? t('{n} Bowls', { n }) : t('1 Bowl'))}
            />
          </Field>
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={item.hasFaucet ?? true}
              onChange={(e) => onChange({ hasFaucet: e.target.checked })}
            />
            {t('Show faucet')}
          </label>
        </Section>
      )}

      {isElectrical(item.category) && (
        <Section title="Electrical">
          {item.category === 'socket' && (
            <Field label="Outlets on the plate">
              <Chips
                options={[1, 2, 3, 4] as (1 | 2 | 3 | 4)[]}
                value={item.socketCount ?? 1}
                onChange={(n) => onChange({ socketCount: n, width: socketWidth(n) })}
                render={(n) => ['Single', 'Double', 'Triple', 'Quadruple'][n - 1]}
              />
            </Field>
          )}
          <Field label="Centre height (from floor)">
            <Chips
              options={SOCKET_HEIGHT_PRESETS}
              value={SOCKET_HEIGHT_PRESETS.find((h) => Math.abs(h - (item.y + item.height / 2)) < 0.05) ?? null}
              onChange={(c) => onChange({ y: round1(c - item.height / 2) })}
            />
            <NumField
              className="mt-1.5"
              value={item.y + item.height / 2}
              min={item.height / 2}
              max={wall.heightCm - item.height / 2}
              onChange={(c) => onChange({ y: round1(c - item.height / 2) })}
            />
          </Field>
          <p className="font-mono text-[11px] text-slate-400">
            {t(socketName(item))} · {t('plate {w} × {h} cm', { w: fmt(item.width), h: fmt(item.height) })}
          </p>
        </Section>
      )}

      {item.category === 'door' && (
        <Section title="Door">
          <Field label="Hinge side (seen from inside the room)">
            <Chips
              options={['left', 'right'] as ('left' | 'right')[]}
              value={item.doorHinge ?? 'left'}
              onChange={(doorHinge) => onChange({ doorHinge })}
              render={(v) => (v === 'left' ? 'Left' : 'Right')}
            />
          </Field>
          <Field label="Opens">
            <Chips
              options={['in', 'out'] as ('in' | 'out')[]}
              value={item.doorSwing ?? 'in'}
              onChange={(doorSwing) => onChange({ doorSwing })}
              render={(v) => (v === 'in' ? 'Into the room' : 'Out of the room')}
            />
          </Field>
        </Section>
      )}

      {item.category === 'fridge' && (
        <Section title="Fridge">
          <Field label="Type">
            <Chips
              options={Object.keys(FRIDGE_TYPE_LABELS) as FridgeType[]}
              value={item.fridgeType ?? 'side_by_side'}
              onChange={(fridgeType) => {
                // Follow the type's default width unless the width was changed by hand.
                const atDefault = item.width === FRIDGE_WIDTHS[item.fridgeType ?? 'side_by_side'];
                onChange({ fridgeType, ...(atDefault ? { width: FRIDGE_WIDTHS[fridgeType] } : {}) });
              }}
              render={(t) => FRIDGE_TYPE_LABELS[t]}
            />
          </Field>
          {item.fridgeType === 'top_bottom' && (
            <Field label="Hinges (doors open towards the other side)">
              <Chips
                options={['left', 'right'] as const}
                value={item.doorHinge ?? 'left'}
                onChange={(doorHinge) => onChange({ doorHinge })}
                render={(h) => (h === 'left' ? 'Left' : 'Right')}
              />
            </Field>
          )}
          <FridgeFront wall={wall} item={item} onUpdateWall={onUpdateWall} />
        </Section>
      )}

      {item.category === 'stool' && (
        <Section title="Stool">
          <Field label="Type">
            <Chips
              options={['bar', 'counter'] as const}
              value={item.stoolType ?? 'bar'}
              onChange={(stoolType) => onChange({ stoolType, height: STOOL_SEAT_CM[stoolType] })}
              render={(v) => (v === 'bar' ? 'Bar (seat 75)' : 'Counter (seat 65)')}
            />
          </Field>
        </Section>
      )}

      {item.category === 'dishwasher' && (
        <Section title="Dishwasher">
          <Field label="Front">
            <Chips
              options={['integrated', 'visible'] as const}
              value={item.dishwasherFront ?? 'integrated'}
              onChange={(dishwasherFront) => onChange({ dishwasherFront })}
              render={(v) => (v === 'integrated' ? 'Integrated (cabinet front)' : 'Visible (stainless)')}
            />
          </Field>
        </Section>
      )}

      {item.category === 'stove' && (
        <Section title="Cooktop">
          <Field label="Burners">
            <Chips
              options={[4, 5] as (4 | 5)[]}
              value={item.burnerCount ?? 4}
              onChange={(burnerCount) => onChange({ burnerCount })}
            />
          </Field>
          <Field label="Type">
            <Chips
              options={['electric', 'induction', 'gas'] as const}
              value={item.cooktopType ?? 'electric'}
              onChange={(cooktopType) => onChange({ cooktopType })}
              render={(k) => ({ electric: 'Electric', induction: 'Induction', gas: 'Gas' })[k]}
            />
          </Field>
        </Section>
      )}

      <Section title="Actions">
        <div className="flex gap-2">
          <button className="btn flex-1 justify-center" onClick={onDuplicate}>
            <Copy size={14} /> {t('Duplicate')}
          </button>
          <button className="btn flex-1 justify-center border-red-300 text-red-600 hover:bg-red-50" onClick={onDelete}>
            <Trash2 size={14} /> {t('Delete')}
          </button>
        </div>
        <p className="text-[11px] text-slate-400">
          {t('Del / Backspace deletes · Arrow keys nudge 1 cm (Shift = 10 cm)')}
        </p>
      </Section>
    </div>
  );
}
