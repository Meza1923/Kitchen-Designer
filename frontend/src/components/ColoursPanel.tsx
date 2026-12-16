import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, MousePointerClick, RotateCcw } from 'lucide-react';
import type { KitchenItem, Paint, ProjectData } from '../types';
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
} from '../lib/colours';
import { runName, t } from '../lib/i18n';
import { Chips } from './Inspector';

/** What the Colours mode is painting (#24): an area, or a cabinet (and one of its fronts). */
export type ColourTarget = { area: Area } | { runId: string; itemId: string; part?: number } | null;

type Key = ColourKey;
const ROWS: { key: Key; label: string }[] = [
  { key: 'countertop', label: 'Countertop' },
  { key: 'floor', label: 'Floor' },
  { key: 'cabinets', label: 'All cabinets' },
];

const paintName = (p: Paint) => {
  const named = PALETTE.find((c) => c.hex.toLowerCase() === p.hex.toLowerCase());
  return `${named ? t(named.name) : p.hex}${p.finish === 'gloss' ? ` · ${t('gloss')}` : ''}`;
};

const Swatch = ({ paint, size = 18 }: { paint: Paint; size?: number }) => (
  <span
    className="inline-block shrink-0 rounded border border-slate-300"
    style={{ width: size, height: size, background: paint.hex }}
  />
);

