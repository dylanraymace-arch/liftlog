import { useEffect, useRef, useState } from 'react';

let audio: AudioContext | null = null;
/** Call from a tap so iOS lets us play sound later. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    /* no audio */
  }
}
function beep() {
  if (!audio) return;
  const t = audio.currentTime;
  [0, 0.25, 0.5].forEach((d, i) => {
    const o = audio!.createOscillator();
    const g = audio!.createGain();
    o.frequency.value = i === 2 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.3, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
    o.connect(g).connect(audio!.destination);
    o.start(t + d);
    o.stop(t + d + 0.2);
  });
}

export interface Rest {
  end: number;
  total: number;
}

export function RestBar({ rest, setRest }: { rest: Rest | null; setRest: (r: Rest | null) => void }) {
  const [now, setNow] = useState(Date.now());
  const fired = useRef<number | null>(null);

  useEffect(() => {
    if (!rest) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [rest]);

  if (!rest) return null;
  const left = Math.ceil((rest.end - now) / 1000);

  if (left <= 0 && fired.current !== rest.end) {
    fired.current = rest.end;
    beep();
    navigator.vibrate?.([200, 100, 200]);
    setTimeout(() => setRest(null), 4000);
  }

  const adj = (d: number) => setRest({ end: rest.end + d * 1000, total: Math.max(rest.total + d, 1) });
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className={'rest' + (left <= 0 ? ' go' : '')} role="timer" aria-live="polite">
      <span className="t">{left > 0 ? mmss(left) : 'Go!'}</span>
      <span className="muted small" style={{ flex: 1 }}>
        {left > 0 ? 'Rest' : 'Next set'}
      </span>
      {left > 0 && (
        <>
          <button className="btn sm" onClick={() => adj(-15)}>
            −15
          </button>
          <button className="btn sm" onClick={() => adj(15)}>
            +15
          </button>
        </>
      )}
      <button className="btn sm ghost" onClick={() => setRest(null)}>
        {left > 0 ? 'Skip' : 'OK'}
      </button>
      <div className="bar" style={{ width: `${Math.max(0, Math.min(100, (left / rest.total) * 100))}%` }} />
    </div>
  );
}
