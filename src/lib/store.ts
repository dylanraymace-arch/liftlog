import { useSyncExternalStore } from 'react';
import type { Exercise, Session, Template } from './types';

/** Everything lives in this phone's browser storage, under one key. */
export interface AppData {
  version: 1;
  sessions: Session[]; // finished sessions, oldest first
  active: Session | null; // workout in progress (survives closing the app)
  templates: Template[];
  custom: Exercise[]; // exercises the user added
  defaultRest: number; // seconds
  goals?: string; // sent with every "Copy for ChatGPT / Claude"
}

const KEY = 'liftlog.v1';
const empty = (): AppData => ({ version: 1, sessions: [], active: null, templates: [], custom: [], defaultRest: 90 });

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    return { ...empty(), ...JSON.parse(raw) };
  } catch {
    return empty();
  }
}

let state: AppData = typeof localStorage === 'undefined' ? empty() : load();
const listeners = new Set<() => void>();

export function getData(): AppData {
  return state;
}

export function update(fn: (d: AppData) => AppData | void) {
  const draft = structuredClone(state);
  state = fn(draft) ?? draft;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full / private mode: keep in memory */
  }
  listeners.forEach((l) => l());
}

export function useData(): AppData {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

// Ask the browser not to evict our storage (home-screen apps usually get this).
if (typeof navigator !== 'undefined' && navigator.storage?.persist) navigator.storage.persist().catch(() => {});

export function exportJson(): string {
  return JSON.stringify(state, null, 1);
}

export function importJson(text: string) {
  const parsed = JSON.parse(text);
  if (!parsed || !Array.isArray(parsed.sessions)) throw new Error('Not a LiftLog backup file');
  update(() => ({ ...empty(), ...parsed }));
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
