import { AbsenceType, JobStatus, JobType, PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const UK_TOWNS = [
  ['Liverpool', 'L1'],
  ['Bootle', 'L20'],
  ['Huyton', 'L36'],
  ['Speke', 'L24'],
  ['Birkenhead', 'CH41'],
  ['Chester', 'CH1'],
  ['Manchester', 'M1'],
  ['Salford', 'M3'],
  ['Warrington', 'WA1'],
  ['Preston', 'PR1'],
  ['Southport', 'PR8'],
  ['St Helens', 'WA10'],
  ['Wirral', 'CH62'],
  ['Widnes', 'WA8'],
  ['Runcorn', 'WA7'],
  ['Formby', 'L37'],
];

const CATEGORIES = [
  'Fire alarm',
  'Emergency lighting',
  'Fire extinguishers',
  'Fire doors',
  'Roller shutters',
  'Industrial doors',
  'Automatic gates',
  'Intruder alarm',
  'CCTV',
  'Access control',
  'Electrical',
  'PAT testing',
  'AOVs',
  'Automatic doors',
  'Electrical testing',
];

const CLIENT_PREFIXES = [
  'Mersey',
  'North West',
  'Albion',
  'Crown',
  'Pennine',
  'Lancashire',
  'Cheshire',
  'Sefton',
  'Halton',
  'Knowsley',
  'Trafford',
  'Salford',
  'Liverpool',
  'Wirral',
  'Warrington',
  'Preston',
  'Birkenhead',
  'Speke',
  'Bootle',
  'Huyton',
  'St Helens',
  'Chester',
  'Aintree',
  'Kirkby',
  'Crosby',
];

const CLIENT_SUFFIXES = [
  'Community Trust',
  'Retail Parks Ltd',
  'Logistics Group',
  'Property Holdings',
  'Healthcare Estates',
  'Manufacturing Ltd',
  'Academy Trust',
  'Commercial Developments',
];

const TRADES = [
  'Fire & Security',
  'Industrial Doors',
  'Commercial Electrical',
  'CCTV & Access Control',
  'Fire Doors & AOV',
];

const AVATAR_COLORS = [
  '#4E7A1C',
  '#3D7CC0',
  '#7A62C2',
  '#E39B2D',
  '#2E9A5B',
  '#D64545',
  '#545454',
  '#1F6B66',
];

const VAN_PREFIXES = ['DK21', 'DK22', 'DK23', 'DK71', 'DK72', 'MN22', 'MN23', 'LC21'];

const SVG_SIG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="70" viewBox="0 0 240 70"><path d="M18 46 Q45 14 70 42 T125 38 Q155 24 180 44 T222 32" fill="none" stroke="#2F3133" stroke-width="2.4" stroke-linecap="round"/></svg>',
  );

const SVG_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="#EEF6E2"/><rect x="24" y="24" width="352" height="212" rx="14" fill="#FFFFFF" stroke="#CFE5AE" stroke-width="3"/><text x="200" y="124" text-anchor="middle" font-family="Arial" font-size="18" font-weight="bold" fill="#3F6614">ION FM Site Inspection</text><text x="200" y="152" text-anchor="middle" font-family="Arial" font-size="13" fill="#74786F">Verified Field Evidence</text></svg>',
  );

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 86400000);
}

