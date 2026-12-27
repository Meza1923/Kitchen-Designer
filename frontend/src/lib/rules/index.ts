/**
 * Design rules: one list of violations for the whole project, drawn by the elevation, the plan, the problems list
 * and the export. Rule catalogue and severity decisions: FEATURES.md #5.
 */
import type { ProjectData } from '../../types';
import { BASE_RULES } from './base';
import type { Rule, RuleContext, Severity, Violation } from './core';
import { DESIGN_RULES } from './design';

export type { Fix, Rule, Severity, Violation } from './core';
export { cornerGhosts, itemName, type CornerGhost } from './core';

export const RULES: Rule[] = [...BASE_RULES, ...DESIGN_RULES];

const RANK: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

/** All violations in the project, most severe first. */
export function checkProject(data: ProjectData): Violation[] {
  const ctx: RuleContext = { data };
  return RULES.flatMap((r) => r.check(ctx)).sort((a, b) => RANK[a.severity] - RANK[b.severity]);
}

/**
 * A stable name for one problem (#16): its rule, the elements it is about, and for a gap where it is. It doesn't
 * depend on the language, so a silenced warning stays silenced after switching to Hebrew.
 */
export function violationKey(v: Violation): string {
  const items = v.items
    .map((i) => i.itemId)
    .sort()
    .join(',');
  const area = v.wallArea ? `${v.wallArea.runId}@${Math.round(v.wallArea.x0)}` : '';
  return `${v.rule}|${items}|${area}`;
}

/** Warnings and notes can be silenced; errors can't (owner, 2026-11-22: only what can still be built). */
export const canSilence = (v: Violation) => v.severity !== 'error';

/** The project's problems split into the ones to show and the ones the user silenced. */
export function projectProblems(data: ProjectData): { shown: Violation[]; silenced: Violation[] } {
  const off = new Set(data.silenced ?? []);
  const all = checkProject(data);
  const silenced = all.filter((v) => canSilence(v) && off.has(violationKey(v)));
  return { shown: all.filter((v) => !silenced.includes(v)), silenced };
}

/** Violations that touch a run: one of its items, or an area in its elevation. */
export const runViolations = (violations: Violation[], runId: string) =>
  violations.filter((v) => v.wallArea?.runId === runId || v.items.some((i) => i.runId === runId));

/** Worst severity per item id, for framing. */
export function severityByItem(violations: Violation[]): Map<string, Severity> {
  const out = new Map<string, Severity>();
  for (const v of violations) {
    for (const { itemId } of v.items) {
      const cur = out.get(itemId);
      if (!cur || RANK[v.severity] < RANK[cur]) out.set(itemId, v.severity);
    }
  }
  return out;
}

/**
 * Apply every available fix, re-checking after each one (fixes shift units, so later problems may change or vanish).
 * Each problem is fixed at most once; `failed` explains the ones that couldn't be.
 */
export function applyAllFixes(
  data: ProjectData,
  check: (data: ProjectData) => Violation[] = checkProject,
): { data: ProjectData; applied: number; failed: string[] } {
  const tried = new Set<string>();
  const failed: string[] = [];
  let applied = 0;
  for (let guard = 0; guard < 100; guard++) {
    const key = (v: Violation) => `${v.rule}:${v.items.map((i) => i.itemId).join(',')}`;
    const next = check(data).find((v) => v.fix && !tried.has(key(v)));
    if (!next) break;
    tried.add(key(next));
    const result = next.fix!.apply(data);
    if (typeof result === 'string') failed.push(`${next.message} (${result})`);
    else {
      data = result;
      applied++;
    }
  }
  return { data, applied, failed };
}

/**
 * The element a fix added (or else the first one it changed), to select after applying it (known issue #22). Null
 * when the fix changed no element (e.g. it resized the island).
 */
export function changedItem(before: ProjectData, after: ProjectData): { runId: string; itemId: string } | null {
  const old = new Map(before.walls.flatMap((w) => w.items.map((i) => [i.id, JSON.stringify(i)] as const)));
  const items = after.walls.flatMap((w) => w.items.map((i) => ({ runId: w.id, item: i })));
  const added = items.find(({ item }) => !old.has(item.id));
  const changed = added ?? items.find(({ item }) => old.get(item.id) !== JSON.stringify(item));
  return changed ? { runId: changed.runId, itemId: changed.item.id } : null;
}
