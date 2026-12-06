import { useCallback, useState } from 'react';
import { Chart, Dumbbell } from './ui/icons';
import { Logger } from './ui/Logger';
import { Progress } from './ui/Progress';
import { RestBar, unlockAudio, type Rest } from './ui/RestBar';

export default function App() {
  const [tab, setTab] = useState<'log' | 'progress'>('log');
  const [rest, setRest] = useState<Rest | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const toast = useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(null), 2500);
  }, []);
  const startRest = useCallback((secs: number) => {
    unlockAudio();
    setRest({ end: Date.now() + secs * 1000, total: secs });
  }, []);

  return (
    <div className="app">
      {tab === 'log' ? <Logger onRest={startRest} toast={toast} /> : <Progress toast={toast} />}
      <RestBar rest={rest} setRest={setRest} />
      {msg && <div className="toast">{msg}</div>}
      <nav className="tabs">
        <button className={tab === 'log' ? 'on' : ''} onClick={() => setTab('log')}>
          <Dumbbell />
          Log
        </button>
        <button className={tab === 'progress' ? 'on' : ''} onClick={() => setTab('progress')}>
          <Chart />
          Progress
        </button>
      </nav>
    </div>
  );
}
