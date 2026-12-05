import { AlertTriangle, Bell, BellOff, Info, OctagonAlert, Wrench } from 'lucide-react';
import { canSilence, type Violation } from '../lib/rules';
import { t } from '../lib/i18n';

const STYLE = {
  error: { icon: OctagonAlert, text: 'text-red-700', box: 'border-red-200 bg-red-50' },
  warning: { icon: AlertTriangle, text: 'text-amber-700', box: 'border-amber-200 bg-amber-50' },
  info: { icon: Info, text: 'text-slate-600', box: 'border-slate-200 bg-slate-50' },
};

/** Rule violations as a list; clicking one selects its first element. */
export function ProblemsList({
  violations,
  onSelect,
  onFix,
  onFixAll,
  title = 'Problems',
  onSilence,
  silenced = [],
  onUnsilence,
  fixAllLabel = 'Add all needed fillers',
}: {
  violations: Violation[];
  onSelect?: (runId: string, itemId: string) => void;
  /** Apply one problem's fix; the fix button is shown only when given. */
  onFix?: (v: Violation) => void;
  /** Apply every available fix; shown when given and at least one problem has a fix. */
  onFixAll?: () => void;
  title?: string;
  /** Silence a warning (#16): shown on warnings and notes only, never on errors. */
  onSilence?: (v: Violation) => void;
  /** Warnings silenced earlier, listed at the end so they can be shown again. */
  silenced?: Violation[];
  onUnsilence?: (v: Violation) => void;
  fixAllLabel?: string;
}) {
  if (!violations.length && !silenced.length) return null;
  const counts = (['error', 'warning', 'info'] as const)
    .map((s) => [s, violations.filter((v) => v.severity === s).length] as const)
    .filter(([, n]) => n > 0);
  return (
    <div className="mb-3">
      <h3 className="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-700">
        {t(title)}
        {counts.map(([s, n]) => (
          <span key={s} className={`rounded px-1.5 py-px text-[10px] ${STYLE[s].box} ${STYLE[s].text}`}>
            {n}
          </span>
        ))}
      </h3>
      {onFixAll && violations.some((v) => v.fix) && (
        <button type="button" className="btn mb-1.5 w-full justify-center text-xs" onClick={onFixAll}>
          <Wrench size={13} /> {t(fixAllLabel)}
        </button>
      )}
      <div className="space-y-1">
        {violations.map((v, i) => {
          const { icon: Icon, text, box } = STYLE[v.severity];
          const target = v.items[0];
          return (
            <div key={i} className={`rounded border text-xs ${box} ${text}`}>
              <button
                type="button"
                disabled={!target || !onSelect}
                onClick={() => target && onSelect?.(target.runId, target.itemId)}
                className="flex w-full gap-1.5 p-1.5 text-left enabled:hover:brightness-95"
              >
                <Icon size={13} className="mt-px shrink-0" />
                <span>{v.message}</span>
              </button>
              {((v.fix && onFix) || (onSilence && canSilence(v))) && (
                <div className="mb-1.5 ms-6 flex flex-wrap gap-1.5">
                  {v.fix && onFix && (
                    <button
                      type="button"
                      onClick={() => onFix(v)}
                      className="flex items-center gap-1 rounded border border-current bg-white px-1.5 py-0.5 font-semibold hover:bg-slate-50"
                    >
                      <Wrench size={11} /> {v.fix.label}
                    </button>
                  )}
                  {onSilence && canSilence(v) && (
                    <button
                      type="button"
                      data-silence
                      onClick={() => onSilence(v)}
                      title={t('Hide this warning: it can be built this way')}
                      className="flex items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-slate-600 hover:bg-slate-50"
                    >
                      <BellOff size={11} /> {t('Silence')}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {silenced.length > 0 && (
        <details className="mt-2 text-xs text-slate-500" data-silenced>
          <summary className="cursor-pointer select-none">
            {t('Silenced warnings ({n})', { n: silenced.length })}
          </summary>
          <div className="mt-1 space-y-1">
            {silenced.map((v, i) => (
              <div key={i} className="flex items-start gap-1.5 rounded border border-slate-200 bg-slate-50 p-1.5">
                <BellOff size={12} className="mt-px shrink-0" />
                <span className="flex-1">{v.message}</span>
                {onUnsilence && (
                  <button
                    type="button"
                    onClick={() => onUnsilence(v)}
                    title={t('Show this warning again')}
                    className="flex shrink-0 items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 hover:bg-slate-100"
                  >
                    <Bell size={11} /> {t('Show')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
