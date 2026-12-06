import type { Exercise } from './types';

// Abbreviations and spelling variants people actually type at the gym.
const EXPAND: Record<string, string> = {
  db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', dumbel: 'dumbbell',
  kb: 'kettlebell', kbs: 'kettlebell', bb: 'barbell', bw: 'bodyweight',
  ohp: 'overhead press', rdl: 'romanian deadlift', rdls: 'romanian deadlift', sldl: 'stiff leg deadlift',
  bss: 'bulgarian split squat', ghr: 'glute ham raise', hspu: 'handstand push up', t2b: 'toes to bar',
  hlr: 'hanging leg raise', tgu: 'turkish get up', c2b: 'chest to bar', ppp: 'pseudo planche push up',
  dl: 'deadlift', tricep: 'triceps', bicep: 'biceps', bis: 'biceps', tris: 'triceps', pec: 'pec', pecs: 'pec',
  lats: 'lat', delt: 'delt', delts: 'delt', abs: 'ab', ab: 'ab', glutes: 'glute', quads: 'quad', hammies: 'hamstring',
  hams: 'hamstring', calfs: 'calf', calves: 'calf', ez: 'ez', 'e-z': 'ez', w: 'with', '&': 'and',
  pressup: 'push up', pressups: 'push up', pushup: 'push up', pushups: 'push up', pullup: 'pull up',
  pullups: 'pull up', chinup: 'chin up', chinups: 'chin up', situp: 'sit up', situps: 'sit up',
  flye: 'fly', flyes: 'fly', flies: 'fly', neg: 'negative', negs: 'negative', negatives: 'negative',
  assisted: 'assisted', bulgarians: 'bulgarian', lunges: 'lunge',
};

function stem(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(ss|x|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents (Rolê -> role)
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9&]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .flatMap((w) => (EXPAND[w] ?? w).split(' '))
    .map(stem);
}

// Optimal string alignment distance, bailing out early once over `max`.
function dist(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i++) d[i] = [i];
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

interface Field {
  tokens: string[]; // includes joined neighbours ("chin"+"up" -> "chinup")
  words: number; // real word count
  compact: string;
  isName: boolean;
}
interface Indexed {
  ex: Exercise;
  fields: Field[];
}

function makeField(text: string, isName: boolean): Field {
  const t = tokenize(text);
  const joined = t.slice(1).map((w, i) => t[i] + w);
  return { tokens: [...t, ...joined], words: t.length, compact: t.join(''), isName };
}

export function buildIndex(list: Exercise[]): Indexed[] {
  return list.map((ex) => ({
    ex,
    fields: [makeField(ex.n, true), ...ex.a.map((a) => makeField(a, false))],
  }));
}

/** How well one query word matches one field (0 = not at all, 3 = exact). */
function tokenScore(q: string, field: Field, isLast: boolean): number {
  let best = 0;
  const allow = q.length >= 7 ? 2 : q.length >= 3 ? 1 : 0;
  for (const t of field.tokens) {
    if (t === q) return 3;
    if (t.startsWith(q)) best = Math.max(best, isLast ? 2.6 : 2.2); // still typing
    else if (allow && q.length >= 3) {
      if (dist(q, t, allow) <= allow) best = Math.max(best, 1.8);
      else if (isLast && t.length > q.length && dist(q, t.slice(0, q.length), 1) <= 1 && q.length >= 4) best = Math.max(best, 1.4);
    }
  }
  return best;
}

function fieldScore(qTokens: string[], qCompact: string, f: Field, partial = false): number {
  let s = 0;
  if (f.compact === qCompact) s = 100;
  else if (f.compact.startsWith(qCompact)) s = 85 - (f.compact.length - qCompact.length) * 0.4; // shorter completion wins
  else if (qCompact.length >= 4 && f.compact.includes(qCompact)) s = 65 - (f.compact.length - qCompact.length) * 0.2;
  let sum = 0;
  let matched = 0;
  for (let i = 0; i < qTokens.length; i++) {
    const ts = tokenScore(qTokens[i], f, i === qTokens.length - 1);
    if (ts > 0) matched++;
    sum += ts;
  }
  if (matched === qTokens.length) {
    // all words found; favour exact words and fewer extra words in the name
    const extra = Math.max(0, f.words - qTokens.length);
    s = Math.max(s, (sum / qTokens.length) * 22 - extra * 2.5 + 10);
  } else if (matched > 0 && qTokens.length >= 3 && matched >= qTokens.length - 1) {
    s = Math.max(s, (sum / qTokens.length) * 12); // one word wrong in a long query
  } else if (partial && matched > 0) {
    s = Math.max(s, sum); // fallback: any word matches ("grandma deadlift" -> deadlifts)
  }
  return s;
}

export interface SearchOpts {
  group?: string;
  equip?: string;
  usage?: Record<string, number>; // exercise id -> times logged
  limit?: number;
}

const SRC_BONUS: Record<string, number> = { custom: 8, core: 8, old: 5, fedb: 0 };

export function search(index: Indexed[], query: string, opts: SearchOpts = {}): Exercise[] {
  const { group, equip, usage = {}, limit = 30 } = opts;
  const pool = index.filter((i) => (!group || i.ex.g === group) && (!equip || i.ex.e === equip));
  const qTokens = tokenize(query);
  if (!qTokens.length) {
    // No query: most used first, then core list alphabetically.
    return pool
      .map((i) => i.ex)
      .sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0) || (SRC_BONUS[b.src] ?? 0) - (SRC_BONUS[a.src] ?? 0) || a.n.localeCompare(b.n))
      .slice(0, limit);
  }
  const qCompact = qTokens.join('');
  const run = (partial: boolean) => {
    const scored: { ex: Exercise; s: number }[] = [];
    for (const i of pool) {
      let best = 0;
      for (const f of i.fields) {
        const fs = fieldScore(qTokens, qCompact, f, partial) * (f.isName ? 1 : 0.97);
        if (fs > best) best = fs;
      }
      if (best > 0) {
        best += (SRC_BONUS[i.ex.src] ?? 0) + Math.min(usage[i.ex.id] ?? 0, 10) * 2;
        scored.push({ ex: i.ex, s: best });
      }
    }
    return scored;
  };
  let scored = run(false);
  if (!scored.length && qTokens.length > 1) scored = run(true); // nothing matched every word: show closest
  return scored
    .sort((a, b) => b.s - a.s || a.ex.n.length - b.ex.n.length)
    .slice(0, limit)
    .map((x) => x.ex);
}
