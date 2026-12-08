import type { ScheduleAbsence, ScheduleVisit } from './scheduleApi';

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Diary geometry: 30 minutes is 22px, the day runs midnight to midnight. */
export const ROW_H = 22;
export const DAY_MINS = 24 * 60;
/** Where the diary opens: 07:00. */
export const OPEN_AT_MINS = 7 * 60;

const pad = (n: number) => String(n).padStart(2, '0');
/** "YYYY-MM-DD" of a local date. */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Local noon on a "YYYY-MM-DD", safe from DST edges. */
export const fromYmd = (s: string) => new Date(`${s}T12:00:00`);
export const addDays = (s: string, n: number) => {
  const d = fromYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
/** The Monday on or before a date. */
export const mondayOf = (s: string) => addDays(s, -((fromYmd(s).getDay() + 6) % 7));
export const weekOf = (s: string) => {
  const mon = mondayOf(s);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i));
};
export const isWeekend = (s: string) => fromYmd(s).getDay() % 6 === 0;

export const ord = (n: number) =>
  n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
/** "Tue 8th Dec" (the prototype's dlab). */
export const dayLabel = (s: string) => {
  const d = fromYmd(s);
  return `${DAYS[d.getDay()]} ${ord(d.getDate())} ${MONTHS[d.getMonth()].slice(0, 3)}`;
};
/** The navigation label: "Tue 8th December" or "7th December to 13th December". */
export const rangeLabel = (days: string[]) => {
  const a = fromYmd(days[0]);
  if (days.length === 1) return `${DAYS[a.getDay()]} ${ord(a.getDate())} ${MONTHS[a.getMonth()]}`;
  const b = fromYmd(days[days.length - 1]);
  return `${ord(a.getDate())} ${MONTHS[a.getMonth()]} to ${ord(b.getDate())} ${MONTHS[b.getMonth()]}`;
};

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
};
export const toHm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

/** Visit outcomes that still take up the engineer's time. */
const counts = (v: ScheduleVisit) => v.outcome !== 'Completed';
const overlaps = (a: ScheduleVisit, b: ScheduleVisit) =>
  toMin(a.startTime) < toMin(b.endTime) && toMin(b.startTime) < toMin(a.endTime);

/** Pairs of overlapping visits for one engineer on one day; at least one of each pair is in `shown`. */
export function clashPairs(all: ScheduleVisit[], shown: ScheduleVisit[]): [ScheduleVisit, ScheduleVisit][] {
  const ids = new Set(shown.map((v) => v.id));
  const by = new Map<string, ScheduleVisit[]>();
  for (const v of all.filter(counts)) {
    const k = `${v.engineerId}|${v.date}`;
    by.set(k, [...(by.get(k) ?? []), v]);
  }
  const out: [ScheduleVisit, ScheduleVisit][] = [];
  for (const list of by.values()) {
    for (let i = 0; i < list.length; i++)
      for (let k = i + 1; k < list.length; k++) {
        const [x, y] = [list[i], list[k]];
        if ((ids.has(x.id) || ids.has(y.id)) && overlaps(x, y)) out.push([x, y]);
      }
  }
  return out;
}

/** Every visit in a clash, for the red outline. */
export const clashIds = (pairs: [ScheduleVisit, ScheduleVisit][]) => new Set(pairs.flatMap(([a, b]) => [a.id, b.id]));

export type Laned = { v: ScheduleVisit; lane: number; lanes: number };

/** Side-by-side lanes for overlapping visits in one column (the prototype's spLanes). */
export function lanes(list: ScheduleVisit[]): Laned[] {
  const sorted = [...list].sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
  const L: ScheduleVisit[][] = [];
  const placed = sorted.map((v) => {
    let i = 0;
    while (L[i]?.some((p) => overlaps(p, v))) i++;
    (L[i] ??= []).push(v);
    return { v, lane: i };
  });
  return placed.map((p) => ({ ...p, lanes: L.length }));
}

export const ABSENCE: Record<ScheduleAbsence['type'], { label: string; c: string; bg: string; ink: string }> = {
  LEAVE: { label: 'Annual leave', c: '#5C7C99', bg: '#EEF2F6', ink: '#34506A' },
  SICK: { label: 'Sick', c: '#A3667A', bg: '#F6EEF1', ink: '#71384C' },
  TRAINING: { label: 'Training', c: '#6E6AA8', bg: '#EFEEF7', ink: '#46427E' },
  CUSTOM: { label: 'Custom', c: '#857F74', bg: '#F2F1EE', ink: '#55504A' },
};

/** Start and end of an absence; no times means the whole day. */
export const absenceSpan = (a: ScheduleAbsence) => ({ start: a.startTime ?? '00:00', end: a.endTime ?? '24:00' });
export const isFullDay = (a: ScheduleAbsence) => {
  const { start, end } = absenceSpan(a);
  return start === '00:00' && end === '24:00';
};
/** Custom absences use their note as the label. */
export const absenceLabel = (a: ScheduleAbsence) => (a.type === 'CUSTOM' ? a.note || 'Custom' : ABSENCE[a.type].label);

/** Most days of time off added in one go. */
export const MAX_ABSENCE_DAYS = 31;

/** Days from `from` to `to`; in a range, weekends are left out (as the prototype does). */
export function absenceDays(from: string, to: string): string[] {
  if (from === to) return [from];
  const out: string[] = [];
  for (let d = from; d <= to && out.length <= MAX_ABSENCE_DAYS; d = addDays(d, 1)) if (!isWeekend(d)) out.push(d);
  return out;
}
