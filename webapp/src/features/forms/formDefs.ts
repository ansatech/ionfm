/**
 * ION's service sheets: the prototype's forms engine data (ion-group-jobs.html FDEF, CHECKS and CAT2ATYPE,
 * after the REV12 overrides). Generated from the prototype; edit the sheets here.
 */

/** A field on the sheet. o: choices; n: number; t: 'area' | 'date' | 'my' (month and year); w: full width; so: sign-off only. */
export type FormField = {
  k: string;
  l: string;
  o?: string[];
  n?: number;
  t?: 'area' | 'date' | 'my';
  w?: number;
  ph?: string;
  so?: number;
  dv?: string;
};
export type FormTable = {
  k: string;
  l: string;
  row: string;
  /** Shown as "Number of <count>: n" on the certificate. */
  count?: string;
  /** Column defaults; 'today' means today's date. */
  cols: (FormField & { dv?: string })[];
};
/** A section of the sheet: fields (f), a table (t), a text box (x) or the checks (c). */
export type FormSection = {
  h?: string;
  f?: string[];
  cols?: number;
  t?: string;
  x?: string;
  c?: boolean;
};
export type FormDef = {
  title: string;
  std?: string;
  /** Heading for the fields when there are no sections. */
  ft?: string;
  /** A comment box on each check. */
  cmt?: boolean;
  /** Answers for every check, or per check (ansx). Default Pass, Fail, N/A. */
  ans?: string[];
  ansx?: Record<string, string[]>;
  /** The last check is the overall result. */
  overall?: boolean;
  /** No customer sign-off. */
  nocust?: boolean;
  /** A job-level form rather than one per asset. */
  job?: boolean;
  /** Column headings for the checks table. */
  heads?: string[];
  fields?: FormField[];
  tables?: FormTable[];
  texts?: { k: string; l: string; ph?: string }[];
  checks?: string[];
  clause?: string[];
  /** Group headings, by the index of the check they come before. */
  groups?: Record<string, string>;
  sec?: FormSection[];
  decl?: string;
  accept?: string;
  nextsvc?: boolean;
};

/** Asset types per service category. */
export const CAT2ATYPE: Record<string, string[]> = {
  'Fire alarm': ['Fire alarm panel', 'Smoke detectors'],
  'Emergency lighting': ['Emergency lighting'],
  'Fire extinguishers': ['Fire extinguishers'],
  'Fire doors': ['Fire doors'],
  'Roller shutters': ['Roller shutter'],
  'Industrial doors': ['Industrial door'],
  'Automatic gates': ['Automatic gate'],
  'Power-operated doors': ['Power-operated door'],
  'Automatic doors': ['Power-operated door'],
  'Intruder alarm': ['Intruder alarm'],
  CCTV: ['CCTV system'],
  'PAT testing': ['Portable appliances'],
  'Access control': ['Access control'],
  AOVs: ['AOV'],
};

