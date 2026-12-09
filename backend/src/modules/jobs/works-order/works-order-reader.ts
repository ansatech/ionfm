/**
 * Reads a works order, purchase order or job request email and turns it into job fields: the
 * prototype's readWorksOrder. Rule based, no outside service. Formats ION already receives get their
 * own rules; anything else goes through the label rules ("Order no:", "Site address:", ...).
 */

export type WoInput = { from?: string; subject?: string; text?: string; pdfText?: string; date?: string | Date | null };

export type WoFields = {
  /** Client name as the document gives it; matched to a client on file afterwards. */
  clientName?: string;
  siteName?: string;
  address?: string;
  town?: string;
  postcode?: string;
  orderRef?: string;
  name?: string;
  description?: string;
  notes?: string;
  category?: string;
  type?: 'CALL' | 'SERVICE' | 'PROJECT' | 'INSTALL';
  /** ION priority, 1 (2 hour) to 7 (planned). */
  priority?: number;
  clientPriority?: string;
  responseBy?: string;
  arriveBy?: string;
  completeBy?: string;
  rams?: boolean;
  spendLimit?: number;
  contact?: { name: string; email: string };
  siteContact?: string;
  invoiceNote?: string;
  hours?: string;
};

export type WoFound = { key: keyof WoFields; label: string; value: unknown };

export type WoResult = { source: string; fields: WoFields; found: WoFound[] };

/** ION's own postcode, which is on every order sent to ION. */
const OWN_PC = ['L33 7UY'];
const PC_RE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/g;

export function postcodes(t: string): string[] {
  const out: string[] = [];
  PC_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PC_RE.exec(t))) {
    const p = `${m[1]} ${m[2]}`;
    // Postcodes on head office, invoice and registered office lines are not the site.
    const line = t.slice(t.lastIndexOf('\n', m.index) + 1, m.index);
    if (/head office|registered (office|in)|invoice to|invoices? (address|to)|vat reg/i.test(line)) continue;
    if (!OWN_PC.includes(p) && !out.includes(p)) out.push(p);
  }
  return out;
}

const money = (s?: string | null) => {
  if (s == null) return undefined;
  const n = parseFloat(String(s).replace(/[£,\s]/g, ''));
  return Number.isFinite(n) ? n : undefined;
};
const tidy = (s?: string | null) =>
  String(s ?? '')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/'$/, '');
const cap = (s?: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s ?? undefined);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The line after a label that sits on a line of its own. */
function firstAfter(text: string, label: string) {
  const m = new RegExp(esc(label) + '\\s*\\n+\\s*([^\\n]+)', 'i').exec(text);
  return m ? tidy(m[1]) : undefined;
}

/**
 * The value of the first label found: the rest of its line ("Order no: 1234"), or the next line when
 * the label stands alone. Labels must start a line or follow a gap of two spaces (PDF columns).
 */
function labelValue(text: string, labels: string[], maxLen = 160): string | undefined {
  for (const l of labels) {
    const re = new RegExp(`(?:^|\\n|\\s{2,}|\\|)\\s*${l}\\s*(?:[:#\\-–]\\s*|\\s{2,}|\\n)([^\\n]*)`, 'i');
    const m = re.exec(text);
    if (!m) continue;
    let v = m[1];
    // Two columns on one line ("Order no: 123    Date: 01/02/2026"): keep the first.
    v = v.split(/\s{3,}/)[0];
    if (!tidy(v)) {
      const after = text.slice(m.index + m[0].length).split('\n').map(tidy).find(Boolean);
      v = after ?? '';
      v = v.split(/\s{3,}/)[0];
    }
    v = tidy(v);
    if (v && v.length <= maxLen && !/^[:\-–]+$/.test(v)) return v;
  }
  return undefined;
}

/** Lines under a label until a blank line or the next "Label:" line. */
function blockAfter(text: string, labels: string[], maxLines = 6): string | undefined {
  for (const l of labels) {
    const re = new RegExp(`(?:^|\\n)[ \\t]*${l}[ \\t]*[:\\-–]?[ \\t]*([^\\n]*)\\n?`, 'i');
    const m = re.exec(text);
    if (!m) continue;
    const lines: string[] = [];
    if (tidy(m[1])) lines.push(tidy(m[1]));
    for (const raw of text.slice(m.index + m[0].length).split('\n')) {
      const t = tidy(raw);
      if (!t) {
        if (lines.length) break;
        continue;
      }
      if (/^[A-Z][A-Za-z /&()]{1,30}:/.test(t) || lines.length >= maxLines) break;
      lines.push(t);
    }
    const out = lines.join('\n').trim();
    if (out) return out;
  }
  return undefined;
}

