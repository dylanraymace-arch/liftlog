import { useMemo, useRef, useState } from 'react';
import { useLibrary } from '../lib/library';
import { bandOf, change, metricInfo, series, weeklyCounts, type Change } from '../lib/metrics';
import { DEFAULT_GOALS } from '../lib/coachBrief';
import { copyText, exportText, type ExportRange } from '../lib/exportText';
import { summarize } from '../lib/progression';
import { exportJson, importJson, update, useData } from '../lib/store';
import type { Exercise, Session } from '../lib/types';
import { LineChart, Sparkline, WeekBars } from './Charts';
import { Back } from './icons';

type View = { kind: 'home' } | { kind: 'ex'; id: string } | { kind: 'session'; id: string };

const fmtDate = (t: number, long = false) =>
  new Date(t).toLocaleDateString(undefined, long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });

function Pct({ c }: { c: Change | null }) {
  if (!c) return <span className="pct muted">—</span>;
  return <span className={'pct ' + (c.pct > 0 ? 'pos' : c.pct < 0 ? 'neg' : 'muted')}>{(c.pct > 0 ? '+' : '') + c.pct}%</span>;
}

export function Progress({ toast }: { toast: (m: string) => void }) {
  const [view, setView] = useState<View>({ kind: 'home' });
  const top = () => window.scrollTo(0, 0);
  const go = (v: View) => {
    setView(v);
    top();
  };
  if (view.kind === 'ex') return <ExerciseDetail id={view.id} back={() => go({ kind: 'home' })} />;
  if (view.kind === 'session') return <SessionDetail id={view.id} back={() => go({ kind: 'home' })} toast={toast} />;
  return <Overview go={go} toast={toast} />;
}

// ---------------------------------------------------------------- overview
function Overview({ go, toast }: { go: (v: View) => void; toast: (m: string) => void }) {
  const { sessions, defaultRest } = useData();
  const { byId } = useLibrary();
  const done = sessions.filter((s) => s.end);
  const weeks = weeklyCounts(done, 12);

  let streak = 0;
  for (let i = weeks.length - 1; i >= 0; i--) {
    if (weeks[i].count > 0) streak++;
    else if (i === weeks.length - 1) continue; // this week not started yet
    else break;
  }

  const trends = useMemo(() => {
    const lastUsed = new Map<string, number>();
    for (const s of done) for (const it of s.items) lastUsed.set(it.exId, s.start);
    return [...lastUsed.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => byId.get(id))
      .filter((e): e is Exercise => !!e)
      .map((ex) => {
        const pts = series(ex, done);
        // For band work, "medium band → no band" says more than an adjusted number.
        const its = done.flatMap((s) => s.items.filter((i) => i.exId === ex.id));
        const b0 = its.length ? bandOf(its[0]) : '';
        const b1 = its.length ? bandOf(its[its.length - 1]) : '';
        const bandTxt = ex.m === 'a' && b0 !== b1 ? `${b0 || 'no'} band → ${b1 || 'no band'}` : '';
        return { ex, pts, c: change(pts), info: metricInfo(ex, done), bandTxt };
      });
  }, [done, byId]);

  const withTrend = trends.filter((t) => t.pts.length >= 2);
  const newOnes = trends.filter((t) => t.pts.length < 2);

  if (!done.length)
    return (
      <div className="page">
        <h1>Progress</h1>
        <p className="empty">Finish your first workout and your progress shows up here.</p>
        <Backup toast={toast} defaultRest={defaultRest} />
      </div>
    );

  return (
    <div className="page">
      <h1>Progress</h1>
      <div className="stat-row">
        <div className="stat">
          <div className="v">{weeks[weeks.length - 1].count}</div>
          <div className="l">workouts this week</div>
        </div>
        <div className="stat">
          <div className="v">{streak}</div>
          <div className="l">week streak</div>
        </div>
        <div className="stat">
          <div className="v">{done.length}</div>
          <div className="l">total workouts</div>
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <WeekBars weeks={weeks} />
      </div>

      {withTrend.length > 0 && (
        <>
          <h2>Strength trends</h2>
          <div className="cards">
            {withTrend.map(({ ex, pts, c, info, bandTxt }) => (
              <button key={ex.id} className="pcard" onClick={() => go({ kind: 'ex', id: ex.id })}>
                <span className="name">{ex.n}</span>
                <Pct c={c} />
                <span className="muted small">
                  {bandTxt || (c ? `${fmt(c.from, info.unit)} → ${fmt(c.to, info.unit)} reps`.replace(/kg reps$/, 'kg').replace(/s reps$/, 's') : '')}
                  {c ? ` · ${c.weeks} wk${c.weeks === 1 ? '' : 's'}` : ''}
                </span>
                <Sparkline pts={pts} />
              </button>
            ))}
          </div>
        </>
      )}
      {newOnes.length > 0 && (
        <p className="muted small" style={{ marginTop: 12 }}>
          Log these once more to see a trend: {newOnes.map((t) => t.ex.n).join(', ')}
        </p>
      )}

      <AskAi toast={toast} />

      <h2>History</h2>
      {[...done].reverse().map((s) => (
        <button key={s.id} className="list-item" onClick={() => go({ kind: 'session', id: s.id })}>
          <span style={{ flex: 1 }}>
            <b>{s.template}</b>
            <div className="muted small">
              {fmtDate(s.start, true)} · {s.items.length} exercise{s.items.length === 1 ? '' : 's'} · {Math.round(((s.end ?? s.start) - s.start) / 60000)} min
            </div>
          </span>
          <span className="muted">›</span>
        </button>
      ))}

      <Backup toast={toast} defaultRest={defaultRest} />
    </div>
  );
}