/** The checks per category; _door is the fallback for any door or shutter. */
export const CHECKS: Record<string, string[]> = {
  'Fire alarm': ['System left operating as designed'],
  'Emergency lighting': [
    'P1. Under test conditions, adequate illumination provided for safe movement on the escape route and the open areas',
    'P2. All escape safety signs and fire fighting equipment location signs visible with normal lighting extinguished',
    'P3. Emergency circuits correctly segregated from other supplies',
    'P4. System has a suitable test facility for the application',
    'P5. Test records in the log book complete and satisfactory',
    'P6. Luminaires clean and undamaged with lamps in good condition',
    "P7. Evidence of servicing of central battery system (in line with manufacturer's procedures); in house or current maintenance contract in place",
    "P8. Evidence of servicing of standby generator system (in line with manufacturer's procedures); in house or current maintenance contract in place",
    'P9. After test, the charging indicators operate correctly',
    'Overall result. Left safe and working',
  ],
  'Fire doors': [
    'Door closes and latches from any angle',
    'Gaps within 3mm, 4mm at the threshold',
    'Intumescent strips and smoke seals intact',
    'Hinges, closer and handles secure',
    'Glazing and vision panels intact',
    'Fire door signage in place',
  ],
  'Fire extinguishers': ['All equipment returned to normal'],
  'Intruder alarm': [
    'Visual inspection of panels and devices',
    'Battery condition check',
    'Power supply inspection',
    'Detector checks (all zones)',
    'Bell/siren test',
    'Communication test (GSM/IP/PSTN)',
    'Check all tamper faults',
    'Test all entry/exit points',
    'Clean sensors/devices',
    'User codes confirmed with client',
    'Event log reviewed',
    'Overall result. Left safe and working',
  ],
  CCTV: ['System left operating as designed'],
  'Access control': [
    'Visual inspection of controllers, readers and wiring',
    'Power supplies and standby batteries load tested',
    'Every reader accepts a valid card and rejects an invalid one',
    'Locks hold and release correctly',
    'Exit buttons release the door',
    'Green break glass units release the door',
    'Doors release when the fire alarm activates',
    'Door contacts and held-open alarms report',
    'Event log and time and date checked',
    'User list reviewed with the client',
    'System database backed up',
  ],
  AOVs: ['Vents open on alarm', 'Break glass points tested', 'Actuators and motors checked', 'Battery backup tested'],
  _door: [
    'Safety edges and photocells tested',
    'Limit switches set correctly',
    'Motor and gearbox checked',
    'Manual override works',
    'Controls and signage in place',
    'Curtain, guides and fixings checked',
  ],
  'Roller shutters': [
    'Grease, oil and lubrication',
    'Guide fixings checked',
    'Top slats secure',
    'Motor bolts checked',
    'Limits top and bottom checked and adjusted accordingly',
    'Safety device installed or fall protection',
    'Manual override present',
    'Locking device (if applicable)',
    'Opens and closes',
    'End locks',
    'Slats',
    'Fire link (fire shutters only)',
    'Overall result. Left safe and working',
  ],
  'Automatic gates': [
    'Isolate power, disconnect any battery backup, lock off/secure the isolator and verify by testing that all energy supply voltage is off',
    'Visual inspection of presence and security of all earth connections',
    'Visual inspection of cabling, conduits and trunking for damage',
    'Visual inspection and physical check of all wiring terminations',
    'Visual inspection of condition and sealing of junction boxes',
    'Check gate structure for damage, integrity of decorative/anti-corrosive finish, cracks, weld failure and security of all fixings',
    'Check level and plumb of structures, hinges and leaves throughout movement',
    'Check presence and security of travel stops',
    'Lubricate all moving parts as appropriate',
    'Check manual release and free movement of leaf throughout travel in manual mode',
    'Visual inspection of condition of all safety devices (safe edges, photo beams etc.)',
    'Visual check of drive unit(s) for damage and oil leaks',
    'Check drive unit oil levels as per manufacturer requirements',
    'Functional check of RCD (press the test button)',
    'Functional check of limit switches',
    'Visual and audible check of warning lamps or sounders',
    'Function check of optical devices using test pieces appropriate for type',
    'Functional check of all safe edges using test piece as appropriate',
    'Check function and smooth running of drive units',
    'Test effectiveness of obstacle detection (force tests)',
    'If safe to do so, return the gate to normal service. If not, re-isolate the gate and attach a warning notice',
    'Complete the maintenance log',
  ],
  'Industrial doors': [
    'Visually inspect the door for damage',
    'Attention given to the bracket plates holding the barrel and coiled curtain',
    'Check all fixings, nuts and bolts',
    'Secure door hardware and tracks, tighten where necessary',
    'Check operation of shoot bolts and locking, lightly lubricate',
    'Check the doorstops are not bent, are secure, and the bottom rail contacts them correctly',
    'Check all end locks are present and secure',
    'Check curtain fixings to barrel are secure with no damage to the top lath',
    'Check for free operation of the wicket door (where fitted)',
    'Barrel and counterbalance assembly good',
    'Lubricate hand chain gears',
    'Check security of hand chain',
    'Check operation and balance of the door throughout its travel',
    'Check gearing runs free',
    'Check coil casing fixings are secure (where fitted)',
    'Panel in good working order, free from damage',
    'Check all weather seals',
    'Electric operators and controls',
    'Check fixing bolts securing motor unit to structure plate',
    'Check motor unit is clean',
    'Check limits',
    'Check all connections are secure',
    'Check door fully opens and closes without slamming on the floor',
    'Adjust the limits as necessary',
    'Check operation of the lock cut-out switch and pass door cut-out switch (where fitted)',
    'Check operation of the manual changeover',
    'Put into manual mode and check spring balance',
    'Check operation of all controls',
  ],
  'PAT testing': ['All items tested and labelled'],
  'Power-operated doors': [
    'Risk assessment reviewed and still valid',
    'Operator, belts, gears and fixings checked',
    'Door leaves, glass and guides undamaged',
    'Motion sensors open the door at the right distance',
    'Presence and safety sensors stop or reverse the door',
    'Closing force and speed within limits',
    'Break-out or emergency opening works (escape routes)',
    'Opens on power failure or fire alarm (if required)',
    'Manual release and locks work',
    'Programme switch and key switch work',
    'Warning signs and glass markings in place',
    'Floor area and threshold clear and safe',
  ],
  'Automatic doors': [
    'Risk assessment reviewed and still valid',
    'Operator, belts, gears and fixings checked',
    'Door leaves, glass and guides undamaged',
    'Motion sensors open the door at the right distance',
    'Presence and safety sensors stop or reverse the door',
    'Closing force and speed within limits',
    'Break-out or emergency opening works (escape routes)',
    'Opens on power failure or fire alarm (if required)',
    'Manual release and locks work',
    'Programme switch and key switch work',
    'Warning signs and glass markings in place',
    'Floor area and threshold clear and safe',
  ],
};

