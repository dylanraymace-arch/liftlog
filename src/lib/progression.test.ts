import { describe, expect, it } from 'vitest';
import { change, series } from './metrics';
import { historyFor, nextTarget } from './progression';
import type { Exercise, LoggedExercise, Session, SetEntry } from './types';

const ex = (m: Exercise['m'], e = 'bw'): Exercise => ({ id: 'x', n: 'X', a: [], m, e, g: 'pull', src: 'core' });
const sets = (reps: number[], extra: Partial<SetEntry> = {}): SetEntry[] => reps.map((r) => ({ reps: r, done: true, ...extra }));
const item = (s: SetEntry[], targets?: LoggedExercise['targets']): LoggedExercise => ({ exId: 'x', sets: s, targets });
const reps = (s: SetEntry[]) => s.map((x) => x.reps);

describe('nextTarget', () => {
  it('pull-ups 4x6 -> 7,6,6,6 -> 7,7,6,6', () => {
    const t1 = nextTarget(ex('a', 'bar'), [item(sets([6, 6, 6, 6]))]);
    expect(reps(t1.sets)).toEqual([7, 6, 6, 6]);
    const t2 = nextTarget(ex('a', 'bar'), [item(sets([7, 6, 6, 6]), t1.sets)]);
    expect(reps(t2.sets)).toEqual([7, 7, 6, 6]);
  });

  it('incline DB press 3x10 @24 -> adds a rep, 3x12 @24 -> 26kg x 8', () => {
    const e = ex('w', 'db');
    expect(reps(nextTarget(e, [item(sets([10, 10, 10], { kg: 24 }))]).sets)).toEqual([11, 10, 10]);
    const up = nextTarget(e, [item(sets([12, 12, 12], { kg: 24 }))]);
    expect(up.sets.map((s) => [s.reps, s.kg])).toEqual([[8, 26], [8, 26], [8, 26]]);
    expect(up.note).toMatch(/26kg/);
  });

  it('chin-up negatives: 4x6 on light band -> no band, fewer reps', () => {
    const t = nextTarget(ex('a', 'bar'), [item(sets([6, 6, 6, 6], { band: 'light' }))]);
    expect(t.sets.every((s) => s.band === '')).toBe(true);
    expect(reps(t.sets)).toEqual([4, 4, 4, 4]);
  });

  it('bodyweight negatives keep building reps', () => {
    const t = nextTarget(ex('a', 'bar'), [item(sets([4, 4, 4, 4], { band: '' }))]);
    expect(reps(t.sets)).toEqual([5, 4, 4, 4]);
  });

  it('missed target -> same target again', () => {
    const t = nextTarget(ex('r'), [item(sets([6, 6, 6, 6]), [{ reps: 7 }, { reps: 6 }, { reps: 6 }, { reps: 6 }])]);
    expect(reps(t.sets)).toEqual([7, 6, 6, 6]);
    expect(t.note).toMatch(/Same target/);
  });

  it('holds add 5 seconds', () => {
    const t = nextTarget(ex('t'), [item([{ secs: 20, done: true }, { secs: 20, done: true }])]);
    expect(t.sets.map((s) => s.secs)).toEqual([25, 20]);
  });

  it('weighted pull-ups use a 5-10 range', () => {
    const t = nextTarget(ex('a', 'bar'), [item(sets([10, 10, 10], { kg: 10 }))]);
    expect(t.sets.map((s) => [s.reps, s.kg])).toEqual([[5, 12.5], [5, 12.5], [5, 12.5]]);
  });

  it('no history -> 3 default sets', () => {
    expect(nextTarget(ex('w', 'db'), []).sets).toHaveLength(3);
  });
});

describe('history + metrics', () => {
  const sess = (start: number, s: SetEntry[]): Session => ({ id: String(start), template: 'Upper', start, end: start + 1, items: [item(s)] });
  const week = 7 * 864e5;
  const sessions = [sess(0, sets([6, 6, 6])), sess(week, sets([7, 6, 6])), sess(8 * week, sets([8, 8, 8]))];

  it('historyFor returns newest first', () => {
    expect(historyFor(sessions, 'x')[0].sets[0].reps).toBe(8);
  });

  it('series flags PRs and change reports % over weeks', () => {
    const pts = series(ex('r'), sessions);
    expect(pts.map((p) => p.v)).toEqual([18, 19, 24]);
    expect(pts.map((p) => p.pr)).toEqual([false, true, true]);
    expect(change(pts)).toEqual({ pct: 33, from: 18, to: 24, weeks: 8 });
  });

  it('weighted series uses estimated 1RM', () => {
    const pts = series(ex('w', 'db'), [sess(0, sets([10], { kg: 24 })), sess(week, sets([8], { kg: 26 }))]);
    expect(pts[0].v).toBe(32);
    expect(pts[1].v).toBeCloseTo(32.9, 1);
  });
});
