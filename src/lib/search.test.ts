import { describe, expect, it } from 'vitest';
import data from '../data/exercises.json';
import type { Exercise } from './types';
import { buildIndex, search } from './search';

const index = buildIndex(data as Exercise[]);

// [what someone types, exercise that must appear, within top N]
const CASES: [string, string, number?][] = [
  // the examples from the brief
  ['low machine row', 'Seated Cable Row'],
  ['low machine row', 'Seated Machine Row'],
  ['machine row', 'Seated Machine Row'],
  ['cable row', 'Seated Cable Row'],
  ['low row', 'Seated Cable Row'],
  ['seated row', 'Seated Cable Row'],
  ['chin up negative', 'Chin-Up Negative'],
  ['chin up negatives', 'Chin-Up Negative'],
  ['negative chin', 'Chin-Up Negative'],
  ['incline db press', 'Incline Dumbbell Press'],
  ['incline dumbbell press', 'Incline Dumbbell Press'],
  // spelling / spacing variants
  ['chinup', 'Chin-Up'],
  ['chin up', 'Chin-Up'],
  ['chn up', 'Chin-Up'],
  ['chin-ups', 'Chin-Up'],
  ['pullup', 'Pull-Up'],
  ['pull ups', 'Pull-Up'],
  ['pul up', 'Pull-Up'],
  ['pushup', 'Push-Up'],
  ['press up', 'Push-Up'],
  ['pressups', 'Push-Up'],
  ['dumbell curl', 'Dumbbell Curl'],
  ['bicep curl', 'Dumbbell Curl'],
  ['bicpe curl', 'Dumbbell Curl'],
  ['tricep pushdown', 'Triceps Pushdown'],
  ['tricpe pushdown', 'Triceps Pushdown'],
  ['rope pushdown', 'Rope Pushdown'],
  ['lat pull down', 'Lat Pulldown'],
  ['lat pulldown', 'Lat Pulldown'],
  ['pulldown', 'Lat Pulldown'],
  ['pull down', 'Lat Pulldown'],
  ['lateral raise', 'Lateral Raise'],
  ['lat raise', 'Lateral Raise'],
  ['side raise', 'Lateral Raise'],
  ['laterl raise', 'Lateral Raise'],
  ['cable lateral', 'Cable Lateral Raise'],
  // abbreviations
  ['rdl', 'Romanian Deadlift'],
  ['db rdl', 'Dumbbell Romanian Deadlift'],
  ['sl rdl', 'Single-Leg Romanian Deadlift'],
  ['ohp', 'Overhead Press'],
  ['bss', 'Bulgarian Split Squat'],
  ['kb swing', 'Kettlebell Swing'],
  ['ghr', 'Glute-Ham Raise'],
  ['hspu', 'Wall Handstand Push-Up'],
  ['t2b', 'Toes-to-Bar'],
  ['tgu', 'Turkish Get-Up'],
  ['db bench', 'Dumbbell Bench Press'],
  ['bb row', 'Barbell Row'],
  ['ez curl', 'EZ-Bar Curl'],
  // gym slang / alternative names
  ['bench', 'Barbell Bench Press'],
  ['bench press', 'Barbell Bench Press'],
  ['incline bench', 'Incline Barbell Bench Press'],
  ['chest press', 'Machine Chest Press'],
  ['chest press machine', 'Machine Chest Press'],
  ['pec deck', 'Pec Deck'],
  ['pec fly', 'Pec Deck'],
  ['butterfly', 'Pec Deck'],
  ['cable crossover', 'Cable Fly'],
  ['chest fly', 'Dumbbell Fly'],
  ['rear delt fly', 'Reverse Pec Deck'],
  ['reverse fly', 'Rear Delt Dumbbell Fly'],
  ['face pull', 'Face Pull'],
  ['facepull', 'Face Pull'],
  ['shoulder press', 'Seated Dumbbell Shoulder Press', 5],
  ['shoulder press machine', 'Machine Shoulder Press'],
  ['military press', 'Overhead Press'],
  ['leg press', 'Leg Press'],
  ['leg extension', 'Leg Extension'],
  ['leg ext', 'Leg Extension'],
  ['leg curl', 'Lying Leg Curl'],
  ['hamstring curl', 'Lying Leg Curl'],
  ['seated leg curl', 'Seated Leg Curl'],
  ['hip thrust', 'Hip Thrust'],
  ['glute bridge', 'Glute Bridge'],
  ['abductor', 'Hip Abduction Machine'],
  ['adductor machine', 'Hip Adduction Machine'],
  ['inner thigh', 'Hip Adduction Machine'],
  ['hack squat', 'Hack Squat'],
  ['squat', 'Back Squat'],
  ['goblet', 'Goblet Squat'],
  ['split squat', 'Split Squat'],
  ['lunges', 'Walking Lunge'],
  ['step up', 'Step-Up'],
  ['calf raise', 'Standing Calf Raise'],
  ['seated calf', 'Seated Calf Raise'],
  ['deadlift', 'Deadlift'],
  ['trap bar', 'Trap Bar Deadlift'],
  ['hex bar deadlift', 'Trap Bar Deadlift'],
  ['back extension', 'Back Extension'],
  ['hyperextension', 'Back Extension'],
  ['nordic', 'Nordic Hamstring Curl'],
  ['assisted pull up machine', 'Assisted Pull-Up Machine'],
  ['assisted pullup', 'Band-Assisted Pull-Up'],
  ['band chin up', 'Band-Assisted Chin-Up'],
  ['gravitron', 'Assisted Pull-Up Machine'],
  ['dips', 'Dip'],
  ['ring dip', 'Ring Dip'],
  ['t bar row', 'T-Bar Row'],
  ['tbar', 'T-Bar Row'],
  ['bent over row', 'Barbell Row'],
  ['one arm row', 'Dumbbell Row'],
  ['inverted row', 'Inverted Row'],
  ['aussie pull up', 'Inverted Row', 5],
  ['australian pull up', 'Inverted Row'],
  ['ring row', 'Ring Row'],
  ['shrug', 'Dumbbell Shrug'],
  ['hammer curl', 'Hammer Curl'],
  ['preacher', 'Preacher Curl'],
  ['skull crusher', 'Skull Crusher'],
  ['skullcrushers', 'Skull Crusher'],
  ['overhead tricep', 'Overhead Cable Triceps Extension'],
  // core / skills / mobility
  ['plank', 'Plank'],
  ['side plank', 'Side Plank'],
  ['hollow', 'Hollow Body Hold'],
  ['l sit', 'L-Sit'],
  ['lsit', 'L-Sit'],
  ['hanging leg raise', 'Hanging Leg Raise'],
  ['knee raise', 'Hanging Knee Raise'],
  ['ab wheel', 'Ab Wheel Rollout'],
  ['cable crunch', 'Cable Crunch'],
  ['pallof', 'Pallof Press'],
  ['dead bug', 'Dead Bug'],
  ['deadbugs', 'Dead Bug'],
  ['front lever', 'Front Lever'],
  ['tuck front lever', 'Tuck Front Lever'],
  ['handstand', 'Freestanding Handstand'],
  ['wall handstand', 'Wall Handstand Hold'],
  ['muscle up', 'Muscle-Up'],
  ['pistol', 'Pistol Squat'],
  ['couch stretch', 'Couch Stretch'],
  ['hip flexor stretch', 'Kneeling Hip Flexor Stretch'],
  ['90 90', '90/90 Hip Stretch'],
  ['pigeon', 'Pigeon Stretch'],
  ['dislocates', 'Band Shoulder Dislocate'],
  ['jefferson', 'Jefferson Curl'],
  ['pails rails', 'Hamstring PAILS and RAILS', 8],
  ['cat cow', 'Cat-Cow'],
  ['dead hang', 'Dead Hang'],
  ['farmers walk', "Farmer's Carry"],
  ['farmer carry', "Farmer's Carry"],
  // cardio
  ['rower', 'Rowing Machine'],
  ['row erg', 'Rowing Machine'],
  ['bike', 'Stationary Bike'],
  ['assault bike', 'Assault Bike'],
  ['treadmill', 'Treadmill Run'],
  ['stairmaster', 'Stair Climber'],
  ['skipping', 'Jump Rope'],
  ['burpees', 'Burpee'],
  // partial typing (first few letters)
  ['pul', 'Pull-Up', 5],
  ['chi', 'Chin-Up', 5],
  ['benc', 'Barbell Bench Press', 5],
  ['squ', 'Back Squat', 8],
  ['lat p', 'Lat Pulldown'],
  ['incl', 'Incline Dumbbell Press', 8],
  // old app (calisthenics library)
  ['ring chin', 'L-Sit Single Ring Chins', 8],
  ['false grip', 'False Grip Hang', 5],
  ['ginga', 'Ginga Flow Warm-Up'],
  ['role', 'Rolê'],
  // nothing matches every word -> closest partial matches
  ['grandma deadlift', 'Deadlift', 5],
  ['zercher row thing', 'Barbell Row', 10],
];

describe('exercise search', () => {
  it('has a big library', () => {
    expect(data.length).toBeGreaterThan(1000);
  });
  it('has unique ids', () => {
    expect(new Set(data.map((d) => d.id)).size).toBe(data.length);
  });

  const failures: string[] = [];
  for (const [q, want, top = 3] of CASES) {
    it(`"${q}" finds ${want} in top ${top}`, () => {
      const res = search(index, q, { limit: top }).map((e) => e.n);
      if (!res.includes(want)) failures.push(`${q} -> got [${res.join(' | ')}], want ${want}`);
      expect(res).toContain(want);
    });
  }

  it('ranks frequently used exercises first', () => {
    const ex = (data as Exercise[]).find((e) => e.n === 'Ring Row')!;
    const res = search(index, 'row', { usage: { [ex.id]: 8 }, limit: 1 });
    expect(res[0].n).toBe('Ring Row');
  });

  it('filters by group and equipment', () => {
    const res = search(index, '', { group: 'pull', equip: 'cable', limit: 100 });
    expect(res.length).toBeGreaterThan(10);
    expect(res.every((e) => e.g === 'pull' && e.e === 'cable')).toBe(true);
  });
});
