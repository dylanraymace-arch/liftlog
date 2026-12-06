import { historyFor, nextTarget } from './progression';
import { getData, uid, update } from './store';
import type { Exercise, LoggedExercise, Session, SetEntry } from './types';

/** Build a logged exercise pre-filled with this week's targets. */
export function prefill(ex: Exercise, sets: Session[], wantSets?: number): LoggedExercise {
  const t = nextTarget(ex, historyFor(sets, ex.id));
  let s = t.sets;
  if (wantSets && !historyFor(sets, ex.id).length) {
    s = Array.from({ length: wantSets }, (_, i) => ({ ...(s[i] ?? s[s.length - 1]) }));
  }
  return { exId: ex.id, sets: s, targets: s.map(({ reps, kg, secs, band }) => ({ reps, kg, secs, band })) };
}

export function startWorkout(templateName: string | null, byId: Map<string, Exercise>) {
  const { templates, sessions } = getData();
  const tpl = templateName ? templates.find((t) => t.name === templateName) : undefined;
  const items: LoggedExercise[] = [];
  for (const ti of tpl?.items ?? []) {
    const ex = byId.get(ti.exId);
    if (!ex) continue;
    items.push({ ...prefill(ex, sessions, ti.sets), supersetWithNext: ti.supersetWithNext, rest: ti.rest });
  }
  const s: Session = { id: uid(), template: tpl?.name ?? '', start: Date.now(), items };
  update((d) => {
    d.active = s;
  });
}

export function editActive(fn: (s: Session) => void) {
  update((d) => {
    if (d.active) fn(d.active);
  });
}

export function addExercise(ex: Exercise) {
  const sessions = getData().sessions;
  editActive((s) => {
    s.items.push(prefill(ex, sessions));
  });
}

/**
 * Update one set. Changing kg / reps / secs also updates the later, not-yet-ticked sets
 * that had the same value — so bumping set 1 from 24 to 26kg moves the rest too (fewer taps).
 */
export function setField(i: number, j: number, patch: Partial<SetEntry>) {
  editActive((s) => {
    const sets = s.items[i].sets;
    for (const f of ['kg', 'reps', 'secs'] as const) {
      if (!(f in patch)) continue;
      const old = sets[j][f];
      for (let k = j + 1; k < sets.length; k++) if (!sets[k].done && sets[k][f] === old) sets[k][f] = patch[f];
    }
    Object.assign(sets[j], patch);
  });
}

/** Returns the session summary for the toast. */
export function finishWorkout(): { name: string; sets: number } | null {
  const d = getData();
  if (!d.active) return null;
  const s = structuredClone(d.active);
  // Template keeps every exercise in today's plan, even ones skipped this time.
  const planned = s.items.map((it) => ({
    exId: it.exId,
    supersetWithNext: it.supersetWithNext,
    rest: it.rest,
    sets: it.sets.length,
  }));
  s.end = Date.now();
  s.template = s.template.trim() || 'Workout';
  s.items = s.items
    .map((it) => {
      // keep targets aligned with the sets that were actually done
      const keep = it.sets.map((x, k) => ({ x, t: it.targets?.[k] })).filter((p) => p.x.done);
      return { ...it, sets: keep.map((p) => p.x), targets: it.targets ? keep.map((p) => p.t ?? {}) : undefined };
    })
    .filter((it) => it.sets.length);
  const total = s.items.reduce((n, it) => n + it.sets.length, 0);
  update((dd) => {
    dd.active = null;
    if (!s.items.length) return;
    dd.sessions.push(s);
    // Save / refresh the template so next time this day starts pre-filled.
    const tpl = { name: s.template, items: planned };
    const idx = dd.templates.findIndex((t) => t.name.toLowerCase() === s.template.toLowerCase());
    if (idx >= 0) dd.templates[idx] = tpl;
    else dd.templates.push(tpl);
  });
  return s.items.length ? { name: s.template, sets: total } : null;
}

export function discardWorkout() {
  update((d) => {
    d.active = null;
  });
}
