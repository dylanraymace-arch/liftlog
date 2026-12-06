const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Check = () => (
  <svg viewBox="0 0 24 24" {...p} strokeWidth={3}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
export const Link = () => (
  <svg viewBox="0 0 24 24" {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
);
export const More = () => (
  <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
);
export const Dumbbell = () => (
  <svg viewBox="0 0 24 24" {...p}><path d="M6 7v10M3.5 9.5v5M18 7v10M20.5 9.5v5M6 12h12" /></svg>
);
export const Chart = () => (
  <svg viewBox="0 0 24 24" {...p}><path d="M4 19h16" /><path d="M5 15l4.5-4.5 3.5 3L19 7" /></svg>
);
export const Back = () => (
  <svg viewBox="0 0 24 24" {...p} width="20" height="20"><path d="M15 5l-7 7 7 7" /></svg>
);
export const Close = () => (
  <svg viewBox="0 0 24 24" {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