const fmt = (v: number, unit: string) => (unit === 'kg' ? `${Math.round(v)}kg` : unit === 's' ? `${v}s` : `${Math.round(v * 10) / 10}`);

// ---------------------------------------------------------------- exercise detail
function ExerciseDetail({ id, back }: { id: string; back: () => void }) {
  const { sessions } = useData();
  const { byId } = useLibrary();
  const ex = byId.get(id);
  if (!ex) return null;
  const done = sessions.filter((s) => s.end);
  const pts = series(ex, done);
  const c = change(pts);
  const info = metricInfo(ex, done);
  const logs = done.flatMap((s) => s.items.filter((i) => i.exId === id).map((it) => ({ s, it }))).reverse();
  const prTimes = new Set(pts.filter((p) => p.pr).map((p) => p.t));

  return (
    <div className="page">
      <button className="back" onClick={back}>
        <Back /> Progress
      </button>
      <h1 style={{ marginBottom: 4 }}>{ex.n}</h1>
      <div className="row" style={{ alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 34 }}>
          <Pct c={c} />
        </span>
        <span className="muted small">
          {c ? `${info.label}: ${fmt(c.from, info.unit)} → ${fmt(c.to, info.unit)} over ${c.weeks} week${c.weeks === 1 ? '' : 's'}` : info.label}
        </span>
      </div>
      {pts.length >= 2 ? <LineChart pts={pts} unit={info.unit} /> : <p className="muted">Log it again to see a chart.</p>}
      <p className="muted small">★ yellow dots = personal records. Tap the chart to see each session.</p>
      <h2>Every session</h2>
      {logs.map(({ s, it }) => (
        <div key={s.id} className="list-item">
          <span style={{ flex: 1 }}>
            <b>{summarize(ex, it.sets)}</b>
            <div className="muted small">
              {fmtDate(s.start, true)} · {s.template}
            </div>
            {it.note && <div className="note-view">📝 {it.note}</div>}
          </span>
          {prTimes.has(s.start) && <span style={{ color: 'var(--warn)', fontWeight: 700, fontSize: 13 }}>★ PR</span>}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- session detail
function SessionDetail({ id, back, toast }: { id: string; back: () => void; toast: (m: string) => void }) {
  const { sessions, goals } = useData();
  const { byId } = useLibrary();
  const s: Session | undefined = sessions.find((x) => x.id === id);
  if (!s) return null;
  return (
    <div className="page">
      <button className="back" onClick={back}>
        <Back /> Progress
      </button>
      <h1 style={{ marginBottom: 4 }}>{s.template}</h1>
      <p className="muted" style={{ marginTop: 0 }}>
        {fmtDate(s.start, true)} · {Math.round(((s.end ?? s.start) - s.start) / 60000)} min
      </p>
      {s.note && <p className="note-view" style={{ fontSize: 15 }}>📝 {s.note}</p>}
      <button
        className="btn primary block"
        style={{ margin: '8px 0 4px' }}
        onClick={async () => toast((await copyText(exportText(sessions, byId, 'last', Date.now(), s, goals))) ? 'Copied — paste into ChatGPT or Claude' : 'Copy failed')}
      >
        Copy for ChatGPT / Claude
      </button>
      {s.items.map((it, i) => {
        const ex = byId.get(it.exId);
        return (
          <div key={i} className="list-item">
            <span style={{ flex: 1 }}>
              <b>{ex?.n ?? 'Unknown exercise'}</b>
              {it.supersetWithNext && <span className="ss-tag"> · superset ↓</span>}
              <div className="muted small">{ex ? summarize(ex, it.sets) : ''}</div>
              {it.note && <div className="note-view">📝 {it.note}</div>}
            </span>
          </div>
        );
      })}
      <button
        className="btn danger block"
        style={{ marginTop: 24 }}
        onClick={() => {
          if (!confirm('Delete this workout from your history? This cannot be undone.')) return;
          update((d) => void (d.sessions = d.sessions.filter((x) => x.id !== id)));
          toast('Workout deleted');
          back();
        }}
      >
        Delete this workout
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- goals (sent with AI copy)
function GoalsBox() {
  const { goals } = useData();
  return (
    <div style={{ marginBottom: 16 }}>
      <div className="muted small" style={{ marginBottom: 6 }}>
        My goals (included when you copy for ChatGPT / Claude)
      </div>
      <textarea
        className="note"
        rows={3}
        value={goals ?? ''}
        placeholder={DEFAULT_GOALS}
        onChange={(e) => update((d) => void (d.goals = e.target.value || undefined))}
      />
    </div>
  );
}

// ---------------------------------------------------------------- copy for AI
function AskAi({ toast }: { toast: (m: string) => void }) {
  const { sessions, goals } = useData();
  const { byId } = useLibrary();
  const copy = async (range: ExportRange) => {
    const txt = exportText(sessions, byId, range, Date.now(), undefined, goals);
    if (!txt) return toast('No workouts in that range yet');
    toast((await copyText(txt)) ? 'Copied — paste into ChatGPT or Claude' : 'Copy failed');
  };
  return (
    <>
      <h2>Ask ChatGPT / Claude</h2>
      <p className="muted small" style={{ marginTop: 0 }}>
        Copies your history, notes, effort and trends, plus a built-in coaching brief (your goals, reps in reserve, progressive overload).
        Paste it into any AI chat and ask nothing else. Edit your goals under Settings below.
      </p>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn sm block" onClick={() => copy('4w')}>
          Last 4 weeks
        </button>
        <button className="btn sm block" onClick={() => copy('12w')}>
          Last 12 weeks
        </button>
        <button className="btn sm block" onClick={() => copy('all')}>
          Everything
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- backup / settings
function Backup({ toast, defaultRest }: { toast: (m: string) => void; defaultRest: number }) {
  const file = useRef<HTMLInputElement>(null);
  const save = async () => {
    const name = `liftlog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const f = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      try {
        await navigator.share({ files: [f], title: 'LiftLog backup' });
        return;
      } catch {
        /* cancelled -> fall back to download */
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <>
      <h2>Settings & backup</h2>
      <GoalsBox />
      <div className="muted small" style={{ marginBottom: 6 }}>
        Default rest timer
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {[60, 90, 120, 180].map((r) => (
          <button key={r} className={'chip' + (defaultRest === r ? ' on' : '')} onClick={() => update((d) => void (d.defaultRest = r))}>
            {r < 120 ? `${r}s` : `${r / 60} min`}
          </button>
        ))}
      </div>
      <p className="muted small">Your data lives only on this phone. Save a backup now and then (e.g. to Files or iCloud Drive).</p>
      <div className="row">
        <button className="btn block" onClick={save}>
          Save backup
        </button>
        <button className="btn block" onClick={() => file.current?.click()}>
          Restore
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          if (!confirm('Replace everything on this phone with the backup?')) return;
          try {
            importJson(await f.text());
            toast('Backup restored');
          } catch (err) {
            alert((err as Error).message);
          }
        }}
      />
    </>
  );
}