/** ION's sheets per category. null: no sheet yet, so the plain checklist is used. */
export const FDEF: Record<string, FormDef | null> = {
  'Intruder alarm': {
    title: 'Intruder Alarm Certificate',
    ans: ['Yes', 'No'],
    overall: true,
    cmt: true,
    heads: ['Item', 'Checked', 'Comments'],
    nextsvc: true,
    fields: [
      {
        k: 'sys',
        l: 'System type',
        o: ['Wired', 'Wireless', 'Hybrid'],
      },
      {
        k: 'panel',
        l: 'Control panel model',
      },
      {
        k: 'make',
        l: 'Manufacturer',
      },
      {
        k: 'fw',
        l: 'Firmware/software version',
      },
      {
        k: 'comm',
        l: 'Communication type',
        ph: 'e.g. Digi SmartCom',
      },
    ],
    checks: [
      'Visual inspection of panels and devices',
      'Battery condition check',
      'Power supply inspection',
      'Detector checks (all zones)',
      'Bell/siren test',
      'Communication test (GSM/IP/PSTN)',
      'Check all tamper faults',
      'Test all entry/exit points',
      'Clean sensors/devices',
      'User codes confirmed with client',
      'Event log reviewed',
    ],
    tables: [
      {
        k: 'zones',
        l: 'Items serviced',
        row: 'zone',
        cols: [
          {
            k: 'zone',
            l: 'Zone',
          },
          {
            k: 'loc',
            l: 'Location',
          },
          {
            k: 'type',
            l: 'Type (PIR, contact etc)',
            o: ['PIR', 'Dual tech', 'Door contact', 'Shock sensor', 'Panic button', 'Smoke', 'Other'],
          },
          {
            k: 'status',
            l: 'Status',
            o: ['Healthy', 'Fault'],
          },
          {
            k: 'tested',
            l: 'Tested',
            o: ['Yes', 'No'],
            dv: 'Yes',
          },
          {
            k: 'cmt',
            l: 'Comments',
          },
        ],
      },
    ],
    texts: [
      {
        k: 'works',
        l: 'Works completed',
      },
    ],
    sec: [
      {
        h: 'System details',
        f: ['sys', 'panel', 'make', 'fw', 'comm'],
      },
      {
        c: true,
        h: 'Service checklist',
      },
      {
        t: 'zones',
      },
      {
        x: 'works',
      },
    ],
  },
  'Roller shutters': {
    title: 'Shutter Certificate',
    ans: ['Yes', 'No'],
    ansx: {
      '7': ['Yes', 'No', 'N/A'],
      '11': ['Yes', 'No', 'N/A'],
    },
    overall: true,
    nocust: true,
    heads: ['Inspection and maintenance service record', 'Result'],
    fields: [
      {
        k: 'todo',
        l: 'Works to be completed',
        t: 'area',
        w: 1,
      },
      {
        k: 'loc',
        l: 'Door location and/or number',
        w: 1,
      },
      {
        k: 'label',
        l: 'Has the unit been labelled?',
        o: ['Yes', 'No'],
      },
      {
        k: 'quote',
        l: 'Quote required?',
        o: ['Yes', 'No'],
      },
    ],
    checks: [
      'Grease, oil and lubrication',
      'Guide fixings checked',
      'Top slats secure',
      'Motor bolts checked',
      'Limits top and bottom checked and adjusted accordingly',
      'Safety device installed or fall protection',
      'Manual override present',
      'Locking device (if applicable)',
      'Opens and closes',
      'End locks',
      'Slats',
      'Fire link (fire shutters only)',
    ],
    texts: [
      {
        k: 'works',
        l: 'Works completed',
      },
    ],
    sec: [
      {
        h: 'Work details',
        f: ['todo', 'loc'],
      },
      {
        x: 'works',
      },
      {
        h: 'Labelling and quote',
        f: ['label', 'quote'],
      },
      {
        c: true,
        h: 'Inspection and maintenance service record',
      },
    ],
  },
  'Automatic gates': {
    title: 'Gate Report Worksheet',
    cmt: true,
    heads: ['Question', 'Result', 'Comments'],
    fields: [
      {
        k: 'todo',
        l: 'Works to be completed',
        t: 'area',
        w: 1,
      },
      {
        k: 'loc',
        l: 'Door location and/or number',
      },
      {
        k: 'equip',
        l: 'Type of equipment',
        ph: 'e.g. Vehicle gate on front of property',
      },
    ],
    tables: [
      {
        k: 'parts',
        l: 'Parts used',
        row: 'part',
        cols: [
          {
            k: 'part',
            l: 'Part used',
          },
          {
            k: 'pno',
            l: 'Part number',
          },
          {
            k: 'qty',
            l: 'Quantity',
            n: 1,
          },
        ],
      },
    ],
    groups: {
      '0': 'Section 1',
      '13': 'Section 2. Secure the area or make provision to keep people away from the gate, then re-energise the system',
      '14': 'Section 3. Make provision to control the gate with a temporary or permanent start/stop device. Check that you can start and stop the gate at will, then complete the following',
      '20': 'Section 4. Re-assess the existing risk assessment for ongoing suitability, changes to the local environment, nearby structures, controls, or changes of use or users',
    },
    checks: [
      'Isolate power, disconnect any battery backup, lock off/secure the isolator and verify by testing that all energy supply voltage is off',
      'Visual inspection of presence and security of all earth connections',
      'Visual inspection of cabling, conduits and trunking for damage',
      'Visual inspection and physical check of all wiring terminations',
      'Visual inspection of condition and sealing of junction boxes',
      'Check gate structure for damage, integrity of decorative/anti-corrosive finish, cracks, weld failure and security of all fixings',
      'Check level and plumb of structures, hinges and leaves throughout movement',
      'Check presence and security of travel stops',
      'Lubricate all moving parts as appropriate',
      'Check manual release and free movement of leaf throughout travel in manual mode',
      'Visual inspection of condition of all safety devices (safe edges, photo beams etc.)',
      'Visual check of drive unit(s) for damage and oil leaks',
      'Check drive unit oil levels as per manufacturer requirements',
      'Functional check of RCD (press the test button)',
      'Functional check of limit switches',
      'Visual and audible check of warning lamps or sounders',
      'Function check of optical devices using test pieces appropriate for type',
      'Functional check of all safe edges using test piece as appropriate',
      'Check function and smooth running of drive units',
      'Test effectiveness of obstacle detection (force tests)',
      'If safe to do so, return the gate to normal service. If not, re-isolate the gate and attach a warning notice',
      'Complete the maintenance log',
    ],
    texts: [
      {
        k: 'works',
        l: 'Works completed',
      },
      {
        k: 'results',
        l: 'Record all test results here',
      },
      {
        k: 'findings',
        l: 'Findings the client was informed of',
        ph: 'None',
      },
    ],
    sec: [
      {
        h: 'Work details',
        f: ['todo', 'loc', 'equip'],
      },
      {
        x: 'works',
      },
      {
        t: 'parts',
      },
      {
        c: true,
        h: 'Checks',
      },
      {
        x: 'results',
      },
      {
        x: 'findings',
      },
    ],
  },
  'Fire extinguishers': {
    title: 'Fire Extinguisher Testing Certificate',
    std: 'BS 5306-3:2017',
    tables: [
      {
        k: 'ext',
        l: 'Extinguisher asset capture',
        row: 'extinguisher',
        cols: [
          {
            k: 'name',
            l: 'Asset type',
            o: [
              '2kg CO2',
              '5kg CO2',
              '6L Water',
              '9L Water',
              '6L Foam',
              '9L Foam',
              '6kg Powder',
              '9kg Powder',
              'Wet chemical',
              'Fire blanket',
              'Other',
            ],
          },
          {
            k: 'no',
            l: 'Asset number',
            ph: 'e.g. ION/1841',
          },
          {
            k: 'tested',
            l: 'Tested',
            o: ['Yes', 'No'],
            dv: 'Yes',
          },
          {
            k: 'pf',
            l: 'Pass/Fail',
            o: ['Pass', 'Fail'],
            dv: 'Pass',
          },
          {
            k: 'repl',
            l: 'Replaced',
            o: ['Yes', 'No'],
            dv: 'No',
          },
          {
            k: 'sign',
            l: 'Signage in place',
            o: ['Yes', 'No'],
          },
          {
            k: 'mount',
            l: 'Mounted',
            o: ['Yes', 'No'],
          },
          {
            k: 'loc',
            l: 'Location',
          },
          {
            k: 'due',
            l: 'Date to replace',
            t: 'my',
          },
        ],
      },
    ],
    fields: [
      {
        k: 'tags',
        l: 'Tags',
        n: 1,
        dv: '0',
      },
      {
        k: 'pins',
        l: 'Pins',
        n: 1,
        dv: '0',
      },
      {
        k: 'horn',
        l: 'Horn',
        n: 1,
        dv: '0',
      },
      {
        k: 'seal',
        l: 'Seal',
        n: 1,
        dv: '0',
      },
      {
        k: 'kit',
        l: 'Remount kit',
        n: 1,
        dv: '0',
      },
      {
        k: 'ids',
        l: 'ID signs',
        n: 1,
        dv: '0',
      },
      {
        k: 'cpos',
        l: 'Customer position on site',
        so: 1,
      },
    ],
    ans: ['Pass', 'Fail'],
    checks: ['All equipment returned to normal'],
    texts: [
      {
        k: 'action',
        l: 'Items in need of actioning for the system to comply with BS 5306-3:2017',
        ph: 'None',
      },
    ],
    sec: [
      {
        t: 'ext',
      },
      {
        h: 'Remedial parts used',
        f: ['tags', 'pins', 'horn', 'seal', 'kit', 'ids'],
        cols: 3,
      },
      {
        x: 'action',
      },
      {
        c: true,
        h: 'Result',
      },
      {
        h: 'Sign off',
        f: ['cpos'],
      },
    ],
    decl: 'I declare that I am a Competent Person (CP) in fire extinguisher maintenance. All equipment returned to normal. Serviced according to BS 5306-3:2017.',
    accept:
      'Accepted, for and on behalf of the user, by the Responsible Person (RP). I understand that the equipment is installed as designed. I understand that if any items were shown to be defective, the installation may not comply with BS 5306.',
  },
  CCTV: {
    title: 'CCTV Functionality Service Certificate',
    std: 'BSIA Codes of Practice',
    tables: [
      {
        k: 'cap',
        l: 'CCTV asset capture',
        row: 'item',
        cols: [
          {
            k: 'type',
            l: 'Asset type',
            ph: 'e.g. NVR 32ch, Camera IP',
          },
          {
            k: 'qty',
            l: 'Quantity',
            n: 1,
          },
          {
            k: 'svc',
            l: 'Serviced',
            o: ['Yes', 'No'],
            dv: 'Yes',
          },
          {
            k: 'pf',
            l: 'Pass/Fail',
            o: ['Pass', 'Fail'],
            dv: 'Pass',
          },
          {
            k: 'volt',
            l: 'Supply voltage',
          },
        ],
      },
      {
        k: 'def',
        l: 'Items found to be defective',
        row: 'defect',
        cols: [
          {
            k: 'asset',
            l: 'Asset',
          },
          {
            k: 'qty',
            l: 'Quantity',
            n: 1,
          },
          {
            k: 'why',
            l: 'Reason',
          },
          {
            k: 'act',
            l: 'Action',
          },
        ],
      },
    ],
    fields: [
      {
        k: 'r31',
        l: 'Recording for 31 days?',
        o: ['Yes', 'No'],
      },
      {
        k: 'days',
        l: 'Days recording',
        n: 1,
      },
      {
        k: 'hdd',
        l: 'Hard drive size (TB)',
      },
      {
        k: 'cpos',
        l: 'Customer position on site',
        so: 1,
      },
    ],
    ans: ['Pass', 'Fail'],
    checks: ['System left operating as designed'],
    texts: [
      {
        k: 'recs',
        l: 'Recommendations to improve the performance of the CCTV system',
        ph: 'None',
      },
    ],
    sec: [
      {
        t: 'cap',
      },
      {
        h: 'CCTV recording equipment',
        f: ['r31', 'days', 'hdd'],
      },
      {
        t: 'def',
      },
      {
        x: 'recs',
      },
      {
        c: true,
        h: 'Result',
      },
      {
        h: 'Sign off',
        f: ['cpos'],
      },
    ],
    decl: 'I declare that I am a Competent Person (CP) in CCTV systems maintenance. All equipment returned to normal. Serviced according to BSIA Codes of Practice or issued method statement.',
    accept:
      'Accepted, for and on behalf of the user, by the Responsible Person (RP). I understand that the system is operating as designed. I understand that if any items were shown to be defective, the system may not operate as designed.',
  },
  'Emergency lighting': {
    title: 'Emergency Light Testing Certificate',
    std: 'BS 5266-1:2016',
    ans: ['Yes', 'No', 'N/A'],
    overall: true,
    heads: ['Requirement', 'Relevant BS 5266-1:2016 clause', 'Result'],
    fields: [
      {
        k: 'svc',
        l: 'Type of service',
        o: ['Monthly', 'Quarterly', 'Bi-annual', 'Annual'],
      },
      {
        k: 'freq',
        l: 'Frequency of visits',
        o: ['Monthly', 'Quarterly', 'Bi-annual', 'Annual'],
      },
      {
        k: 'dur',
        l: 'Duration of this test',
        o: ['Function test', '1 hour', '3 hours'],
      },
      {
        k: 'p1',
        l: 'Emergency escape',
        o: ['Yes', 'No'],
      },
      {
        k: 'p2',
        l: 'Escape route',
        o: ['Yes', 'No'],
      },
      {
        k: 'p3',
        l: 'Open area lighting',
        o: ['Yes', 'No'],
      },
      {
        k: 'p4',
        l: 'High risk task',
        o: ['Yes', 'No'],
      },
      {
        k: 't1',
        l: 'Self contained emergency luminaires',
        o: ['Yes', 'No'],
      },
      {
        k: 't2',
        l: 'Combined emergency luminaires',
        o: ['Yes', 'No'],
      },
      {
        k: 't3',
        l: 'Central battery system',
        o: ['Yes', 'No'],
      },
      {
        k: 't4',
        l: 'Standby generator system',
        o: ['Yes', 'No'],
      },
      {
        k: 'q1',
        l: 'Self contained emergency luminaires',
        n: 1,
        ph: 'Number, or NA',
      },
      {
        k: 'q2',
        l: 'Combined emergency luminaires',
        n: 1,
        ph: 'Number, or NA',
      },
      {
        k: 'q3',
        l: 'Central battery system',
        n: 1,
        ph: 'Number, or NA',
      },
      {
        k: 'q4',
        l: 'Standby generator system',
        n: 1,
        ph: 'Number, or NA',
      },
    ],
    clause: ['5', '5.4', '8.2.6', '8.3.3', '11', '12', '12.1', '12.2', '12.3'],
    checks: [
      'P1. Under test conditions, adequate illumination provided for safe movement on the escape route and the open areas',
      'P2. All escape safety signs and fire fighting equipment location signs visible with normal lighting extinguished',
      'P3. Emergency circuits correctly segregated from other supplies',
      'P4. System has a suitable test facility for the application',
      'P5. Test records in the log book complete and satisfactory',
      'P6. Luminaires clean and undamaged with lamps in good condition',
      "P7. Evidence of servicing of central battery system (in line with manufacturer's procedures); in house or current maintenance contract in place",
      "P8. Evidence of servicing of standby generator system (in line with manufacturer's procedures); in house or current maintenance contract in place",
      'P9. After test, the charging indicators operate correctly',
    ],
    texts: [
      {
        k: 'fixed',
        l: 'Items found to be defective and resolved at the point of service',
        ph: 'None',
      },
      {
        k: 'action',
        l: 'Items in need of actioning for the system to comply with BS 5266-1:2016',
        ph: 'None',
      },
    ],
    sec: [
      {
        h: 'Service',
        f: ['svc', 'freq', 'dur'],
      },
      {
        h: 'Purpose of lighting',
        f: ['p1', 'p2', 'p3', 'p4'],
      },
      {
        h: 'Type of lighting',
        f: ['t1', 't2', 't3', 't4'],
      },
      {
        h: 'Quantities',
        f: ['q1', 'q2', 'q3', 'q4'],
      },
      {
        c: true,
        h: 'Requirements',
      },
      {
        x: 'fixed',
      },
      {
        x: 'action',
      },
    ],
  },
  'Fire alarm': {
    title: 'Fire Alarm Certificate',
    std: 'BS 5839-1:2017',
    fields: [
      {
        k: 'svc',
        l: 'Type of service',
        o: ['Monthly', 'Quarterly', 'Bi-annual', 'Annual'],
      },
      {
        k: 'freq',
        l: 'Frequency of visits',
        o: ['Monthly', 'Quarterly', 'Bi-annual', 'Annual'],
      },
      {
        k: 'pct',
        l: 'Percentage tested',
        ph: 'e.g. 100% visual',
      },
      {
        k: 'extent',
        l: 'Extent of system covered by this certificate',
        ph: 'e.g. Whole building',
      },
      {
        k: 'log',
        l: 'Work carried out and faults identified have been entered in the system logbook',
        o: ['Yes', 'No'],
        w: 1,
      },
      {
        k: 'make',
        l: 'Make of panel',
      },
      {
        k: 'model',
        l: 'Model number',
      },
      {
        k: 'proto',
        l: 'Protocol',
        o: ['Open', 'Closed'],
      },
      {
        k: 'det',
        l: 'Number of detectors',
        n: 1,
      },
      {
        k: 'mcp',
        l: 'No. of manual call points',
        n: 1,
      },
      {
        k: 'snd',
        l: 'Number of sounders',
        n: 1,
      },
      {
        k: 'ncp',
        l: 'Number of call points',
        n: 1,
      },
      {
        k: 'bsize',
        l: 'Battery size',
        ph: 'e.g. 3Ah',
      },
      {
        k: 'bqty',
        l: 'Battery quantity',
        n: 1,
      },
      {
        k: 'bdate',
        l: 'Battery install month and year',
        t: 'my',
      },
    ],
    ans: ['Pass', 'Fail'],
    checks: ['System left operating as designed'],
    texts: [
      {
        k: 'var',
        l: 'Variations from the recommendations of clause 45 of BS 5839-1:2017 for periodic or annual inspection and test',
        ph: 'None',
      },
      {
        k: 'need',
        l: 'The following work or action is considered necessary',
        ph: 'None',
      },
      {
        k: 'fixed',
        l: 'Items found to be defective and resolved at the point of service',
        ph: 'None',
      },
    ],
    sec: [
      {
        h: 'Service',
        f: ['svc', 'freq', 'pct', 'extent'],
      },
      {
        x: 'var',
      },
      {
        h: 'System logbook',
        f: ['log'],
      },
      {
        x: 'need',
      },
      {
        h: 'Details of inspection and testing',
        f: ['make', 'model', 'proto', 'det', 'mcp', 'snd', 'ncp', 'bsize', 'bqty', 'bdate'],
      },
      {
        x: 'fixed',
      },
      {
        c: true,
        h: 'Result',
      },
    ],
    decl: 'I/we, being the competent person(s) responsible for the servicing of the fire detection and fire alarm system, particulars of which are set out above, certify that the said work for which I/we have been responsible complies to the best of my/our knowledge and belief with the recommendations of Clause 45 of BS 5839-1:2017.',
    accept:
      'Accepted, for and on behalf of the user, by the Responsible Person (RP). I understand that the system is operating as designed. I understand that if any items were shown to be defective, the fire alarm system may not comply with BS 5839 part 1.',
  },
  'PAT testing': {
    title: 'Portable Appliance Inspection and Testing Certificate',
    tables: [
      {
        k: 'items',
        l: 'Items tested',
        row: 'appliance',
        count: 'items tested',
        cols: [
          {
            k: 'item',
            l: 'Item',
          },
          {
            k: 'loc',
            l: 'Location',
          },
          {
            k: 'cls',
            l: 'Class',
            o: ['Class 1', 'Class 2', 'Class 3'],
          },
          {
            k: 'vis',
            l: 'Visual inspection',
            o: ['Yes', 'No'],
            dv: 'Yes',
          },
          {
            k: 'pat',
            l: 'PAT tested',
            o: ['Yes', 'No'],
            dv: 'Yes',
          },
          {
            k: 'date',
            l: 'Date',
            t: 'date',
            dv: 'today',
          },
          {
            k: 'pf',
            l: 'Pass/Fail',
            o: ['Pass', 'Fail'],
            dv: 'Pass',
          },
        ],
      },
    ],
    fields: [
      {
        k: 'cpos',
        l: 'Customer position on site',
        so: 1,
      },
    ],
    ans: ['Pass', 'Fail'],
    checks: ['All items tested and labelled'],
    sec: [
      {
        t: 'items',
      },
      {
        c: true,
        h: 'Result',
      },
      {
        h: 'Sign off',
        f: ['cpos'],
      },
    ],
    decl: 'I declare that I am a Competent Person for the electrical testing of portable appliances.',
    accept: 'Accepted, for and on behalf of the user.',
  },
  'Access control': {
    title: 'Access Control Service Certificate',
    std: 'BS EN 60839-11-2:2015 and NSI NCP 109',
    ft: 'System details',
    cmt: true,
    fields: [
      {
        k: 'make',
        l: 'Manufacturer',
      },
      {
        k: 'ctrl',
        l: 'Controller model',
      },
      {
        k: 'sw',
        l: 'Software version',
      },
      {
        k: 'ndoors',
        l: 'Doors controlled',
        n: 1,
      },
      {
        k: 'users',
        l: 'Active users',
        n: 1,
      },
      {
        k: 'fire',
        l: 'Linked to the fire alarm',
        o: ['Yes', 'No'],
      },
    ],
    tables: [
      {
        k: 'doors',
        l: 'Doors tested',
        row: 'door',
        cols: [
          {
            k: 'door',
            l: 'Door',
          },
          {
            k: 'reader',
            l: 'Reader',
            o: ['Pass', 'Fail'],
          },
          {
            k: 'lock',
            l: 'Lock or maglock',
            o: ['Pass', 'Fail'],
          },
          {
            k: 'rte',
            l: 'Exit button',
            o: ['Pass', 'Fail'],
          },
          {
            k: 'bg',
            l: 'Break glass',
            o: ['Pass', 'Fail', 'N/A'],
          },
          {
            k: 'cmt',
            l: 'Comments',
          },
        ],
      },
    ],
    checks: [
      'Visual inspection of controllers, readers and wiring',
      'Power supplies and standby batteries load tested',
      'Every reader accepts a valid card and rejects an invalid one',
      'Locks hold and release correctly',
      'Exit buttons release the door',
      'Green break glass units release the door',
      'Doors release when the fire alarm activates',
      'Door contacts and held-open alarms report',
      'Event log and time and date checked',
      'User list reviewed with the client',
      'System database backed up',
    ],
    texts: [
      {
        k: 'works',
        l: 'Works completed or required',
      },
    ],
  },
  'Power-operated doors': {
    title: 'Power-Operated Door Service Certificate',
    std: 'BS EN 16005:2023+A1:2024',
    ft: 'Door details',
    cmt: true,
    fields: [
      {
        k: 'dtype',
        l: 'Door type',
        o: ['Sliding', 'Swing', 'Revolving', 'Folding'],
      },
      {
        k: 'make',
        l: 'Operator make and model',
      },
      {
        k: 'route',
        l: 'On an escape route',
        o: ['Yes', 'No'],
      },
      {
        k: 'mode',
        l: 'Mode left in',
        o: ['Automatic', 'Exit only', 'Open', 'Locked'],
      },
    ],
    tables: [
      {
        k: 'force',
        l: 'Force and safety readings',
        row: 'reading',
        cols: [
          {
            k: 'pt',
            l: 'Measuring point',
          },
          {
            k: 'val',
            l: 'Reading',
          },
          {
            k: 'pf',
            l: 'Pass/Fail',
            o: ['Pass', 'Fail'],
          },
        ],
      },
    ],
    checks: [
      'Risk assessment reviewed and still valid',
      'Operator, belts, gears and fixings checked',
      'Door leaves, glass and guides undamaged',
      'Motion sensors open the door at the right distance',
      'Presence and safety sensors stop or reverse the door',
      'Closing force and speed within limits',
      'Break-out or emergency opening works (escape routes)',
      'Opens on power failure or fire alarm (if required)',
      'Manual release and locks work',
      'Programme switch and key switch work',
      'Warning signs and glass markings in place',
      'Floor area and threshold clear and safe',
    ],
    texts: [
      {
        k: 'works',
        l: 'Works completed or required',
      },
    ],
    decl: 'Serviced and tested in line with BS EN 16005:2023+A1:2024. The door has been left in safe working order unless stated on this certificate.',
  },
  'Fire doors': null,
  AOVs: null,
};
FDEF['Automatic doors'] = FDEF['Power-operated doors'];
