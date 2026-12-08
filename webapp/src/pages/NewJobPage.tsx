import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  FileText,
  List,
  ListOrdered,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { type PendingBooking, ScheduleJobModal } from '../components/jobs/ScheduleJobModal';
import { AlertBanner, Avatar, Button } from '../components/ui';
import { api, type Client, type Engineer, type Job, type Site } from '../lib/api';
import { CATEGORIES, type JobType } from '../lib/constants';

interface SiteAssetOpt {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  status: string;
  nextServiceDue?: string | null;
}

interface ContactOpt {
  id: number;
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
}

const JOB_TYPES: [JobType, string][] = [
  ['CALL', 'Call-out'],
  ['SERVICE', 'PPM'],
  ['PROJECT', 'Project'],
  ['INSTALL', 'Installation'],
];

const PRI_CARDS: Array<{ p: number; label: string; sla: string; hours: number }> = [
  { p: 1, label: '2 Hour', sla: 'Due in 2 hours', hours: 2 },
  { p: 2, label: '4 Hour', sla: 'Due in 4 hours', hours: 4 },
  { p: 3, label: '24 Hour', sla: 'Due in 24 hours', hours: 24 },
  { p: 4, label: '3 Day', sla: 'Due in 3 days', hours: 72 },
  { p: 5, label: '10 Day', sla: 'Due in 10 days', hours: 240 },
  { p: 6, label: '30 Day', sla: 'Due in 30 days', hours: 720 },
  { p: 7, label: 'Planned', sla: 'By target date', hours: 720 },
];

const TIME_OPTS: string[] = Array.from({ length: 96 }, (_, i) => {
  const hh = String(Math.floor(i / 4)).padStart(2, '0');
  const mm = String((i % 4) * 15).padStart(2, '0');
  return `${hh}:${mm}`;
});

interface PendingDoc {
  id: string;
  filename: string;
  mimeType: string;
  dataUrl: string;
  kind: string;
  sap?: boolean;
}

const REAL_SAMPLES: Array<{ key: string; label: string; subject: string; from: string; text: string }> = [
  {
    key: 'gopuff',
    label: 'goPuff via Rothwell',
    subject: 'Fwd: goPuff | WO # 435204 | Location: 1186 | Priority: Medium | New Work Order Assigned',
    from: 'Geordie Rothwell <geordie@rothwellinteriorsltd.com>',
    text: `Subject: Fwd: goPuff | WO # 435204 | Location: 1186 | Priority: Medium | New Work Order Assigned\nClient: Rothwell Interiors\nSite: goPuff Cardiff 1186, CF5 1BH\nWork Order: 435204\nPriority: Medium (3 days)\nCategory: Roller shutters / Electrical\n\nPlease attend goPuff Cardiff 1186 (CF5 1BH) to inspect and repair rear roller shutter motor fault and emergency release override.`,
  },
  {
    key: 'vinci',
    label: 'VINCI',
    subject: 'VINCI Workorder W200750193 (CAPEX) - Please advise when you are available to attend',
    from: 'Forde Helen <Helen.Forde@vincifacilities.com>',
    text: `Subject: VINCI Workorder W200750193 - Clatterbridge Cancer Centre\nProject: FA0042 - Clatterbridge Cancer Centre, CH63 4JY\nWork Order: W200750193\nPriority: 24 hours\nCategory: Fire alarm\n\nPlease attend Clatterbridge Cancer Centre (CH63 4JY) to investigate fire alarm zone fault on Level 2 plant corridor. Quote W200750193 on all correspondence.`,
  },
  {
    key: 'lcc',
    label: 'Liverpool City Council',
    subject: 'LCC Premises Management Job Order No.: 00050599/1',
    from: 'noreply@concerto.co.uk',
    text: `Subject: LCC Job Order 00050599/1 - Lifestyles Everton Park\nFor: Lifestyles Everton Park, L5 5PH\nOrder No: 00050599/1\nPriority: Priority 3 (24 hours)\nCategory: Roller shutters\n\nElectrical / Roller Shutter repair required to main delivery bay shutter not closing fully.`,
  },
  {
    key: 'sw',
    label: 'Stevenson Whyte',
    subject: 'Work Instruction for The Royal - replacement MCP for Chapel 361078170',
    from: 'Stevenson Whyte <noreply@resident-software.co.uk>',
    text: `Subject: Work Instruction for The Royal - replacement MCP for Chapel\nWork Order Number: 361078170\nSite: The Royal, Wilton Place, Salford, M3 6FT\nCategory: Fire alarm\nPriority: Urgent 4 hours\n\nReplace damaged manual call point (MCP) in Chapel entrance and test fire alarm loop.`,
  },
  {
    key: 'eft',
    label: 'EFT Systems',
    subject: 'Purchase Order 30868 from EFT Systems Ltd',
    from: 'Rob Robinson <rob.robinson@eftsystems.co.uk>',
    text: `Subject: Purchase Order Pro/430393 from EFT Systems Ltd\nOrder Ref: Pro/430393\nSite: New Devonshire Square, M7 4AD\nCategory: Access control\nPriority: 3 days\n\nSupply and fit replacement maglock and exit button to main courtyard pedestrian gate.`,
  },
  {
    key: 'hesis',
    label: 'HESIS',
    subject: 'RE: Dale Roller Shutter Repairs',
    from: 'Jim Gallagher <jim.gallagher@hesis.co.uk>',
    text: `Subject: Dale Barracks Roller Shutter Repairs\nSite: Dale Barracks, CH2 4BD\nOrder Ref: HESIS-4418\nCategory: Roller shutters\nPriority: 24 hours\n\nCarry out roller shutter curtain slat replacement and bottom rail service at Dale Barracks.`,
  },
  {
    key: 'x1',
    label: 'X1',
    subject: 'Eastbank Tower Parking fobs',
    from: 'Tenancy Care <tenancycare@x1salesandlettings.com>',
    text: `Subject: Eastbank Tower Parking fobs\nSite: Eastbank Tower, M3 7HG\nCategory: Access control\nPriority: Planned\n\nSupply and programme 15x Eastbank Tower parking fobs and check gate reader operation.`,
  },
];

interface ComboOption {
  value: string;
  label: string;
  sub?: string;
}