function usDate(s?: string) {
  const m = s && /(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(s);
  if (!m) return undefined;
  let h = +m[4];
  if (m[6]) {
    if (/pm/i.test(m[6]) && h < 12) h += 12;
    if (/am/i.test(m[6]) && h === 12) h = 0;
  }
  return new Date(+m[3], +m[1] - 1, +m[2], h, +m[5]);
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** 07/12/2026, 07/12/2026 14:00, 7 Dec 2026, 07-12-26 (UK day first). */
export function ukDate(s?: string, defaultHour = 17) {
  if (!s) return undefined;
  let m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[ T,]+(\d{1,2})[:.](\d{2}))?/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    const d = new Date(y, +m[2] - 1, +m[1], m[4] ? +m[4] : defaultHour, m[5] ? +m[5] : 0);
    return Number.isNaN(d.getTime()) || +m[2] > 12 ? undefined : d;
  }
  m = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})(?:[ ,at]+(\d{1,2})[:.](\d{2}))?/.exec(s);
  if (m) {
    const mo = MONTHS.indexOf(m[2].toLowerCase());
    if (mo < 0) return undefined;
    return new Date(+m[3], mo, +m[1], m[4] ? +m[4] : defaultHour, m[5] ? +m[5] : 0);
  }
  return undefined;
}

function nextWorkingDay(d: Date, h = 17) {
  const x = new Date(d);
  do x.setDate(x.getDate() + 1);
  while (x.getDay() === 0 || x.getDay() === 6);
  x.setHours(h, 0, 0, 0);
  return x;
}

/** The prototype's category(): the first trade the text mentions. */
export function category(t: string): string {
  const k: [RegExp, string][] = [
    [/door sensor|automatic door|power.?operated|swing door|sliding door|en ?16005/i, 'Power-operated doors'],
    [/industrial door|sectional door|loading bay|dock leveller/i, 'Industrial doors'],
    [/roller ?shutter|roll ?up door|shutter/i, 'Roller shutters'],
    [/emergency light|emergency lighting|exit sign|bulkhead/i, 'Emergency lighting'],
    [/extinguisher/i, 'Fire extinguishers'],
    [/fire door|intumescent|door closer/i, 'Fire doors'],
    [/\bMCP\b|call point|fire alarm|detector|aico|smoke alarm|heat alarm|LD2|fire panel|sounder/i, 'Fire alarm'],
    [/barrier|bollard/i, 'Automatic barriers'],
    [/\bgates?\b/i, 'Automatic gates'],
    [/intruder|burglar|alarm panel|\bPIR\b/i, 'Intruder alarm'],
    [/cctv|camera|\bnvr\b|\bdvr\b/i, 'CCTV'],
    [/fob|access control|door entry|intercom|handset|maglock|card reader/i, 'Access control'],
    [/\bPAT\b|portable appliance/i, 'PAT testing'],
    [/\bAOV\b|smoke vent/i, 'AOVs'],
    [/\bEICR\b|fixed wire|electrical (test|inspection)/i, 'Electrical testing'],
  ];
  for (const [re, c] of k) if (re.test(t)) return c;
  return 'Electrical';
}

/** The prototype's jobType(). */
export function jobType(t: string): WoFields['type'] {
  if (/inspection|\bservice\b|servicing|\bPPM\b|\d+\s*(month|mth)|annual (test|check)/i.test(t)) return 'SERVICE';
  if (/supply and fit|supply & fit|install|installation|new system/i.test(t)) return 'INSTALL';
  if (/\bproject\b|refurb/i.test(t)) return 'PROJECT';
  return 'CALL';
}

