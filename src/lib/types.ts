/** Measure: w = reps + kg, r = bodyweight reps (+kg optional), a = assistable reps (band), t = seconds */
export type Measure = 'w' | 'r' | 'a' | 't';
export type Group = 'push' | 'pull' | 'legs' | 'core' | 'mobility' | 'cardio' | 'skill';

export interface Exercise {
  id: string;
  n: string; // name
  a: string[]; // aliases
  m: Measure;
  e: string; // equipment code
  g: Group | string;
  src: 'core' | 'old' | 'fedb' | 'custom';
}

export interface SetEntry {
  reps?: number;
  kg?: number;
  secs?: number;
  band?: string; // '' = none / bodyweight
  done: boolean;
}

export interface LoggedExercise {
  exId: string;
  sets: SetEntry[];
  supersetWithNext?: boolean;
  rest?: number; // seconds
  targets?: { reps?: number; kg?: number; secs?: number; band?: string }[]; // what was suggested
}

export interface Session {
  id: string;
  template: string; // template name, e.g. "Upper"
  start: number; // epoch ms
  end?: number;
  items: LoggedExercise[];
}

export interface Template {
  name: string;
  items: { exId: string; supersetWithNext?: boolean; rest?: number; sets: number }[];
}
