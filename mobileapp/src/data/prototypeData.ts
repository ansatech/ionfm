import { JobOutcome } from '../types';

export function todayYmd(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysYmd(ymd: string, delta: number): string {
  const d = new Date(ymd + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDayHeading(ymd: string): { sub: string; title: string; isToday: boolean } {
  const today = todayYmd();
  const isToday = ymd === today;
  const d = new Date(ymd + 'T12:00:00');
  const sub = isToday ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'long' });
  const title = d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return { sub, title, isToday };
}

export function nowHM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const JOB_OUTCOMES: JobOutcome[] = [
  'Complete',
  'End of day',
  'Parts required',
  'Quote required',
  'Follow-up required',
  'No access',
];

export const CHECKLISTS: Record<string, string[]> = {
  'Fire alarm': [
    'Control panel shows no faults',
    'Mains and standby batteries load tested',
    'Detectors tested',
    'Manual call points tested',
    'Sounders and beacons tested',
    'Log book completed',
  ],
  'Emergency lighting': [
    'Fittings switch on when mains fails',
    'Full 3-hour duration test',
    'Exit signs lit and legible',
    'Charge indicators healthy',
    'No damaged or missing fittings',
    'Log book completed',
  ],
  'Fire doors': [
    'Door leaf free from damage and holes',
    'Gaps 2 to 4mm at head and sides',
    'Intumescent strips and smoke seals intact',
    'Hinges, closer and handles secure',
    'Glazing and vision panels intact',
    'Fire door signage in place',
  ],
  'Fire extinguishers': [
    'In the right place with signage',
    'Pressure gauge in the green',
    'Tamper seal intact',
    'Body undamaged, hose clear',
    'Service label updated',
  ],
  'Roller shutters': [
    'Grease, oil and lubrication',
    'Guide fixings checked',
    'Motor bolts and limits checked',
    'Safety device / fall protection checked',
    'Manual override present and tested',
    'Opens and closes smoothly',
  ],
  'Access control': [
    'Readers and fobs working',
    'Door release and locks working',
    'Doors release on fire alarm',
    'Event log checked',
  ],
  CCTV: [
    'All cameras recording',
    'Image quality day and night',
    'Recorder keeps 31 days',
    'Time and date correct',
    'Lenses cleaned',
  ],
  _default: [
    'Safety edges and photocells tested',
    'Limit switches set correctly',
    'Motor and gearbox checked',
    'Manual override works',
    'Controls and signage in place',
  ],
};

export function checksForType(type: string): string[] {
  return CHECKLISTS[type] || CHECKLISTS._default;
}
