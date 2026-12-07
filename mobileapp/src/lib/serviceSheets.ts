export type FieldType = 'text' | 'select' | 'yn' | 'yna';

export interface SheetField {
  k: string;
  l: string;
  t: FieldType;
  o?: string[];
  d?: string;
  half?: boolean;
}

export interface SheetCheck {
  k: string;
  l: string;
  g?: string;
  o?: string[];
  cmt?: boolean;
}

export interface SheetTableCol {
  k: string;
  l: string;
  t?: 'text' | 'select';
  o?: string[];
}

export interface SheetTableDef {
  k: string;
  l: string;
  cols: SheetTableCol[];
  d?: Record<string, string>[];
}

export interface ServiceSheetDef {
  id: string;
  title: string;
  std: string;
  fields: SheetField[];
  checks?: SheetCheck[];
  tables?: SheetTableDef[];
  flags?: { k: string; l: string }[];
  counts?: { k: string; l: string }[];
  checksTitle?: string;
  nocust?: boolean;
}

const YNA = ['Yes', 'No', 'N/A'];
const YN = ['Yes', 'No'];
const PF = ['Pass', 'Fail'];
const S_STD: SheetField[] = [
  { k: 'svc', l: 'Service type', t: 'select', o: ['Routine', 'Commissioning', 'Remedial', 'Call-out'], d: 'Routine', half: true },
  { k: 'freq', l: 'Frequency', t: 'select', o: ['Quarterly', '6-Monthly', 'Annual'], d: '6-Monthly', half: true },
];

