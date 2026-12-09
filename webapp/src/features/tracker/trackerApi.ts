import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';

/** GET /tracker/latest: active staff and their last location from the engineer app. */
export type TrackedEngineer = {
  id: number;
  code: string;
  name: string;
  avatarColor: string;
  vanReg: string | null;
  vehicleModel: string | null;
  ping: {
    event: string;
    lat: number;
    lng: number;
    accuracy: number | null;
    at: string;
    job: { id: number; jobNumber: number; name: string; site: { name: string; postcode: string | null } } | null;
  } | null;
};

export function useTracker() {
  return useQuery({
    queryKey: ['tracker', 'latest'],
    queryFn: ({ signal }) => api.get<TrackedEngineer[]>('/tracker/latest', undefined, signal),
    refetchInterval: 60_000,
  });
}

/** What the tiles count. The app reports where the engineer is, not the van's ignition. */
export type VanState = 'Moving' | 'Stopped' | 'No signal';
export const STATE_COLOUR: Record<VanState, string> = {
  Moving: '#5E9B1F',
  Stopped: '#8A938A',
  'No signal': '#E39B2D',
};
export const STATES: [VanState, string][] = [
  ['Moving', 'Travelling to a job'],
  ['Stopped', 'On site or parked'],
  ['No signal', 'No location in the last day'],
];

const HOUR = 3_600_000;

/** Travelling in the last half hour counts as moving; nothing for a day is no signal. */
export function vanState(e: TrackedEngineer, now = Date.now()): VanState {
  const p = e.ping;
  if (!p || now - +new Date(p.at) > 24 * HOUR) return 'No signal';
  if (/travel|moving|drive/i.test(p.event) && now - +new Date(p.at) <= HOUR / 2) return 'Moving';
  return 'Stopped';
}

/** "3 min ago", "2 h ago", "4 days ago". */
export function ago(at: string, now = Date.now()) {
  const m = Math.max(0, Math.round((now - +new Date(at)) / 60_000));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/** Map area: Merseyside, as on the drawn map. Positions outside it sit on the edge. */
const BOX = { n: 53.52, s: 53.3, w: -3.08, e: -2.72 };
export function pin(lat: number, lng: number) {
  const c = (v: number) => Math.min(97, Math.max(3, v));
  return { left: c(((lng - BOX.w) / (BOX.e - BOX.w)) * 100), top: c(((BOX.n - lat) / (BOX.n - BOX.s)) * 100) };
}

export const MAP_LABELS = [
  { text: 'Liverpool', ...pin(53.4084, -2.9916) },
  { text: 'Huyton', ...pin(53.411, -2.843) },
  { text: 'Bootle', ...pin(53.4461, -2.9921) },
  { text: 'Speke', ...pin(53.3473, -2.8456) },
];
