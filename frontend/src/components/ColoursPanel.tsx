import { useEffect, useState, type ReactNode } from 'react';
import { Lightbulb, Palette as PaletteIcon, RotateCcw } from 'lucide-react';
import type { KitchenItem, Paint, ProjectColours, ProjectData, TextureKind } from '../types';
import { CATEGORY_LABELS } from '../lib/defaults';
import { fmt } from '../lib/geometry';
import {
  isPaintable,
  cabinetPaint,
  frontParts,
  PALETTE,
  partPaint,
  partPatch,
  samePaint,
  type Area,
  type ColourKey,
  paintOf,
  backsplashPaint,
  backsplashHeight,
  BACKSPLASH_HEIGHTS,
  hasBacksplash,
  doorStyle,
  DEFAULT_PAINTS,
  HANDLE_FINISHES,
  handleFinish,
  ledStrips,
  pendants,
  TEXTURE_LABELS,
  TEXTURES_FOR,
} from '../lib/colours';
import { runName, t } from '../lib/i18n';
import { Chips } from './Inspector';

/** What the Colours mode is painting (#24): an area, or a cabinet (and one of its fronts). */
export type ColourTarget = { area: Area } | { runId: string; itemId: string; part?: number } | null;

type Key = ColourKey;
/** The dock's tabs, each with its own panel: the picked cabinet, the kitchen colours, style and lighting. */
type Tab = 'item' | Key | 'style' | 'lighting';

const ROWS: { key: Key; label: string }[] = [
  { key: 'countertop', label: 'Countertop' },
  { key: 'floor', label: 'Floor' },
  { key: 'walls', label: 'Walls' },
  { key: 'backsplash', label: 'Backsplash' },
  { key: 'cabinets', label: 'All cabinets' },
];

const paintName = (p: Paint) => {
  const named = PALETTE.find((c) => c.hex.toLowerCase() === p.hex.toLowerCase());
  const texture = p.texture ? ` · ${t(TEXTURE_LABELS[p.texture])}` : '';
  return `${named ? t(named.name) : p.hex}${texture}${p.finish === 'gloss' ? ` · ${t('gloss')}` : ''}`;
};

/** A paint with only the fields that differ from plain matte, so stored colours stay small. */
const cleanPaint = (p: Paint): Paint => ({
  hex: p.hex,
  ...(p.finish === 'gloss' ? { finish: 'gloss' as const } : {}),
  ...(p.texture ? { texture: p.texture } : {}),
});

const Swatch = ({ paint, size = 18 }: { paint: Paint; size?: number }) => (
  <span
    className="inline-block shrink-0 rounded border border-slate-300"
    style={{ width: size, height: size, background: paint.hex }}
  />
);

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t(title)}</span>
    {children}
  </div>
);

