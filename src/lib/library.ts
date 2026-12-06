import { useMemo } from 'react';
import data from '../data/exercises.json';
import { buildIndex } from './search';
import { useData } from './store';
import type { Exercise } from './types';

const BUILTIN = data as Exercise[];

export function useLibrary() {
  const { custom, sessions } = useData();
  return useMemo(() => {
    const all = [...custom, ...BUILTIN];
    const byId = new Map(all.map((e) => [e.id, e]));
    const usage: Record<string, number> = {};
    for (const s of sessions) for (const it of s.items) usage[it.exId] = (usage[it.exId] ?? 0) + 1;
    return { all, byId, index: buildIndex(all), usage };
  }, [custom, sessions]);
}

export const GROUPS: [string, string][] = [
  ['push', 'Push'], ['pull', 'Pull'], ['legs', 'Legs'], ['core', 'Core'],
  ['mobility', 'Mobility'], ['skill', 'Skills'], ['cardio', 'Cardio'],
];
export const EQUIP: [string, string][] = [
  ['bw', 'Bodyweight'], ['bar', 'Bar'], ['rings', 'Rings'], ['db', 'Dumbbell'], ['bb', 'Barbell'],
  ['kb', 'Kettlebell'], ['cable', 'Cable'], ['machine', 'Machine'], ['smith', 'Smith'], ['band', 'Band'],
];
export const equipLabel = (e: string) => EQUIP.find(([k]) => k === e)?.[1] ?? (e === 'ez' ? 'EZ bar' : 'Other');
export const groupLabel = (g: string) => GROUPS.find(([k]) => k === g)?.[1] ?? 'Other';