/** Swatches, a free colour picker and matte / gloss. */
export function PaintPicker({
  value,
  onChange,
  onReset,
  resetLabel,
}: {
  value: Paint;
  onChange: (p: Paint) => void;
  /** Shown when the colour is set here (not inherited): go back to the inherited one. */
  onReset?: () => void;
  resetLabel?: string;
}) {
  const finish = value.finish ?? 'matte';
  const set = (p: Partial<Paint>) => {
    const next = { ...value, ...p };
    onChange(next.finish === 'gloss' ? next : { hex: next.hex });
  };
  return (
    <div className="space-y-2" data-paint={value.hex}>
      <div className="grid grid-cols-8 gap-1">
        {PALETTE.map((c) => (
          <button
            key={c.hex}
            title={t(c.name)}
            aria-label={t(c.name)}
            className={`h-7 rounded border ${c.hex.toLowerCase() === value.hex.toLowerCase() ? 'border-blue-600 ring-2 ring-blue-500' : 'border-slate-300 hover:border-slate-500'}`}
            style={{ background: c.hex }}
            onClick={() => set({ hex: c.hex })}
          />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <input
            type="color"
            className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
            value={value.hex}
            aria-label={t('Any colour')}
            onChange={(e) => set({ hex: e.target.value })}
          />
          {t('Any colour')}
        </label>
        <div className="ml-auto">
          <Chips
            options={['matte', 'gloss'] as ('matte' | 'gloss')[]}
            value={finish}
            onChange={(f) => set({ finish: f })}
            render={(f) => (f === 'matte' ? 'Matte' : 'Gloss')}
          />
        </div>
      </div>
      {onReset && (
        <button className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline" onClick={onReset}>
          <RotateCcw size={12} /> {t(resetLabel ?? 'Back to the default')}
        </button>
      )}
    </div>
  );
}

const partLabel = (kind: string, n: number, total: number) => (total > 1 ? `${t(kind)} ${n}` : t(kind));

/** The Colours mode's side panel (#24): the picked cabinet or front, then the kitchen's colours. */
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
  onColours: (patch: Partial<Record<Key, Paint | undefined>>) => void;
  onItem: (itemId: string, patch: Partial<KitchenItem>) => void;
}) {
  const [open, setOpen] = useState<Key | null>(target && 'area' in target ? target.area : null);
  const targetArea = target && 'area' in target ? target.area : null;
  useEffect(() => {
    if (targetArea) setOpen(targetArea);
  }, [targetArea]);

  const run = target && 'itemId' in target ? data.walls.find((w) => w.id === target.runId) : undefined;
  const item = target && 'itemId' in target ? run?.items.find((i) => i.id === target.itemId) : undefined;

  return (
    <div className="px-4 py-3" data-testid="colours-panel">
      <p className="mb-3 flex items-start gap-2 text-xs text-slate-500">
        <MousePointerClick size={16} className="mt-0.5 shrink-0" />
        {t('Click a door, drawer, the countertop or the floor in the 3D view to paint it.')}
      </p>
      {run && item && <CabinetColours data={data} item={item} target={target} onTarget={onTarget} onItem={onItem} />}
      <h3 className="mb-2 mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
        {t('Kitchen colours')}
      </h3>
      <div className="divide-y divide-slate-200 rounded border border-slate-200">
        {ROWS.map(({ key, label }) => {
          const isArea = key === 'countertop' || key === 'floor';
          const value = paintOf(data.colours, key);
          const expanded = open === key;
          return (
            <div key={key} data-colour-row={key}>
              <button
                className={`flex w-full items-center gap-2 px-2.5 py-2 text-left text-sm ${expanded ? 'bg-slate-50' : 'hover:bg-slate-50'}`}
                onClick={() => {
                  setOpen(expanded ? null : key);
                  if (isArea && !expanded) onTarget({ area: key });
                }}
              >
                {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <Swatch paint={value} />
                <span className="font-medium text-slate-700">{t(label)}</span>
                <span className="ml-auto truncate text-xs text-slate-400">{paintName(value)}</span>
              </button>
              {expanded && (
                <div className="px-2.5 pb-3 pt-1">
                  <PaintPicker
                    value={value}
                    onChange={(p) => onColours({ [key]: p })}
                    onReset={data.colours?.[key] ? () => onColours({ [key]: undefined }) : undefined}
                  />
                  {!isArea && (
                    <p className="mt-2 text-[11px] text-slate-400">
                      {t('Cabinets with a colour of their own keep it.')}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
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
  if (!isPaintable(item) || !target || !('itemId' in target)) return null;
  const parts = frontParts(item, data.handleDefaults);
  const totals = parts.reduce<Record<string, number>>((s, p) => ({ ...s, [p.kind]: (s[p.kind] ?? 0) + 1 }), {});
  const part = parts.find((p) => p.index === target.part);
  const own = Object.keys(item.partColours ?? {}).filter((k) => parts.some((p) => String(p.index) === k)).length;
  const whole = cabinetPaint(data.colours, item);
  const run = data.walls.find((w) => w.id === target.runId);
  return (
    <section className="mb-4 rounded border border-blue-200 bg-blue-50/40 p-3" data-colour-item={item.id}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
        {t(CATEGORY_LABELS[item.category])}
      </div>
      <div className="mb-2 font-mono text-xs text-slate-400">
        {item.label ? `${item.label} · ` : ''}
        {fmt(item.width)} cm{run ? ` · ${runName(run.name)}` : ''}
      </div>
      {parts.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-1">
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
      {part && parts.length > 1 ? (
        <>
          <span className="label">
            {t('This front: {name}', { name: partLabel(part.kind, part.n, totals[part.kind]) })}
          </span>
          <PaintPicker
            value={partPaint(data.colours, item, part.index)}
            onChange={(p) => onItem(item.id, partPatch(item, part.index, samePaint(p, whole) ? undefined : p))}
            onReset={
              item.partColours?.[String(part.index)]
                ? () => onItem(item.id, partPatch(item, part.index, undefined))
                : undefined
            }
            resetLabel="Use the cabinet's colour"
          />
        </>
      ) : (
        <>
          <span className="label">{t('Whole cabinet')}</span>
          <PaintPicker
            value={whole}
            // Painting the whole cabinet repaints every front of it.
            onChange={(p) => onItem(item.id, { frontColour: p, partColours: undefined })}
            onReset={item.frontColour ? () => onItem(item.id, { frontColour: undefined }) : undefined}
            resetLabel="Use the colour of all cabinets"
          />
          {own > 0 && (
            <p className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
              {t('{n} front(s) have a colour of their own.', { n: own })}
              <button
                className="text-blue-600 hover:underline"
                onClick={() => onItem(item.id, { partColours: undefined })}
              >
                {t('Clear them')}
              </button>
            </p>
          )}
        </>
      )}
    </section>
  );
}