/** Large swatches, a free colour picker, matte / gloss and the material looks, laid out side by side. */
export function PaintPicker({
  value,
  onChange,
  onReset,
  resetLabel,
  textures = [],
}: {
  value: Paint;
  onChange: (p: Paint) => void;
  /** Shown when the colour is set here (not inherited): go back to the inherited one. */
  onReset?: () => void;
  resetLabel?: string;
  /** Material looks offered besides plain colour (#25): wood, marble, tiles… tinted with the colour. */
  textures?: TextureKind[];
}) {
  const finish = value.finish ?? 'matte';
  const set = (p: Partial<Paint>) => onChange(cleanPaint({ ...value, ...p }));
  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-3" data-paint={value.hex}>
      <div className="grid grid-cols-8 gap-2">
        {PALETTE.map((c) => (
          <button
            key={c.hex}
            title={t(c.name)}
            aria-label={t(c.name)}
            className={`h-11 w-11 rounded-md border shadow-sm transition-transform hover:scale-105 ${c.hex.toLowerCase() === value.hex.toLowerCase() ? 'border-blue-600 ring-2 ring-blue-500 ring-offset-1' : 'border-slate-300 hover:border-slate-500'}`}
            style={{ background: c.hex }}
            onClick={() => set({ hex: c.hex })}
          />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <Group title="Any colour">
          <input
            type="color"
            className="h-11 w-20 cursor-pointer rounded-md border border-slate-300 bg-white p-1"
            value={value.hex}
            aria-label={t('Any colour')}
            onChange={(e) => set({ hex: e.target.value })}
          />
        </Group>
        <Chips
          options={['matte', 'gloss'] as ('matte' | 'gloss')[]}
          value={finish}
          onChange={(f) => set({ finish: f })}
          render={(f) => (f === 'matte' ? 'Matte' : 'Gloss')}
        />
      </div>
      {textures.length > 0 && (
        <Group title="Material">
          <div className="flex max-w-[16rem] flex-wrap gap-1" data-textures>
            {[undefined, ...textures].map((k) => (
              <button
                key={k ?? 'plain'}
                className={`chip ${value.texture === k ? 'chip-active' : ''}`}
                onClick={() => set({ texture: k })}
              >
                {k ? t(TEXTURE_LABELS[k]) : t('Plain')}
              </button>
            ))}
          </div>
        </Group>
      )}
      {onReset && (
        <button
          className="inline-flex items-center gap-1 self-end text-xs text-blue-600 hover:underline"
          onClick={onReset}
        >
          <RotateCcw size={12} /> {t(resetLabel ?? 'Back to the default')}
        </button>
      )}
    </div>
  );
}

const partLabel = (kind: string, n: number, total: number) => (total > 1 ? `${t(kind)} ${n}` : t(kind));

/**
 * The Colours mode's dock along the bottom of the page (#24, #25): a row of tabs — the picked cabinet, each kitchen
 * colour, style and lighting — each opening its own panel below.
 */
export function ColoursPanel({
  data,
  target,
  onTarget,
  onColours,
  onItem,
}: {
  data: ProjectData;
  target: ColourTarget;
  onTarget: (t: ColourTarget) => void;
  onColours: (patch: Partial<ProjectColours>) => void;
  onItem: (itemId: string, patch: Partial<KitchenItem>) => void;
}) {
  const run = target && 'itemId' in target ? data.walls.find((w) => w.id === target.runId) : undefined;
  const item = target && 'itemId' in target ? run?.items.find((i) => i.id === target.itemId) : undefined;
  const hasItem = !!(run && item && isPaintable(item));

  const [tab, setTab] = useState<Tab>(hasItem ? 'item' : target && 'area' in target ? target.area : 'cabinets');
  // A pick in 3D opens its panel, also a second click on the same surface (a pick is a new object).
  useEffect(() => {
    if (target && 'area' in target) setTab(target.area);
    else if (target && 'itemId' in target) setTab('item');
  }, [target]);
  const shown: Tab = tab === 'item' && !hasItem ? 'cabinets' : tab;

  const choose = (next: Tab) => {
    setTab(next);
    if (next !== 'item' && next !== 'cabinets' && next !== 'style' && next !== 'lighting') onTarget({ area: next });
  };

  const tabButton = (id: Tab, label: string, aside: ReactNode, sub?: string) => (
    <button
      key={id}
      role="tab"
      aria-selected={shown === id}
      data-colour-tab={id}
      className={`flex min-w-0 shrink-0 items-center gap-2 rounded-t-md border border-b-0 px-3 py-2 text-left text-sm ${shown === id ? 'border-slate-300 bg-white font-semibold text-slate-800' : 'border-transparent text-slate-600 hover:bg-white/70'}`}
      onClick={() => choose(id)}
    >
      {aside}
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate">{label}</span>
        {sub && <span className="truncate text-[11px] font-normal text-slate-400">{sub}</span>}
      </span>
    </button>
  );

  return (
    <div className="shrink-0 border-t border-slate-300 bg-white" data-testid="colours-panel">
      <div className="flex items-end gap-1 overflow-x-auto border-b border-slate-300 bg-slate-100 px-3 pt-2">
        {hasItem &&
          tabButton(
            'item',
            t(CATEGORY_LABELS[item!.category]),
            <Swatch paint={cabinetPaint(data.colours, item!)} />,
            `${fmt(item!.width)} cm · ${runName(run!.name)}`,
          )}
        {ROWS.map(({ key, label }) => {
          const missing = key === 'backsplash' && !hasBacksplash(data.colours);
          const value =
            key === 'backsplash'
              ? (backsplashPaint(data.colours) ?? paintOf(data.colours, key))
              : paintOf(data.colours, key);
          return tabButton(
            key,
            t(label),
            missing ? (
              <span className="h-[18px] w-[18px] rounded border border-dashed border-slate-400" />
            ) : (
              <Swatch paint={value} />
            ),
            missing ? t('None') : key === 'backsplash' ? backsplashSummary(data.colours) : paintName(value),
          );
        })}
        {tabButton('style', t('Style'), <PaletteIcon size={16} className="text-slate-500" />)}
        {tabButton('lighting', t('Lighting'), <Lightbulb size={16} className="text-slate-500" />)}
      </div>
      <div className="max-h-[40vh] overflow-y-auto px-4 py-3" role="tabpanel" data-colour-row={shown}>
        {shown === 'item' && hasItem && (
          <CabinetColours data={data} item={item!} target={target} onTarget={onTarget} onItem={onItem} />
        )}
        {(ROWS.map((r) => r.key) as Tab[]).includes(shown) && (
          <AreaColours data={data} k={shown as Key} onColours={onColours} />
        )}
        {shown === 'style' && <StylePanel colours={data.colours} onColours={onColours} />}
        {shown === 'lighting' && <LightingPanel colours={data.colours} onColours={onColours} />}
      </div>
    </div>
  );
}

/** One kitchen colour: the countertop, floor, walls, backsplash or all the cabinets. */
function AreaColours({
  data,
  k,
  onColours,
}: {
  data: ProjectData;
  k: Key;
  onColours: (patch: Partial<ProjectColours>) => void;
}) {
  if (k === 'backsplash') return <BacksplashPanel colours={data.colours} onColours={onColours} />;
  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
      <PaintPicker
        value={paintOf(data.colours, k)}
        textures={TEXTURES_FOR[k]}
        onChange={(p) => onColours({ [k]: p })}
        onReset={data.colours?.[k] ? () => onColours({ [k]: undefined }) : undefined}
      />
      {k === 'cabinets' && (
        <p className="text-[11px] text-slate-400">{t('Cabinets with a colour of their own keep it.')}</p>
      )}
    </div>
  );
}

/** The backsplash tab's subtitle: its colour (or "like the countertop") and height. */
function backsplashSummary(c: ProjectColours | undefined) {
  const h = backsplashHeight(c);
  const colour = c?.backsplashOwn ? paintName(c.backsplash!) : t('Like the countertop');
  return `${colour} · ${h ? `${fmt(h)} cm` : t('full height')}`;
}

/**
 * The backsplash (#25; owner, 2026-12-16): its height, and its colour — the countertop's colour and material by
 * default, or a colour of its own.
 */
function BacksplashPanel({
  colours,
  onColours,
}: {
  colours: ProjectColours | undefined;
  onColours: (patch: Partial<ProjectColours>) => void;
}) {
  if (!hasBacksplash(colours))
    return (
      <div className="flex items-center gap-4">
        <p className="text-sm text-slate-500">{t('Covers the wall between the countertop and the wall cabinets.')}</p>
        <button className="btn" onClick={() => onColours({ backsplash: DEFAULT_PAINTS.backsplash })}>
          {t('Add a backsplash')}
        </button>
      </div>
    );
  const own = !!colours?.backsplashOwn;
  const height = backsplashHeight(colours);
  const counter = paintOf(colours, 'countertop');
  return (
    <div className="flex flex-wrap items-start gap-x-10 gap-y-4" data-testid="backsplash-panel">
      <Group title="Height">
        <div className="flex flex-wrap items-center gap-1">
          {BACKSPLASH_HEIGHTS.map((h) => (
            <button
              key={h}
              className={`chip ${height === h ? 'chip-active' : ''}`}
              onClick={() => onColours({ backsplashHeightCm: h })}
            >
              {fmt(h)} cm
            </button>
          ))}
          <button
            className={`chip ${height === null ? 'chip-active' : ''}`}
            onClick={() => onColours({ backsplashHeightCm: undefined })}
          >
            {t('Up to the wall cabinets')}
          </button>
        </div>
        <label className="flex items-center gap-2 whitespace-nowrap text-xs text-slate-600">
          {t('Other height')}
          <input
            type="number"
            min={1}
            max={200}
            className="field font-mono"
            style={{ width: '5rem' }}
            aria-label={t('Backsplash height (cm)')}
            value={height ?? ''}
            placeholder="—"
            onChange={(e) => {
              const v = Number(e.target.value);
              onColours({ backsplashHeightCm: e.target.value === '' ? undefined : Math.min(200, Math.max(1, v)) });
            }}
          />
          cm
        </label>
        <p className="max-w-[16rem] text-[11px] text-slate-400">
          {t('Measured from the countertop; it always stops under the wall cabinets, the hood and windows.')}
        </p>
      </Group>
      <Group title="Colour">
        <div className="flex gap-1">
          <button
            className={`chip ${own ? '' : 'chip-active'}`}
            onClick={() => onColours({ backsplashOwn: undefined })}
          >
            <Swatch paint={counter} size={10} /> {t('Like the countertop')}
          </button>
          <button className={`chip ${own ? 'chip-active' : ''}`} onClick={() => onColours({ backsplashOwn: true })}>
            {t('Own colour')}
          </button>
        </div>
        {!own && (
          <p className="text-xs text-slate-500">{t('Follows the countertop: {name}', { name: paintName(counter) })}</p>
        )}
      </Group>
      {own && (
        <PaintPicker
          value={colours!.backsplash!}
          textures={TEXTURES_FOR.backsplash}
          onChange={(p) => onColours({ backsplash: p })}
        />
      )}
      <button
        className="self-end text-xs text-red-600 hover:underline"
        onClick={() => onColours({ backsplash: undefined, backsplashOwn: undefined, backsplashHeightCm: undefined })}
      >
        {t('Remove the backsplash')}
      </button>
    </div>
  );
}

/** Door style and handle finish (#25), set once for the whole kitchen. */
function StylePanel({
  colours,
  onColours,
}: {
  colours: ProjectColours | undefined;
  onColours: (patch: Partial<ProjectColours>) => void;
}) {
  const handles = handleFinish(colours);
  return (
    <div className="flex flex-wrap gap-x-12 gap-y-4" data-testid="colours-style">
      <Group title="Door style">
        <div className="flex gap-2">
          {(['flat', 'shaker'] as const).map((s) => (
            <button
              key={s}
              className={`flex w-24 flex-col items-center gap-1.5 rounded-md border p-2 text-sm ${doorStyle(colours) === s ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-300 hover:border-slate-500'}`}
              onClick={() => onColours({ doorStyle: s })}
            >
              {/* A small door: plain, or a frame around a recessed panel. */}
              <span className="flex h-12 w-9 items-center justify-center rounded-sm border-2 border-slate-400 bg-slate-50">
                {s === 'shaker' && <span className="h-8 w-5 rounded-[1px] border border-slate-400 bg-white" />}
              </span>
              {s === 'flat' ? t('Flat') : t('Shaker')}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Handles">
        <div className="flex flex-wrap gap-2">
          {HANDLE_FINISHES.map((h) => (
            <button
              key={h.id}
              className={`flex w-28 flex-col items-center gap-1.5 rounded-md border p-2 text-sm ${handles === h.id ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-300 hover:border-slate-500'}`}
              onClick={() => onColours({ handles: h.id })}
            >
              <span
                className="h-11 w-11 rounded-md border border-slate-300 shadow-inner"
                style={{ background: h.hex }}
              />
              {t(h.label)}
            </button>
          ))}
        </div>
      </Group>
    </div>
  );
}

/** LED strips and pendant lamps (#25). */
function LightingPanel({
  colours,
  onColours,
}: {
  colours: ProjectColours | undefined;
  onColours: (patch: Partial<ProjectColours>) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3 text-sm text-slate-700" data-testid="colours-light">
      <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2.5 hover:border-slate-500">
        <input
          type="checkbox"
          checked={ledStrips(colours)}
          onChange={(e) => onColours({ ledStrips: e.target.checked })}
        />
        {t('LED strips under the wall cabinets')}
      </label>
      <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2.5 hover:border-slate-500">
        <input
          type="checkbox"
          checked={pendants(colours)}
          onChange={(e) => onColours({ pendants: e.target.checked })}
        />
        {t('Pendant lights over the island')}
      </label>
    </div>
  );
}

/** The picked cabinet: the whole cabinet's colour, and each door / drawer on its own. */
function CabinetColours({
  data,
  item,
  target,
  onTarget,
  onItem,
}: {
  data: ProjectData;
  item: KitchenItem;
  target: ColourTarget;
  onTarget: (t: ColourTarget) => void;
  onItem: (itemId: string, patch: Partial<KitchenItem>) => void;
}) {
  if (!target || !('itemId' in target)) return null;
  const parts = frontParts(item, data.handleDefaults);
  const totals = parts.reduce<Record<string, number>>((s, p) => ({ ...s, [p.kind]: (s[p.kind] ?? 0) + 1 }), {});
  const part = parts.find((p) => p.index === target.part);
  const own = Object.keys(item.partColours ?? {}).filter((k) => parts.some((p) => String(p.index) === k)).length;
  const whole = cabinetPaint(data.colours, item);
  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-3" data-colour-item={item.id}>
      <div className="flex w-56 flex-col gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {t(CATEGORY_LABELS[item.category])}
          {item.label ? ` · ${item.label}` : ''}
        </span>
        {parts.length > 1 && (
          <div className="flex flex-wrap gap-1">
            <button
              className={`chip ${part ? '' : 'chip-active'}`}
              onClick={() => onTarget({ runId: target.runId, itemId: item.id })}
            >
              {t('Whole cabinet')}
            </button>
            {parts.map((p) => (
              <button
                key={p.index}
                className={`chip ${part?.index === p.index ? 'chip-active' : ''}`}
                onClick={() => onTarget({ runId: target.runId, itemId: item.id, part: p.index })}
              >
                <Swatch paint={partPaint(data.colours, item, p.index)} size={10} />{' '}
                {partLabel(p.kind, p.n, totals[p.kind])}
              </button>
            ))}
          </div>
        )}
        <span className="text-xs font-medium text-slate-600">
          {part && parts.length > 1
            ? t('This front: {name}', { name: partLabel(part.kind, part.n, totals[part.kind]) })
            : t('Whole cabinet')}
        </span>
        {!part && own > 0 && (
          <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            {t('{n} front(s) have a colour of their own.', { n: own })}
            <button
              className="text-blue-600 hover:underline"
              onClick={() => onItem(item.id, { partColours: undefined })}
            >
              {t('Clear them')}
            </button>
          </p>
        )}
      </div>
      {part && parts.length > 1 ? (
        <PaintPicker
          value={partPaint(data.colours, item, part.index)}
          textures={TEXTURES_FOR.cabinets}
          onChange={(p) => onItem(item.id, partPatch(item, part.index, samePaint(p, whole) ? undefined : p))}
          onReset={
            item.partColours?.[String(part.index)]
              ? () => onItem(item.id, partPatch(item, part.index, undefined))
              : undefined
          }
          resetLabel="Use the cabinet's colour"
        />
      ) : (
        <PaintPicker
          value={whole}
          textures={TEXTURES_FOR.cabinets}
          // Painting the whole cabinet repaints every front of it.
          onChange={(p) => onItem(item.id, { frontColour: p, partColours: undefined })}
          onReset={item.frontColour ? () => onItem(item.id, { frontColour: undefined }) : undefined}
          resetLabel="Use the colour of all cabinets"
        />
      )}
    </div>
  );
}
