/** Response time per priority in hours; Planned has none. From the prototype's PRI table. */
const PRIORITY_HOURS: Record<number, number | null> = { 1: 2, 2: 4, 3: 24, 4: 72, 5: 240, 6: 720, 7: null };

export const PRIORITY_SLA: Record<number, string> = {
  1: 'Due in 2 hours',
  2: 'Due in 4 hours',
  3: 'Due in 24 hours',
  4: 'Due in 3 days',
  5: 'Due in 10 days',
  6: 'Due in 30 days',
  7: 'By target date',
};

/** Target for a priority counted from now; Planned defaults to 14 days at 17:00 (as targetFor). */
export function targetForPriority(p: number, now = new Date()): string {
  const h = PRIORITY_HOURS[p];
  if (h) return new Date(now.getTime() + h * 3_600_000).toISOString();
  const d = new Date(now);
  d.setDate(d.getDate() + 14);
  d.setHours(17, 0, 0, 0);
  return d.toISOString();
}

/** 06:00 to 20:00 in 15-minute steps, as the prototype's TIMES. */
export const TIMES = (() => {
  const out: string[] = [];
  for (let h = 6; h <= 20; h++)
    for (const m of [0, 15, 30, 45]) {
      if (h === 20 && m) break;
      out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  return out;
})();

/** TIMES plus `time` when it is off the 15-minute grid, so a select can still show it. */
export const timesWith = (time: string) => (TIMES.includes(time) ? TIMES : [...TIMES, time].sort());

const pad = (n: number) => String(n).padStart(2, '0');
/** YYYY-MM-DD in local time. */
export const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** HH:MM in local time. */
export const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** ISO timestamp from a local date and HH:MM. */
export const fromLocal = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString();
