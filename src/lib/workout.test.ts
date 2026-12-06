import { describe, expect, it } from 'vitest';
import data from '../data/exercises.json';
import { getData, update } from './store';
import type { Exercise } from './types';
import { addExercise, finishWorkout, setField, startWorkout } from './workout';

const lib = data as Exercise[];
const byId = new Map(lib.map((e) => [e.id, e]));
const get = (n: string) => lib.find((e) => e.n === n)!;

describe('workout flow', () => {
  it('finish saves ticked sets, keeps the full template, and pre-fills next time', () => {
    update((d) => Object.assign(d, { sessions: [], templates: [], active: null }));
    startWorkout(null, byId);
    update((d) => void (d.active!.template = 'Upper'));
    addExercise(get('Pull-Up'));
    addExercise(get('Incline Dumbbell Press'));
    // pull-ups: 4 sets of 6, all ticked
    update((d) => void (d.active!.items[0].sets = Array.from({ length: 4 }, () => ({ reps: 6, done: true }))));
    // press: set 1 kg change carries to later sets, only tick set 1
    setField(1, 0, { kg: 24 });
    expect(getData().active!.items[1].sets.map((s) => s.kg)).toEqual([24, 24, 24]);
    setField(1, 0, { done: true });

    const r = finishWorkout();
    expect(r).toEqual({ name: 'Upper', sets: 5 });
    const d = getData();
    expect(d.active).toBeNull();
    expect(d.sessions[0].items[1].sets).toHaveLength(1);
    expect(d.templates[0].items.map((i) => [byId.get(i.exId)!.n, i.sets])).toEqual([
      ['Pull-Up', 4],
      ['Incline Dumbbell Press', 3],
    ]);

    startWorkout('Upper', byId);
    expect(getData().active!.items[0].sets.map((s) => s.reps)).toEqual([7, 6, 6, 6]);
  });
});
