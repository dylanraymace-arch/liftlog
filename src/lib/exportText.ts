import { coachBrief } from './coachBrief';
import { change, metricInfo, series } from './metrics';
import { fmtKg } from './progression';
import type { Exercise, LoggedExercise, Session, SetEntry } from './types';

export type ExportRange = 'last' | '4w' | '12w' | 'all';

const LEGEND =
  'Key: reps per set listed in order; "@ 24kg" = weight used; "band" = resistance band assistance (x-heavy gives most help, ' +
  'then heavy, medium, light, no band); "target" = what the app suggested; "superset" = done back-to-back with the next exercise; ' +
  '"band-adjusted reps" count assisted reps as part of a rep (light band 0.8, medium 0.6, heavy 0.45, x-heavy 0.3); ' +
  '"est. 1-rep max" is estimated from weight × reps.';

const dateLong = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** "3×8 @ 24kg", "10, 10, 9 reps @ 24kg", "20s, 15s" or "10 @ 24kg, 8 @ 26kg". */
function setsText(ex: Exercise, sets: Partial<SetEntry>[]): string {
  const timed = ex.m === 't';
  const vals = sets.map((s) => (timed ? `${s.secs ?? 0}s` : `${s.reps ?? 0}`));
  const kgs = sets.map((s) => s.kg ?? 0);
  if (kgs.every((k) => k === kgs[0])) {
    const allSame = vals.length > 1 && vals.every((v) => v === vals[0]);
    const core = allSame ? `${vals.length}×${vals[0]}` : vals.join(', ') + (timed ? '' : ' reps');
    return core + (kgs[0] ? ` @ ${fmtKg(kgs[0])}kg` : '');
  }
  return sets.map((s, i) => `${vals[i]}${s.kg ? ` @ ${fmtKg(s.kg)}kg` : ''}`).join(', ');
}

function itemLine(ex: Exercise, it: LoggedExercise): string {
  const sets = it.sets.filter((s) => s.done);
  let line = `- ${ex.n}: ${setsText(ex, sets)}`;
  const band = sets[0]?.band;
  if (band) line += ` · ${band} band`;
  else if (ex.m === 'a') line += ' · no band';
  const targets = it.targets?.slice(0, sets.length);
  if (targets?.length) {
    const t = setsText(ex, targets);
    if (t !== setsText(ex, sets)) line += ` (target ${t})`;
  }
  if (it.rir != null) line += ` · last set: ${it.rir >= 3 ? '3+' : it.rir} reps left (RIR)`;
  if (it.supersetWithNext) line += ' [superset with next]';
  if (it.note) line += `\n    Note: ${it.note}`;
  return line;
}

export function pickSessions(sessions: Session[], range: ExportRange, now = Date.now()): Session[] {
  const done = sessions.filter((s) => s.end);
  if (range === 'last') return done.slice(-1);
  if (range === '4w') return done.filter((s) => s.start >= now - 28 * 864e5);
  if (range === '12w') return done.filter((s) => s.start >= now - 84 * 864e5);
  return done;
}

/** Plain text of workouts, ready to paste into ChatGPT / Claude. */
export function exportText(
  sessions: Session[],
  byId: Map<string, Exercise>,
  range: ExportRange,
  now = Date.now(),
  only?: Session,
  goals = '',
): string {
  const picked = only ? [only] : pickSessions(sessions, range, now);
  if (!picked.length) return '';
  const label = only ? 'one workout' : range === 'last' ? 'my latest workout' : range === '4w' ? 'my last 4 weeks of workouts' : range === '12w' ? 'my last 12 weeks of workouts' : 'all my logged workouts';
  // Average sessions per week over the last 4 weeks of history (context for volume advice).
  const recent = sessions.filter((s) => s.end && s.start >= now - 28 * 864e5).length;
  const perWeek = recent ? Math.max(1, Math.round(recent / 4)) : null;
  const out: string[] = [
    coachBrief(goals, perWeek),
    '',
    `== MY DATA: ${label} (${picked.length} session${picked.length === 1 ? '' : 's'}) ==`,
    LEGEND,
    '',
  ];

  for (const s of picked) {
    const mins = Math.round(((s.end ?? s.start) - s.start) / 60000);
    out.push(`=== ${s.template} — ${dateLong(s.start)}${mins ? ` (${mins} min)` : ''} ===`);
    if (s.note) out.push(`Workout note: ${s.note}`);
    for (const it of s.items) {
      const ex = byId.get(it.exId);
      if (ex && it.sets.some((x) => x.done)) out.push(itemLine(ex, it));
    }
    out.push('');
  }

  // Trends use the whole history, so even "latest workout" gets context.
  const all = sessions.filter((s) => s.end);
  const ids = [...new Set(picked.flatMap((s) => s.items.map((i) => i.exId)))];
  const trends: string[] = [];
  for (const id of ids) {
    const ex = byId.get(id);
    if (!ex) continue;
    const pts = series(ex, all);
    const c = change(pts);
    if (!c) continue;
    const info = metricInfo(ex, all);
    const u = info.unit === 'kg' ? 'kg' : info.unit === 's' ? 's' : '';
    const sign = c.pct > 0 ? '+' : '';
    trends.push(
      `- ${ex.n}: ${info.label.toLowerCase()} ${Math.round(c.from * 10) / 10}${u} → ${Math.round(c.to * 10) / 10}${u} ` +
        `(${sign}${c.pct}%) over ${c.weeks} week${c.weeks === 1 ? '' : 's'}, ${pts.length} sessions`,
    );
  }
  if (trends.length) out.push('=== Trends across all history (first → latest) ===', ...trends);
  return out.join('\n').trim() + '\n';
}

/** Copy to clipboard; falls back to the share sheet / hidden textarea on older phones. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
