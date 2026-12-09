// Service sheet checklists from the ION Group Jobs prototype, after its latest (REV12) overrides,
// so saved answers line up with the certificates the web app builds. These are form definitions, not sample data.

export const CHECKS: Record<string, string[]> = {
  "Fire alarm": [
    "System left operating as designed"
  ],
  "Emergency lighting": [
    "P1. Under test conditions, adequate illumination provided for safe movement on the escape route and the open areas",
    "P2. All escape safety signs and fire fighting equipment location signs visible with normal lighting extinguished",
    "P3. Emergency circuits correctly segregated from other supplies",
    "P4. System has a suitable test facility for the application",
    "P5. Test records in the log book complete and satisfactory",
    "P6. Luminaires clean and undamaged with lamps in good condition",
    "P7. Evidence of servicing of central battery system (in line with manufacturer's procedures); in house or current maintenance contract in place",
    "P8. Evidence of servicing of standby generator system (in line with manufacturer's procedures); in house or current maintenance contract in place",
    "P9. After test, the charging indicators operate correctly"
  ],
  "Fire doors": [
    "Door closes and latches from any angle",
    "Gaps within 3mm, 4mm at the threshold",
    "Intumescent strips and smoke seals intact",
    "Hinges, closer and handles secure",
    "Glazing and vision panels intact",
    "Fire door signage in place"
  ],
  "Fire extinguishers": [
    "All equipment returned to normal"
  ],
  "Intruder alarm": [
    "Visual inspection of panels and devices",
    "Battery condition check",
    "Power supply inspection",
    "Detector checks (all zones)",
    "Bell/siren test",
    "Communication test (GSM/IP/PSTN)",
    "Check all tamper faults",
    "Test all entry/exit points",
    "Clean sensors/devices",
    "User codes confirmed with client",
    "Event log reviewed"
  ],
  "CCTV": [
    "System left operating as designed"
  ],
  "Access control": [
    "Visual inspection of controllers, readers and wiring",
    "Power supplies and standby batteries load tested",
    "Every reader accepts a valid card and rejects an invalid one",
    "Locks hold and release correctly",
    "Exit buttons release the door",
    "Green break glass units release the door",
    "Doors release when the fire alarm activates",
    "Door contacts and held-open alarms report",
    "Event log and time and date checked",
    "User list reviewed with the client",
    "System database backed up"
  ],
  "AOVs": [
    "Vents open on alarm",
    "Break glass points tested",
    "Actuators and motors checked",
    "Battery backup tested"
  ],
  "_door": [
    "Safety edges and photocells tested",
    "Limit switches set correctly",
    "Motor and gearbox checked",
    "Manual override works",
    "Controls and signage in place",
    "Curtain, guides and fixings checked"
  ],
  "Roller shutters": [
    "Grease, oil and lubrication",
    "Guide fixings checked",
    "Top slats secure",
    "Motor bolts checked",
    "Limits top and bottom checked and adjusted accordingly",
    "Safety device installed or fall protection",
    "Manual override present",
    "Locking device (if applicable)",
    "Opens and closes",
    "End locks",
    "Slats",
    "Fire link (fire shutters only)"
  ],
  "Automatic gates": [
    "Isolate power, disconnect any battery backup, lock off/secure the isolator and verify by testing that all energy supply voltage is off",
    "Visual inspection of presence and security of all earth connections",
    "Visual inspection of cabling, conduits and trunking for damage",
    "Visual inspection and physical check of all wiring terminations",
    "Visual inspection of condition and sealing of junction boxes",
    "Check gate structure for damage, integrity of decorative/anti-corrosive finish, cracks, weld failure and security of all fixings",
    "Check level and plumb of structures, hinges and leaves throughout movement",
    "Check presence and security of travel stops",
    "Lubricate all moving parts as appropriate",
    "Check manual release and free movement of leaf throughout travel in manual mode",
    "Visual inspection of condition of all safety devices (safe edges, photo beams etc.)",
    "Visual check of drive unit(s) for damage and oil leaks",
    "Check drive unit oil levels as per manufacturer requirements",
    "Functional check of RCD (press the test button)",
    "Functional check of limit switches",
    "Visual and audible check of warning lamps or sounders",
    "Function check of optical devices using test pieces appropriate for type",
    "Functional check of all safe edges using test piece as appropriate",
    "Check function and smooth running of drive units",
    "Test effectiveness of obstacle detection (force tests)",
    "If safe to do so, return the gate to normal service. If not, re-isolate the gate and attach a warning notice",
    "Complete the maintenance log"
  ],
  "PAT testing": [
    "All items tested and labelled"
  ],
  "Power-operated doors": [
    "Risk assessment reviewed and still valid",
    "Operator, belts, gears and fixings checked",
    "Door leaves, glass and guides undamaged",
    "Motion sensors open the door at the right distance",
    "Presence and safety sensors stop or reverse the door",
    "Closing force and speed within limits",
    "Break-out or emergency opening works (escape routes)",
    "Opens on power failure or fire alarm (if required)",
    "Manual release and locks work",
    "Programme switch and key switch work",
    "Warning signs and glass markings in place",
    "Floor area and threshold clear and safe"
  ],
  "Automatic doors": [
    "Risk assessment reviewed and still valid",
    "Operator, belts, gears and fixings checked",
    "Door leaves, glass and guides undamaged",
    "Motion sensors open the door at the right distance",
    "Presence and safety sensors stop or reverse the door",
    "Closing force and speed within limits",
    "Break-out or emergency opening works (escape routes)",
    "Opens on power failure or fire alarm (if required)",
    "Manual release and locks work",
    "Programme switch and key switch work",
    "Warning signs and glass markings in place",
    "Floor area and threshold clear and safe"
  ],
  "Industrial doors": [
    "Visually inspect the door for damage",
    "Attention given to the bracket plates holding the barrel and coiled curtain",
    "Check all fixings, nuts and bolts",
    "Secure door hardware and tracks, tighten where necessary",
    "Check operation of shoot bolts and locking, lightly lubricate",
    "Check the doorstops are not bent, are secure, and the bottom rail contacts them correctly",
    "Check all end locks are present and secure",
    "Check curtain fixings to barrel are secure with no damage to the top lath",
    "Check for free operation of the wicket door (where fitted)",
    "Barrel and counterbalance assembly good",
    "Lubricate hand chain gears",
    "Check security of hand chain",
    "Check operation and balance of the door throughout its travel",
    "Check gearing runs free",
    "Check coil casing fixings are secure (where fitted)",
    "Panel in good working order, free from damage",
    "Check all weather seals",
    "Electric operators and controls",
    "Check fixing bolts securing motor unit to structure plate",
    "Check motor unit is clean",
    "Check limits",
    "Check all connections are secure",
    "Check door fully opens and closes without slamming on the floor",
    "Adjust the limits as necessary",
    "Check operation of the lock cut-out switch and pass door cut-out switch (where fitted)",
    "Check operation of the manual changeover",
    "Put into manual mode and check spring balance",
    "Check operation of all controls"
  ]
};