export const SERVICE_SHEETS: Record<string, ServiceSheetDef> = {
  'Fire alarm': {
    id: 'fire_alarm',
    title: 'Fire Detection & Alarm System Inspection & Servicing Report',
    std: 'BS 5839-1:2017',
    fields: [
      ...S_STD,
      { k: 'pct', l: '% devices tested', t: 'text', d: '100%', half: true },
      { k: 'log', l: 'Logbook checked', t: 'yn', d: 'Yes', half: true },
      { k: 'extent', l: 'Extent of system tested', t: 'text', d: 'All zones & devices' },
      { k: 'make', l: 'Panel make & model', t: 'text', half: true },
      { k: 'proto', l: 'Protocol', t: 'select', o: ['Addressable', 'Conventional', 'Wireless', 'Two-wire'], d: 'Addressable', half: true },
      { k: 'det', l: 'Detectors (qty / tested)', t: 'text', half: true },
      { k: 'mcp', l: 'Manual call points', t: 'text', half: true },
      { k: 'snd', l: 'Sounders / beacons', t: 'text', half: true },
      { k: 'bat', l: 'Standby battery size & qty', t: 'text', half: true },
      { k: 'batdt', l: 'Battery date (MM/YYYY)', t: 'text', half: true },
      { k: 'var', l: 'Variations / deviations noted', t: 'text' },
      { k: 'work', l: 'Work carried out & necessary work', t: 'text' },
      { k: 'res', l: 'Defects resolved', t: 'text' },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass' },
    ],
  },
  'Emergency lighting': {
    id: 'emg_light',
    title: 'Emergency Lighting Periodic Inspection & Test Certificate',
    std: 'BS 5266-1:2016',
    fields: [
      ...S_STD,
      { k: 'dur', l: 'Test duration', t: 'select', o: ['Function test', '1 hour', '3 hours'], d: '3 hours', half: true },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass', half: true },
      { k: 'res', l: 'Defects resolved on site', t: 'text' },
      { k: 'act', l: 'Action items / remedials required', t: 'text' },
    ],
    flags: [
      { k: 'p1', l: 'Escape route lighting' },
      { k: 'p2', l: 'Open area (anti-panic)' },
      { k: 'p3', l: 'High risk task area' },
      { k: 'p4', l: 'Standby lighting' },
      { k: 't1', l: 'Maintained luminaires' },
      { k: 't2', l: 'Non-maintained' },
      { k: 't3', l: 'Central battery' },
      { k: 't4', l: 'Self-contained' },
    ],
    counts: [
      { k: 'q1', l: 'Exit signs' },
      { k: 'q2', l: 'Bulkheads' },
      { k: 'q3', l: 'Downlights' },
      { k: 'q4', l: 'Twin spots' },
    ],
    checksTitle: 'BS 5266-1 Clause Checks',
    checks: [
      { k: 'c5', l: 'Clause 5 — Illumination & visibility along escape routes', o: YNA },
      { k: 'c54', l: 'Clause 5.4 — Maintained / non-maintained operation', o: YNA },
      { k: 'c826', l: 'Clause 8.2.6 — Test switch & key-switch facilities', o: YNA },
      { k: 'c833', l: 'Clause 8.3.3 — Charge indicator LEDs operational', o: YNA },
      { k: 'c11', l: 'Clause 11 — Monthly / annual logbook entries complete', o: YNA },
      { k: 'c12', l: 'Clause 12 — Full rated duration achieved', o: YNA },
      { k: 'c121', l: 'Clause 12.1 — Luminaires clean & undamaged', o: YNA },
      { k: 'c122', l: 'Clause 12.2 — Batteries within service life', o: YNA },
      { k: 'c123', l: 'Clause 12.3 — Normal lighting restored after test', o: YNA },
    ],
  },
  'Intruder alarm': {
    id: 'intruder',
    title: 'Intruder & Hold-Up Alarm Inspection Report',
    std: 'PD 6662 / EN 50131',
    fields: [
      { k: 'sys', l: 'System type', t: 'select', o: ['Wired', 'Wireless', 'Hybrid'], d: 'Wired', half: true },
      { k: 'make', l: 'Panel make & model', t: 'text', half: true },
      { k: 'fw', l: 'Firmware version', t: 'text', half: true },
      { k: 'comms', l: 'Signalling / comms', t: 'select', o: ['DualCom', 'Redcare', 'IP/GSM', 'Bells only'], d: 'DualCom', half: true },
      { k: 'work', l: 'Works completed', t: 'text' },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass' },
    ],
    checksTitle: 'System & Signalling Checks',
    checks: [
      { k: 'k1', l: 'Panel tamper & mains healthy', o: YN, cmt: true },
      { k: 'k2', l: 'Standby battery load test passed', o: YN, cmt: true },
      { k: 'k3', l: 'All detection zones walk-tested', o: YN, cmt: true },
      { k: 'k4', l: 'Keypads & prox tags verified', o: YN, cmt: true },
      { k: 'k5', l: 'Internal sounders operational', o: YN, cmt: true },
      { k: 'k6', l: 'External bell & strobe operational', o: YN, cmt: true },
      { k: 'k7', l: 'ARC / Redcare / DualCom test signals confirmed', o: YN, cmt: true },
      { k: 'k8', l: 'Panic / hold-up buttons tested', o: YN, cmt: true },
      { k: 'k9', l: 'Event log reviewed for false alarms', o: YN, cmt: true },
      { k: 'k10', l: 'Setting / unsetting confirmed with user', o: YN, cmt: true },
      { k: 'k11', l: 'System left armed / normal as requested', o: YN, cmt: true },
    ],
    tables: [
      {
        k: 'zones',
        l: 'Zone Walk Test Schedule',
        cols: [
          { k: 'zone', l: 'Zone' },
          { k: 'loc', l: 'Location' },
          { k: 'type', l: 'Type', t: 'select', o: ['PIR', 'DualTech', 'Door Contact', 'PA', 'Shock'] },
          { k: 'status', l: 'State', t: 'select', o: ['Healthy', 'Fault', 'Omitted'] },
          { k: 'tested', l: 'Tested', t: 'select', o: YN },
          { k: 'cmt', l: 'Comment' },
        ],
        d: [{ zone: 'Z01', loc: 'Main Entrance', type: 'Door Contact', status: 'Healthy', tested: 'Yes', cmt: '' }],
      },
    ],
  },
  CCTV: {
    id: 'cctv',
    title: 'CCTV System Inspection & Preventative Maintenance Certificate',
    std: 'BSIA Codes of Practice',
    fields: [
      { k: 'rec31', l: '31-day retention achieved', t: 'yn', d: 'Yes', half: true },
      { k: 'days', l: 'Actual days recorded', t: 'text', d: '31', half: true },
      { k: 'hdd', l: 'HDD capacity (TB)', t: 'text', d: '8TB', half: true },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass', half: true },
      { k: 'rec', l: 'Recommendations', t: 'text' },
      { k: 'cpos', l: 'Customer position / notes', t: 'text' },
    ],
    tables: [
      {
        k: 'cap',
        l: 'Camera & Recorder Capture',
        cols: [
          { k: 'type', l: 'Equipment', t: 'select', o: ['IP Dome', 'IP Bullet', 'PTZ', 'ANPR', 'NVR', 'Monitor'] },
          { k: 'qty', l: 'Qty' },
          { k: 'svc', l: 'Serviced', t: 'select', o: YN },
          { k: 'pf', l: 'Result', t: 'select', o: PF },
          { k: 'volt', l: 'PSU Voltage' },
        ],
        d: [{ type: 'NVR', qty: '1', svc: 'Yes', pf: 'Pass', volt: '12.1V' }],
      },
      {
        k: 'def',
        l: 'Defective Items',
        cols: [
          { k: 'cam', l: 'Camera / Ref' },
          { k: 'issue', l: 'Fault / Defect' },
          { k: 'act', l: 'Recommended Action' },
        ],
        d: [],
      },
    ],
  },
  'PAT testing': {
    id: 'pat',
    title: 'Portable Appliance Testing (PAT) Register & Certificate',
    std: 'IET Code of Practice',
    fields: [
      { k: 'cpos', l: 'Customer position / notes', t: 'text', half: true },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass', half: true },
    ],
    tables: [
      {
        k: 'items',
        l: 'Tested Appliances',
        cols: [
          { k: 'item', l: 'Appliance' },
          { k: 'loc', l: 'Location' },
          { k: 'cls', l: 'Class', t: 'select', o: ['Class 1', 'Class 2', 'Class 3'] },
          { k: 'vis', l: 'Visual', t: 'select', o: PF },
          { k: 'pat', l: 'Electrical', t: 'select', o: PF },
          { k: 'date', l: 'Test Date' },
          { k: 'pf', l: 'Result', t: 'select', o: PF },
        ],
        d: [{ item: 'Kettle', loc: 'Kitchen', cls: 'Class 1', vis: 'Pass', pat: 'Pass', date: '', pf: 'Pass' }],
      },
    ],
  },
  'Fire extinguishers': {
    id: 'extinguishers',
    title: 'Portable Fire Extinguisher Inspection & Service Record',
    std: 'BS 5306-3:2017',
    fields: [
      { k: 'comp', l: 'Compliance actions / advice', t: 'text' },
      { k: 'cpos', l: 'Customer position', t: 'text', half: true },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass', half: true },
    ],
    counts: [
      { k: 'tags', l: 'Gauge / service tags' },
      { k: 'pins', l: 'Safety pins' },
      { k: 'horn', l: 'CO2 horns' },
      { k: 'seal', l: 'O-rings / seals' },
      { k: 'kit', l: 'Wall brackets' },
      { k: 'ids', l: 'ID signs fitted' },
    ],
    tables: [
      {
        k: 'ext',
        l: 'Extinguisher Schedule',
        cols: [
          { k: 'name', l: 'Type', t: 'select', o: ['2kg CO2', '6L Foam', '6L Water', '9L Water', '6kg Powder', 'Fire Blanket'] },
          { k: 'no', l: 'Asset #' },
          { k: 'tested', l: 'Service', t: 'select', o: ['Basic', 'Extended', 'Refill', 'Condemned'] },
          { k: 'pf', l: 'Result', t: 'select', o: PF },
          { k: 'repl', l: 'Replaced', t: 'select', o: YN },
          { k: 'sign', l: 'Sign', t: 'select', o: YN },
          { k: 'mount', l: 'Mounted', t: 'select', o: YN },
          { k: 'loc', l: 'Location' },
          { k: 'due', l: 'Next Ext.' },
        ],
        d: [{ name: '2kg CO2', no: 'FE-01', tested: 'Basic', pf: 'Pass', repl: 'No', sign: 'Yes', mount: 'Yes', loc: 'Reception', due: '' }],
      },
    ],
  },
  'Roller shutters': {
    id: 'shutters',
    title: 'Roller Shutter & Industrial Door Service Worksheet',
    std: 'BS EN 13241 / PUWER',
    nocust: true,
    fields: [
      { k: 'wtc', l: 'Works to complete', t: 'text' },
      { k: 'loc', l: 'Door location & number', t: 'text', half: true },
      { k: 'lbl', l: 'Labelled clearly', t: 'yn', d: 'Yes', half: true },
      { k: 'qreq', l: 'Remedial quote required', t: 'yn', d: 'No', half: true },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass', half: true },
      { k: 'work', l: 'Works completed', t: 'text' },
    ],
    checksTitle: 'Mechanical & Safety Checks',
    checks: [
      { k: 's1', l: 'Guides & channels clean, aligned and secure', o: YNA },
      { k: 's2', l: 'Curtain slats / laths undamaged', o: YNA },
      { k: 's3', l: 'End-locks and bottom T-bar sound', o: YNA },
      { k: 's4', l: 'Barrel & bearings lubricated', o: YNA },
      { k: 's5', l: 'Drive motor & gearbox smooth', o: YNA },
      { k: 's6', l: 'Manual override / hand chain tested', o: YNA },
      { k: 's7', l: 'Anti-drop / safety brake inspected', o: YNA },
      { k: 's8', l: 'Open & close limit switches accurate', o: YNA },
      { k: 's9', l: 'Safety edge / photocells operational', o: YNA },
      { k: 's10', l: 'Control station & emergency stop tested', o: YNA },
      { k: 's11', l: 'Warning signage & CE label present', o: YNA },
      { k: 's12', l: 'Full cycle tested under load', o: YNA },
    ],
  },
  'Automatic gates': {
    id: 'gates',
    title: 'Powered Gate Safety & Service Report Worksheet',
    std: 'BS EN 12453 / DHF',
    fields: [
      { k: 'wtc', l: 'Works to complete', t: 'text' },
      { k: 'loc', l: 'Gate location & equipment', t: 'text' },
      { k: 'work', l: 'Works completed & findings', t: 'text' },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass' },
    ],
    checksTitle: 'Sections 1–4 Safety & Force Checks',
    checks: [
      { k: 'g1', g: '1. Structure', l: 'Hinges, posts, tracks & stops secure', o: YNA, cmt: true },
      { k: 'g2', g: '1. Structure', l: 'Anti-lift / hinge retention fitted', o: YNA, cmt: true },
      { k: 'g3', g: '1. Structure', l: 'No shearing or trapping gaps > safe limits', o: YNA, cmt: true },
      { k: 'g4', g: '1. Structure', l: 'Infill mesh / anti-climb compliant', o: YNA, cmt: true },
      { k: 'g5', g: '1. Structure', l: 'Manual release key tested & labelled', o: YNA, cmt: true },
      { k: 'g6', g: '2. Drive & Controls', l: 'Motor mounts, oil/grease & gears sound', o: YNA, cmt: true },
      { k: 'g7', g: '2. Drive & Controls', l: 'Control enclosure IP-rated & dry', o: YNA, cmt: true },
      { k: 'g8', g: '2. Drive & Controls', l: 'Mains isolator lockable & labelled', o: YNA, cmt: true },
      { k: 'g9', g: '2. Drive & Controls', l: 'RCD / earthing continuity verified', o: YNA, cmt: true },
      { k: 'g10', g: '2. Drive & Controls', l: 'Encoder / physical limits accurate', o: YNA, cmt: true },
      { k: 'g11', g: '3. Safety Devices', l: 'Leading safety edge active & reversing', o: YNA, cmt: true },
      { k: 'g12', g: '3. Safety Devices', l: 'Hinge / rear safety edges active', o: YNA, cmt: true },
      { k: 'g13', g: '3. Safety Devices', l: 'Outer photocell pair tested', o: YNA, cmt: true },
      { k: 'g14', g: '3. Safety Devices', l: 'Inner photocell pair tested', o: YNA, cmt: true },
      { k: 'g15', g: '3. Safety Devices', l: 'Induction loop / exit sensor tested', o: YNA, cmt: true },
      { k: 'g16', g: '3. Safety Devices', l: 'Emergency stop mushroom tested', o: YNA, cmt: true },
      { k: 'g17', g: '3. Safety Devices', l: 'Flashing beacon & warning signs fitted', o: YNA, cmt: true },
      { k: 'g18', g: '4. Force Test', l: 'BS EN 12453 force test (<400N dynamic / <150N static)', o: YNA, cmt: true },
      { k: 'g19', g: '4. Force Test', l: 'Residual force decays within 0.75s', o: YNA, cmt: true },
      { k: 'g20', g: '4. Force Test', l: 'Intercom / keypad / remote controls tested', o: YNA, cmt: true },
      { k: 'g21', g: '4. Force Test', l: 'Fire brigade / emergency access tested', o: YNA, cmt: true },
      { k: 'g22', g: '4. Force Test', l: 'Gate left safe & operational', o: YNA, cmt: true },
    ],
    tables: [
      {
        k: 'parts',
        l: 'Parts Used / Replaced',
        cols: [
          { k: 'part', l: 'Part Description' },
          { k: 'qty', l: 'Qty' },
          { k: 'note', l: 'Notes' },
        ],
        d: [],
      },
    ],
  },
  'Access control': {
    id: 'access',
    title: 'Access Control System Maintenance & Inspection Certificate',
    std: 'BS EN 60839-11-2:2015',
    fields: [
      { k: 'make', l: 'System make', t: 'text', half: true },
      { k: 'ctrl', l: 'Controller model', t: 'text', half: true },
      { k: 'sw', l: 'Software / firmware', t: 'text', half: true },
      { k: 'doorsCnt', l: 'Total doors', t: 'text', half: true },
      { k: 'users', l: 'Active users', t: 'text', half: true },
      { k: 'fire', l: 'Fire alarm release link', t: 'yn', d: 'Yes', half: true },
      { k: 'work', l: 'Works completed', t: 'text' },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass' },
    ],
    checksTitle: 'System & Fail-Safe Checks',
    checks: [
      { k: 'a1', l: 'ACU mains & PSU voltages normal', o: YN, cmt: true },
      { k: 'a2', l: 'Standby batteries load-tested', o: YN, cmt: true },
      { k: 'a3', l: 'Network & controller comms healthy', o: YN, cmt: true },
      { k: 'a4', l: 'Readers & LEDs / buzzers responsive', o: YN, cmt: true },
      { k: 'a5', l: 'Maglocks / strikes clean & aligned', o: YN, cmt: true },
      { k: 'a6', l: 'Request-to-exit (RTE) buttons tested', o: YN, cmt: true },
      { k: 'a7', l: 'Emergency break-glass units tested', o: YN, cmt: true },
      { k: 'a8', l: 'Fire alarm interface drops fail-safe doors', o: YN, cmt: true },
      { k: 'a9', l: 'Door closers & latches operate cleanly', o: YN, cmt: true },
      { k: 'a10', l: 'Database backup verified', o: YN, cmt: true },
      { k: 'a11', l: 'Time zones & access levels checked', o: YN, cmt: true },
    ],
    tables: [
      {
        k: 'doors',
        l: 'Door Schedule',
        cols: [
          { k: 'door', l: 'Door' },
          { k: 'reader', l: 'Reader', t: 'select', o: PF },
          { k: 'lock', l: 'Lock', t: 'select', o: PF },
          { k: 'rte', l: 'RTE', t: 'select', o: PF },
          { k: 'bg', l: 'Break Glass', t: 'select', o: YNA },
          { k: 'cmt', l: 'Comment' },
        ],
        d: [{ door: 'Main Reception', reader: 'Pass', lock: 'Pass', rte: 'Pass', bg: 'Yes', cmt: '' }],
      },
    ],
  },
  'Power-operated doors': {
    id: 'autodoor',
    title: 'Power-Operated Pedestrian Door Safety & Service Certificate',
    std: 'BS EN 16005:2023+A1:2024',
    fields: [
      { k: 'dtype', l: 'Door type', t: 'select', o: ['Sliding', 'Swing', 'Revolving', 'Folding'], d: 'Sliding', half: true },
      { k: 'make', l: 'Operator make & model', t: 'text', half: true },
      { k: 'esc', l: 'On escape route', t: 'yn', d: 'Yes', half: true },
      { k: 'mode', l: 'Mode left in', t: 'select', o: ['Automatic', 'Exit only', 'Locked', 'Manual'], d: 'Automatic', half: true },
      { k: 'work', l: 'Works completed', t: 'text' },
      { k: 'pf', l: 'Overall outcome', t: 'select', o: PF, d: 'Pass' },
    ],
    checksTitle: 'BS EN 16005 Safety Checks',
    checks: [
      { k: 'd1', l: 'Presence sensors / safety curtains cover full threshold', o: YNA, cmt: true },
      { k: 'd2', l: 'Activation radars range & angle correct', o: YNA, cmt: true },
      { k: 'd3', l: 'Breakout / fail-safe open on power loss (escape route)', o: YNA, cmt: true },
      { k: 'd4', l: 'Finger traps / pocket guards compliant', o: YNA, cmt: true },
      { k: 'd5', l: 'Safety signage (Automatic Door / Keep Clear) intact', o: YNA, cmt: true },
      { k: 'd6', l: 'Drive belt, rollers & floor guide smooth', o: YNA, cmt: true },
      { k: 'd7', l: 'Opening & closing speeds within EN 16005', o: YNA, cmt: true },
      { k: 'd8', l: 'Low-energy / barrier guard rails compliant (swing)', o: YNA, cmt: true },
      { k: 'd9', l: 'Fire alarm interface tested', o: YNA, cmt: true },
      { k: 'd10', l: 'Battery backup tested', o: YNA, cmt: true },
      { k: 'd11', l: 'Mode selector & isolator labelled', o: YNA, cmt: true },
      { k: 'd12', l: 'Risk assessment reviewed & compliant', o: YNA, cmt: true },
    ],
    tables: [
      {
        k: 'force',
        l: 'Force & Speed Readings',
        cols: [
          { k: 'pt', l: 'Test Point' },
          { k: 'val', l: 'Reading (N)' },
          { k: 'pf', l: 'Result', t: 'select', o: PF },
        ],
        d: [{ pt: 'Leading edge close', val: '85', pf: 'Pass' }],
      },
    ],
  },
};