function addHours(base: Date, hours: number): Date {
  return new Date(base.getTime() + hours * 3600000);
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function main() {
  const now = new Date();
  const pwHash = await bcrypt.hash('IonTest@123', 10);

  console.log('1. Seeding 100 Demo Users + 100 Engineers (75 Staff, 25 Subcontractors)...');
  const engineers: { id: number; code: string; name: string; userId: number; isSub: boolean }[] = [];

  for (let i = 1; i <= 100; i++) {
    const email = `demo.eng${i}@ionfm.uk`;
    const isSub = i > 75;
    const first = [
      'Joe',
      'Kieran',
      'Dan',
      'Liam',
      'Ryan',
      'Mark',
      'Sam',
      'Adam',
      'Callum',
      'Nathan',
      'Tom',
      'Ben',
      'Jake',
      'Owen',
      'Connor',
    ][(i - 1) % 15];
    const last = [
      'Murphy',
      'Doyle',
      'Pearson',
      'Shaw',
      'Hughes',
      'Collins',
      'Owens',
      'Walsh',
      'Davies',
      'Evans',
      'Roberts',
      'Taylor',
      'Wright',
      'Bates',
      'Clarke',
    ][Math.floor((i - 1) / 7) % 15];
    const fullName = isSub ? `${first} ${last} Services Ltd` : `${first} ${last} ${i}`;
    const code = isSub ? `SB${String(i).padStart(2, '0')}` : `E${String(i).padStart(3, '0')}`;
    const color = AVATAR_COLORS[(i - 1) % AVATAR_COLORS.length];

    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash: pwHash,
        name: fullName,
        role: isSub ? UserRole.SUBCONTRACTOR : UserRole.ENGINEER,
        initials: code.slice(0, 3),
        avatarColor: color,
        isActive: true,
      },
    });

    const eng = await prisma.engineer.upsert({
      where: { code },
      update: {},
      create: {
        code,
        name: fullName,
        isSubcontractor: isSub,
        avatarColor: color,
        trade: TRADES[(i - 1) % TRADES.length],
        position: isSub ? 'Approved Subcontractor' : i <= 10 ? 'Lead Engineer' : 'Field Engineer',
        contactName: isSub ? `${first} ${last}` : fullName,
        email,
        phone: `07700 90${String(1000 + i).slice(-4)}`,
        hourlyRate: isSub ? 48 : 45,
        costRate: isSub ? 36 : 22 + (i % 6),
        chargeRate: 52 + (i % 8),
        vanReg: isSub ? null : `${VAN_PREFIXES[i % VAN_PREFIXES.length]} ION`,
        vehicleModel: isSub ? null : i % 2 === 0 ? 'Ford Transit Custom' : 'Vauxhall Vivaro',
        motDue: isoDay(addDays(now, 30 + (i % 180))),
        serviceDue: isoDay(addDays(now, 45 + (i % 120))),
        poLimit: isSub ? 0 : 250,
        qualsJson: [
          { name: 'ECS Gold Card', expires: isoDay(addDays(now, 240)) },
          { name: 'IPAF 3a & 3b', expires: isoDay(addDays(now, 14 + (i % 160))) },
        ],
        kitJson: [
          { name: 'Multifunction Tester', serial: `MFT-${3000 + i}`, calDue: isoDay(addDays(now, 90)) },
        ],
        permissionsJson: { po: true, values: i <= 15, assets: true, stock: true, diaries: i <= 10 },
        annualLeaveAllowance: 28,
        userId: user.id,
      },
    });

    engineers.push({ id: eng.id, code: eng.code, name: eng.name, userId: user.id, isSub });
  }

  console.log('2. Seeding 120 ClockEntries + 110 EngineerAbsences + 150 LocationPings...');
  const clockData: any[] = [];
  for (let i = 0; i < 120; i++) {
    const eng = engineers[i % engineers.length];
    const day = addDays(now, -(Math.floor(i / 50) + (i % 5)));
    const start = new Date(day);
    start.setHours(8, i % 30, 0, 0);
    const end = i < 20 ? null : new Date(start.getTime() + 8 * 3600000);
    clockData.push({
      userId: eng.userId,
      date: isoDay(day),
      clockedOnAt: start,
      clockedOffAt: end,
    });
  }
  await prisma.clockEntry.createMany({ data: clockData, skipDuplicates: true });

  const existingAbs = await prisma.engineerAbsence.count();
  if (existingAbs < 110) {
    const absTypes: AbsenceType[] = [AbsenceType.LEAVE, AbsenceType.SICK, AbsenceType.TRAINING, AbsenceType.CUSTOM];
    const absData: any[] = [];
    for (let i = existingAbs; i < 110; i++) {
      const eng = engineers[i % 75];
      absData.push({
        engineerId: eng.id,
        date: isoDay(addDays(now, (i % 40) - 10)),
        type: absTypes[i % absTypes.length],
        note: `Scheduled ${absTypes[i % absTypes.length].toLowerCase()}`,
      });
    }
    await prisma.engineerAbsence.createMany({ data: absData });
  }

  const existingPings = await prisma.locationPing.count();
  if (existingPings < 150) {
    const pingEvents = ['clock_on', 'start_travel', 'arrive_site', 'manual_checkin'];
    const pingData: any[] = [];
    for (let i = existingPings; i < 150; i++) {
      const eng = engineers[i % 75];
      pingData.push({
        userId: eng.userId,
        engineerId: eng.id,
        event: pingEvents[i % pingEvents.length],
        lat: 53.38 + ((i * 7) % 100) * 0.001,
        lng: -3.02 + ((i * 11) % 100) * 0.0015,
        accuracy: 12,
        createdAt: addHours(now, -(i % 72)),
      });
    }
    await prisma.locationPing.createMany({ data: pingData });
  }

  console.log('3. Seeding 100 Clients + 120 Sites + 150 SiteAssets...');
  const clients: { id: number; name: string }[] = [];
  for (let i = 1; i <= 100; i++) {
    const prefix = CLIENT_PREFIXES[(i - 1) % CLIENT_PREFIXES.length];
    const suffix = CLIENT_SUFFIXES[Math.floor((i - 1) / CLIENT_PREFIXES.length) % CLIENT_SUFFIXES.length];
    const name = `${prefix} ${suffix} #${i}`;
    const c = await prisma.client.upsert({
      where: { name },
      update: {},
      create: {
        name,
        accountRef: `ACC-${String(1000 + i)}`,
        invoiceEmail: `accounts${i}@client-demo.co.uk`,
        cisApplicable: i % 5 === 0,
        paymentTermsDays: i % 3 === 0 ? 14 : 30,
        vatNumber: `GB ${100 + i} 4521 ${10 + (i % 89)}`,
        companyNumber: `0${8200000 + i}`,
        website: `https://www.client${i}.co.uk`,
        phone: `0151 ${400 + (i % 500)} ${1000 + i}`,
        billingAddress: `${10 + i} Castle Street, Liverpool, L2 ${i % 9}AB`,
        calloutRate: 85 + (i % 4) * 10,
        hourlyRate: 55 + (i % 3) * 5,
      },
    });
    clients.push({ id: c.id, name: c.name });
  }

  let sites = await prisma.site.findMany({ select: { id: true, clientId: true, name: true } });
  if (sites.length < 120) {
    const siteData: any[] = [];
    for (let i = sites.length; i < 120; i++) {
      const client = clients[i % clients.length];
      const [town, pcPrefix] = UK_TOWNS[i % UK_TOWNS.length];
      siteData.push({
        clientId: client.id,
        name: `${town} ${['Hub', 'House', 'Centre', 'Depot', 'Park', 'Plaza'][i % 6]} ${i + 1}`,
        address: `${12 + i} Commercial Road, ${town}`,
        postcode: `${pcPrefix} ${1 + (i % 9)}AB`,
        accessNotes: 'Sign in at main reception desk. Photo ID required.',
        parkingNotes: 'Visitor bays at front entrance.',
        keysLocation: 'Security office key cabinet',
        inductionRequired: i % 4 === 0,
        openingHours: '08:00 - 18:00 Mon-Fri',
        contactName: `Site Manager ${i + 1}`,
        contactPhone: `0151 500 ${2000 + i}`,
        contactEmail: `site${i + 1}@client-demo.co.uk`,
      });
    }
    await prisma.site.createMany({ data: siteData });
    sites = await prisma.site.findMany({ select: { id: true, clientId: true, name: true } });
  }

  const assets: { id: number; siteId: number; category: string }[] = [];
  for (let i = 1; i <= 150; i++) {
    const site = sites[(i - 1) % sites.length];
    const cat = CATEGORIES[(i - 1) % CATEGORIES.length];
    const tag = `AST-${String(2000 + i)}`;
    const status = i % 5 === 0 ? 'OVERDUE' : i % 4 === 0 ? 'DUE_SOON' : 'COMPLIANT';
    const nextDue =
      status === 'OVERDUE'
        ? addDays(now, -((i % 25) + 2))
        : status === 'DUE_SOON'
          ? addDays(now, (i % 24) + 2)
          : addDays(now, 60 + (i % 150));

    const asset = await prisma.siteAsset.upsert({
      where: { assetTag: tag },
      update: {},
      create: {
        siteId: site.id,
        assetTag: tag,
        name: `${cat} Unit ${i}`,
        category: cat,
        manufacturer: ['Kentec', 'Apollo', 'Hormann', 'Hikvision', 'Paxton'][i % 5],
        model: `Pro-${100 + (i % 50)}`,
        serialNumber: `SN-${90000 + i}`,
        location: ['Ground Floor Reception', 'Plant Room', 'Loading Bay', 'Stairwell A'][i % 4],
        status,
        condition: status === 'OVERDUE' ? 'Fair' : 'Good',
        ppmIntervalDays: 180,
        lastServiceAt: addDays(nextDue, -180),
        nextServiceDue: nextDue,
      },
    });
    assets.push({ id: asset.id, siteId: asset.siteId, category: asset.category });
  }

  console.log('4. Seeding 100 Suppliers + 120 StockItems + 150 StockMovements...');
  const suppliers: { id: number; name: string }[] = [];
  for (let i = 1; i <= 100; i++) {
    const name = `${['CEF', 'Screwfix', 'Fortus', 'Rexel', 'Edmundson', 'Adi Global'][i % 6]} Branch ${i}`;
    const s = await prisma.supplier.upsert({
      where: { name },
      update: {},
      create: {
        name,
        accountCode: `SUP-${String(500 + i)}`,
        category: CATEGORIES[(i - 1) % CATEGORIES.length],
        contactName: `Trade Desk ${i}`,
        email: `orders${i}@supplier-demo.co.uk`,
        phone: `0800 100 ${1000 + i}`,
        paymentTerms: '30 days end of month',
        creditLimit: 5000,
        catalogueJson: [
          { code: `CAT-${i}-A`, name: 'Fire Cable 1.5mm Red 100m', unitCost: 68.5 },
          { code: `CAT-${i}-B`, name: '12V 7Ah SLA Battery', unitCost: 14.2 },
        ],
      },
    });
    suppliers.push({ id: s.id, name: s.name });
  }

  const stockItems: { id: number; sku: string; unitCost: number }[] = [];
  for (let i = 1; i <= 120; i++) {
    const sku = `SKU-${String(3000 + i)}`;
    const isVan = i > 30;
    const eng = isVan ? engineers[(i - 1) % 75] : null;
    const item = await prisma.stockItem.upsert({
      where: { sku },
      update: {},
      create: {
        sku,
        name: `${['Optical Smoke Detector', 'LED Bulkhead 3h', 'Break Glass Call Point', '12V 7Ah Battery', 'Roller Shutter Key Switch', 'Cat6 Cable Box'][i % 6]} #${i}`,
        category: CATEGORIES[i % CATEGORIES.length],
        location: eng ? `Van ${eng.code}` : 'Main Warehouse Bootle',
        engineerId: eng ? eng.id : null,
        qty: 4 + (i % 20),
        minQty: 3,
        unitCost: Number((8.5 + (i % 15) * 4.25).toFixed(2)),
      },
    });
    stockItems.push({ id: item.id, sku: item.sku, unitCost: item.unitCost });
  }

  const existingMov = await prisma.stockMovement.count();
  if (existingMov < 150) {
    const movData: any[] = [];
    for (let i = existingMov; i < 150; i++) {
      const st = stockItems[i % stockItems.length];
      movData.push({
        stockItemId: st.id,
        delta: i % 3 === 0 ? -1 : 5,
        reason: i % 3 === 0 ? 'Issued to field job' : 'Supplier restock',
        actorName: engineers[i % 20].name,
      });
    }
    await prisma.stockMovement.createMany({ data: movData });
  }

  console.log('5. Seeding 140 Jobs + Visits + Assignments + Assets + CostLines + Materials + Activities + Attachments...');
  const JOB_STATUSES: JobStatus[] = [
    JobStatus.NEW,
    JobStatus.ALLOCATED,
    JobStatus.PROGRESS,
    JobStatus.PARTS,
    JobStatus.COMPLETED,
    JobStatus.REQINV,
    JobStatus.INVOICED,
    JobStatus.ARCHIVED,
  ];
  const JOB_TYPES: JobType[] = [JobType.CALL, JobType.SERVICE, JobType.PROJECT, JobType.INSTALL];
  const jobs: { id: number; jobNumber: number; clientId: number; siteId: number; value: number }[] = [];

  for (let i = 1; i <= 140; i++) {
    const jobNumber = 2000 + i;
    const site = sites[(i - 1) % sites.length];
    const type = JOB_TYPES[(i - 1) % JOB_TYPES.length];
    const status = JOB_STATUSES[(i - 1) % JOB_STATUSES.length];
    const cat = CATEGORIES[(i - 1) % CATEGORIES.length];
    const createdAt = addDays(now, -((i * 3) % 140));
    const isOverdue = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'].includes(status) && i % 5 === 0;
    const targetAt = isOverdue ? addDays(now, -2) : addDays(createdAt, 2 + (i % 7));
    const isDone = ['COMPLETED', 'REQINV', 'INVOICED', 'ARCHIVED'].includes(status);
    const val = Number((180 + (i % 20) * 95.5).toFixed(2));

    const job = await prisma.job.upsert({
      where: { jobNumber },
      update: {},
      create: {
        jobNumber,
        type,
        name: `${cat} ${type === 'CALL' ? 'Fault Repair' : type === 'SERVICE' ? 'Annual PPM' : 'Upgrade Works'} #${i}`,
        description: `Carry out full inspection, fault diagnosis, and testing on ${cat.toLowerCase()} system at ${site.name}.`,
        category: cat,
        clientId: site.clientId,
        siteId: site.id,
        orderRef: i % 6 === 0 ? null : `WO-${440000 + i}`,
        priority: (i % 7) + 1,
        status,
        subStatus:
          status === 'PARTS'
            ? 'Parts required'
            : status === 'REQINV' && i % 2 === 0
              ? 'Awaiting purchase order'
              : null,
        value: val,
        targetAt,
        scheduledAt: addDays(now, (i % 10) - 3),
        completedAt: isDone ? addDays(createdAt, 1) : null,
        awaitingPo: i % 6 === 0,
        ramsRequired: i % 4 === 0,
        ramsSent: i % 8 === 0,
        returnVisit: status === 'PARTS',
        extraWorks: i % 7 === 0,
        extraWorksDesc: i % 7 === 0 ? 'Additional backup battery replacement required.' : null,
        extraWorksBy: i % 7 === 0 ? 'Site Manager' : null,
        officeNotesForEngineer: 'Report to reception on arrival.',
        engineerNoteImportant: i % 9 === 0,
        reportStatus: isDone ? (i % 3 === 0 ? 'PENDING' : 'SENT') : 'PENDING',
        createdAt,
      },
    });
    jobs.push({ id: job.id, jobNumber: job.jobNumber, clientId: job.clientId, siteId: job.siteId, value: job.value });
  }

  // Assignments
  const assignData: any[] = [];
  for (let i = 0; i < 160; i++) {
    const job = jobs[i % jobs.length];
    const eng = engineers[(i + Math.floor(i / jobs.length)) % engineers.length];
    assignData.push({ jobId: job.id, engineerId: eng.id });
  }
  await prisma.jobAssignment.createMany({ data: assignData, skipDuplicates: true });

  // Visits (spread across this week & past 30 days)
  const existingVisits = await prisma.jobVisit.count();
  if (existingVisits < 160) {
    const outcomes = ['Booked', 'Travelling', 'On site', 'Completed', 'Return required'];
    const visitData: any[] = [];
    for (let i = existingVisits; i < 160; i++) {
      const job = jobs[i % jobs.length];
      const eng = engineers[i % 75];
      const dayOffset = (i % 14) - 5;
      const startH = 8 + (i % 7);
      const outcome = dayOffset < 0 ? 'Completed' : outcomes[i % outcomes.length];
      visitData.push({
        jobId: job.id,
        engineerId: eng.id,
        date: isoDay(addDays(now, dayOffset)),
        startTime: `${String(startH).padStart(2, '0')}:00`,
        endTime: `${String(startH + 2).padStart(2, '0')}:00`,
        outcome,
        isReturn: outcome === 'Return required',
        travelMins: outcome === 'Completed' ? 20 + (i % 35) : 0,
        onSiteMins: outcome === 'Completed' ? 60 + (i % 90) : 0,
        workCarriedOut:
          outcome === 'Completed'
            ? `Tested system circuits, replaced faulty component, confirmed full operation and handed over to client.`
            : null,
        customerName: outcome === 'Completed' ? `Site Contact ${i + 1}` : null,
        customerPosition: outcome === 'Completed' ? 'Facilities Supervisor' : null,
        customerSigUrl: outcome === 'Completed' ? SVG_SIG : null,
        engineerSigUrl: outcome === 'Completed' ? SVG_SIG : null,
        reportReviewed: outcome === 'Completed' && i % 3 !== 0,
        reportSentAt: outcome === 'Completed' && i % 3 === 1 ? now : null,
      });
    }
    await prisma.jobVisit.createMany({ data: visitData });
  }

  // JobAsset
  const jobAssetData: any[] = [];
  for (let i = 0; i < 140; i++) {
    const job = jobs[i % jobs.length];
    const asset = assets[i % assets.length];
    const eng = engineers[i % 75];
    const done = i % 2 === 0;
    jobAssetData.push({
      jobId: job.id,
      assetId: asset.id,
      assignedEngineerId: eng.id,
      formStatus: done ? 'COMPLETED' : 'TODO',
      condition: done ? (i % 6 === 0 ? 'Fair' : 'Good') : null,
      formDataJson: done ? { standard: 'BS 5839-1', result: 'Pass', zonesChecked: 8 } : undefined,
      certificateHtml: done ? `<div><h3>BS Compliance Certificate</h3><p>Asset passed inspection.</p></div>` : null,
      completedBy: done ? eng.name : null,
      completedAt: done ? now : null,
    });
  }
  await prisma.jobAsset.createMany({ data: jobAssetData, skipDuplicates: true });

  // JobCostLine
  const existingCosts = await prisma.jobCostLine.count();
  if (existingCosts < 160) {
    const costData: any[] = [];
    for (let i = existingCosts; i < 160; i++) {
      const job = jobs[i % jobs.length];
      const unitCost = Number((15 + (i % 12) * 12.5).toFixed(2));
      const markupPct = 25;
      costData.push({
        jobId: job.id,
        sortOrder: i % 5,
        kind: 'item',
        description: ['Labour (2 hrs)', 'Control PCB Module', '12V 7Ah Battery Pack', 'Emergency Bulkhead', 'Door Closer Arm'][i % 5],
        qty: 1 + (i % 3),
        unitCost,
        markupPct,
        unitSell: Number((unitCost * 1.25).toFixed(2)),
        addedBy: 'Office',
      });
    }
    await prisma.jobCostLine.createMany({ data: costData });
  }

  // JobMaterial
  const existingMats = await prisma.jobMaterial.count();
  if (existingMats < 120) {
    const matData: any[] = [];
    for (let i = existingMats; i < 120; i++) {
      const job = jobs[i % jobs.length];
      matData.push({
        jobId: job.id,
        name: ['Heat Detector Head', '20mm Conduit Pack', 'Fire Cable 25m', 'Fused Spur Unit'][i % 4],
        qty: 1 + (i % 4),
        unitPrice: Number((12 + (i % 10) * 6).toFixed(2)),
        source: i % 2 === 0 ? 'van' : 'supplier',
        addedBy: engineers[i % 75].name,
      });
    }
    await prisma.jobMaterial.createMany({ data: matData });
  }

  // JobActivity
  const existingAct = await prisma.jobActivity.count();
  if (existingAct < 180) {
    const actData: any[] = [];
    for (let i = existingAct; i < 180; i++) {
      const job = jobs[i % jobs.length];
      actData.push({
        jobId: job.id,
        actorName: i % 2 === 0 ? 'Sajid' : engineers[i % 75].name,
        kind: ['note', 'visit', 'status', 'cost'][i % 4],
        message: `System update #${i + 1} recorded on job #${job.jobNumber}.`,
        createdAt: addHours(now, -(i % 120)),
      });
    }
    await prisma.jobActivity.createMany({ data: actData });
  }

  // JobAttachment
  const existingAtt = await prisma.jobAttachment.count();
  if (existingAtt < 110) {
    const attData: any[] = [];
    for (let i = existingAtt; i < 110; i++) {
      const job = jobs[i % jobs.length];
      attData.push({
        jobId: job.id,
        kind: 'photo',
        filename: `site-photo-${i + 1}.svg`,
        mimeType: 'image/svg+xml',
        dataUrl: SVG_PHOTO,
        uploadedBy: engineers[i % 75].name,
      });
    }
    await prisma.jobAttachment.createMany({ data: attData });
  }

  console.log('6. Seeding 120 PurchaseOrders + 150 POLines + 110 SupplierInvoices...');
  const PO_STATUSES = ['RAISED', 'APPROVED', 'ORDERED', 'PARTIAL', 'RECEIVED', 'IN_QUERY'];
  const pos: { id: number; poNumber: string; jobId: number; supplier: string; total: number }[] = [];

  for (let i = 1; i <= 120; i++) {
    const poNumber = `PO-${2000 + i}`;
    const job = jobs[(i - 1) % jobs.length];
    const sup = suppliers[(i - 1) % suppliers.length];
    const qty = 1 + (i % 4);
    const unitPrice = Number((28 + (i % 15) * 11.5).toFixed(2));
    const total = Number((qty * unitPrice).toFixed(2));
    const status = PO_STATUSES[(i - 1) % PO_STATUSES.length];

    const po = await prisma.purchaseOrder.upsert({
      where: { poNumber },
      update: {},
      create: {
        poNumber,
        jobId: job.id,
        supplier: sup.name,
        description: `Replacement parts for Job #${job.jobNumber}`,
        qty,
        unitPrice,
        total,
        raisedBy: engineers[i % 30].name,
        status,
        deliveryType: i % 2 === 0 ? 'Collection' : 'Delivery to site',
        queryReason: status === 'IN_QUERY' ? 'Price discrepancy vs trade quote' : null,
        createdAt: addDays(now, -(i % 45)),
      },
    });
    pos.push({ id: po.id, poNumber: po.poNumber, jobId: po.jobId, supplier: po.supplier, total: po.total });
  }

  const existingPoLines = await prisma.purchaseOrderLine.count();
  if (existingPoLines < 150) {
    const poLineData: any[] = [];
    for (let i = existingPoLines; i < 150; i++) {
      const po = pos[i % pos.length];
      poLineData.push({
        poId: po.id,
        description: `Part Line ${i + 1}`,
        code: `PART-${500 + i}`,
        qty: 2,
        receivedQty: i % 3 === 0 ? 2 : 0,
        unitCost: Number((po.total / 2).toFixed(2)),
      });
    }
    await prisma.purchaseOrderLine.createMany({ data: poLineData });
  }

  const existingSinv = await prisma.supplierInvoice.count();
  if (existingSinv < 110) {
    const sinvData: any[] = [];
    for (let i = existingSinv; i < 110; i++) {
      const po = pos[i % pos.length];
      const net = po.total;
      const vat = Number((net * 0.2).toFixed(2));
      sinvData.push({
        poId: po.id,
        jobId: po.jobId,
        supplierName: po.supplier,
        invoiceNumber: `SINV-${7000 + i}`,
        netAmount: net,
        vatAmount: vat,
        totalAmount: Number((net + vat).toFixed(2)),
        status: ['To check', 'Matched', 'Query', 'Paid'][i % 4],
        queryNote: i % 4 === 2 ? 'Awaiting credit note for carriage' : null,
      });
    }
    await prisma.supplierInvoice.createMany({ data: sinvData });
  }

  console.log('7. Seeding 110 Quotes + 180 QuoteLines...');
  const QUOTE_STATUSES = ['DRAFT', 'SENT', 'APPROVED', 'DECLINED', 'CONVERTED'];
  const quotes: { id: number; total: number }[] = [];

  for (let i = 1; i <= 110; i++) {
    const quoteNumber = `QU-${2000 + i}`;
    const site = sites[(i - 1) % sites.length];
    const st = QUOTE_STATUSES[(i - 1) % QUOTE_STATUSES.length];
    const total = Number((350 + (i % 18) * 145).toFixed(2));

    const qt = await prisma.quote.upsert({
      where: { quoteNumber },
      update: {},
      create: {
        quoteNumber,
        title: `Remedial Works Proposal #${i}`,
        clientId: site.clientId,
        siteId: site.id,
        orderRef: `QREF-${300 + i}`,
        category: CATEGORIES[(i - 1) % CATEGORIES.length],
        status: st,
        total,
        validUntil: addDays(now, 30),
        convertedJobId: st === 'CONVERTED' ? jobs[(i - 1) % jobs.length].id : null,
        createdBy: 'Sajid',
        createdAt: addDays(now, -(i % 90)),
      },
    });
    quotes.push({ id: qt.id, total: qt.total });
  }

  const existingQLines = await prisma.quoteLine.count();
  if (existingQLines < 180) {
    const qLineData: any[] = [];
    for (let i = existingQLines; i < 180; i++) {
      const qt = quotes[i % quotes.length];
      qLineData.push({
        quoteId: qt.id,
        description: `Remedial item & commissioning #${i + 1}`,
        qty: 1,
        unitPrice: qt.total,
        total: qt.total,
      });
    }
    await prisma.quoteLine.createMany({ data: qLineData });
  }

  console.log('8. Seeding 115 Invoices + 180 InvoiceLines + 100 CreditNotes...');
  const INV_STATUSES = ['DRAFT', 'SENT', 'PARTIAL', 'PAID', 'OVERDUE'];
  const invoices: { id: number; subtotal: number; total: number }[] = [];

  for (let i = 1; i <= 115; i++) {
    const invoiceNumber = `ION-${3000 + i}`;
    const job = jobs[(i - 1) % jobs.length];
    const st = INV_STATUSES[(i - 1) % INV_STATUSES.length];
    const sub = job.value || 450;
    const vat = Number((sub * 0.2).toFixed(2));
    const tot = Number((sub + vat).toFixed(2));
    const createdAt = addDays(now, -((i * 2) % 165));

    const inv = await prisma.invoice.upsert({
      where: { invoiceNumber },
      update: {},
      create: {
        invoiceNumber,
        clientId: job.clientId,
        jobId: job.id,
        status: st,
        subtotal: sub,
        vatAmount: vat,
        total: tot,
        paidAmount: st === 'PAID' ? tot : st === 'PARTIAL' ? Number((tot * 0.5).toFixed(2)) : 0,
        dueDate: st === 'OVERDUE' ? addDays(now, -14) : addDays(createdAt, 30),
        sentAt: st !== 'DRAFT' ? createdAt : null,
        paidAt: st === 'PAID' ? addDays(createdAt, 10) : null,
        createdBy: 'Sajid',
        createdAt,
      },
    });
    invoices.push({ id: inv.id, subtotal: inv.subtotal, total: inv.total });
  }

  const existingILines = await prisma.invoiceLine.count();
  if (existingILines < 180) {
    const iLineData: any[] = [];
    for (let i = existingILines; i < 180; i++) {
      const inv = invoices[i % invoices.length];
      iLineData.push({
        invoiceId: inv.id,
        description: `Completed works & parts charge #${i + 1}`,
        qty: 1,
        unitPrice: inv.subtotal,
        total: inv.subtotal,
      });
    }
    await prisma.invoiceLine.createMany({ data: iLineData });
  }

  for (let i = 1; i <= 100; i++) {
    const creditNumber = `CN-${1000 + i}`;
    const inv = invoices[(i - 1) % invoices.length];
    await prisma.creditNote.upsert({
      where: { creditNumber },
      update: {},
      create: {
        creditNumber,
        invoiceId: inv.id,
        amount: Number((25 + (i % 5) * 15).toFixed(2)),
        reason: 'Goodwill / variation adjustment',
        createdBy: 'Sajid',
      },
    });
  }

  console.log('9. Seeding 150 RecordContacts + 120 RecordDocuments + 110 ComplianceForms...');
  const existingContacts = await prisma.recordContact.count();
  if (existingContacts < 150) {
    const cData: any[] = [];
    for (let i = existingContacts; i < 150; i++) {
      const entityTypes = ['client', 'site', 'supplier', 'subcontractor'];
      const et = entityTypes[i % entityTypes.length];
      const eid =
        et === 'client'
          ? clients[i % clients.length].id
          : et === 'site'
            ? sites[i % sites.length].id
            : et === 'supplier'
              ? suppliers[i % suppliers.length].id
              : engineers[75 + (i % 25)].id;
      cData.push({
        entityType: et,
        entityId: eid,
        name: `Contact Person ${i + 1}`,
        role: ['Facilities Manager', 'Accounts Payable', 'Site Supervisor', 'Trade Desk'][i % 4],
        email: `contact${i + 1}@demo-fm.co.uk`,
        phone: `07700 81${String(1000 + i).slice(-4)}`,
        functionsJson: et === 'client' ? ['Quotes', 'Job cards', 'Invoices'] : ['Orders'],
      });
    }
    await prisma.recordContact.createMany({ data: cData });
  }

  const existingDocs = await prisma.recordDocument.count();
  if (existingDocs < 120) {
    const dData: any[] = [];
    for (let i = existingDocs; i < 120; i++) {
      const entityTypes = ['client', 'site', 'engineer', 'supplier'];
      const et = entityTypes[i % entityTypes.length];
      const eid =
        et === 'client'
          ? clients[i % clients.length].id
          : et === 'site'
            ? sites[i % sites.length].id
            : et === 'engineer'
              ? engineers[i % 75].id
              : suppliers[i % suppliers.length].id;
      dData.push({
        entityType: et,
        entityId: eid,
        name: `${['RAMS Pack', 'Public Liability Insurance', 'Site Floor Plan', 'Training Certificate'][i % 4]} #${i + 1}.pdf`,
        category: i % 2 === 0 ? 'compliance' : 'doc',
        mimeType: 'application/pdf',
        expiresAt: addDays(now, 180),
        visibleToEngineers: i % 2 === 0,
        uploadedBy: 'Sajid',
      });
    }
    await prisma.recordDocument.createMany({ data: dData });
  }

  for (let i = 1; i <= 110; i++) {
    const certNumber = `CERT-${2000 + i}`;
    const job = jobs[(i - 1) % jobs.length];
    const eng = engineers[(i - 1) % 75];
    await prisma.complianceForm.upsert({
      where: { certNumber },
      update: {},
      create: {
        certNumber,
        formType: ['BS 5839-1 Fire Alarm', 'BS 5266 Emergency Lighting', 'BS 5306 Extinguishers', 'EN 16005 Doors'][i % 4],
        siteId: job.siteId,
        jobId: job.id,
        engineer: eng.name,
        status: i % 8 === 0 ? 'FAILED' : 'PASSED',
        notes: 'Routine compliance inspection completed.',
        issuedAt: addDays(now, -(i % 60)),
        expiresAt: addDays(now, 305),
      },
    });
  }

  // Print final counts
  const counts = {
    User: await prisma.user.count(),
    ClockEntry: await prisma.clockEntry.count(),
    Client: await prisma.client.count(),
    Site: await prisma.site.count(),
    Engineer: await prisma.engineer.count(),
    EngineerAbsence: await prisma.engineerAbsence.count(),
    SiteAsset: await prisma.siteAsset.count(),
    Job: await prisma.job.count(),
    JobAssignment: await prisma.jobAssignment.count(),
    JobVisit: await prisma.jobVisit.count(),
    JobAsset: await prisma.jobAsset.count(),
    JobCostLine: await prisma.jobCostLine.count(),
    JobMaterial: await prisma.jobMaterial.count(),
    JobActivity: await prisma.jobActivity.count(),
    JobAttachment: await prisma.jobAttachment.count(),
    Supplier: await prisma.supplier.count(),
    PurchaseOrder: await prisma.purchaseOrder.count(),
    PurchaseOrderLine: await prisma.purchaseOrderLine.count(),
    SupplierInvoice: await prisma.supplierInvoice.count(),
    Quote: await prisma.quote.count(),
    QuoteLine: await prisma.quoteLine.count(),
    Invoice: await prisma.invoice.count(),
    InvoiceLine: await prisma.invoiceLine.count(),
    CreditNote: await prisma.creditNote.count(),
    StockItem: await prisma.stockItem.count(),
    StockMovement: await prisma.stockMovement.count(),
    RecordContact: await prisma.recordContact.count(),
    RecordDocument: await prisma.recordDocument.count(),
    ComplianceForm: await prisma.complianceForm.count(),
    LocationPing: await prisma.locationPing.count(),
  };

  console.log('=== FINAL DATABASE COUNTS ===');
  console.table(counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
