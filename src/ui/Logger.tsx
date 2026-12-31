import { useEffect, useState } from 'react';
import { useLibrary } from '../lib/library';
import { BANDS, bandLabel, fmtKg, historyFor, nextTarget, weightStep } from '../lib/progression';
import { useData, update } from '../lib/store';
import type { Exercise, LoggedExercise, Session } from '../lib/types';
import { addExercise, discardWorkout, editActive, finishWorkout, setField, startWorkout } from '../lib/workout';
import { Check, Link, More } from './icons';
import { Picker } from './Picker';

export function Logger({ onRest, toast }: { onRest: (secs: number) => void; toast: (m: string) => void }) {
  const data = useData();
  return data.active ? <Workout s={data.active} onRest={onRest} toast={toast} /> : <Home />;
}

// ---------------------------------------------------------------- home
function ago(t: number) {
  const days = Math.floor((Date.now() - t) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

function Home() {
  const { templates, sessions } = useData();
  const { byId } = useLibrary();
  const lastDone = (name: string) => [...sessions].reverse().find((s) => s.template === name)?.start;
  return (
    <div className="page">
      <h1>Start workout</h1>
      <div className="tpl-grid">
        {templates.map((t) => {
          const ld = lastDone(t.name);
          return (
            <div key={t.name} className="tpl" role="button" onClick={() => startWorkout(t.name, byId)}>
              <b>{t.name}</b>
              <span className="muted small">
                {t.items.length} exercise{t.items.length === 1 ? '' : 's'}{ld ? ` · ${ago(ld)}` : ''}
              </span>
              <button
                className="x"
                aria-label={`Delete ${t.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`Delete the "${t.name}" template? Your logged workouts stay.`))
                    update((d) => {
                      d.templates = d.templates.filter((x) => x.name !== t.name);
                    });
                }}
              >
                ×
              </button>
            </div>
          );
        })}
        <button className="tpl new" onClick={() => startWorkout(null, byId)}>
          + Empty workout
        </button>
      </div>
      {!templates.length && (
        <p className="muted small" style={{ marginTop: 16 }}>
          Start an empty workout, name it (e.g. “Upper”), add exercises and hit Finish. Next time it shows up here, pre-filled with your targets.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- workout
function useElapsed(start: number) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const m = Math.floor((Date.now() - start) / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

function Workout({ s, onRest, toast }: { s: Session; onRest: (secs: number) => void; toast: (m: string) => void }) {
  const { byId } = useLibrary();
  const { defaultRest, templates } = useData();
  const [picking, setPicking] = useState(false);
  const [menu, setMenu] = useState(false);
  const elapsed = useElapsed(s.start);

  const finish = () => {
    const undone = s.items.reduce((n, it) => n + it.sets.filter((x) => !x.done).length, 0);
    if (undone && !confirm(`${undone} set${undone > 1 ? 's' : ''} not ticked — they won't be saved. Finish anyway?`)) return;
    const r = finishWorkout();
    toast(r ? `Saved “${r.name}” · ${r.sets} sets` : 'Nothing ticked — workout not saved');
  };

  return (
    <>
      <div className="wo-head">
        <input
          value={s.template}
          placeholder="Name (e.g. Upper)"
          list="tpl-names"
          onChange={(e) => editActive((a) => void (a.template = e.target.value))}
        />
        <datalist id="tpl-names">
          {templates.map((t) => (
            <option key={t.name} value={t.name} />
          ))}
        </datalist>
        <span className="time">{elapsed}</span>
        <button className="icon-btn" aria-label="Workout menu" onClick={() => setMenu(!menu)}>
          <More />
        </button>
        <button className="btn good sm" onClick={finish}>
          Finish
        </button>
      </div>
      {menu && (
        <div className="page" style={{ paddingBottom: 0 }}>
          <button
            className="btn danger block"
            onClick={() => {
              if (confirm('Discard this workout? Nothing from it will be saved.')) discardWorkout();
            }}
          >
            Discard workout
          </button>
        </div>
      )}
      <div className="page">
        {s.items.map((it, i) => {
          const ex = byId.get(it.exId);
          if (!ex) return null;
          const prevLinked = i > 0 && s.items[i - 1].supersetWithNext;
          const cls = [it.supersetWithNext && i < s.items.length - 1 ? 'ss-top' : '', prevLinked ? 'ss-bottom' : ''].join(' ');
          return (
            <ExerciseCard
              key={i + it.exId}
              i={i}
              it={it}
              ex={ex}
              cls={cls}
              last={i === s.items.length - 1}
              prevLinked={!!prevLinked}
              onDone={() => {
                if (!it.supersetWithNext || i === s.items.length - 1) onRest(it.rest ?? defaultRest);
              }}
            />
          );
        })}
        {!s.items.length && <p className="empty">Add your first exercise</p>}
        <button className="btn primary block" onClick={() => setPicking(true)}>
          + Add exercise
        </button>
        {s.items.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div className="muted small" style={{ marginBottom: 6 }}>
              Workout note (optional)
            </div>
            <NoteBox value={s.note ?? ''} placeholder="Sleep, energy, how it felt…" onChange={(v) => editActive((a) => void (a.note = v || undefined))} />
          </div>
        )}
      </div>
      {picking && (
        <Picker
          inWorkout={new Set(s.items.map((x) => x.exId))}
          onPick={(ex) => {
            addExercise(ex);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------- exercise card
function ExerciseCard(props: { i: number; it: LoggedExercise; ex: Exercise; cls: string; last: boolean; prevLinked: boolean; onDone: () => void }) {
  const { i, it, ex, cls, last, prevLinked, onDone } = props;
  const { sessions, defaultRest } = useData();
  const [menu, setMenu] = useState(false);
  const hist = historyFor(sessions, ex.id);
  const hint = nextTarget(ex, hist);
  const timed = ex.m === 't';
  const showKg = ex.m === 'w' || it.sets.some((x) => x.kg != null);
  const step = weightStep(ex);
  const band = it.sets[0]?.band ?? '';
  const lastNote = hist[0]?.note;
  const [noteOpen, setNoteOpen] = useState(!!it.note);

  const edit = (fn: (x: LoggedExercise) => void) => editActive((s) => fn(s.items[i]));
  const setBand = (b: string) => edit((x) => x.sets.forEach((st) => (st.band = b)));

  return (
    <div className={'card ' + cls}>
      {prevLinked && <div className="ss-tag">Superset</div>}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="ex-name">{ex.n}</div>
          <div className="hint">
            {hist.length ? (
              <>
                {hint.last}
                {hint.up && <span className="up"> · ↑ {hint.note}</span>}
                {!hint.up && <> · {hint.note}</>}
              </>
            ) : (
              'New — log what you do today'
            )}
          </div>
          {lastNote && <div className="hint last-note">📝 Last time: {lastNote}</div>}
        </div>
        {!last && (
          <button
            className={'icon-btn' + (it.supersetWithNext ? ' on' : '')}
            aria-label="Superset with next exercise"
            title="Superset with next"
            onClick={() => edit((x) => void (x.supersetWithNext = !x.supersetWithNext))}
          >
            <Link />
          </button>
        )}
        <button className="icon-btn" aria-label="Exercise options" onClick={() => setMenu(!menu)}>
          <More />
        </button>
      </div>

      {menu && (
        <div className="menu">
          <span className="muted small" style={{ width: '100%' }}>
            Rest after each set
          </span>
          {[45, 60, 90, 120, 180].map((r) => (
            <button key={r} className={'chip' + ((it.rest ?? defaultRest) === r ? ' on' : '')} onClick={() => edit((x) => void (x.rest = r))}>
              {r < 60 ? `${r}s` : `${r / 60}${r % 60 ? '.5' : ''} min`}
            </button>
          ))}
          <span style={{ width: '100%' }} />
          {i > 0 && (
            <button className="chip" onClick={() => editActive((s) => s.items.splice(i - 1, 2, s.items[i], s.items[i - 1]))}>
              ↑ Move up
            </button>
          )}
          {!last && (
            <button className="chip" onClick={() => editActive((s) => s.items.splice(i, 2, s.items[i + 1], s.items[i]))}>
              ↓ Move down
            </button>
          )}
          <button
            className="chip"
            style={{ color: 'var(--bad)' }}
            onClick={() => {
              if (confirm(`Remove ${ex.n} from this workout?`)) editActive((s) => void s.items.splice(i, 1));
            }}
          >
            Remove
          </button>
        </div>
      )}

      <div className="sets">
        <div className={'set-head' + (showKg ? '' : ' no-kg')}>
          <span>Set</span>
          {showKg && <span style={{ textAlign: 'center' }}>kg</span>}
          <span style={{ textAlign: 'center' }}>{timed ? 'Seconds' : 'Reps'}</span>
          <span />
        </div>
        {it.sets.map((st, j) => (
          <div key={j} className={'set' + (showKg ? '' : ' no-kg') + (st.done ? ' done' : '')}>
            <span className="n">{j + 1}</span>
            {showKg && <Stepper value={st.kg} base={it.sets[j - 1]?.kg} step={step} onChange={(v) => setField(i, j, { kg: v })} decimals />}
            {timed ? (
              <Stepper value={st.secs} step={5} onChange={(v) => setField(i, j, { secs: v })} />
            ) : (
              <Stepper value={st.reps} step={1} onChange={(v) => setField(i, j, { reps: v })} />
            )}
            <button
              className="check"
              aria-label={st.done ? 'Mark set not done' : 'Mark set done'}
              onClick={() => {
                setField(i, j, { done: !st.done });
                if (!st.done) onDone();
              }}
            >
              <Check />
            </button>
          </div>
        ))}
      </div>

      <div className="card-foot">
        <button
          className="chip"
          onClick={() =>
            edit((x) => {
              const prev = x.sets[x.sets.length - 1];
              x.sets.push(prev ? { ...prev, done: false } : { reps: 8, done: false });
            })
          }
        >
          + Set
        </button>
        {it.sets.length > 1 && (
          <button className="chip" onClick={() => edit((x) => void x.sets.pop())}>
            − Set
          </button>
        )}
        {ex.m === 'a' && (
          <button
            className="chip band"
            onClick={() => setBand(BANDS[(BANDS.indexOf(band as (typeof BANDS)[number]) + 1) % BANDS.length])}
            title="Tap to change band"
          >
            {band ? bandLabel(band) : 'No band'} ▾
          </button>
        )}
        {(ex.m === 'r' || ex.m === 'a') && !showKg && (
          <button className="chip" onClick={() => edit((x) => x.sets.forEach((st) => (st.kg = 0)))}>
            + Add weight
          </button>
        )}
        {(ex.m === 'r' || ex.m === 'a') && showKg && it.sets.every((x) => !x.kg) && (
          <button className="chip" onClick={() => edit((x) => x.sets.forEach((st) => delete st.kg))}>
            No weight
          </button>
        )}
        {!timed && (
          <button
            className={'chip' + (it.rir != null ? ' on' : '')}
            title="Reps in reserve: how many more good reps you could have done on your last set"
            onClick={() => edit((x) => void (x.rir = RIR_CYCLE[(RIR_CYCLE.indexOf(x.rir) + 1) % RIR_CYCLE.length]))}
          >
            {it.rir == null ? 'Reps left in tank?' : `${it.rir >= 3 ? '3+' : it.rir} left in tank`}
          </button>
        )}
        {!noteOpen && (
          <button className="chip" onClick={() => setNoteOpen(true)}>
            + Note
          </button>
        )}
      </div>
      {noteOpen && (
        <NoteBox
          value={it.note ?? ''}
          placeholder="e.g. last 2 reps were fast, felt it in my shoulder…"
          autoFocus={!it.note}
          onChange={(v) => edit((x) => void (x.note = v || undefined))}
        />
      )}
    </div>
  );
}

// Tap to cycle: not set → 3+ → 2 → 1 → 0 (couldn't do another) → not set.
const RIR_CYCLE: (number | undefined)[] = [undefined, 3, 2, 1, 0];

// ---------------------------------------------------------------- note box
function NoteBox({ value, placeholder, autoFocus, onChange }: { value: string; placeholder: string; autoFocus?: boolean; onChange: (v: string) => void }) {
  return (
    <textarea
      className="note"
      rows={2}
      value={value}
      placeholder={placeholder}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

// ---------------------------------------------------------------- stepper
function Stepper({ value, base, step, onChange, decimals }: { value?: number; base?: number; step: number; onChange: (v: number | undefined) => void; decimals?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value == null ? '' : decimals ? fmtKg(value) : String(value));
  // Empty box + tap: start from the set above (so set 2 jumps straight to set 1's weight).
  const bump = (d: number) => onChange(value == null && base ? base : Math.max(0, Math.round(((value ?? 0) + d) * 100) / 100));
  return (
    <div className="stepper">
      <button aria-label="Decrease" onClick={() => bump(-step)}>
        −
      </button>
      <input
        inputMode={decimals ? 'decimal' : 'numeric'}
        value={shown}
        placeholder={decimals ? 'kg' : '0'}
        onFocus={(e) => {
          setText(shown);
          requestAnimationFrame(() => e.target.select());
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const v = parseFloat((text ?? '').replace(',', '.'));
          onChange(Number.isFinite(v) ? v : undefined);
          setText(null);
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <button aria-label="Increase" onClick={() => bump(step)}>
        +
      </button>
    </div>
  );
}