SERVICE_SHEETS['Automatic doors'] = SERVICE_SHEETS['Power-operated doors'];
SERVICE_SHEETS['Industrial doors'] = SERVICE_SHEETS['Roller shutters'];

export function getServiceSheetForCategory(category: string): ServiceSheetDef {
  return SERVICE_SHEETS[category] || SERVICE_SHEETS['Fire alarm'];
}

export function buildDefaultFormData(def: ServiceSheetDef): Record<string, unknown> {
  const data: Record<string, unknown> = { cond: 'Good', rem: '' };
  for (const f of def.fields) {
    data[f.k] = f.d ?? '';
  }
  if (def.flags) {
    for (const fl of def.flags) data[fl.k] = false;
  }
  if (def.counts) {
    for (const c of def.counts) data[c.k] = 0;
  }
  if (def.checks) {
    const chk: Record<string, string> = {};
    const cmt: Record<string, string> = {};
    for (const ch of def.checks) {
      chk[ch.k] = ch.o?.[0] || 'Yes';
      cmt[ch.k] = '';
    }
    data.chk = chk;
    data.cmt = cmt;
  }
  if (def.tables) {
    for (const t of def.tables) {
      data[t.k] = (t.d || []).map((r) => ({ ...r }));
    }
  }
  return data;
}