/** The prototype's shortName(): a short job name from the description. */
export function shortName(desc?: string): string | undefined {
  if (!desc) return undefined;
  let d = desc
    .replace(/^(call out|callout)\s*-\s*ion\s*-\s*/i, '')
    .replace(/^ion\s*-\s*/i, '')
    .replace(/^((can|could) you (please )?|please )?(quote|price|provide a (quote|price)) (for|to)\s+/i, '')
    .replace(/^(please (can i|could you|can you|attend( site)?( to)?)\s*)/i, '');
  // The first sentence only.
  d = d.split(/(?<=[a-z0-9)])[.;]\s+/i)[0];
  d = d
    .replace(/^(carry out|order|please)\s+/i, '')
    .replace(/\b(reported as|to prevent|in order to|which|that is)\b.*$/i, '')
    .trim();
  let w = d
    .split(/\s+/)
    .slice(0, 6)
    .join(' ')
    .replace(/[,.;:]+$/, '');
  w = w.replace(/\s+(to|for|and|the|a|of|in|on|with|at)$/i, '').replace(/\s+(to|for|and|the|a|of|in|on|with|at)$/i, '');
  return cap(w);
}

/**
 * ION priority from the client's words or response time. ION: 1 = 2 hour, 2 = 4 hour, 3 = 24 hour,
 * 4 = 3 day, 5 = 10 day, 6 = 30 day, 7 = planned.
 */
export function ionPriority(t: string): number | undefined {
  if (/\b2\s*(hours?|hrs?|h)\b/i.test(t)) return 1;
  if (/\b4\s*(hours?|hrs?|h)\b/i.test(t)) return 2;
  if (/\b24\s*(hours?|hrs?|h)\b|next (working )?day/i.test(t)) return 3;
  if (/\b(3|three)\s*(working\s*)?days?\b|\b72\s*(hours?|hrs?|h)\b/i.test(t)) return 4;
  if (/\b(10|ten)\s*(working\s*)?days?\b|\b2\s*weeks?\b/i.test(t)) return 5;
  if (/\b(28|30)\s*days?\b|\b(1|one)\s*month\b/i.test(t)) return 6;
  if (/emergency|critical|immediate/i.test(t)) return 2;
  if (/urgent|high/i.test(t)) return 3;
  if (/medium|normal|standard/i.test(t)) return 4;
  if (/\blow\b|routine|planned|non.?urgent/i.test(t)) return 7;
  return undefined;
}

const iso = (d?: Date) => (d && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined);

