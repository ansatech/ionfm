/** Whole number (the prototype's n0). */
export const n0 = (v: number) => String(Math.round(v));
/** Whole pounds (the prototype's g0). */
export const g0 = (v: number) => '£' + Math.round(v).toLocaleString('en-GB');

const ord = (n: number) => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return n + 'th';
  return n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
};

/** "Monday 2nd November 2026" (the prototype's dLong). */
export function dLong(d: Date): string {
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${ord(d.getDate())} ${d.toLocaleDateString('en-GB', { month: 'long' })} ${d.getFullYear()}`;
}