function SearchableSelect({
  value,
  options,
  placeholder,
  disabled = false,
  highlight = false,
  onChange,
}: {
  value: string;
  options: ComboOption[];
  placeholder: string;
  disabled?: boolean;
  highlight?: boolean;
  onChange: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sub && o.sub.toLowerCase().includes(q)),
    );
  }, [options, query]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setOpen((v) => !v);
            setQuery('');
          }
        }}
        className={`w-full h-11 px-3.5 rounded-[12px] border text-[13.5px] flex items-center justify-between gap-2 text-left transition-colors ${
          disabled
            ? 'bg-[var(--soft)] border-[var(--line)] text-[var(--faint)] cursor-not-allowed'
            : highlight
              ? 'bg-[#FBFDF7] border-[var(--limeLine)] text-[var(--head)] cursor-pointer'
              : 'bg-white border-[var(--line)] text-[var(--head)] hover:border-[#C9CDC4] cursor-pointer'
        }`}
      >
        <span className={`truncate ${selected ? 'font-semibold text-[var(--head)]' : 'text-[var(--muted)] font-medium'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-[var(--muted)] shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 bg-white border border-[var(--line)] rounded-[14px] shadow-[0_14px_34px_rgba(40,50,30,0.14)] p-1.5">
          <div className="flex items-center gap-2 px-2.5 h-9 rounded-[10px] bg-[var(--soft)] mb-1">
            <Search className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type to filter…"
              className="w-full bg-transparent text-[13px] text-[var(--head)] focus:outline-none"
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[var(--muted)]">No matches found</div>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-[10px] text-[13px] flex items-center justify-between gap-2 cursor-pointer ${
                    o.value === value
                      ? 'bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold'
                      : 'text-[var(--head)] hover:bg-[var(--soft)] font-medium'
                  }`}
                >
                  <span className="truncate">{o.label}</span>
                  {o.sub && <span className="text-[11.5px] text-[var(--muted)] shrink-0">{o.sub}</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function addHoursLocal(hours: number): string {
  const dt = new Date(Date.now() + hours * 3600000);
  const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function NewJobPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);

  const [nextJobNo, setNextJobNo] = useState<number | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [clientContacts, setClientContacts] = useState<ContactOpt[]>([]);
  const [siteContacts, setSiteContacts] = useState<ContactOpt[]>([]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [siteAssets, setSiteAssets] = useState<SiteAssetOpt[]>([]);

  // Right document reader state
  const [dragOver, setDragOver] = useState(false);
  const [docName, setDocName] = useState('');
  const [docMeta, setDocMeta] = useState<{ subject?: string; from?: string }>({});
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [woText, setWoText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [filledFields, setFilledFields] = useState<{ label: string; value: string }[]>([]);
  const [filledKeys, setFilledKeys] = useState<Set<string>>(new Set());

  // Inline create states
  const [addingClient, setAddingClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [addingSite, setAddingSite] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteAddress, setNewSiteAddress] = useState('');
  const [newSitePostcode, setNewSitePostcode] = useState('');
  const [addingClientCon, setAddingClientCon] = useState(false);
  const [newCcName, setNewCcName] = useState('');
  const [newCcEmail, setNewCcEmail] = useState('');
  const [newCcPhone, setNewCcPhone] = useState('');
  const [addingSiteCon, setAddingSiteCon] = useState(false);
  const [newScName, setNewScName] = useState('');
  const [newScEmail, setNewScEmail] = useState('');
  const [newScPhone, setNewScPhone] = useState('');

  // Core job fields
  const [type, setType] = useState<JobType>('CALL');
  const [name, setName] = useState('');
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [catOpen, setCatOpen] = useState(false);
  const [catQuery, setCatQuery] = useState('');
  const catRef = useRef<HTMLDivElement>(null);

  const [clientId, setClientId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [clientContactId, setClientContactId] = useState('');
  const [siteContactId, setSiteContactId] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [priority, setPriority] = useState(3);
  const [noTarget, setNoTarget] = useState(false);
  const [value, setValue] = useState('');
  const [targetAt, setTargetAt] = useState(() => addHoursLocal(24));
  const [description, setDescription] = useState('');
  const [officeNotesForEngineer, setOfficeNotesForEngineer] = useState('');
  const [engineerNoteImportant, setEngineerNoteImportant] = useState(false);
  const [internalNotes, setInternalNotes] = useState('');
  const [awaitingPo, setAwaitingPo] = useState(false);
  const [ramsRequired, setRamsRequired] = useState(false);

  // Assets card (collapsed unless SERVICE or toggled open)
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [assetQuery, setAssetQuery] = useState('');
  const [selectedAssetIds, setSelectedAssetIds] = useState<number[]>([]);

  // Schedule first visit
  const [schedModalOpen, setSchedModalOpen] = useState(false);
  const [pendingBookings, setPendingBookings] = useState<PendingBooking[]>([]);
  const [visitEngIds, setVisitEngIds] = useState<number[]>([]);
  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [visitStart, setVisitStart] = useState('09:00');
  const [visitEnd, setVisitEnd] = useState('11:00');

  // Documents card
  const [pendingDocs, setPendingDocs] = useState<PendingDoc[]>([]);
  const docUploadRef = useRef<HTMLInputElement>(null);
  const sapUploadRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Client[]>('/clients').then(setClients).catch(() => {});
    api<Engineer[]>('/engineers').then(setEngineers).catch(() => {});
    api<{ items?: Job[] } | Job[]>('/jobs')
      .then((res) => {
        const list = Array.isArray(res) ? res : res.items || [];
        const maxNo = list.reduce((m, j) => Math.max(m, j.jobNumber || 0), 1200);
        setNextJobNo(maxNo + 1);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (catRef.current && !catRef.current.contains(e.target as Node)) {
        setCatOpen(false);
      }
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!clientId) {
      setSites([]);
      setSiteId('');
      setClientContacts([]);
      setClientContactId('');
      return;
    }
    api<Site[]>(`/sites?clientId=${clientId}`)
      .then((s) => {
        setSites(s);
        setSiteId((prev) =>
          prev && s.some((x) => String(x.id) === prev) ? prev : s.length === 1 ? String(s[0].id) : '',
        );
      })
      .catch(() => setSites([]));

    api<ContactOpt[]>(`/records/client/${clientId}/contacts`)
      .then((c) => {
        setClientContacts(c || []);
        setClientContactId('');
      })
      .catch(() => setClientContacts([]));
  }, [clientId]);

  useEffect(() => {
    if (!siteId) {
      setSiteAssets([]);
      setSelectedAssetIds([]);
      setSiteContacts([]);
      setSiteContactId('');
      return;
    }
    api<SiteAssetOpt[]>(`/assets?siteId=${siteId}`)
      .then((a) => {
        setSiteAssets(a || []);
        setSelectedAssetIds([]);
      })
      .catch(() => setSiteAssets([]));

    api<ContactOpt[]>(`/records/site/${siteId}/contacts`)
      .then((c) => {
        setSiteContacts(c || []);
        setSiteContactId('');
      })
      .catch(() => setSiteContacts([]));
  }, [siteId]);

  useEffect(() => {
    if (type === 'SERVICE') setAssetsOpen(true);
  }, [type]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  async function parseWorksOrder(raw: string) {
    if (!raw.trim()) return;
    setParsing(true);
    try {
      const res = await api<{
        matchedClientId: number | null;
        matchedSiteId: number | null;
        extractedPostcode: string | null;
        orderRef: string | null;
        category: string;
        type: JobType;
        priority: number;
        targetAt: string;
        suggestedTitle: string;
        cleanDescription: string;
      }>('/jobs/parse-wo', {
        method: 'POST',
        body: JSON.stringify({ rawText: raw }),
      });

      const found: { label: string; value: string }[] = [];
      const keys = new Set<string>();

      if (res.matchedClientId) {
        setClientId(String(res.matchedClientId));
        keys.add('client');
        const c = clients.find((x) => x.id === res.matchedClientId);
        if (c) found.push({ label: 'Client', value: c.name });
      }
      if (res.matchedSiteId) {
        setTimeout(() => setSiteId(String(res.matchedSiteId)), 160);
        keys.add('site');
        found.push({ label: 'Site', value: res.extractedPostcode || `Site #${res.matchedSiteId}` });
      } else if (res.extractedPostcode) {
        found.push({ label: 'Postcode', value: res.extractedPostcode });
      }
      if (res.orderRef) {
        setOrderRef(res.orderRef);
        keys.add('orderRef');
        found.push({ label: 'Order ref', value: res.orderRef });
      }
      if (res.category) {
        setSelectedCats([res.category]);
        keys.add('category');
        found.push({ label: 'Category', value: res.category });
      }
      if (res.type) {
        setType(res.type);
        keys.add('type');
        const typeLabel = JOB_TYPES.find((t) => t[0] === res.type)?.[1] || res.type;
        found.push({ label: 'Job type', value: typeLabel });
      }
      if (res.priority) {
        setPriority(res.priority);
        setNoTarget(res.priority === 7);
        keys.add('priority');
        const pMeta = PRI_CARDS.find((x) => x.p === res.priority);
        found.push({
          label: 'Priority',
          value: `P${res.priority} · ${pMeta?.label || ''}`,
        });
      }
      if (res.targetAt) {
        const dt = new Date(res.targetAt);
        const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        setTargetAt(local);
        keys.add('targetAt');
      }
      if (res.suggestedTitle) {
        setName(res.suggestedTitle);
        keys.add('name');
        found.push({ label: 'Job name', value: res.suggestedTitle });
      }
      if (res.cleanDescription) {
        setDescription(res.cleanDescription);
        keys.add('description');
      }

      setFilledFields(found);
      setFilledKeys(keys);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Parser error');
    } finally {
      setParsing(false);
    }
  }

  async function handleFile(file: File) {
    setDocName(file.name);
    setDocMeta({});
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setPdfUrl(URL.createObjectURL(file));
      await parseWorksOrder(`Works Order PDF attached: ${file.name}\n${woText}`);
    } else {
      setPdfUrl(null);
      const txt = await file.text();
      setWoText(txt);
      await parseWorksOrder(txt);
    }
  }

  async function handleSampleClick(sample: (typeof REAL_SAMPLES)[number]) {
    setDocName(sample.subject);
    setDocMeta({ subject: sample.subject, from: sample.from });
    setPdfUrl(null);
    setWoText(sample.text);
    setShowPasteBox(false);
    await parseWorksOrder(sample.text);
  }

  function clearDoc() {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setDocName('');
    setDocMeta({});
    setPdfUrl(null);
    setWoText('');
    setFilledFields([]);
    setFilledKeys(new Set());
  }

  function insertLinePrefix(prefix: string) {
    const el = descRef.current;
    if (!el) {
      setDescription((d) => (d ? `${d}\n${prefix}` : prefix));
      return;
    }
    const start = el.selectionStart ?? description.length;
    const end = el.selectionEnd ?? description.length;
    const selected = description.slice(start, end);
    const lines = (selected || '').split('\n');
    const formatted = lines
      .map((l, idx) => (prefix === '1. ' ? `${idx + 1}. ${l}` : `${prefix}${l}`))
      .join('\n');
    const next = description.slice(0, start) + formatted + description.slice(end);
    setDescription(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + formatted.length, start + formatted.length);
    });
  }

  async function quickCreateClient() {
    if (!newClientName.trim()) return;
    const c = await api<Client>('/clients', {
      method: 'POST',
      body: JSON.stringify({
        name: newClientName.trim(),
        invoiceEmail: newClientEmail.trim() || undefined,
      }),
    });
    setClients((prev) => [...prev, c]);
    setClientId(String(c.id));
    setNewClientName('');
    setNewClientEmail('');
    setAddingClient(false);
  }

  async function quickCreateSite() {
    if (!clientId || !newSiteName.trim()) return;
    const s = await api<Site>('/sites', {
      method: 'POST',
      body: JSON.stringify({
        clientId: Number(clientId),
        name: newSiteName.trim(),
        address: newSiteAddress.trim() || undefined,
        postcode: newSitePostcode.trim() || undefined,
      }),
    });
    setSites((prev) => [...prev, s]);
    setSiteId(String(s.id));
    setNewSiteName('');
    setNewSiteAddress('');
    setNewSitePostcode('');
    setAddingSite(false);
  }

  async function quickCreateClientContact() {
    if (!clientId || !newCcName.trim()) return;
    const c = await api<ContactOpt>(`/records/client/${clientId}/contacts`, {
      method: 'POST',
      body: JSON.stringify({
        name: newCcName.trim(),
        email: newCcEmail.trim() || undefined,
        phone: newCcPhone.trim() || undefined,
      }),
    });
    setClientContacts((prev) => [...prev, c]);
    setClientContactId(String(c.id));
    setNewCcName('');
    setNewCcEmail('');
    setNewCcPhone('');
    setAddingClientCon(false);
  }

  async function quickCreateSiteContact() {
    if (!siteId || !newScName.trim()) return;
    const c = await api<ContactOpt>(`/records/site/${siteId}/contacts`, {
      method: 'POST',
      body: JSON.stringify({
        name: newScName.trim(),
        email: newScEmail.trim() || undefined,
        phone: newScPhone.trim() || undefined,
      }),
    });
    setSiteContacts((prev) => [...prev, c]);
    setSiteContactId(String(c.id));
    setNewScName('');
    setNewScEmail('');
    setNewScPhone('');
    setAddingSiteCon(false);
  }

  async function submitJob(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!clientId || !siteId) {
      setError('Please select a client and site.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const catStr = selectedCats.length > 0 ? selectedCats.join(', ') : CATEGORIES[0];
      const fallbackName =
        name.trim() ||
        `${catStr} — ${sites.find((s) => String(s.id) === siteId)?.name || 'Attendance'}`;

      const cc = clientContacts.find((c) => String(c.id) === clientContactId);
      const sc = siteContacts.find((c) => String(c.id) === siteContactId);

      const created = await api<Job>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          type,
          name: fallbackName,
          category: catStr,
          clientId: Number(clientId),
          siteId: Number(siteId),
          orderRef: orderRef.trim() || undefined,
          priority: Number(priority),
          noTarget,
          value: value ? Number(value) : 0,
          targetAt: !noTarget && targetAt ? new Date(targetAt).toISOString() : undefined,
          description: description.trim() || undefined,
          officeNotesForEngineer: officeNotesForEngineer.trim() || undefined,
          engineerNoteImportant,
          internalNotes: internalNotes.trim() || undefined,
          awaitingPo,
          ramsRequired,
          engineerIds:
            pendingBookings.length > 0
              ? Array.from(new Set(pendingBookings.map((b) => b.engineerId)))
              : visitEngIds,
          assetIds: selectedAssetIds,
          extrasJson:
            cc || sc
              ? {
                  clientContact: cc || null,
                  siteContact: sc || null,
                }
              : undefined,
          initialVisit:
            pendingBookings.length > 0
              ? {
                  engineerIds: [pendingBookings[0].engineerId],
                  date: pendingBookings[0].date,
                  startTime: pendingBookings[0].startTime,
                  endTime: pendingBookings[0].endTime,
                }
              : visitEngIds.length > 0 && visitDate
                ? { engineerIds: visitEngIds, date: visitDate, startTime: visitStart, endTime: visitEnd }
                : undefined,
        }),
      });
      if (pendingBookings.length > 1) {
        await Promise.all(
          pendingBookings.slice(1).map((b) =>
            api(`/jobs/${created.id}/visits`, {
              method: 'POST',
              body: JSON.stringify({
                engineerId: b.engineerId,
                date: b.date,
                startTime: b.startTime,
                endTime: b.endTime,
              }),
            }).catch(() => null),
          ),
        );
      }
      if (pendingDocs.length > 0) {
        await Promise.all(
          pendingDocs.map((d) =>
            api(`/jobs/${created.id}/attachments`, {
              method: 'POST',
              body: JSON.stringify({
                kind: d.kind,
                filename: d.filename,
                mimeType: d.mimeType,
                dataUrl: d.dataUrl,
              }),
            }).catch(() => null),
          ),
        );
      }
      navigate(`/jobs/${created.jobNumber}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create job');
    } finally {
      setBusy(false);
    }
  }

  const clientOpts: ComboOption[] = useMemo(
    () =>
      clients.map((c) => ({
        value: String(c.id),
        label: c.name,
        sub: c._count?.sites ? `${c._count.sites} site${c._count.sites > 1 ? 's' : ''}` : undefined,
      })),
    [clients],
  );

  const siteOpts: ComboOption[] = useMemo(
    () =>
      sites.map((s) => ({
        value: String(s.id),
        label: [s.name, s.address, s.postcode].filter(Boolean).join(', '),
        sub: s.postcode || undefined,
      })),
    [sites],
  );

  const clientConOpts: ComboOption[] = useMemo(
    () =>
      clientContacts.map((c) => ({
        value: String(c.id),
        label: c.name,
        sub: [c.role, c.email || c.phone].filter(Boolean).join(', ') || undefined,
      })),
    [clientContacts],
  );

  const siteConOpts: ComboOption[] = useMemo(
    () =>
      siteContacts.map((c) => ({
        value: String(c.id),
        label: c.name,
        sub: [c.role, c.phone || c.email].filter(Boolean).join(', ') || undefined,
      })),
    [siteContacts],
  );

  const filteredCats = useMemo(() => {
    const q = catQuery.trim().toLowerCase();
    return CATEGORIES.filter((c) => !q || c.toLowerCase().includes(q));
  }, [catQuery]);

  const filteredAssets = useMemo(() => {
    const q = assetQuery.trim().toLowerCase();
    return siteAssets.filter(
      (a) =>
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.assetTag.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q),
    );
  }, [siteAssets, assetQuery]);

  const fieldCls = (k: string) =>
    `w-full h-11 px-3.5 rounded-[12px] border text-[13.5px] font-medium focus:outline-none focus:border-[var(--limeDeep)] ${
      filledKeys.has(k)
        ? 'border-[var(--limeLine)] bg-[#FBFDF7]'
        : 'border-[var(--line)] bg-white'
    }`;

  function handlePendingDocFiles(files: FileList | null, sap = false) {
    if (!files?.length) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        setPendingDocs((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random()}`,
            filename: file.name,
            mimeType: file.type || 'application/octet-stream',
            dataUrl,
            kind: file.type.startsWith('image/') ? 'photo' : sap ? 'form' : 'doc',
            sap,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  }

  const targetDatePart = targetAt ? targetAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const targetTimePart = targetAt ? targetAt.slice(11, 16) : '09:15';
  const timeOptions = TIME_OPTS.includes(targetTimePart)
    ? TIME_OPTS
    : [targetTimePart, ...TIME_OPTS].sort();

  const canSubmit = Boolean(clientId && siteId && (description.trim() || name.trim()));

  return (
    <Layout title="New job" hideTopBar>
      {/* Prototype Header (.njhead) */}
      <div className="njhead">
        <div>
          <h1>
            New job {nextJobNo && <span className="num">{nextJobNo}</span>}
          </h1>
          <p>Upload the works order to fill this in, or type it yourself.</p>
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <button
            type="button"
            className="ion-btn"
            onClick={() => navigate('/jobs')}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => submitJob()}
            disabled={busy || !canSubmit}
            className="ion-btn ion-btn-go disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check className="w-4 h-4" />
            <span>{busy ? 'Creating…' : 'Create job'}</span>
          </button>
        </div>
      </div>

      {error && <AlertBanner type="err" text={error} />}

      <form
        onSubmit={submitJob}
        className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(400px,1fr)] gap-5 items-start"
      >
        {/* Left Form Column */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Card 1: Client and site */}
          <section className="ion-card p-6">
            <h2 className="m-0 mb-4 text-[18px] font-bold tracking-[-0.3px] text-[var(--head)]">
              Client and site
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {/* Client */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">
                    Client <span className="text-[var(--red)]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddingClient((v) => !v)}
                    className="text-xs font-bold text-[var(--limeInk)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> New
                  </button>
                </div>
                {addingClient ? (
                  <div className="p-3 rounded-[14px] bg-[var(--soft)] border border-[var(--line)] space-y-2">
                    <div className="flex items-center justify-between">
                      <b className="text-xs text-[var(--head)]">New client</b>
                      <button
                        type="button"
                        onClick={() => setAddingClient(false)}
                        className="text-xs font-bold text-[var(--muted)] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="Company name"
                      className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={newClientEmail}
                        onChange={(e) => setNewClientEmail(e.target.value)}
                        placeholder="Invoice email (optional)"
                        className="flex-1 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <Button size="sm" onClick={quickCreateClient}>
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <SearchableSelect
                    value={clientId}
                    options={clientOpts}
                    placeholder="Search or choose a client"
                    highlight={filledKeys.has('client')}
                    onChange={setClientId}
                  />
                )}
              </div>

              {/* Site */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">
                    Site <span className="text-[var(--red)]">*</span>
                  </label>
                  <button
                    type="button"
                    disabled={!clientId}
                    onClick={() => setAddingSite((v) => !v)}
                    className="text-xs font-bold text-[var(--limeInk)] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" /> New
                  </button>
                </div>
                {addingSite ? (
                  <div className="p-3 rounded-[14px] bg-[var(--soft)] border border-[var(--line)] space-y-2">
                    <div className="flex items-center justify-between">
                      <b className="text-xs text-[var(--head)]">New site</b>
                      <button
                        type="button"
                        onClick={() => setAddingSite(false)}
                        className="text-xs font-bold text-[var(--muted)] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      value={newSiteName}
                      onChange={(e) => setNewSiteName(e.target.value)}
                      placeholder="Site name"
                      className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={newSiteAddress}
                        onChange={(e) => setNewSiteAddress(e.target.value)}
                        placeholder="Address"
                        className="flex-1 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <input
                        value={newSitePostcode}
                        onChange={(e) => setNewSitePostcode(e.target.value)}
                        placeholder="Postcode"
                        className="w-24 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs uppercase"
                      />
                      <Button size="sm" onClick={quickCreateSite}>
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <SearchableSelect
                    value={siteId}
                    options={siteOpts}
                    disabled={!clientId}
                    placeholder={clientId ? 'Search or choose a site' : 'Choose a client first'}
                    highlight={filledKeys.has('site')}
                    onChange={setSiteId}
                  />
                )}
              </div>

              {/* Client contact */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">Client contact</label>
                  <button
                    type="button"
                    disabled={!clientId}
                    onClick={() => setAddingClientCon((v) => !v)}
                    className="text-xs font-bold text-[var(--limeInk)] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" /> New
                  </button>
                </div>
                {addingClientCon ? (
                  <div className="p-3 rounded-[14px] bg-[var(--soft)] border border-[var(--line)] space-y-2">
                    <div className="flex items-center justify-between">
                      <b className="text-xs text-[var(--head)]">New client contact</b>
                      <button
                        type="button"
                        onClick={() => setAddingClientCon(false)}
                        className="text-xs font-bold text-[var(--muted)] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      value={newCcName}
                      onChange={(e) => setNewCcName(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={newCcEmail}
                        onChange={(e) => setNewCcEmail(e.target.value)}
                        placeholder="Email"
                        className="flex-1 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <input
                        value={newCcPhone}
                        onChange={(e) => setNewCcPhone(e.target.value)}
                        placeholder="Phone"
                        className="w-28 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <Button size="sm" onClick={quickCreateClientContact}>
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <SearchableSelect
                    value={clientContactId}
                    options={clientConOpts}
                    disabled={!clientId}
                    placeholder={
                      clientId
                        ? clientConOpts.length
                          ? 'Choose contact'
                          : 'No contacts yet — click + New'
                        : 'Choose a client first'
                    }
                    onChange={setClientContactId}
                  />
                )}
              </div>

              {/* Site contact */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">Site contact</label>
                  <button
                    type="button"
                    disabled={!siteId}
                    onClick={() => setAddingSiteCon((v) => !v)}
                    className="text-xs font-bold text-[var(--limeInk)] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" /> New
                  </button>
                </div>
                {addingSiteCon ? (
                  <div className="p-3 rounded-[14px] bg-[var(--soft)] border border-[var(--line)] space-y-2">
                    <div className="flex items-center justify-between">
                      <b className="text-xs text-[var(--head)]">New site contact</b>
                      <button
                        type="button"
                        onClick={() => setAddingSiteCon(false)}
                        className="text-xs font-bold text-[var(--muted)] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      value={newScName}
                      onChange={(e) => setNewScName(e.target.value)}
                      placeholder="Full name"
                      className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={newScEmail}
                        onChange={(e) => setNewScEmail(e.target.value)}
                        placeholder="Email"
                        className="flex-1 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <input
                        value={newScPhone}
                        onChange={(e) => setNewScPhone(e.target.value)}
                        placeholder="Phone"
                        className="w-28 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <Button size="sm" onClick={quickCreateSiteContact}>
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <SearchableSelect
                    value={siteContactId}
                    options={siteConOpts}
                    disabled={!siteId}
                    placeholder={
                      siteId
                        ? siteConOpts.length
                          ? 'Choose site contact'
                          : 'No contacts yet — click + New'
                        : 'Choose a site first'
                    }
                    onChange={setSiteContactId}
                  />
                )}
              </div>
            </div>
          </section>

          {/* Card 2: The job */}
          <section className="ion-card p-6">
            <h2 className="m-0 mb-4 text-[18px] font-bold tracking-[-0.3px] text-[var(--head)]">
              The job
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">
                  Job name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder=""
                  className={fieldCls('name')}
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">
                  Job type
                </label>
                <div className="tseg">
                  {JOB_TYPES.map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setType(k)}
                      className={type === k ? 'on' : ''}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              {type !== 'SERVICE' && (
                <div ref={catRef} className="relative">
                  <div className="flex items-baseline justify-between mb-1.5 gap-2">
                    <label className="text-[13px] font-bold text-[var(--head)]">
                      Category <span className="text-[var(--red)]">*</span>
                    </label>
                    <span className="text-[11.5px] text-[var(--muted)]">More than one if needed</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCatOpen((v) => !v)}
                    className={`w-full min-h-[44px] px-3 py-1.5 rounded-[12px] border text-[13px] flex items-center justify-between gap-2 text-left cursor-pointer ${
                      filledKeys.has('category')
                        ? 'border-[var(--limeLine)] bg-[#FBFDF7]'
                        : 'border-[var(--line)] bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap gap-1.5 items-center min-w-0">
                      {selectedCats.length === 0 ? (
                        <span className="text-[var(--muted)] font-medium">Choose one or more</span>
                      ) : (
                        selectedCats.map((cat) => (
                          <span
                            key={cat}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--limeSoft)] text-[var(--limeInk)] text-xs font-bold"
                          >
                            {cat}
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCats((prev) => prev.filter((x) => x !== cat));
                              }}
                              className="hover:text-[var(--redInk)] cursor-pointer"
                            >
                              ×
                            </span>
                          </span>
                        ))
                      )}
                    </div>
                    <ChevronDown className="w-4 h-4 text-[var(--muted)] shrink-0" />
                  </button>

                  {catOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 bg-white border border-[var(--line)] rounded-[14px] shadow-[0_14px_34px_rgba(40,50,30,0.14)] p-1.5">
                      <div className="flex items-center gap-2 px-2.5 h-9 rounded-[10px] bg-[var(--soft)] mb-1">
                        <Search className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <input
                          type="text"
                          autoFocus
                          value={catQuery}
                          onChange={(e) => setCatQuery(e.target.value)}
                          placeholder="Search categories…"
                          className="w-full bg-transparent text-[13px] focus:outline-none"
                        />
                      </div>
                      <div className="max-h-52 overflow-y-auto">
                        {filteredCats.map((cat) => {
                          const on = selectedCats.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() =>
                                setSelectedCats((prev) =>
                                  on ? prev.filter((x) => x !== cat) : [...prev, cat],
                                )
                              }
                              className={`w-full text-left px-3 py-2 rounded-[10px] text-[13px] flex items-center justify-between cursor-pointer ${
                                on
                                  ? 'bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold'
                                  : 'text-[var(--head)] hover:bg-[var(--soft)] font-medium'
                              }`}
                            >
                              <span>{cat}</span>
                              {on && <Check className="w-4 h-4" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-baseline justify-between mb-1.5 gap-2">
                  <label className="text-[13px] font-bold text-[var(--head)]">
                    Client order no.
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--amberInk)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={awaitingPo}
                        onChange={(e) => setAwaitingPo(e.target.checked)}
                        className="accent-[var(--limeDeep)]"
                      />
                      Awaiting PO
                    </label>
                    <span className="text-[11.5px] text-[var(--muted)]">PO or WO</span>
                  </div>
                </div>
                <input
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  className={fieldCls('orderRef')}
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-1.5 gap-2">
                  <label className="text-[13px] font-bold text-[var(--head)]">Quoted cost</label>
                  <span className="text-[11.5px] text-[var(--muted)]">Optional, if this job was quoted</span>
                </div>
                <div className="flex items-center gap-2 h-11 px-3.5 rounded-[12px] border border-[var(--line)] bg-white">
                  <span className="text-[var(--muted)] font-bold">£</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="w-full h-full bg-transparent text-[13.5px] font-semibold num focus:outline-none"
                  />
                </div>
              </div>

              {/* Works description */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">
                    Works description <span className="text-[var(--red)]">*</span>
                  </label>
                </div>
                <div className="flex items-center gap-1.5 mb-2">
                  <button
                    type="button"
                    onClick={() => insertLinePrefix('• ')}
                    className="chipb"
                  >
                    <List className="w-3.5 h-3.5 text-[var(--muted)]" />
                    <span>Bullets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertLinePrefix('1. ')}
                    className="chipb"
                  >
                    <ListOrdered className="w-3.5 h-3.5 text-[var(--muted)]" />
                    <span>Numbers</span>
                  </button>
                </div>
                <textarea
                  ref={descRef}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={`w-full p-3.5 rounded-[12px] border text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)] ${
                    filledKeys.has('description')
                      ? 'border-[var(--limeLine)] bg-[#FBFDF7]'
                      : 'border-[var(--line)] bg-white'
                  }`}
                />
              </div>

              {/* Notes for the engineer */}
              <div className="sm:col-span-2">
                <div className="flex items-baseline justify-between mb-1.5 gap-2">
                  <label className="text-[13px] font-bold text-[var(--head)]">
                    Notes for the engineer
                  </label>
                  <span className="text-[11.5px] text-[var(--muted)]">Shown on the mobile app</span>
                </div>
                <div className={`nbox ${engineerNoteImportant ? 'imp' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setEngineerNoteImportant((v) => !v)}
                    aria-pressed={engineerNoteImportant}
                    className={`nimp ${engineerNoteImportant ? 'on' : ''}`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Important</span>
                  </button>
                  <textarea
                    rows={2}
                    value={officeNotesForEngineer}
                    onChange={(e) => setOfficeNotesForEngineer(e.target.value)}
                  />
                </div>
                {engineerNoteImportant && (
                  <small className="block mt-1 text-xs font-bold text-[var(--amberInk)]">
                    Shown at the top of the job on the job page and engineer app.
                  </small>
                )}
              </div>

              {/* Internal notes */}
              <div className="sm:col-span-2">
                <div className="flex items-baseline justify-between mb-1.5 gap-2">
                  <label className="text-[13px] font-bold text-[var(--head)]">Internal notes</label>
                  <span className="text-[11.5px] text-[var(--muted)]">
                    Office staff only. Never shown to engineers or clients
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)] text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)]"
                />
              </div>
            </div>
          </section>

          {/* Card 3: Assets toggle (matching prototype jaTick) */}
          <section className="ion-card p-6">
            {type === 'SERVICE' ? (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="m-0 text-[18px] font-bold tracking-[-0.3px] text-[var(--head)]">
                    Assets {selectedAssetIds.length > 0 && <span className="text-sm font-semibold text-[var(--limeInk)]">({selectedAssetIds.length} selected)</span>}
                  </h2>
                  <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
                    {siteId
                      ? `${siteAssets.length} asset${siteAssets.length === 1 ? '' : 's'} registered at this site.`
                      : 'Choose a site to link assets.'}
                  </p>
                </div>
              </div>
            ) : (
              <div
                role="switch"
                aria-checked={assetsOpen || selectedAssetIds.length > 0}
                tabIndex={0}
                onClick={() => {
                  const next = !(assetsOpen || selectedAssetIds.length > 0);
                  setAssetsOpen(next);
                  if (!next) setSelectedAssetIds([]);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const next = !(assetsOpen || selectedAssetIds.length > 0);
                    setAssetsOpen(next);
                    if (!next) setSelectedAssetIds([]);
                  }
                }}
                className={`ion-toggle h-auto min-h-[58px] py-3 ${assetsOpen || selectedAssetIds.length > 0 ? 'on' : ''}`}
              >
                <span className="sw" />
                <div>
                  <b className="text-[13.5px] text-[var(--head)] block">
                    This {JOB_TYPES.find((t) => t[0] === type)?.[1].toLowerCase() || 'job'} is for specific assets
                  </b>
                  <small className="text-[12.5px] text-[var(--muted)]">
                    Optional. Links the job to the asset history and shows the engineer which ones.
                  </small>
                </div>
              </div>
            )}

            {(assetsOpen || type === 'SERVICE' || selectedAssetIds.length > 0) && siteAssets.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[var(--line2)] space-y-2.5">
                <div className="flex items-center gap-2 px-3 h-10 rounded-[12px] border border-[var(--line)] bg-[var(--soft)]">
                  <Search className="w-4 h-4 text-[var(--muted)]" />
                  <input
                    type="text"
                    value={assetQuery}
                    onChange={(e) => setAssetQuery(e.target.value)}
                    placeholder="Filter assets by tag, name, or category…"
                    className="w-full bg-transparent text-[13px] focus:outline-none"
                  />
                </div>
                <div className="max-h-[220px] overflow-y-auto border border-[var(--line2)] rounded-[14px] divide-y divide-[var(--line2)]">
                  {filteredAssets.map((a) => {
                    const checked = selectedAssetIds.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer text-[13px] ${
                          checked ? 'bg-[var(--limeSoft)]' : 'hover:bg-[var(--soft)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAssetIds((prev) =>
                                checked ? prev.filter((x) => x !== a.id) : [...prev, a.id],
                              )
                            }
                            className="accent-[var(--limeDeep)]"
                          />
                          <b className="text-[var(--head)] shrink-0">{a.assetTag}</b>
                          <span className="truncate text-[var(--ink)]">{a.name}</span>
                        </span>
                        <span className="text-[11.5px] text-[var(--muted)] shrink-0">{a.category}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Card 4: Priority and deadlines */}
          <section className="ion-card p-6 space-y-4">
            <h2 className="m-0 text-[18px] font-bold tracking-[-0.3px] text-[var(--head)]">
              {type === 'SERVICE'
                ? 'Service due'
                : type !== 'CALL'
                  ? 'Target completion date'
                  : 'Priority and deadlines'}
            </h2>

            {type === 'SERVICE' ? (
              <p className="m-0 text-[13px] text-[var(--muted)]">
                PPM jobs don&apos;t use a response priority. Set the service due date below.
              </p>
            ) : type === 'CALL' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PRI_CARDS.map((card) => {
                  const on = priority === card.p;
                  return (
                    <button
                      key={card.p}
                      type="button"
                      onClick={() => {
                        setPriority(card.p);
                        if (card.p === 7) {
                          setNoTarget(true);
                        } else {
                          setNoTarget(false);
                          setTargetAt(addHoursLocal(card.hours));
                        }
                      }}
                      className={`p-3 rounded-[12px] text-center flex flex-col items-center gap-1 cursor-pointer transition-all ${
                        on
                          ? 'bg-[var(--limeSoft)] border-2 border-[var(--lime)]'
                          : 'border border-[var(--line)] bg-white hover:bg-[var(--soft)]'
                      }`}
                    >
                      <span className={`prb p${card.p}`}>{card.label}</span>
                      <small className="text-[11.5px] text-[var(--muted)]">{card.sla}</small>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="grid sm:grid-cols-2 gap-4 items-start">
              <div>
                <div className="flex items-baseline justify-between mb-1.5 gap-2">
                  <label className="text-[13px] font-bold text-[var(--head)]">
                    {type === 'SERVICE'
                      ? 'Service due'
                      : type === 'CALL'
                        ? 'Target date'
                        : 'Target completion date'}
                  </label>
                  <span className="text-[11.5px] text-[var(--muted)]">
                    {noTarget ? 'No target set' : 'Set by priority, can be changed'}
                  </span>
                </div>
                {priority === 7 && type === 'CALL' && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--head)] mb-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!noTarget}
                      onChange={(e) => setNoTarget(!e.target.checked)}
                      className="accent-[var(--limeDeep)]"
                    />
                    Set a target date
                  </label>
                )}
                <div className={`grid grid-cols-[1fr_112px] gap-2 ${noTarget ? 'opacity-45 pointer-events-none' : ''}`}>
                  <input
                    type="date"
                    disabled={noTarget}
                    value={targetDatePart}
                    onChange={(e) => setTargetAt(`${e.target.value}T${targetTimePart}`)}
                    className={fieldCls('targetAt')}
                  />
                  <select
                    disabled={noTarget}
                    value={targetTimePart}
                    onChange={(e) => setTargetAt(`${targetDatePart}T${e.target.value}`)}
                    className={`${fieldCls('targetAt')} num`}
                  >
                    {timeOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-1.5 gap-2">
                  <label className="text-[13px] font-bold text-[var(--head)]">RAMS</label>
                  <span className="text-[11.5px] text-[var(--muted)]">
                    Booking will ask if they&apos;ve been sent
                  </span>
                </div>
                <div
                  role="switch"
                  aria-checked={ramsRequired}
                  tabIndex={0}
                  onClick={() => setRamsRequired((v) => !v)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setRamsRequired((v) => !v);
                    }
                  }}
                  className={`ion-toggle ${ramsRequired ? 'on' : ''}`}
                >
                  <span className="sw" />
                  <b className="text-[13.5px] text-[var(--head)]">Required before attendance</b>
                </div>
              </div>
            </div>
          </section>

          {/* Card 5: Schedule (with Schedule, Works order, ETA buttons) */}
          <section className="ion-card p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="m-0 text-[18px] font-bold tracking-[-0.3px] text-[var(--head)]">
                  Schedule
                </h2>
                <p className="m-0 mt-1 text-[13px] text-[var(--ink)]">
                  Book engineer(s) to attend.{' '}
                  <span className="text-[var(--muted)]">Optional, can be booked later from the schedule.</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSchedModalOpen(true)}
                  className="ion-btn ion-btn-sm"
                >
                  <Calendar className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchedModalOpen(true)}
                  className="ion-btn ion-btn-sm"
                >
                  <FileText className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>Works order</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchedModalOpen(true)}
                  className="ion-btn ion-btn-sm"
                >
                  <Mail className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>ETA</span>
                </button>
              </div>
            </div>

            {pendingBookings.length > 0 && (
              <div className="space-y-2 pt-1">
                {pendingBookings.map((b, idx) => {
                  const eng = engineers.find((e) => e.id === b.engineerId);
                  if (!eng) return null;
                  return (
                    <div
                      key={`${b.engineerId}-${b.date}-${idx}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-[14px] bg-[var(--limeSoft)] border border-[var(--limeLine)] text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar initials={eng.code} color={eng.avatarColor} size="sm" />
                        <div>
                          <b className="text-[var(--head)]">{eng.name}</b>
                          <div className="text-[var(--muted)] num">
                            {b.date} · {b.startTime} to {b.endTime}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingBookings((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[var(--muted)] hover:text-[var(--redInk)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {visitEngIds.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--muted)] mb-1">Date</label>
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--muted)] mb-1">Start</label>
                  <input
                    type="time"
                    value={visitStart}
                    onChange={(e) => setVisitStart(e.target.value)}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs font-semibold num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--muted)] mb-1">End</label>
                  <input
                    type="time"
                    value={visitEnd}
                    onChange={(e) => setVisitEnd(e.target.value)}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs font-semibold num"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Card 6: Documents (matching prototype njDocsCard) */}
          <section className="ion-card p-6 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="m-0 text-[18px] font-bold tracking-[-0.3px] text-[var(--head)]">
                  Documents
                </h2>
                <p className="m-0 mt-1 text-[13px] text-[var(--muted)]">
                  Includes photos and forms from the engineer app.
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => sapUploadRef.current?.click()}
                  className="ion-btn ion-btn-sm"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>Add Site Audit Pro</span>
                </button>
                <button
                  type="button"
                  onClick={() => docUploadRef.current?.click()}
                  className="ion-btn ion-btn-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>Upload</span>
                </button>
                <input
                  ref={sapUploadRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handlePendingDocFiles(e.target.files, true);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={docUploadRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handlePendingDocFiles(e.target.files, false);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {pendingDocs.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--line)] bg-[var(--soft)] p-5 text-center text-[13px] text-[var(--muted)]">
                No documents yet. Upload files, or they arrive here from the engineer app and WhatsApp.
              </div>
            ) : (
              <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-[14px]">
                {pendingDocs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[var(--limeInk)] shrink-0" />
                      <span className="font-semibold text-[var(--head)] truncate">{d.filename}</span>
                      {d.sap && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--limeSoft)] text-[var(--limeInk)] text-[11px] font-bold">
                          Site Audit Pro
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingDocs((prev) => prev.filter((x) => x.id !== d.id))}
                      className="w-7 h-7 rounded-full hover:bg-[var(--soft)] flex items-center justify-center text-[var(--muted)] hover:text-[var(--redInk)] cursor-pointer"
                      aria-label={`Remove ${d.filename}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Bottom Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-1 pb-4">
            <button
              type="button"
              className="ion-btn"
              onClick={() => navigate('/jobs')}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !canSubmit}
              className="ion-btn ion-btn-go disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check className="w-4 h-4" />
              <span>{busy ? 'Creating…' : 'Create job'}</span>
            </button>
          </div>
        </div>

        {/* Right Sticky Document Panel (.docp / .drop2) */}
        <aside className="xl:sticky xl:top-5 min-w-0">
          <section className="ion-card p-[18px]">
            {parsing ? (
              <div className="min-h-[300px] flex flex-col items-center justify-center gap-3 text-center p-6">
                <div className="w-52 h-1.5 rounded-full bg-[var(--line2)] overflow-hidden">
                  <div className="h-full w-2/5 bg-[var(--lime)] rounded-full animate-pulse" />
                </div>
                <b className="text-[15px] text-[var(--head)]">Reading {docName || 'works order'}</b>
                <p className="m-0 text-[13px] text-[var(--muted)] max-w-[280px]">
                  Finding the client, site, order numbers, priority and deadlines.
                </p>
              </div>
            ) : !docName ? (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleFile(f);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                  }}
                  className={`drop2 ${dragOver ? 'over' : ''}`}
                >
                  <span className="dicon">
                    <FileText className="w-6 h-6" />
                  </span>
                  <b className="text-[17px] text-[var(--head)]">
                    Upload the works order, PO or email
                  </b>
                  <span className="text-[13.5px] text-[var(--ink)] max-w-[320px]">
                    Drag a PDF or saved email (.eml) here, or{' '}
                    <u className="text-[var(--limeInk)] font-bold underline-offset-[3px]">
                      choose a file
                    </u>
                    . We&apos;ll read it and fill in the job.
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.eml,.txt,application/pdf,message/rfc822"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                    }}
                  />
                </div>

                <div className="mt-4">
                  <small className="block text-[12.5px] font-semibold text-[var(--muted)] mb-2">
                    Try one of ION&apos;s real examples
                  </small>
                  <div className="flex flex-wrap gap-1.5">
                    {REAL_SAMPLES.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => handleSampleClick(s)}
                        className="chipb"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--line2)]">
                  <button
                    type="button"
                    onClick={() => setShowPasteBox((v) => !v)}
                    className="text-xs font-bold text-[var(--limeInk)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{showPasteBox ? 'Hide paste box' : 'Or paste email / works order text'}</span>
                  </button>
                  {showPasteBox && (
                    <div className="mt-2.5 space-y-2.5">
                      <textarea
                        rows={6}
                        value={woText}
                        onChange={(e) => setWoText(e.target.value)}
                        placeholder="Paste works order email, client ref, postcode, fault details..."
                        className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)] text-[13px] focus:outline-none focus:border-[var(--limeDeep)]"
                      />
                      <Button
                        type="button"
                        onClick={() => {
                          setDocName('Pasted works order text');
                          parseWorksOrder(woText);
                        }}
                        disabled={!woText.trim()}
                        className="w-full"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Extract fields from text</span>
                      </Button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div>
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-[12px] bg-[var(--limeSoft)] text-[var(--limeInk)] flex items-center justify-center shrink-0">
                    {docMeta.subject ? <Mail className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-[14px] text-[var(--head)] truncate">{docName}</b>
                    <small className="text-[12.5px] text-[var(--muted)]">
                      {filledFields.length} detail{filledFields.length === 1 ? '' : 's'} filled in. Check them against the document.
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="ion-btn ion-btn-sm"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={clearDoc}
                    aria-label="Remove document"
                    className="w-9 h-9 rounded-full bg-[var(--soft)] flex items-center justify-center text-[var(--head)] hover:bg-[var(--line2)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.eml,.txt,application/pdf,message/rfc822"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                    }}
                  />
                </div>

                <div className="mt-3 border border-[var(--line)] rounded-[14px] max-h-[52vh] overflow-auto bg-[#FAFAF8]">
                  {pdfUrl ? (
                    <iframe
                      src={pdfUrl}
                      title="Works order PDF preview"
                      className="w-full h-[360px] border-0"
                    />
                  ) : (
                    <div className="p-4">
                      {docMeta.subject && (
                        <div className="pb-3 mb-3 border-b border-[var(--line)]">
                          <b className="block text-[13.5px] text-[var(--head)]">{docMeta.subject}</b>
                          {docMeta.from && (
                            <small className="text-xs text-[var(--muted)]">From {docMeta.from}</small>
                          )}
                        </div>
                      )}
                      <pre className="m-0 whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-[var(--ink)]">
                        {woText}
                      </pre>
                    </div>
                  )}
                </div>

                {filledFields.length > 0 && (
                  <div className="mt-3.5">
                    <b className="block text-[13px] text-[var(--head)] mb-1.5">
                      Filled from this document
                    </b>
                    {filledFields.map((f) => (
                      <div
                        key={f.label}
                        className="flex gap-3 py-1.5 border-t border-[var(--line2)] text-[13px]"
                      >
                        <span className="w-[120px] shrink-0 text-[var(--muted)]">{f.label}</span>
                        <em className="not-italic font-semibold text-[var(--head)] break-words">
                          {f.value}
                        </em>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </aside>
      </form>

      <ScheduleJobModal
        open={schedModalOpen}
        job={{
          jobNumber: nextJobNo || undefined,
          type,
          category: selectedCats.join(', ') || CATEGORIES[0],
          name: name || 'New job',
          clientName: clients.find((c) => String(c.id) === clientId)?.name || 'Client',
          siteText: sites.find((s) => String(s.id) === siteId)?.name || 'Site',
          ramsRequired,
          ramsSent: false,
        }}
        engineers={engineers}
        initialPending={pendingBookings}
        onClose={() => setSchedModalOpen(false)}
        onConfirm={async (bookings) => {
          setPendingBookings(bookings);
          setVisitEngIds([]);
        }}
      />
    </Layout>
  );
}
