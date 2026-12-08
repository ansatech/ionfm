import {
  CatalogueItem,
  ClientDoc,
  Engineer,
  EquipItem,
  Job,
  JobOutcome,
  LicenceItem,
  Supplier,
  VanItem,
} from '../types';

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

export const ENGINEERS: Engineer[] = [
  { code: 'JM', name: 'Joe Murphy', color: '#4F7CA3', van: 'KX71 ION', email: 'joe.murphy@ionfm.co.uk', phone: '07700 900112' },
  { code: 'KD', name: 'Kieran Doyle', color: '#6E9C2B', van: 'KY22 ION', email: 'kieran.doyle@ionfm.co.uk', phone: '07700 900245' },
  { code: 'RH', name: 'Ryan Hughes', color: '#7A62C2', van: 'KW72 ION', email: 'ryan.hughes@ionfm.co.uk', phone: '07700 900318' },
  { code: 'DP', name: 'Dan Patel', color: '#E39B2D', van: 'KS23 ION', email: 'dan.patel@ionfm.co.uk', phone: '07700 900490' },
  { code: 'LS', name: 'Liam Shaw', color: '#2E9A5B', van: 'KT24 ION', email: 'liam.shaw@ionfm.co.uk', phone: '07700 900511' },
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
  'CCTV': [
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

export const INITIAL_VAN_STOCK: Record<string, VanItem[]> = {
  JM: [
    { id: 'v1', desc: '12V 7Ah SLA Battery', qty: 4, cost: 16.5 },
    { id: 'v2', desc: 'Apollo Optical Smoke Head', qty: 6, cost: 24.0 },
    { id: 'v3', desc: 'Call Point Glass Pack (10)', qty: 3, cost: 8.5 },
    { id: 'v4', desc: 'Intumescent Strip 15x4mm (2.1m)', qty: 8, cost: 5.2 },
    { id: 'v5', desc: 'LED Emergency Bulkhead 3hr', qty: 5, cost: 19.0 },
  ],
  KD: [
    { id: 'v6', desc: '3m Brush Strip', qty: 4, cost: 14.0 },
    { id: 'v7', desc: 'Photocell Safety Beam Pair', qty: 2, cost: 48.0 },
    { id: 'v8', desc: 'Roller Shutter Bottom Lock', qty: 2, cost: 32.0 },
  ],
  RH: [
    { id: 'v9', desc: 'Paxton Proximity Fob (Pack 10)', qty: 3, cost: 28.0 },
    { id: 'v10', desc: '12V Maglock 280kg', qty: 2, cost: 42.0 },
  ],
  DP: [
    { id: 'v11', desc: '6L Foam Extinguisher', qty: 4, cost: 29.0 },
    { id: 'v12', desc: '2kg CO2 Extinguisher', qty: 3, cost: 34.0 },
  ],
  LS: [
    { id: 'v13', desc: 'LED Emergency Exit Sign', qty: 4, cost: 26.0 },
  ],
};

export const SUPPLIERS: Supplier[] = [
  { name: 'CEF Liverpool', acc: 'ION-4421', branch: 'Edge Lane, Liverpool, L7 9NG', phone: '0151 228 4100' },
  { name: 'Came UK', acc: 'CAME-3019', branch: 'Nottingham, NG7 2AW', phone: '0115 921 0430' },
  { name: 'Dorma', acc: 'DK-44120', branch: 'Hitchin, SG4 0AB', phone: '01462 477 600' },
  { name: 'Texecom', acc: 'TX-80217', branch: 'Haslingden, BB4 5PU', phone: '01706 234 800' },
  { name: 'Fire Door Supplies', acc: 'FDS-1187', branch: 'Huyton, L36 6JB', phone: '0151 489 2200' },
  { name: 'Screwfix Trade', acc: 'TR-889102', branch: 'Speke Hall Ave, Liverpool, L24 1YA', phone: '03330 112 112' },
];

export const CATALOGUE: CatalogueItem[] = [
  { code: 'BAT-127', desc: '12V 7Ah Yuasa Standby Battery', cost: 18.5, sup: 'CEF Liverpool' },
  { code: 'EL-BULK3', desc: 'Maintained LED Emergency Bulkhead 3hr', cost: 21.0, sup: 'CEF Liverpool' },
  { code: 'FD-CLOSER', desc: 'EN3 Overhead Fire Door Closer (Silver)', cost: 38.0, sup: 'Fire Door Supplies' },
  { code: 'FD-SEAL', desc: 'Intumescent & Smoke Brush Seal 2100mm', cost: 6.4, sup: 'Fire Door Supplies' },
  { code: 'CAM-PE48', desc: 'Texecom Premier Elite 48 Panel', cost: 112.0, sup: 'Texecom' },
  { code: 'CAME-PHOT', desc: 'Came DIR10 Safety Photocells (Pair)', cost: 44.0, sup: 'Came UK' },
  { code: 'SF-SCREW', desc: 'Fire-rated Hinge Screws 4.5x40mm (Box 100)', cost: 9.2, sup: 'Screwfix Trade' },
];

export const CLIENT_DOCS: Record<string, ClientDoc[]> = {
  'Rothwell Interiors': [
    { name: 'goPuff site induction pack.pdf', date: '02 Sep 2026' },
    { name: 'Permit to work procedure.pdf', date: '14 Jul 2026' },
    { name: 'Shutter wiring diagram, goPuff.pdf', date: '01 Oct 2026' },
  ],
  'Alt Valley Community Trust': [
    { name: 'Communiversity fire strategy.pdf', date: '20 Apr 2026' },
    { name: 'Floor plans with fire doors marked.pdf', date: '20 Apr 2026' },
  ],
  'Stevenson Whyte': [
    { name: 'Out of hours access procedure.pdf', date: '09 Aug 2026' },
  ],
  'Liverpool City Council': [
    { name: 'Lifestyles Everton Park RAMS.pdf', date: '11 Oct 2026' },
  ],
};

export const STAFF_LICENCES: Record<string, LicenceItem[]> = {
  JM: [
    { name: 'ECS Level 2', exp: 'Expires 22 Oct 2027', status: 'ok', files: ['ECS card front.jpg', 'ECS card back.jpg'] },
    { name: 'IPAF 3a 3b', exp: 'Expires 31 May 2028', status: 'ok', files: ['IPAF licence.pdf'] },
    { name: 'BAFE SP203-1 Fire alarm', exp: 'Expires 04 Dec 2026', status: 'warn', files: ['BAFE certificate.pdf'] },
    { name: 'Asbestos awareness', exp: 'Expired 10 Oct 2026', status: 'bad', files: [] },
    { name: 'First aid at work', exp: 'Expires 15 Mar 2027', status: 'ok', files: ['First aid cert.pdf'] },
  ],
  KD: [
    { name: 'ECS Gold card', exp: 'Expires 11 Feb 2028', status: 'ok', files: ['ECS gold.jpg'] },
    { name: 'Door and gate safety, DHF', exp: 'Expires 30 Jun 2027', status: 'ok', files: ['DHF certificate.pdf'] },
  ],
};

export const STAFF_EQUIPMENT: Record<string, EquipItem[]> = {
  JM: [
    { name: 'Fire alarm test kit, Solo 365', serial: 'S365-44821', due: 'Inspection due 14 Jan 2027', status: 'ok', files: ['Calibration cert.pdf'] },
    { name: 'Triple extension ladder, 10m', serial: 'LAD-0193', due: 'Inspection overdue 20 Nov 2026', status: 'warn', files: [] },
    { name: 'Multifunction tester, MFT1741', serial: 'MFT-77310', due: 'Inspection due 02 Apr 2027', status: 'ok', files: ['Calibration cert.pdf'] },
  ],
  KD: [
    { name: 'Force gauge, door testing', serial: 'FG-2201', due: 'Inspection due 01 Feb 2027', status: 'ok', files: [] },
  ],
};

export function createInitialJobs(): Job[] {
  const today = todayYmd();
  const tomorrow = addDaysYmd(today, 1);

  return [
    {
      no: 1200,
      type: 'service',
      cat: 'Fire doors, Emergency lighting',
      name: 'Fire door and emergency lighting inspection',
      client: 'Liverpool City Council',
      site: 'Lifestyles Everton Park, L5 5PH',
      address: 'Lifestyles Everton Park, Great Homer St, Liverpool, L5 5PH',
      desc: 'Quarterly fire door and emergency lighting inspection. Test every fitting and inspect each fire door across ground and first floors.',
      engNotes: 'Report to reception on arrival and sign in. Fire panel code 4321. Tell reception before any test that could trigger the alarm.',
      engImp: true,
      st: 'allocated',
      contacts: [
        { name: 'Duty manager', role: 'Front desk', phone: '0151 233 3050', kind: 'Site' },
        { name: 'Mark Hughes', role: 'Plant room keyholder', phone: '07712 448210', kind: 'Site' },
        { name: 'Billy Kelly', role: 'Premises officer', phone: '0151 245 6332', kind: 'Client' },
      ],
      assets: [
        {
          id: 'AST-101',
          no: 'FD-01',
          name: 'Main stairwell fire door',
          type: 'Fire doors',
          loc: 'Ground floor lobby',
          serial: 'FD30S-8841',
          make: 'Jeld-Wen',
          model: 'FD30S',
          freq: 'Quarterly',
          last: '02 Aug 2026',
          next: '02 Nov 2026',
          overdueDays: 14,
          cond: 'Good',
          inWarranty: true,
          warrantyUntil: '15 Jun 2027',
          notes: 'Check overhead closer latch speed.',
          history: [
            { date: '02 Aug 2026', jobNo: 1094, eng: 'Joe Murphy', result: 'Pass', notes: 'All gaps within 3mm.' },
          ],
        },
        {
          id: 'AST-102',
          no: 'EL-04',
          name: 'Corridor emergency luminaire',
          type: 'Emergency lighting',
          loc: 'First floor east wing',
          serial: 'EML-4410',
          make: 'Thorlux',
          model: 'Solis LED',
          freq: 'Quarterly',
          last: '02 Aug 2026',
          next: '02 Nov 2026',
          overdueDays: 14,
          cond: 'Fair',
          history: [
            { date: '02 Aug 2026', jobNo: 1094, eng: 'Joe Murphy', result: 'Pass with remedials', notes: 'Battery pack aging.' },
          ],
        },
      ],
      docs: [
        { id: 'd1', name: 'Site fire strategy plan.pdf', kind: 'pdf', source: 'Office' },
        { id: 'd2', name: 'Previous inspection report.pdf', kind: 'pdf', source: 'Office' },
      ],
      mediaCount: 0,
      lines: [],
      pos: [],
      aforms: {},
      visits: [
        {
          id: 'v-1200-1',
          eng: 'JM',
          date: today,
          start: '09:00',
          end: '11:30',
          outcome: 'Booked',
        },
      ],
    },
    {
      no: 1189,
      type: 'call',
      cat: 'Fire alarm',
      name: 'Panel showing zone 3 fault',
      client: 'Alt Valley Community Trust',
      site: 'Communiversity, L11 4SD',
      address: 'Communiversity, Altcross Rd, Liverpool, L11 4SD',
      desc: 'Client reports intermittent fault bleeping on Kentec Syncro AS panel in main reception. Investigate zone 3 wiring and detector heads.',
      engNotes: 'Keys are with security at the gatehouse. Park in bay 4.',
      engImp: false,
      st: 'allocated',
      contacts: [
        { name: 'Facilities lead', role: 'On site', phone: '0151 546 5514', kind: 'Site' },
      ],
      assets: [],
      docs: [
        { id: 'd3', name: 'Communiversity fire strategy.pdf', kind: 'pdf', source: 'Client' },
      ],
      mediaCount: 0,
      lines: [],
      pos: [],
      aforms: {},
      visits: [
        {
          id: 'v-1189-1',
          eng: 'JM',
          date: today,
          start: '13:00',
          end: '14:30',
          outcome: 'Booked',
        },
      ],
    },
    {
      no: 1204,
      type: 'service',
      cat: 'Roller shutters',
      name: 'Annual shutter service & safety check',
      client: 'Rothwell Interiors',
      site: 'goPuff Cardiff 1186, CF5 1BH',
      address: 'goPuff Unit 4, Cowbridge Rd West, Cardiff, CF5 1BH',
      desc: 'Annual service on loading bay roller shutter and wicket door. Lubricate guides, test safety edge and limits.',
      engNotes: 'Use rear loading bay entrance.',
      engImp: false,
      st: 'allocated',
      contacts: [
        { name: 'Geordie Rothwell', role: 'Director', phone: '07826 899546', kind: 'Client' },
      ],
      assets: [
        {
          id: 'AST-201',
          no: 'RS-01',
          name: 'Loading bay roller shutter',
          type: 'Roller shutters',
          loc: 'Rear loading bay',
          serial: 'RS-9012',
          make: 'Ellard',
          model: '3-Phase Industrial',
          freq: 'Annual',
          last: '01 Nov 2025',
          next: '01 Nov 2026',
          overdueDays: 7,
          cond: 'Good',
          history: [],
        },
      ],
      docs: [],
      mediaCount: 0,
      lines: [],
      pos: [],
      aforms: {},
      visits: [
        {
          id: 'v-1204-1',
          eng: 'KD',
          date: today,
          start: '09:30',
          end: '11:30',
          outcome: 'Booked',
        },
        {
          id: 'v-1204-2',
          eng: 'JM',
          date: tomorrow,
          start: '09:00',
          end: '11:00',
          outcome: 'Booked',
        },
      ],
    },
  ];
}
