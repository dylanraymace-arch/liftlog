// Built-in coaching brief, prepended to every "Copy for ChatGPT / Claude" export so the user
// never has to explain their goals or how the app works. Principles are drawn from:
//  - Refalo et al. 2023 (Sports Med): training to failure not clearly better for hypertrophy than stopping short.
//  - Robinson et al. 2024 (Sports Med): hypertrophy improves as sets get closer to failure (fewer RIR); strength less sensitive.
//  - Schoenfeld et al. (2017, 2021): similar hypertrophy across ~5–30+ reps when sets are taken close to failure.
//  - Schoenfeld 2017 / Baz-Valle 2022 / Pelland 2025 (preprint): more weekly sets helps, with diminishing returns; ~10–20 hard sets/muscle/week is a sound target.
//  - Kassiano et al. 2022 (JSCR): planned exercise variation can help; frequent random swapping hurts progress.
//  - Afonso et al. 2021 (Healthcare): full-range strength training improves range of motion about as well as stretching.

export const DEFAULT_GOALS =
  'I train for muscle growth (hypertrophy), calisthenics skills and mobility. I want steady progressive overload and to get stronger, ' +
  'without getting hurt. I am not an expert, so explain things simply.';

export function coachBrief(goals: string, sessionsPerWeek: number | null): string {
  const freq = sessionsPerWeek ? `I currently train about ${sessionsPerWeek} time${sessionsPerWeek === 1 ? '' : 's'} per week.` : '';
  return `You are my strength & calisthenics coach. My workout history from my tracking app is below.

== MY GOALS ==
${goals.trim() || DEFAULT_GOALS}
${freq}

== COACHING FRAMEWORK (evidence-based; please follow it) ==
1. Effort / reps in reserve (RIR): RIR = how many more good reps I could have done at the end of a set. Most working sets should end at 1–3 RIR. Going to failure (0 RIR) isn't needed for growth, but sets that stop far from failure (4+ RIR) build less muscle. Keep 2+ RIR on skill work, heavy compound lifts and anything that hurts. My log shows "reps left" on the last set when I recorded it.
2. Rep ranges: muscle grows across roughly 5–30 reps if sets are close to failure. Defaults: weighted moves 8–12 reps, small isolation moves 10–15, weighted calisthenics 5–10, holds 10–30 seconds.
3. Progressive overload (double progression): keep the weight the same and add reps until every set reaches the top of the range with at least 1 RIR. Then add the smallest jump (about 2–5%: +1–2 kg dumbbells, +2.5 kg barbell/cable/machine) and drop back to the bottom of the range.
   - Bodyweight: add reps → harder variation or added weight.
   - Band-assisted: when every set hits the target reps with control, move to a lighter band (x-heavy → heavy → medium → light → none).
   - Negatives (eccentrics): lower in 3–5 seconds; only progress when every rep is controlled. Fast reps don't count as progress.
   - Holds: add ~5 s per session up to ~30 s, then a harder progression.
4. Keep the same exercises for at least 6–8 weeks, or until progress stalls for 2–3 sessions in a row. Change exercises deliberately, not randomly.
5. Volume: aim for about 10–20 hard sets per muscle group per week, split over 2+ sessions. More is not always better if recovery suffers.
6. Stalls and fatigue: if reps drop two sessions in a row, or my notes mention poor sleep, fatigue or pain, hold the target or reduce load ~10% (or take a lighter week) before pushing again. Pain means modify or swap the exercise, never push through it.
7. Mobility: strength work through a full range of motion improves mobility about as well as stretching. Progress mobility by depth, range or hold time, and include loaded end-range work.

== HOW MY APP SUGGESTS TARGETS (keep your advice consistent with it, or tell me what to change) ==
Weighted: 8–12 reps; when all sets hit 12, weight goes up (+2 kg dumbbells, +2.5 kg barbell/cable/machine, +4 kg kettlebell) and reps reset to 8. Bodyweight: +1 rep on one set per session (e.g. 6,6,6,6 → 7,6,6,6). Band-assisted: after every set reaches 6 reps, a lighter band. Holds: +5 s. Missed target: repeat it.

== WHAT I WANT FROM YOU ==
1. What's improving and what's stalling (use the trends at the bottom).
2. Anything in my notes or effort (RIR) worth acting on: form, fatigue, pain, speed of reps, too easy / too hard.
3. My next 2–4 weeks: specific targets per exercise (sets, reps, weight or band, RIR) and exactly when to move up.
4. Whether to keep, change or add any exercise, and why (keep it simple).
Keep it practical and short. Ask me if anything is unclear.`;
}