export function renderServiceCertificateHtml(params: {
  jobNumber: number;
  clientName: string;
  siteName: string;
  siteAddress?: string | null;
  assetName: string;
  assetTag: string;
  category: string;
  formStatus: string;
  condition?: string | null;
  remedialNotes?: string | null;
  completedBy?: string | null;
  completedAt?: string | null;
  formData: Record<string, unknown>;
}): string {
  const def = getServiceSheetForCategory(params.category);
  const esc = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const fieldRows = def.fields
    .map(
      (f) =>
        `<tr><td style="padding:5px 8px;border:1px solid #d9ddd6;background:#f7f8f6;font-weight:600;width:36%">${esc(f.l)}</td><td style="padding:5px 8px;border:1px solid #d9ddd6">${esc(params.formData[f.k] || '—')}</td></tr>`,
    )
    .join('');

  const chk = (params.formData.chk as Record<string, string> | undefined) || {};
  const cmt = (params.formData.cmt as Record<string, string> | undefined) || {};
  const checkRows = def.checks
    ? `<h3 style="margin:16px 0 6px;font-size:13px">${esc(def.checksTitle || 'Inspection Checks')}</h3>
       <table style="width:100%;border-collapse:collapse;font-size:11px">
         <thead><tr><th style="text-align:left;padding:5px 8px;border:1px solid #d9ddd6;background:#eef6e2">Item</th><th style="width:80px;padding:5px 8px;border:1px solid #d9ddd6;background:#eef6e2">Result</th><th style="padding:5px 8px;border:1px solid #d9ddd6;background:#eef6e2">Notes</th></tr></thead>
         <tbody>${def.checks
           .map(
             (c) =>
               `<tr><td style="padding:4px 8px;border:1px solid #d9ddd6">${esc(c.l)}</td><td style="padding:4px 8px;border:1px solid #d9ddd6;font-weight:700;text-align:center">${esc(chk[c.k] || '—')}</td><td style="padding:4px 8px;border:1px solid #d9ddd6">${esc(cmt[c.k] || '')}</td></tr>`,
           )
           .join('')}</tbody>
       </table>`
    : '';

  const tablesHtml = (def.tables || [])
    .map((t) => {
      const rows = (params.formData[t.k] as Record<string, string>[] | undefined) || [];
      return `<h3 style="margin:16px 0 6px;font-size:13px">${esc(t.l)}</h3>
        <table style="width:100%;border-collapse:collapse;font-size:11px">
          <thead><tr>${t.cols.map((c) => `<th style="text-align:left;padding:5px 6px;border:1px solid #d9ddd6;background:#f5f6f3">${esc(c.l)}</th>`).join('')}</tr></thead>
          <tbody>${
            rows.length === 0
              ? `<tr><td colspan="${t.cols.length}" style="padding:6px;border:1px solid #d9ddd6;color:#74786f">None recorded</td></tr>`
              : rows
                  .map(
                    (r) =>
                      `<tr>${t.cols.map((c) => `<td style="padding:4px 6px;border:1px solid #d9ddd6">${esc(r[c.k] || '')}</td>`).join('')}</tr>`,
                  )
                  .join('')
          }</tbody>
        </table>`;
    })
    .join('');

  return `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#2f3133;max-width:780px;margin:0 auto;padding:24px">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #8ec044;padding-bottom:12px;margin-bottom:16px">
      <div>
        <div style="font-size:18px;font-weight:800;color:#2f3133">ION Group · Facilities Management</div>
        <div style="font-size:12px;color:#74786f">${esc(def.title)} (${esc(def.std)})</div>
      </div>
      <div style="text-align:right;font-size:12px">
        <div><strong>Job #${params.jobNumber}</strong></div>
        <div style="font-weight:800;color:${params.formStatus === 'FAIL' ? '#a92f2f' : '#3f6614'}">${esc(params.formStatus)}</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px">
      <tr>
        <td style="padding:6px 8px;border:1px solid #d9ddd6;width:50%"><strong>Client:</strong> ${esc(params.clientName)}<br/><strong>Site:</strong> ${esc(params.siteName)} ${params.siteAddress ? `(${esc(params.siteAddress)})` : ''}</td>
        <td style="padding:6px 8px;border:1px solid #d9ddd6"><strong>Asset:</strong> ${esc(params.assetName)} (${esc(params.assetTag)})<br/><strong>Condition:</strong> ${esc(params.condition || params.formData.cond || 'Good')}</td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;font-size:12px">${fieldRows}</table>
    ${checkRows}
    ${tablesHtml}
    ${params.remedialNotes ? `<div style="margin-top:14px;padding:10px;border:1px solid #f3d3a0;background:#fff2dd;font-size:12px"><strong>Remedials & Notes:</strong> ${esc(params.remedialNotes)}</div>` : ''}
    <div style="margin-top:18px;padding-top:10px;border-top:1px solid #d9ddd6;font-size:11px;color:#545454;display:flex;justify-content:space-between">
      <div><strong>Competent Person:</strong> ${esc(params.completedBy || 'ION Engineer')}</div>
      <div><strong>Completed:</strong> ${esc(params.completedAt ? new Date(params.completedAt).toLocaleString('en-GB') : new Date().toLocaleString('en-GB'))}</div>
    </div>
  </body></html>`;
}