export function readWorksOrder({ from = '', subject = '', text = '', pdfText = '', date = null }: WoInput): WoResult {
  const all = [subject, text, pdfText].join('\n');
  const F: WoFields = {};
  const found: WoFound[] = [];
  const hint: { cat?: string; trade?: string; type?: WoFields['type']; pri?: number } = {};
  const set = <K extends keyof WoFields>(k: K, v: WoFields[K] | null | undefined, label: string | null) => {
    if (v == null || v === '' || (typeof v === 'number' && (Number.isNaN(v) || (k === 'spendLimit' && v === 0)))) return;
    F[k] = v;
    if (label) found.push({ key: k, label, value: v });
  };
  const fromName = (/^"?([^"<]+?)"?\s*</.exec(from) || [])[1]?.trim();
  const fromEmail = ((/<([^>]+)>/.exec(from) || [])[1] || (/\S+@\S+/.test(from) ? from : '')).trim().toLowerCase();
  const sent = date ? new Date(date) : null;
  const sender = fromEmail ? { name: fromName || fromEmail, email: fromEmail } : undefined;

  let src = 'generic';
  if (/fexa|gopuff/i.test(all)) src = 'fexa';
  else if (/liverpool city council|concerto/i.test(all)) src = 'lcc';
  else if (/stevenson ?whyte|resident-software/i.test(all)) src = 'sw';
  else if (/vinci/i.test(all)) src = 'vinci';
  else if (/eft ?systems|eftsystems/i.test(all)) src = 'eft';
  else if (/hesis/i.test(all)) src = 'hesis';

  if (src === 'fexa') {
    set('clientName', /rothwell/i.test(all) ? 'Rothwell Interiors' : 'goPuff', 'Client');
    const wo = (/WO\s*#\s*(\d+)/i.exec(all) || /Work Order #\s*(\d+)/i.exec(all) || [])[1];
    set('orderRef', wo && 'WO ' + wo, 'Order no.');
    const loc = (/Location Name:\s*(\S+)/i.exec(all) || [])[1];
    const num = (/Location Number:\s*(\d+)/i.exec(all) || [])[1];
    const city = loc ? loc.split('_')[1] : null;
    set('siteName', city ? `goPuff ${city} ${num || ''}`.trim() : null, 'Site');
    const addr = /Location Address:\s*\n+\s*([^\n]+)\n+\s*([^\n]+)/i.exec(all);
    if (addr) {
      set('address', tidy(addr[1]).replace(/^(\d+)\./, '$1'), 'Address');
      set('town', tidy(addr[2]).replace(/,.*$/, ''), null);
    }
    const p = (/Priority:\s*\n*\s*(\w+)/i.exec(all) || [])[1];
    set('clientPriority', p, 'Client priority');
    if (p) hint.pri = /emergency|critical/i.test(p) ? 2 : /high|urgent/i.test(p) ? 3 : /low/i.test(p) ? 7 : 4;
    set('responseBy', iso(usDate((/Response Deadline:\s*([^\n]+)/i.exec(all) || [])[1])), 'Response deadline');
    set('arriveBy', iso(usDate((/Arrival Deadline:\s*([^\n]+)/i.exec(all) || [])[1])), 'Arrival deadline');
    set('completeBy', iso(usDate((/Completion Deadline:\s*([^\n]+)/i.exec(all) || [])[1])), 'Completion deadline');
    set('spendLimit', money((/NTE:\s*([\d,.]+)/i.exec(all) || [])[1]), 'Spend limit');
    set('description', firstAfter(all, 'Work Order Description:'), 'Description');
    hint.trade = firstAfter(all, 'Trade:');
    const rq = (/Requested By:\s*([^\n]+)/i.exec(all) || [])[1];
    const rp = (/Requestor Phone Number:\s*([\d ]+)/i.exec(all) || [])[1];
    if (rq) set('siteContact', tidy(rq) + (rp ? ', ' + rp.trim() : ''), 'Site contact');
    set('contact', sender, 'Client contact');
  }
  if (src === 'lcc') {
    set('clientName', 'Liverpool City Council', 'Client');
    const o = (/Order number\s*\n?\s*(\d{6,})/i.exec(all) || [])[1];
    const po = (/Purchase Order\s+(\d{8,})/i.exec(all) || [])[1];
    set('orderRef', po ? 'PO ' + po : o ? o : undefined, 'Order no.');
    const p = (/Priority of work:\s*Priority\s*(\d)/i.exec(all) || /Priority:\s*Priority\s*(\d)/i.exec(all) || [])[1];
    if (p) {
      set('clientPriority', 'Priority ' + p, 'Client priority');
      hint.pri = { 1: 2, 2: 3, 3: 4, 4: 7 }[Math.min(4, Math.max(1, +p))];
    }
    const at = /Work to be carried out at:[^\n]*\n([^\n]+?)(?:\s{2,}Originator[^\n]*)?\n([^\n]+)\n/i.exec(all);
    if (at) {
      set('siteName', tidy(at[1]), 'Site');
      set('address', tidy(at[2]), 'Address');
    }
    set('town', 'Liverpool', null);
    const c = /\n\s*(Electrical|Mechanical|Building|Fire)\s*:\s*([^\n]+)\n\s*([^\n]+)/i.exec(pdfText);
    if (c) {
      set('description', tidy(c[3]), 'Description');
      hint.cat = tidy(c[2]);
    } else {
      const one =
        /(?:Electrical|Mechanical|Building|Fire)\s*:\s*([A-Za-z ]+?)\s+((?:Supply|Replace|Repair|Install|Fit|Service|Inspect)[^\n]+)/i.exec(
          all,
        );
      if (one) {
        hint.cat = tidy(one[1]);
        set('description', cap(tidy(one[2])), 'Description');
      }
    }
    const loc = (/Specific Location\s+([^\n]+)/i.exec(all) || [])[1];
    if (loc) set('notes', 'Location: ' + tidy(loc), 'Location on site');
    set(
      'spendLimit',
      money(
        (/Total value of order\s*£\s*([\d,.]+)/i.exec(all) || /not to exceed the value of\s*£\s*([\d,.]+)/i.exec(all) || [])[1],
      ),
      'Spend limit',
    );
    const em = (all.match(/([A-Za-z.]+@liverpool\.gov\.uk)/g) || []).find((e) => !/^apinvoices/i.test(e));
    const nm = (/Originator\s+([A-Z][a-z]+ [A-Z][a-z]+)/.exec(all) || [])[1];
    if (nm || em) set('contact', { name: nm || 'LCC Premises', email: (em || '').toLowerCase() }, 'Client contact');
    if (o || po)
      set(
        'invoiceNote',
        `Invoice must quote ${[o && 'job order ' + o, po && 'PO ' + po].filter(Boolean).join(' and ')}, to APInvoices@liverpool.gov.uk`,
        'Invoice instructions',
      );
  }
  if (src === 'sw') {
    set('clientName', 'Stevenson Whyte', 'Client');
    const wo = (/Work Order (?:Number:|-)\s*(\d{6,})/i.exec(all) || [])[1];
    set('orderRef', wo && 'WO ' + wo, 'Order no.');
    const rel = /relates to ([^,]+),\s*([^,]+),\s*([^,]+),\s*([A-Z0-9 ]+?),\s*with (\d+) units/i.exec(all);
    if (rel) {
      set('siteName', tidy(rel[1]), 'Site');
      set('address', tidy(rel[2]), 'Address');
      set('town', tidy(rel[3]), null);
      set('notes', `${rel[5]} units in the block. Contact the office for access codes or keys.`, 'Access notes');
      set('postcode', postcodes(rel[4])[0], 'Postcode');
    } else {
      const sa = firstAfter(all, 'Site Address:');
      if (sa) {
        const parts = sa.split(',').map(tidy);
        set('siteName', parts[0], 'Site');
        set('address', parts.slice(0, -1).join(', ') || parts[0], 'Address');
        set('town', parts.length > 2 ? parts[parts.length - 2] : parts[1], null);
        set('postcode', postcodes(sa)[0], 'Postcode');
      }
    }
    const d = (/Description\s*\n+\s*([^\n]+)/i.exec(all) || [])[1] || firstAfter(all, 'Works to be undertaken:');
    set('description', d && cap(tidy(d)), 'Description');
    set('spendLimit', money((/must not exceed the sum of\s*£\s*([\d,.]+)/i.exec(all) || [])[1]), 'Spend limit');
    if (/next working day/i.test(all)) {
      set('clientPriority', 'Respond next working day', 'Client priority');
      hint.pri = 3;
      set('responseBy', iso(nextWorkingDay(sent && !Number.isNaN(sent.getTime()) ? sent : new Date())), 'Response deadline');
    }
    const nm = (/Instructed\s+([A-Z][a-z]+ [A-Z][A-Za-z]+)/.exec(all) || [])[1];
    const em = (/Contact\s+([\w.]+@stevensonwhyte\.co\.uk)/i.exec(all) || [])[1];
    if (nm || em) set('contact', { name: nm || em!, email: em || '' }, 'Client contact');
    else set('contact', sender, 'Client contact');
    const endc = (/From:\s*([^\n]+?(?:LIMITED|LTD))/.exec(all) || [])[1];
    if (endc) set('invoiceNote', 'Invoice in the name of ' + tidy(endc), 'Invoice instructions');
  }
  if (src === 'vinci') {
    set('clientName', 'VINCI', 'Client');
    const wo = (/Work Order Number:\s*(\S+)/i.exec(all) || /Workorder\s+(W\d+)/i.exec(all) || [])[1];
    set('orderRef', wo && 'WO ' + wo, 'Order no.');
    const proj = (/Project:\s*[A-Z0-9]+\s*-\s*([^\n]+)/i.exec(all) || [])[1];
    set('siteName', proj && tidy(proj), 'Site');
    const sd = /Site Details:\s*([A-Z0-9]+)\s*\n([^\n]+)\n([^\n]+)\n([^\n]+)\n/i.exec(all);
    if (sd) {
      set('address', tidy(sd[3]), 'Address');
      set('town', tidy(sd[4]), null);
      set('notes', `Location: ${tidy(sd[2])}. Site code ${sd[1]}.`, 'Location on site');
    }
    const hrs = (/Site Opening Hrs:\s*([^\n]+)/i.exec(all) || [])[1];
    if (hrs) set('hours', tidy(hrs), 'Site hours');
    let d = firstAfter(all, 'Job Details:');
    if (d) d = d.replace(/^CALL OUT\s*-\s*ION\s*-\s*/i, '');
    set('description', d && cap(d), 'Description');
    const p = (/Priority:\s*([^\n]+)/i.exec(all) || [])[1];
    if (p) {
      set('clientPriority', tidy(p), 'Client priority');
      hint.pri = /A-|EMERG/i.test(p) ? 2 : /B-/i.test(p) ? 3 : 4;
    }
    set('responseBy', iso(ukDate((/Target Response:\s*([^\n]+)/i.exec(all) || [])[1])), 'Response deadline');
    set('spendLimit', money((/Financial Limit for this work is \(£\):\s*([\d,.]+)/i.exec(all) || [])[1]), 'Spend limit');
    if (/\bRAMS\b/i.test(all)) set('rams', true, 'RAMS required');
    set('contact', sender, 'Client contact');
    const rb = (/Reported by:\s*([^\n]+)/i.exec(all) || [])[1];
    if (rb) set('siteContact', tidy(rb), 'Site contact');
    if (/CALL OUT/i.test(all)) hint.type = 'CALL';
  }
  if (src === 'eft') {
    set('clientName', 'EFT Systems', 'Client');
    const po = (/PO Ref\s*(\d+)/i.exec(all) || /Purchase Order\s+(\d{4,})/i.exec(all) || [])[1];
    set('orderRef', po && 'PO ' + po, 'Order no.');
    const line = (/\n\s*1\s+(.+?)\s+£[\d,]+\.\d\d/.exec(all) || [])[1];
    set('description', line && tidy(line).replace(/^ION\s*-\s*/i, ''), 'Description');
    set('spendLimit', money((/Total ex VAT\s*£([\d,.]+)/i.exec(all) || [])[1]), 'Order value');
    set('contact', sender, 'Client contact');
  }
  if (src === 'hesis') {
    set('clientName', 'HESIS', 'Client');
    const o = (/Order No\.\s*(\d+)/i.exec(all) || [])[1];
    set('orderRef', o && 'PO ' + o, 'Order no.');
    const m = /Item Description:\s*([^£\n]+?)\s+\d+\s+£[\d.]+\s+\d+\s+£[\d,.]+\s*\n\s*([A-Za-z]+)\s*\n/i.exec(all);
    const d = m ? tidy(m[1] + ' ' + m[2]) : null;
    set('description', d && cap(d.toLowerCase())?.replace(/\b(\d+) month\b/i, '$1-month'), 'Description');
    set('spendLimit', money((/Goods\s*£([\d,.]+)/i.exec(all) || [])[1]), 'Order value');
    const pb = (/Placed By\s+([A-Z][a-z]+ [A-Z][a-z]+)/.exec(all) || [])[1];
    set('contact', sender, 'Client contact');
    if (pb) set('notes', 'PO placed by ' + pb + '.', 'Notes');
  }

  // Label rules: fill whatever the format rules left empty.
  if (!F.orderRef) {
    const r =
      labelValue(all, [
        'works? order (?:no\\.?|number|ref(?:erence)?|#)',
        'purchase order (?:no\\.?|number|ref(?:erence)?|#)',
        'p\\.?o\\.? (?:no\\.?|number|ref(?:erence)?|#)',
        'order (?:no\\.?|number|ref(?:erence)?|#)',
        'job (?:no\\.?|number|ref(?:erence)?|#)',
        'your ref(?:erence)?',
        'our ref(?:erence)?',
      ], 40) ??
      (/\b(?:PO|P\.O\.|Purchase Order|Works? Order|WO|Order)\s*(?:No\.?|Number|#|Ref)?[:\s#]*([A-Z]{0,3}[-/]?\d{4,}[A-Z0-9/-]*)/i.exec(all) || [])[1];
    const ref = r && /\d/.test(r) ? (/^[A-Z0-9][A-Z0-9 /#.-]{1,30}$/i.exec(r.replace(/^#\s*/, '')) || [])[0] : undefined;
    set('orderRef', ref, 'Order no.');
  }
  if (!F.clientName) {
    set('clientName', labelValue(all, ['client(?: name)?', 'customer(?: name)?', 'company'], 60), 'Client');
  }
  if (!F.siteName) {
    set('siteName', labelValue(all, ['site(?: name)?', 'property(?: name)?', 'location(?: name)?', 'store(?: name)?', 'building'], 80), 'Site');
  }
  if (!F.address) {
    const a = blockAfter(all, ['site address', 'property address', 'location address', 'address of works', 'work address', 'address']);
    if (a) {
      // Postcodes come out of the address lines; the postcode is read on its own below.
      const clean = a
        .split(/\n|,\s*/)
        .map((p) => tidy(p.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i, '')))
        .filter(Boolean);
      if (clean.length) {
        set('address', clean.slice(0, Math.max(1, clean.length - 1)).join(', '), 'Address');
        if (clean.length > 1) set('town', clean[clean.length - 1], null);
      }
    }
  }
  if (!F.description) {
    const d = blockAfter(all, [
      'work(?:s)? order description',
      'description of works?',
      'works? description',
      'works? required',
      'work to be (?:carried out|done|undertaken)',
      'job description',
      'job details',
      'fault(?: description| details| reported)?',
      'problem',
      'details',
      'description',
      'instructions?',
      'scope of works?',
    ]);
    if (d) set('description', cap(d.replace(/\n/g, ' ')), 'Description');
    else {
      // A line of the email (or PDF) that describes the work, else the first that isn't a greeting,
      // a disclaimer or an address.
      const cands = (text || pdfText)
        .split('\n')
        .map(tidy)
        .filter(
          (l) =>
            l.length > 20 &&
            !/warning|originated|click links|confidential|intended recipient|^(hi|hello|dear|good (morning|afternoon))\b|^(from|sent|to|subject|date|cc):|kind regards|many thanks/i.test(
              l,
            ),
        );
      const hasPc = (l: string) => /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/.test(l);
      const body =
        cands.find(
          (l) =>
            !hasPc(l) &&
            /fault|not working|broken|repair|replace|install|service|inspect|check|leak|fail|faulty|supply|\bfit\b|damaged|stuck|alarm|door|light|shutter|gate/i.test(l),
        ) ??
        cands.find((l) => !hasPc(l)) ??
        cands[0];
      set('description', body, 'Description');
    }
  }
  if (!F.clientPriority) {
    const p =
      labelValue(all, ['priority(?: of work)?', 'urgency', 'response(?: time)?', 'sla'], 40) ??
      (/\bpriority\s*[:\-–]\s*([^\n.;,]{1,30})/i.exec(all) || [])[1]?.trim();
    if (p) {
      set('clientPriority', p, 'Client priority');
      hint.pri = ionPriority(p);
    }
  }
  if (!F.responseBy && !F.arriveBy && !F.completeBy) {
    const att = labelValue(all, ['attend(?:ance)? by', 'attend before', 'target (?:attendance|response)(?: date)?', 'respond by', 'response by'], 60);
    set('arriveBy', iso(ukDate(att)), 'Attend by');
    const comp = labelValue(
      all,
      ['complete(?:d)? by', 'completion(?: date| deadline)?', 'target (?:completion|date)', 'due(?: date| by)?', 'required by', 'deadline'],
      60,
    );
    set('completeBy', iso(ukDate(comp)), 'Complete by');
  }
  if (F.spendLimit == null) {
    const lim = (/(?:not to exceed|\bNTE\b|spend limit|financial limit|cost limit|order value|order total|total (?:ex(?:cl(?:uding)?)?\.? vat|net))[^£\d\n]{0,30}£?\s*([\d,]+\.?\d*)/i.exec(all) || [])[1];
    set('spendLimit', money(lim), 'Spend limit');
  }
  if (!F.siteContact) {
    const sc = labelValue(all, ['site contact(?: name)?', 'contact on site', 'on.?site contact', 'tenant(?: name)?', 'reported by', 'requested by'], 80);
    const ph = labelValue(all, ['site contact (?:tel|phone|number)', 'contact (?:tel|phone|number)', 'tel(?:ephone)?', 'phone', 'mobile'], 30);
    if (sc) set('siteContact', ph && /\d{5,}/.test(ph.replace(/\s/g, '')) && !sc.includes(ph) ? `${sc}, ${ph}` : sc, 'Site contact');
  }
  if (!F.hours) set('hours', labelValue(all, ['(?:site )?opening (?:hours|hrs|times)', 'access (?:hours|times)', 'site hours'], 60), 'Site hours');
  if (!F.rams && /\bRAMS\b|risk assessment (?:and|&) method statement/i.test(all) && /requir|must|provide|before/i.test(all)) {
    set('rams', true, 'RAMS required');
  }
  if (!F.contact) set('contact', sender, 'Client contact');

  // Postcode of the site: the address first, then anywhere in the PDF and email.
  if (!F.postcode) {
    // Look on the address line and the few lines after it first.
    const lines = all.split('\n');
    const key = (F.address || F.siteName || '').slice(0, 12).toLowerCase();
    const at = key ? lines.findIndex((l) => l.toLowerCase().includes(key)) : -1;
    const near = at >= 0 ? postcodes(lines.slice(at, at + 5).join('\n')) : [];
    const pcs = near.length ? near : postcodes(pdfText + '\n' + text + '\n' + subject);
    set('postcode', pcs[0], 'Postcode');
  }

  const catSrc = [hint.cat, hint.trade, F.description, subject].filter(Boolean).join(' ');
  // The trade from the work itself, else from anything in the document.
  const cat = category(catSrc);
  set('category', cat === 'Electrical' ? category(all) : cat, 'Category');
  const type = hint.type ?? jobType(catSrc + ' ' + (F.description || ''));
  set('type', type, 'Job type');
  const pri = hint.pri ?? ionPriority([F.clientPriority, subject].filter(Boolean).join(' '));
  set('priority', pri ?? (type === 'SERVICE' ? 4 : 3), pri ? 'Priority' : null);
  set('name', shortName(F.description) ?? (subject ? tidy(subject.replace(/^((re|fw|fwd):\s*)+/i, '')).slice(0, 60) : undefined), 'Job name');

  // One entry per field, in the order found.
  const seen = new Set<string>();
  const list = found.filter((f) => !seen.has(f.key) && seen.add(f.key) && F[f.key] !== undefined).map((f) => ({ ...f, value: F[f.key] }));
  return { source: src, fields: F, found: list };
}

/** Sorts an email into the kinds the Inbox shows. */
export function emailKind(subject: string, body: string, attachmentNames: string[], supplierEmails: string[] = [], fromEmail = '') {
  const s = `${subject}\n${attachmentNames.join(' ')}`;
  const all = `${s}\n${body}`;
  const from = fromEmail.toLowerCase();
  if (from && supplierEmails.some((e) => e && (e.toLowerCase() === from || (e.includes('@') && from.endsWith('@' + e.split('@')[1].toLowerCase()))))) return 'sup';
  if (/\bQU-?\d{3,}\b/i.test(s) && /^\s*(re|fw|fwd):/i.test(subject)) return 'qreply';
  const WO = /\b(works? orders?|work orders?|job orders?|works? instructions?|WO\s*#?\s*\d|job request|call[- ]?out|new job|please attend|attendance required)\b/i;
  if (WO.test(s)) return 'wo';
  if (/\b(quote|quotation|estimate|price for|pricing)\b/i.test(s)) return /^\s*(re|fw|fwd):/i.test(subject) && /\bQU-?\d+/i.test(all) ? 'qreply' : 'qreq';
  if (/\b(purchase order|P\.?O\.?\s*(no|number|#|\d))/i.test(s)) return 'po';
  if (WO.test(all) || /\b(fault|not working|broken|repair|leaking|stuck)\b/i.test(all)) return 'wo';
  if (/\b(quotation|(can|could) you (please )?quote|please quote|quote (for|to)|a price for)\b/i.test(all)) return 'qreq';
  if (attachmentNames.some((n) => /order/i.test(n))) return 'wo';
  return 'query';
}

/** Job and quote numbers an email mentions: "job 1234", "QU-1234". */
export function mentionedNumbers(text: string): { jobs: number[]; quotes: number[] } {
  const quotes = [...text.matchAll(/\bQU-?(\d{3,6})\b/gi)].map((m) => +m[1]);
  const jobs = [...text.matchAll(/\b(?:job|ion job|our job)\s*(?:no\.?|number|ref|#)?\s*[:#]?\s*(\d{3,6})\b/gi)].map((m) => +m[1]);
  return { jobs: [...new Set(jobs)], quotes: [...new Set(quotes)] };
}
