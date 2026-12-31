import { describe, expect, it } from 'vitest';
import { exportText, pickSessions } from './exportText';
import type { Exercise, Session } from './types';

const neg: Exercise = { id: 'neg', n: 'Chin-Up Negative', a: [], m: 'a', e: 'bar', g: 'pull', src: 'core' };
const press: Exercise = { id: 'press', n: 'Incline Dumbbell Press', a: [], m: 'w', e: 'db', g: 'push', src: 'core' };
const hold: Exercise = { id: 'hold', n: 'L-Sit', a: [], m: 't', e: 'bw', g: 'skill', src: 'core' };
const byId = new Map([neg, press, hold].map((e) => [e.id, e]));

const W = 7 * 864e5;
const now = Date.UTC(2026, 11, 31, 12);
const mk = (i: number, extra: Partial<Session> = {}): Session => ({
  id: 's' + i,
  template: 'Upper',
  start: now - (6 - i) * W, // s1 = 5 weeks ago … s4 = 2 weeks ago
  end: now - (6 - i) * W + 45 * 60000,
  items: [
    {
      exId: 'neg',
      sets: [4, 4, 4, 4].map((r) => ({ reps: r + (i > 3 ? 1 : 0), band: 'light', done: true })),
      targets: [{ reps: 5 }, { reps: 4 }, { reps: 4 }, { reps: 4 }],
      note: i === 4 ? 'last 2 negatives were fast' : undefined,
    },
    { exId: 'press', sets: [10, 10, 9].map((r) => ({ reps: r, kg: 24, done: true })), supersetWithNext: true },
    { exId: 'hold', sets: [{ secs: 20, done: true }, { secs: 15, done: true }, { secs: 10, done: false }] },
  ],
  ...extra,
});
const sessions: Session[] = [mk(1), mk(2), mk(3), mk(4, { note: 'slept badly' })];

describe('exportText', () => {
  it('picks the right sessions per range', () => {
    expect(pickSessions(sessions, 'last', now)).toHaveLength(1);
    expect(pickSessions(sessions, '4w', now)).toHaveLength(3);
    expect(pickSessions(sessions, '12w', now)).toHaveLength(4);
    expect(pickSessions(sessions, 'all', now)).toHaveLength(4);
  });

  it('writes a paste-ready summary with notes, bands, targets and trends', () => {
    const txt = exportText(sessions, byId, 'last', now);
    expect(txt).toMatch(/^You are my strength & calisthenics coach/);
    expect(txt).toContain('reps in reserve (RIR)');
    expect(txt).toContain('I train for muscle growth'); // default goals when none set
    expect(txt).toContain('=== Upper — ');
    expect(txt).toContain('Workout note: slept badly');
    expect(txt).toContain('- Chin-Up Negative: 4×5 · light band');
    expect(txt).toContain('Note: last 2 negatives were fast');
    expect(txt).toContain('- Incline Dumbbell Press: 10, 10, 9 reps @ 24kg [superset with next]');
    expect(txt).toContain('- L-Sit: 20s, 15s'); // unticked set left out
    expect(txt).toContain('=== Trends across all history');
    expect(txt).toMatch(/Chin-Up Negative: total reps \(band-adjusted\) .*\(\+25%\)/);
  });

  it('shows targets only when they differ from what was done', () => {
    const txt = exportText([mk(1)], byId, 'all', now);
    expect(txt).toContain('4×4 · light band (target 5, 4, 4, 4 reps)');
  });

  it('uses personal goals and logs reps left', () => {
    const s = mk(1);
    s.items[0].rir = 2;
    const txt = exportText([s], byId, 'all', now, undefined, 'Get my first strict chin-up by summer');
    expect(txt).toContain('Get my first strict chin-up by summer');
    expect(txt).not.toContain('I train for muscle growth');
    expect(txt).toContain('last set: 2 reps left (RIR)');
  });

  it('returns empty text when there is nothing logged', () => {
    expect(exportText([], byId, 'all', now)).toBe('');
  });
});
