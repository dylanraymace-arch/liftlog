import { useMemo, useState } from 'react';
import { EQUIP, GROUPS, equipLabel, groupLabel, useLibrary } from '../lib/library';
import { search } from '../lib/search';
import { uid, update } from '../lib/store';
import type { Exercise, Measure } from '../lib/types';
import { Close } from './icons';

const MEASURES: [Measure, string][] = [
  ['w', 'Weight + reps'],
  ['r', 'Bodyweight reps'],
  ['t', 'Time (hold)'],
  ['a', 'Band-assisted'],
];

export function Picker({ onPick, onClose, inWorkout }: { onPick: (e: Exercise) => void; onClose: () => void; inWorkout: Set<string> }) {
  const { index, usage } = useLibrary();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [equip, setEquip] = useState('');
  const [creating, setCreating] = useState(false);
  const [measure, setMeasure] = useState<Measure>('w');

  const results = useMemo(() => search(index, q, { group, equip, usage, limit: 60 }), [index, q, group, equip, usage]);
  const name = q.trim().replace(/\s+/g, ' ');
  const exact = results.some((r) => r.n.toLowerCase() === name.toLowerCase());

  const create = () => {
    const ex: Exercise = {
      id: 'custom-' + uid(),
      n: name.replace(/\b\w/g, (c) => c.toUpperCase()),
      a: [],
      m: measure,
      e: equip || (measure === 'w' ? 'other' : 'bw'),
      g: group || 'other',
      src: 'custom',
    };
    update((d) => void d.custom.push(ex));
    onPick(ex);
  };

  return (
    <div className="sheet">
      <div className="sheet-head">
        <input
          autoFocus
          type="search"
          placeholder="Search 1,100+ exercises…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCreating(false);
          }}
          enterKeyHint="search"
          autoCorrect="off"
          autoCapitalize="off"
        />
        <button className="icon-btn" aria-label="Close" onClick={onClose}>
          <Close />
        </button>
      </div>
      <div className="chips">
        {GROUPS.map(([k, l]) => (
          <button key={k} className={'chip' + (group === k ? ' on' : '')} onClick={() => setGroup(group === k ? '' : k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="chips" style={{ paddingTop: 0 }}>
        {EQUIP.map(([k, l]) => (
          <button key={k} className={'chip' + (equip === k ? ' on' : '')} onClick={() => setEquip(equip === k ? '' : k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="results">
        {!q && !group && !equip && Object.keys(usage).length > 0 && <div className="muted small" style={{ padding: '6px 10px' }}>Your most used</div>}
        {results.map((ex) => (
          <button key={ex.id} className="result" onClick={() => onPick(ex)}>
            <span style={{ minWidth: 0 }}>
              <b>{ex.n}</b>
              <span className="meta">
                {groupLabel(ex.g)} · {equipLabel(ex.e)}
                {usage[ex.id] ? ` · done ${usage[ex.id]}×` : ''}
              </span>
            </span>
            {inWorkout.has(ex.id) && <span className="in">ADDED</span>}
          </button>
        ))}
        {name.length > 1 && !exact && !creating && (
          <button className="result add" onClick={() => setCreating(true)}>
            + Add “{name}” as a new exercise
          </button>
        )}
        {creating && (
          <div style={{ padding: '12px 10px' }}>
            <b>New: {name}</b>
            <div className="muted small">How do you track it?</div>
            <div className="seg">
              {MEASURES.map(([m, l]) => (
                <button key={m} className={'chip' + (measure === m ? ' on' : '')} style={{ justifyContent: 'center', height: 40 }} onClick={() => setMeasure(m)}>
                  {l}
                </button>
              ))}
            </div>
            <button className="btn primary block" onClick={create}>
              Add exercise
            </button>
          </div>
        )}
        {!results.length && !name && <p className="empty">Nothing matches those filters</p>}
      </div>
    </div>
  );
}
