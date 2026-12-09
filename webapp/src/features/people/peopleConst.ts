import { DAY, NOW, dmy, ymd } from '../pos/poData';
import type { AbsenceType, ApiAbsence, EngineerRow, EngineerVisit, Kit, Perm, Qual } from './peopleApi';

/* Fixed lists and helpers for the staff and subcontractor pages (the prototype's ABT, rcDays, rcAbs,
   rcEngDue and lvClash), working on API records. */

export type AbsStyle = { l: string; c: string; bg: string; ink: string };

/** Absence types and their colours (the prototype's ABT). */
export const ABT: Record<AbsenceType, AbsStyle> = {
  LEAVE: { l: 'Annual leave', c: '#5C7C99', bg: '#EEF2F6', ink: '#34506A' },
  SICK: { l: 'Sick', c: '#A3667A', bg: '#F6EEF1', ink: '#71384C' },
  TRAINING: { l: 'Training', c: '#6E6AA8', bg: '#EFEEF7', ink: '#46427E' },
  CUSTOM: { l: 'Custom', c: '#857F74', bg: '#F2F1EE', ink: '#55504A' },
};

/** The choices on "Add time off". */
export const LEAVE_CHOICES: [string, AbsenceType][] = [
  ['Annual leave', 'LEAVE'],
  ['Sick', 'SICK'],
  ['Training', 'TRAINING'],
  ['Other', 'CUSTOM'],
];

/** Whole days from today to a 'YYYY-MM-DD' date (rcDays). An empty date is far off. */
export const rcDays = (d: string | null | undefined) =>
  d ? Math.round((+new Date(d + 'T12:00') - +NOW) / DAY) : Number.POSITIVE_INFINITY;
export const dmyD = (d: string | null | undefined) => (d ? dmy(new Date(d + 'T12:00')) : '');
export const inDays = (n: number) => ymd(new Date(+NOW + n * DAY));
export const YEAR = String(NOW.getFullYear());

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
};
export const absFull = (a: ApiAbsence) =>
  !a.startTime || !a.endTime || (a.startTime === '00:00' && a.endTime === '24:00');
export const absDays = (a: ApiAbsence) =>
  absFull(a) ? 1 : Math.round(((toMin(a.endTime!) - toMin(a.startTime!)) / 60 / 8) * 2) / 2;
export const absLab = (a: ApiAbsence) => (a.type === 'CUSTOM' ? a.note || 'Custom' : ABT[a.type].l);

/** Days of one kind taken this year (rcAbs). */
export const rcAbs = (e: Pick<EngineerRow, 'absences'>, type: AbsenceType) =>
  e.absences.filter((a) => a.type === type && a.date.startsWith(YEAR)).reduce((x, a) => x + absDays(a), 0);

export const quals = (e: Pick<EngineerRow, 'qualsJson'>): Qual[] => (Array.isArray(e.qualsJson) ? e.qualsJson : []);
export const kit = (e: Pick<EngineerRow, 'kitJson'>): Kit[] => (Array.isArray(e.kitJson) ? e.kitJson : []);
export const perm = (e: Pick<EngineerRow, 'permissionsJson'>): Perm =>
  e.permissionsJson && typeof e.permissionsJson === 'object' ? e.permissionsJson : {};

/** What needs doing for an engineer: tickets expiring, kit due, MOT (rcEngDue). */
export function engDue(e: EngineerRow) {
  const o: string[] = [];
  quals(e).forEach((q) => {
    if (!q.exp) return;
    const n = rcDays(q.exp);
    if (n < 0) o.push((q.name || 'Qualification') + ' expired');
    else if (n <= 30) o.push((q.name || 'Qualification') + ' due ' + dmyD(q.exp));
  });
  kit(e).forEach((q) => {
    if (q.on && q.due && rcDays(q.due) <= 30)
      o.push((q.name || 'Equipment') + (rcDays(q.due) < 0 ? ' calibration overdue' : ' check due'));
  });
  if (e.motDue && rcDays(e.motDue) <= 30) o.push('MOT due ' + dmyD(e.motDue));
  return o;
}

/** A new id for a licence or piece of kit, so files stay with it when rows are reordered or removed. */
export const rowId = () => Math.random().toString(36).slice(2, 10);

/** Booked visits on days the engineer is off (lvClash, lvClashNote). */
const DONE = ['Completed', 'Cancelled', 'Aborted'];
export const lvClash = (visits: EngineerVisit[], from: string, to: string) =>
  visits
    .filter((v) => v.date >= from && v.date <= to && !DONE.includes(v.outcome))
    .sort((a, b) => a.date.localeCompare(b.date));
export function lvClashNote(e: EngineerRow, visits: EngineerVisit[]) {
  const days = new Set(e.absences.filter((a) => a.date >= ymd(NOW)).map((a) => a.date));
  if (!days.size) return [];
  return visits
    .filter((v) => days.has(v.date) && !DONE.includes(v.outcome))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Login roles: the label shown and the account role behind it. */
export const ROLE_CHOICES: { label: string; role: 'ENGINEER' | 'OFFICE' | 'DIRECTOR' }[] = [
  { label: 'Engineer', role: 'ENGINEER' },
  { label: 'Lead engineer', role: 'ENGINEER' },
  { label: 'Office', role: 'OFFICE' },
  { label: 'Director', role: 'DIRECTOR' },
];
