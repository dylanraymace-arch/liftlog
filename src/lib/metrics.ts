import { BANDS } from './progression';
import type { Exercise, LoggedExercise, Session } from './types';

/** Assisted reps count for less the more help the band gives. */
const BAND_FACTOR: Record<string, number> = { 'x-heavy': 0.3, heavy: 0.45, medium: 0.6, light: 0.8, '': 1 };

export interface Point {
  t: number; // session start (ms)
  v: number; // metric value
  pr: boolean;
}

export interface MetricInfo {
  label: string; // what the number means
  unit: string;
}

export function metricInfo(ex: Exercise, sessions?: Session[]): MetricInfo {
  if (ex.m === 't') return { label: 'Longest hold', unit: 's' };
  if (ex.m === 'w' || (sessions && usesWeight(ex, sessions))) return { label: 'Est. 1-rep max', unit: 'kg' };
  if (ex.m === 'a' && sessions && usesBand(ex, sessions)) return { label: 'Total reps (band-adjusted)', unit: 'reps' };
  return { label: 'Total reps', unit: 'reps' };
}

function usesWeight(ex: Exercise, sessions: Session[]): boolean {
  return sessions.some((s) => s.items.some((i) => i.exId === ex.id && i.sets.some((x) => x.done && (x.kg ?? 0) > 0)));
}

function usesBand(ex: Exercise, sessions: Session[]): boolean {
  return sessions.some((s) => s.items.some((i) => i.exId === ex.id && i.sets.some((x) => x.done && x.band)));
}

/** Band used in a logged exercise ('' = none). */
export const bandOf = (it: LoggedExercise) => it.sets.find((s) => s.done)?.band ?? '';

/** Epley estimated one-rep max. */
export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

export function itemValue(ex: Exercise, it: LoggedExercise, weighted: boolean): number {
  const sets = it.sets.filter((s) => s.done);
  if (!sets.length) return 0;
  if (ex.m === 't') return Math.max(...sets.map((s) => s.secs ?? 0));
  if (weighted) return Math.max(...sets.map((s) => ((s.kg ?? 0) > 0 ? e1rm(s.kg!, s.reps ?? 0) : 0)));
  // Bodyweight: total reps across sets (8,8,8,7 beats 8,7,7,7); assisted reps count for less.
  return sets.reduce((n, s) => n + (s.reps ?? 0) * (BAND_FACTOR[s.band ?? ''] ?? 1), 0);
}

/** One point per finished session that included this exercise, oldest first, PRs flagged. */
export function series(ex: Exercise, sessions: Session[]): Point[] {
  const weighted = ex.m === 'w' || (ex.m !== 't' && usesWeight(ex, sessions));
  const pts: Point[] = [];
  let best = 0;
  for (const s of sessions) {
    if (!s.end) continue;
    for (const it of s.items) {
      if (it.exId !== ex.id) continue;
      const v = Math.round(itemValue(ex, it, weighted) * 10) / 10;
      if (v <= 0) continue;
      const pr = pts.length > 0 && v > best;
      best = Math.max(best, v);
      pts.push({ t: s.start, v, pr });
    }
  }
  return pts;
}

export interface Change {
  pct: number; // +33 means +33%
  from: number;
  to: number;
  weeks: number;
}

/** Change from the first to the best of the last 2 points (smooths one bad day). */
export function change(pts: Point[]): Change | null {
  if (pts.length < 2) return null;
  const first = pts[0];
  const recent = Math.max(...pts.slice(-2).map((p) => p.v));
  const weeks = Math.max(1, Math.round((pts[pts.length - 1].t - first.t) / (7 * 864e5)));
  return { pct: Math.round(((recent - first.v) / first.v) * 100), from: first.v, to: recent, weeks };
}

/** Workouts per ISO-ish week (Mon start) for the last n weeks, oldest first. */
export function weeklyCounts(sessions: Session[], n = 12, now = Date.now()): { weekStart: number; count: number }[] {
  const d = new Date(now);
  const day = (d.getDay() + 6) % 7; // Mon = 0
  const thisMon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
  const out = Array.from({ length: n }, (_, i) => ({ weekStart: thisMon - (n - 1 - i) * 7 * 864e5, count: 0 }));
  for (const s of sessions) {
    if (!s.end) continue;
    const idx = out.findIndex((w, i) => s.start >= w.weekStart && (i === n - 1 || s.start < out[i + 1].weekStart));
    if (idx >= 0) out[idx].count++;
  }
  return out;
}

export { BANDS };
