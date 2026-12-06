// Builds src/data/exercises.json from three sources:
//  1. scripts/core-exercises.txt  — curated list with clean names + aliases (wins on conflicts)
//  2. ../moveright/src/data/exercises.ts — the old app's calisthenics/mobility library
//  3. .cache/fedb.json — free-exercise-db (public domain, github.com/yuhonas/free-exercise-db)
// Run: npm run build:exercises
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = [];
const seen = new Map(); // dedupe key -> exercise

// ---- dedupe key: lowercase words, singular, synonyms collapsed, sorted ----
const SYN = {
  db: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell', kettlebells: 'kettlebell',
  pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', chinups: 'chin up', pushup: 'push up',
  pushups: 'push up', ups: 'up', situp: 'sit up', flye: 'fly', flyes: 'fly', flies: 'fly', ez: 'ez', 'e-z': 'ez',
  bodyweight: '', body: '', only: '', standard: '', basic: '', the: '', with: '', a: '', on: '',
};
function words(s) {
  return s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .flatMap((w) => (w in SYN ? SYN[w].split(' ') : [w]))
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}
const key = (s) => words(s).join(' ');
// Extra keys: same name without a leading equipment word, so "Barbell Back Squat" matches core "Back Squat".
const variants = (s, strip) => {
  const re = new RegExp('^(' + strip.join('|') + ')\\s+', 'i');
  const base = s.replace(/\s*\((barbell|dumbbell|kettlebell|loaded|machine|cable)\)/gi, '').trim();
  return [s, base, base.replace(re, '')];
};

function add(ex, keys) {
  const ks = keys.map(key);
  if (ks.some((k) => seen.has(k))) return false;
  ex.id = ex.id || slug(ex.n);
  if (out.some((o) => o.id === ex.id)) ex.id += '-' + ex.src;
  out.push(ex);
  ks.forEach((k) => seen.set(k, ex));
  return true;
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- 1. core ----------
const coreTxt = fs.readFileSync(path.join(root, 'scripts/core-exercises.txt'), 'utf8');
let coreCount = 0;
for (const line of coreTxt.split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [n, aliases, m, e, g] = line.split('|').map((s) => s.trim());
  const a = aliases ? aliases.split(',').map((s) => s.trim()).filter(Boolean) : [];
  if (!['w', 'r', 'a', 't'].includes(m)) throw new Error('bad measure: ' + line);
  // Only the name is used for dedupe within core (aliases may be shared on purpose, e.g. "machine row").
  const ex = { n, a, m, e, g, src: 'core' };
  if (!add(ex, [n])) throw new Error('duplicate core exercise: ' + n);
  coreCount++;
}
// Register core aliases as dedupe keys too, so other sources don't re-add them.
for (const ex of out) for (const al of ex.a) if (!seen.has(key(al))) seen.set(key(al), ex);

// ---------- 2. old moveright library ----------
let oldCount = 0;
const oldPath = path.join(root, '../moveright/src/data/exercises.ts');
if (fs.existsSync(oldPath)) {
  const src = fs.readFileSync(oldPath, 'utf8');
  const blocks = src.split(/\n  \{\n/).slice(1);
  const pick = (b, f) => (b.match(new RegExp(f + ": '([^']*)'")) || [])[1];
  const arr = (b, f) => ((b.match(new RegExp(f + ': \\[([^\\]]*)\\]')) || [])[1] || '').match(/'[^']*'/g)?.map((s) => s.slice(1, -1)) || [];
  for (const b of blocks) {
    const raw = pick(b, 'name');
    if (!raw) continue;
    const n = JSON.parse('"' + raw + '"'); // decode \u escapes
    const mt = pick(b, 'measurementType');
    const cats = arr(b, 'categories');
    const eq = arr(b, 'equipment');
    const canW = /canAddWeight: true/.test(b);
    const mg = pick(b, 'muscleGroup') || '';
    const e = eq.includes('machine') ? 'machine' : eq.includes('barbell') ? 'bb' : eq.includes('kettlebell') ? 'kb'
      : eq.includes('dumbbell') ? 'db' : eq.includes('rings') ? 'rings' : eq.includes('pullup_bar') ? 'bar'
      : eq.some((x) => x.startsWith('band')) ? 'band' : 'bw';
    const m = mt === 'time' || mt === 'pails_rails' ? 't' : ['kb', 'db', 'bb', 'machine'].includes(e) ? 'w' : canW ? 'r' : 'r';
    const c = cats[0] || '';
    const g = c === 'upper_pull' ? 'pull' : c === 'upper_push' ? 'push' : c.startsWith('legs') ? 'legs'
      : c === 'core' || c === 'compression' ? 'core' : c === 'handstand_wrist' || c === 'capoeira' ? 'skill'
      : c === 'kettlebell_focused' ? (/chest|shoulders|triceps/.test(mg) ? 'push' : /back|biceps/.test(mg) ? 'pull' : 'legs')
      : 'mobility';
    if (add({ n: n.replace(/\s*\((Loaded)\)/, ''), a: [], m, e, g, src: 'old' }, variants(n, ['barbell', 'dumbbell', 'machine', 'cable', 'seated', 'single arm', 'ring']))) oldCount++;
  }
}

// ---------- 3. free-exercise-db ----------
let fedbCount = 0;
const fedbPath = path.join(root, '.cache/fedb.json');
const fedb = JSON.parse(fs.readFileSync(fedbPath, 'utf8'));
const EQ = { barbell: 'bb', dumbbell: 'db', 'body only': 'bw', cable: 'cable', machine: 'machine', kettlebells: 'kb', bands: 'band', 'e-z curl bar': 'ez' };
const LEGS = ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors', 'lower back'];
const PUSH = ['chest', 'shoulders', 'triceps'];
for (const x of fedb) {
  if (x.category === 'strongman') continue; // car deadlifts, yokes, atlas stones…
  let n = x.name
    .replace(/\s*-\s*(Medium Grip|Powerlifting)$/i, '')
    .replace(/^Pullups$/, 'Pull-Up')
    .replace(/^Pushups$/, 'Push-Up')
    .trim();
  const e = EQ[x.equipment] || 'other';
  const pm = (x.primaryMuscles || [])[0] || '';
  const g = x.category === 'stretching' ? 'mobility' : x.category === 'cardio' ? 'cardio'
    : LEGS.includes(pm) ? 'legs' : pm === 'abdominals' ? 'core' : PUSH.includes(pm) ? 'push' : 'pull';
  const m = x.category === 'stretching' || x.category === 'cardio' || x.force === 'static' ? 't' : e === 'bw' ? 'r' : 'w';
  if (add({ n, a: [], m, e, g, src: 'fedb' }, [...variants(n, ['barbell', 'dumbbell']), x.name])) fedbCount++;
}

out.sort((a, b) => a.n.localeCompare(b.n));
const dest = path.join(root, 'src/data/exercises.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out));
console.log(`core ${coreCount} + old ${oldCount} + fedb ${fedbCount} = ${out.length} exercises -> ${path.relative(root, dest)}`);
