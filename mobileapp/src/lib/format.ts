const pad = (n: number) => String(n).padStart(2, '0');

export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayYmd = () => ymd(new Date());
export const fromYmd = (s: string) => new Date(`${s}T12:00:00`);
export function addDays(s: string, n: number) {
  const d = fromYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

export const nowHM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const toMin = (t?: string | null) => {
  if (!t) return 0;
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
/** Minutes from a to b (HH:MM), or to now when b is missing. */
export const minsBetween = (a?: string | null, b?: string | null) =>
  a ? Math.max(0, toMin(b || nowHM()) - toMin(a)) : 0;
export const hhmm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const hm = (m: number) => `${Math.floor(m / 60)}h ${pad(m % 60)}m`;

export function ampm(t?: string | null) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m || 0)} ${h < 12 ? 'am' : 'pm'}`;
}
export const timeOf = (iso?: string | Date | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function dmy(v?: string | Date | null) {
  if (!v) return '';
  const d = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? fromYmd(v) : new Date(v);
  if (isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
export const daysTo = (v?: string | Date | null) => {
  if (!v) return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  return Math.round((d.getTime() - Date.now()) / 864e5);
};

export const gbp = (n: number) => `£${(Number(n) || 0).toFixed(2)}`;

export const longDate = (s: string) =>
  fromYmd(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export const andList = (a: string[]) =>
  a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
