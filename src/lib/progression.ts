import type { Exercise, LoggedExercise, Session, SetEntry } from './types';

/** Assistance bands, heaviest help first. '' = no band (bodyweight). */
export const BANDS = ['x-heavy', 'heavy', 'medium', 'light', ''] as const;
export const bandLabel = (b?: string) => (b ? `${b} band` : 'no band');

export const REP_RANGE = { min: 8, max: 12 }; // hypertrophy range for weighted moves
const WEIGHTED_BW_RANGE = { min: 5, max: 10 }; // weighted pull-ups/dips etc.
export const ASSIST_GOAL = 6; // reps per set before dropping to a lighter band

const STEP: Record<string, number> = { db: 2, kb: 4, bb: 2.5, ez: 2.5, smith: 2.5, cable: 2.5, machine: 2.5 };
export const weightStep = (ex: Exercise) => STEP[ex.e] ?? 2.5;

export interface Target {
  sets: SetEntry[];
  note: string; // short explanation shown under the exercise
  last?: string; // "Last: 4×6" summary
  up?: boolean; // true when this is a step up (weight / band / reps)
}

/** Most recent logged entries for an exercise, newest first (only sessions with at least one done set). */
export function historyFor(sessions: Session[], exId: string): LoggedExercise[] {
  const out: LoggedExercise[] = [];
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    if (!s.end) continue;
    for (const it of s.items) if (it.exId === exId && it.sets.some((x) => x.done)) out.push(it);
  }
  return out;
}

const done = (it: LoggedExercise) => it.sets.filter((s) => s.done);

export function summarize(ex: Exercise, sets: SetEntry[]): string {
  if (!sets.length) return '';
  const val = (s: SetEntry) => (ex.m === 't' ? `${s.secs ?? 0}s` : `${s.reps ?? 0}`);
  const vals = sets.map(val);
  const same = vals.every((v) => v === vals[0]);
  let txt = same ? `${sets.length}×${vals[0]}` : vals.join(', ');
  const kgs = sets.map((s) => s.kg ?? 0);
  const maxKg = Math.max(...kgs);
  if (maxKg > 0) txt += kgs.every((k) => k === maxKg) ? ` @ ${fmtKg(maxKg)}kg` : ` @ ≤${fmtKg(maxKg)}kg`;
  const band = sets[0].band;
  if (ex.m === 'a' && band) txt += ` · ${band} band`;
  return txt;
}
export const fmtKg = (k: number) => (Number.isInteger(k) ? String(k) : k.toFixed(1).replace(/\.0$/, ''));

/** Did the person hit every target they were given last time? */
function hitTargets(it: LoggedExercise): boolean {
  if (!it.targets?.length) return true;
  return it.targets.every((t, i) => {
    const s = it.sets[i];
    if (!s || !s.done) return false;
    if (t.secs != null) return (s.secs ?? 0) >= t.secs;
    if ((t.kg ?? 0) > (s.kg ?? 0)) return false;
    return (s.reps ?? 0) >= (t.reps ?? 0);
  });
}

/** Add one rep (or 5s) to the first set that is below the best set: 6,6,6,6 -> 7,6,6,6 -> 7,7,6,6 … */
function wave(values: number[], inc: number): number[] {
  const top = Math.max(...values);
  const out = [...values];
  const idx = out.every((v) => v === top) ? 0 : out.findIndex((v) => v < top);
  out[idx] += inc;
  return out;
}

const defaults = (ex: Exercise): SetEntry[] =>
  Array.from({ length: 3 }, () =>
    ex.m === 't' ? { secs: 30, done: false } : ex.m === 'a' ? { reps: 5, band: '', done: false } : { reps: 8, done: false },
  );

export function nextTarget(ex: Exercise, history: LoggedExercise[]): Target {
  const lastIt = history[0];
  if (!lastIt) return { sets: defaults(ex), note: 'First time — log what you do' };
  const last = done(lastIt);
  const lastTxt = 'Last: ' + summarize(ex, last);
  const copy = (sets: SetEntry[]): SetEntry[] => sets.map((s) => ({ ...s, done: false }));

  // Missed last time's target -> same again.
  if (!hitTargets(lastIt)) {
    const sets = copy(lastIt.targets!.map((t, i) => ({ ...last[i], ...t, done: false })));
    const missedTwice = history[1] && !hitTargets(history[1]);
    return {
      sets,
      note: missedTwice ? 'Missed twice — same target, focus on clean reps' : 'Same target — beat last time',
      last: lastTxt,
    };
  }

  // ---- timed holds: +5s wave ----
  if (ex.m === 't') {
    const secs = wave(last.map((s) => s.secs ?? 0), 5);
    return { sets: secs.map((v) => ({ secs: v, done: false })), note: '+5s on one set', last: lastTxt, up: true };
  }

  const reps = last.map((s) => s.reps ?? 0);
  const kg = Math.max(...last.map((s) => s.kg ?? 0));

  // ---- assisted (band) moves: build to ASSIST_GOAL on every set, then lighter band ----
  if (ex.m === 'a' && kg === 0) {
    const band = last[0].band ?? '';
    const bi = BANDS.indexOf(band as (typeof BANDS)[number]);
    if (band && reps.every((r) => r >= ASSIST_GOAL)) {
      const next = BANDS[Math.min(bi + 1, BANDS.length - 1)];
      const r = Math.max(3, ASSIST_GOAL - 2);
      return {
        sets: last.map(() => ({ reps: r, band: next, done: false })),
        note: `Hit ${last.length}×${ASSIST_GOAL} — move to ${bandLabel(next)}`,
        last: lastTxt,
        up: true,
      };
    }
    const nr = wave(reps, 1);
    return { sets: nr.map((r) => ({ reps: r, band, done: false })), note: '+1 rep on one set', last: lastTxt, up: true };
  }

  // ---- weighted: double progression (reps up to top of range, then weight up) ----
  if (ex.m === 'w' || kg > 0) {
    const range = ex.m === 'w' ? REP_RANGE : WEIGHTED_BW_RANGE;
    if (kg > 0 && reps.every((r) => r >= range.max)) {
      const nk = kg + weightStep(ex);
      return {
        sets: last.map(() => ({ reps: range.min, kg: nk, done: false })),
        note: `Hit ${last.length}×${range.max} — go up to ${fmtKg(nk)}kg × ${range.min}`,
        last: lastTxt,
        up: true,
      };
    }
    const nr = wave(reps, 1).map((r) => Math.min(r, range.max));
    return {
      sets: nr.map((r, i) => ({ reps: r, kg: last[i].kg ?? (kg || undefined), done: false })),
      note: kg ? `+1 rep, aim for ${last.length}×${range.max} then add weight` : '+1 rep on one set',
      last: lastTxt,
      up: true,
    };
  }

  // ---- bodyweight reps ----
  const nr = wave(reps, 1);
  const note = reps.every((r) => r >= 15) ? '+1 rep — or add weight / harder variation' : '+1 rep on one set';
  return { sets: nr.map((r) => ({ reps: r, done: false })), note, last: lastTxt, up: true };
}