export const SHEETS: Record<string, { title: string; std?: string; decl?: string; ans?: string[] }> = {
  "Intruder alarm": {
    "title": "Intruder Alarm Certificate",
    "ans": [
      "Yes",
      "No"
    ]
  },
  "Roller shutters": {
    "title": "Shutter Certificate",
    "ans": [
      "Yes",
      "No"
    ]
  },
  "Automatic gates": {
    "title": "Gate Report Worksheet"
  },
  "Fire extinguishers": {
    "title": "Fire Extinguisher Testing Certificate",
    "std": "BS 5306-3:2017",
    "decl": "I declare that I am a Competent Person (CP) in fire extinguisher maintenance. All equipment returned to normal. Serviced according to BS 5306-3:2017.",
    "ans": [
      "Pass",
      "Fail"
    ]
  },
  "CCTV": {
    "title": "CCTV Functionality Service Certificate",
    "std": "BSIA Codes of Practice",
    "decl": "I declare that I am a Competent Person (CP) in CCTV systems maintenance. All equipment returned to normal. Serviced according to BSIA Codes of Practice or issued method statement.",
    "ans": [
      "Pass",
      "Fail"
    ]
  },
  "Emergency lighting": {
    "title": "Emergency Light Testing Certificate",
    "std": "BS 5266-1:2016",
    "ans": [
      "Yes",
      "No",
      "N/A"
    ]
  },
  "Fire alarm": {
    "title": "Fire Alarm Certificate",
    "std": "BS 5839-1:2017",
    "decl": "I/we, being the competent person(s) responsible for the servicing of the fire detection and fire alarm system, particulars of which are set out above, certify that the said work for which I/we have been responsible complies to the best of my/our knowledge and belief with the recommendations of Clause 45 of BS 5839-1:2017.",
    "ans": [
      "Pass",
      "Fail"
    ]
  },
  "PAT testing": {
    "title": "Portable Appliance Inspection and Testing Certificate",
    "decl": "I declare that I am a Competent Person for the electrical testing of portable appliances.",
    "ans": [
      "Pass",
      "Fail"
    ]
  },
  "Access control": {
    "title": "Access Control Service Certificate",
    "std": "BS EN 60839-11-2:2015 and NSI NCP 109"
  },
  "Power-operated doors": {
    "title": "Power-Operated Door Service Certificate",
    "std": "BS EN 16005:2023+A1:2024",
    "decl": "Serviced and tested in line with BS EN 16005:2023+A1:2024. The door has been left in safe working order unless stated on this certificate."
  },
  "Automatic doors": {
    "title": "Power-Operated Door Service Certificate",
    "std": "BS EN 16005:2023+A1:2024",
    "decl": "Serviced and tested in line with BS EN 16005:2023+A1:2024. The door has been left in safe working order unless stated on this certificate."
  }
};

/** Which asset types belong to which service category (prototype CAT2ATYPE). */
const CAT2ATYPE: Record<string, string[]> = {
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

const norm = (s?: string | null) => (s || '').trim().toLowerCase();

/** The service category of an asset, from its category or type name. */
export function categoryOf(a: { category?: string | null; name?: string | null }): string {
  const cat = norm(a.category);
  const name = norm(a.name);
  const keys = Object.keys(CHECKS).filter((k) => k !== '_door');
  const direct = keys.find((k) => norm(k) === cat);
  if (direct) return direct;
  for (const [c, types] of Object.entries(CAT2ATYPE)) {
    if (types.some((t) => norm(t) === cat || norm(t) === name)) return c;
  }
  const loose = keys.find((k) => (cat && cat.includes(norm(k))) || (name && name.includes(norm(k))));
  if (loose) return loose;
  return a.category || 'Service';
}

export function checksFor(a: { category?: string | null; name?: string | null }): string[] {
  return CHECKS[categoryOf(a)] || CHECKS._door;
}

export function sheetTitle(a: { category?: string | null; name?: string | null }): string {
  const c = categoryOf(a);
  return SHEETS[c]?.title || `${c} service certificate`;
}

/** The answers a sheet offers for each check. */
export function answersFor(a: { category?: string | null; name?: string | null }): string[] {
  return SHEETS[categoryOf(a)]?.ans || ['Pass', 'Fail', 'N/A'];
}

/** A failing answer on a check. */
export const isFailAnswer = (r?: string | null) => r === 'Fail' || r === 'No';
