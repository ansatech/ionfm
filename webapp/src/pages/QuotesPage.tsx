import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRightCircle,
  Calendar,
  Check,
  ChevronDown,
  ClipboardCheck,
  Download,
  Edit3,
  FileText,
  List,
  ListOrdered,
  Mail,
  MapPin,
  MoreHorizontal,
  Plus,
  X,
  Receipt,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { EmailClientModal } from '../components/jobs/EmailClientModal';
import { JobActivityPanel } from '../components/jobs/JobActivityPanel';
import { JobCostsTab, type StockOpt } from '../components/jobs/JobCostsTab';
import { ScheduleJobModal } from '../components/jobs/ScheduleJobModal';
import { AlertBanner, Button, Dropdown, EmptyState, Modal, SearchInput, StatusBadge, TypeBadge } from '../components/ui';
import { useWorkspace } from '../context/WorkspaceContext';
import { api, type Engineer, type Job, type JobActivity, type JobCostLine } from '../lib/api';
import { CATEGORIES, formatDateShort, formatGBP } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface QuoteLine {
  id: number;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
}

interface QuoteRow {
  id: number;
  quoteNumber: string;
  orderRef?: string | null;
  title: string;
  category: string;
  status: string;
  notes?: string | null;
  total: number;
  validUntil?: string | null;
  convertedJobId?: number | null;
  createdBy: string;
  createdAt: string;
  clientId?: number;
  siteId?: number;
  client: { id: number; name: string };
  site: { id: number; name: string; address?: string | null; postcode?: string | null };
  lines: QuoteLine[];
}

interface ClientOpt {
  id: number;
  name: string;
}

interface SiteOpt {
  id: number;
  clientId: number;
  name: string;
  address?: string | null;
  postcode?: string | null;
}

const QUOTE_STATUS_META: Record<string, { label: string; color: string; bg: string; ink: string }> = {
  DRAFT: { label: 'Draft', color: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  SENT: { label: 'Sent', color: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  APPROVED: { label: 'Accepted', color: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  DECLINED: { label: 'Declined', color: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
  CONVERTED: { label: 'Archived', color: '#A9ADA4', bg: '#F5F6F3', ink: '#74786F' },
};

const QUOTE_STATUS_TABS = ['ALL', 'DRAFT', 'SENT', 'APPROVED', 'DECLINED', 'CONVERTED'] as const;
const TYPE_FILTERS = ['All types', 'Call-outs', 'PPM', 'Projects', 'Installations'] as const;
const QUOTE_TYPES = ['Call-out', 'PPM', 'Project', 'Installation'] as const;

const SAMPLES = [
  { label: 'goPuff via Rothwell', client: 'Rothwell', title: 'Shutter repair', orderRef: 'WO-435204', desc: 'Inspect and repair loading bay shutter curtain and limit switches.' },
  { label: 'VINCI', client: 'VINCI', title: 'Emergency lighting monthly test', orderRef: 'PO-90124', desc: 'Carry out monthly emergency lighting function test and update logbook.' },
  { label: 'Liverpool City Council', client: 'Liverpool', title: 'Fire alarm fault investigation', orderRef: 'LCC-8821', desc: 'Investigate panel fault on loop 2 and replace faulty smoke detector.' },
  { label: 'Stevenson Whyte', client: 'Stevenson', title: 'Door entry intercom upgrade', orderRef: 'SW-4410', desc: 'Supply and fit replacement 6-way audio entry panel and test handsets.' },
  { label: 'EFT Systems', client: 'EFT', title: 'AICO detector replacement', orderRef: 'EFT-309', desc: 'Replace expired optical and heat detectors across communal areas.' },
  { label: 'HESIS', client: 'HESIS', title: 'Roller shutter service', orderRef: 'HS-1180', desc: 'Full annual service, tension check, and safety brake test.' },
  { label: 'X1', client: 'X1', title: 'Access control fob reader', orderRef: 'X1-772', desc: 'Replace damaged proximity reader at main entrance and reprogram fobs.' },
];

export function QuotesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { openTab, closeTab } = useWorkspace();
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [sites, setSites] = useState<SiteOpt[]>([]);
  const [status, setStatus] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<(typeof TYPE_FILTERS)[number]>('All types');
  const [clientFilter, setClientFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const [view, setView] = useState<'list' | 'new' | 'detail'>('list');
  const [activeQuoteId, setActiveQuoteId] = useState<number | null>(null);
  const [detailTab, setDetailTab] = useState<'quote' | 'schedule' | 'costs'>('quote');

  const [rowStatusId, setRowStatusId] = useState<number | null>(null);
  const [rowMenuId, setRowMenuId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [quoteType, setQuoteType] = useState<(typeof QUOTE_TYPES)[number]>('Call-out');
  const [orderRef, setOrderRef] = useState('');
  const [clientId, setClientId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [quotedCost, setQuotedCost] = useState('');
  const [notes, setNotes] = useState('');
  const [newClientContact, setNewClientContact] = useState('');
  const [newSiteContact, setNewSiteContact] = useState('');
  const [newEngNote, setNewEngNote] = useState('');
  const [newEngImp, setNewEngImp] = useState(false);
  const [newIntNote, setNewIntNote] = useState('');
  const [newNoSiteVisit, setNewNoSiteVisit] = useState(true);
  const [newDocs, setNewDocs] = useState<{ id: number; name: string }[]>([]);
  const [clientContacts, setClientContacts] = useState<{ id: number; name: string; email?: string | null }[]>([]);
  const [siteContacts, setSiteContacts] = useState<{ id: number; name: string; email?: string | null }[]>([]);
  const newSapRef = useRef<HTMLInputElement>(null);
  const newDocRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const woInputRef = useRef<HTMLInputElement>(null);

  const [detDesc, setDetDesc] = useState('');
  const [detEngNote, setDetEngNote] = useState('');
  const [detEngImp, setDetEngImp] = useState(false);
  const [detIntNote, setDetIntNote] = useState('');
  const [noSiteVisit, setNoSiteVisit] = useState(true);
  const [detStatusOpen, setDetStatusOpen] = useState(false);
  const [detMoreOpen, setDetMoreOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sendTo, setSendTo] = useState('');
  const [sendSubj, setSendSubj] = useState('');
  const [sendBody, setSendBody] = useState('');
  const [quoteActs, setQuoteActs] = useState<Record<number, JobActivity[]>>({});
  const [siteHistory, setSiteHistory] = useState<Job[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [quoteDocs, setQuoteDocs] = useState<{ id: number; name: string }[]>([]);
  const [stockItems, setStockItems] = useState<StockOpt[]>([]);
  const [quoteCostLines, setQuoteCostLines] = useState<Record<number, JobCostLine[]>>({});
  const [previewQuoteOpen, setPreviewQuoteOpen] = useState(false);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [schedOpen, setSchedOpen] = useState(false);
  const [quoteVisits, setQuoteVisits] = useState<Record<number, { engineerId: number; date: string; start: string; end: string }[]>>({});
  const qDocRef = useRef<HTMLInputElement>(null);
  const qSapRef = useRef<HTMLInputElement>(null);
  const detDescRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, cRes, sRes, eRes, stRes] = await Promise.all([
        api<QuoteRow[]>('/quotes'),
        api<ClientOpt[]>('/clients'),
        api<SiteOpt[]>('/sites'),
        api<Engineer[]>('/engineers').catch(() => [] as Engineer[]),
        api<{ items: StockOpt[] }>('/stock').catch(() => ({ items: [] })),
      ]);
      setEngineers(eRes);
      setStockItems(stRes.items || []);
      setQuotes(qRes);
      setClients(cRes);
      setSites(sRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load quotes' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Sync view with URL search params (?id=... or ?new=1) so workspace tabs switch cleanly
  useEffect(() => {
    const qid = searchParams.get('id');
    const isNew = searchParams.get('new');
    if (isNew === '1') {
      setView('new');
      openTab({ key: 'new-quote', label: 'New quote', path: '/quotes?new=1' });
    } else if (qid && quotes.length > 0) {
      const found = quotes.find((x) => String(x.id) === qid);
      if (found && (view !== 'detail' || activeQuoteId !== found.id)) {
        openDetail(found, true);
      }
    } else if (!qid && !isNew && view !== 'list') {
      setView('list');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, quotes.length]);

  useEffect(() => {
    if (rowStatusId === null && rowMenuId === null && !detStatusOpen && !detMoreOpen) return;
    const off = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.q-pop-wrap')) return;
      setRowStatusId(null);
      setRowMenuId(null);
      setDetStatusOpen(false);
      setDetMoreOpen(false);
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [rowStatusId, rowMenuId, detStatusOpen, detMoreOpen]);

  const activeQuote = useMemo(
    () => quotes.find((x) => x.id === activeQuoteId) || null,
    [quotes, activeQuoteId],
  );

  function openDetail(qt: QuoteRow, skipNav = false) {
    setActiveQuoteId(qt.id);
    setDetailTab('quote');
    setDetDesc(qt.notes || '');
    setDetEngNote('');
    setDetIntNote('');
    setSendSubj(`Quote ${qt.quoteNumber} — ${qt.title}`);
    setSendBody(`Hi,\n\nPlease find attached our quote ${qt.quoteNumber} for ${qt.title} at ${qt.site.name}.\n\nThanks,\n\nION Group`);
    if (!quoteActs[qt.id]) {
      setQuoteActs((prev) => ({
        ...prev,
        [qt.id]: [
          {
            id: 1,
            jobId: qt.id,
            actorName: qt.createdBy || 'Office',
            kind: qt.status === 'SENT' ? 'email' : 'created',
            message: qt.status === 'SENT' ? `Quote ${qt.quoteNumber} emailed to the client` : 'Quote created',
            createdAt: qt.createdAt,
          },
        ],
      }));
    }
    setHistoryQuery('');
    setQuoteCostLines((prev) => {
      if (prev[qt.id]) return prev;
      return {
        ...prev,
        [qt.id]: (qt.lines || []).map((l, idx) => ({
          id: l.id || Date.now() + idx,
          jobId: -qt.id,
          sortOrder: idx,
          kind: 'quote',
          description: l.description,
          qty: l.qty,
          unitCost: 0,
          markupPct: 0,
          unitSell: l.unitPrice,
          vatCode: 'std',
          tbc: false,
        })),
      };
    });
    api<{ items?: Job[] } | Job[]>('/jobs')
      .then((res) => {
        const list = Array.isArray(res) ? res : res.items || [];
        setSiteHistory(list.filter((x) => x.siteId === (qt.siteId ?? qt.site.id)));
      })
      .catch(() => setSiteHistory([]));
    openTab({
      key: `quote-${qt.quoteNumber}`,
      label: qt.title,
      jobType: 'QUOTE',
      jobNumber: qt.quoteNumber,
      path: `/quotes?id=${qt.id}`,
    });
    setView('detail');
    if (!skipNav) navigate(`/quotes?id=${qt.id}`);
  }

  function openNewQuote() {
    setTitle('');
    setQuoteType('Call-out');
    setOrderRef('');
    setClientId('');
    setSiteId('');
    setCategory(CATEGORIES[0]);
    setQuotedCost('');
    setNotes('');
    setNewClientContact('');
    setNewSiteContact('');
    setNewEngNote('');
    setNewEngImp(false);
    setNewIntNote('');
    setNewNoSiteVisit(true);
    setNewDocs([]);
    openTab({ key: 'new-quote', label: 'New quote', path: '/quotes?new=1' });
    setView('new');
    navigate('/quotes?new=1');
  }

  const filteredSites = sites.filter((s) => !clientId || s.clientId === Number(clientId));

  useEffect(() => {
    if (!clientId) {
      setClientContacts([]);
      return;
    }
    api<{ id: number; name: string; email?: string | null }[]>(`/records/client/${clientId}/contacts`)
      .then(setClientContacts)
      .catch(() => setClientContacts([]));
  }, [clientId]);

  useEffect(() => {
    if (!siteId) {
      setSiteContacts([]);
      return;
    }
    api<{ id: number; name: string; email?: string | null }[]>(`/records/site/${siteId}/contacts`)
      .then(setSiteContacts)
      .catch(() => setSiteContacts([]));
  }, [siteId]);

  const filteredQuotes = useMemo(() => {
    return quotes.filter((qt) => {
      if (status !== 'ALL' && qt.status !== status) return false;
      if (clientFilter && String(qt.client.id) !== clientFilter) return false;
      if (q.trim()) {
        const hay = `${qt.quoteNumber} ${qt.title} ${qt.client.name} ${qt.site.name} ${qt.orderRef || ''}`.toLowerCase();
        if (!hay.includes(q.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [quotes, status, clientFilter, q]);

  async function createQuote(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!clientId || !siteId) {
      setBanner({ type: 'err', text: 'Select a client and site' });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const price = Number(quotedCost) || 0;
      const created = await api<QuoteRow>('/quotes', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || 'Quoted works',
          orderRef: orderRef.trim() || undefined,
          clientId: Number(clientId),
          siteId: Number(siteId),
          category,
          notes,
          lines: [{ description: title.trim() || 'Quoted works', qty: 1, unitPrice: price }],
        }),
      });
      await load();
      setBanner({ type: 'ok', text: `Quote ${created.quoteNumber} created` });
      openDetail(created);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create quote' });
    } finally {
      setBusy(false);
    }
  }

  async function setQuoteStatus(id: number, nextStatus: string) {
    await api(`/quotes/${id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
    await load();
  }

  async function convertQuote(id: number) {
    setBanner(null);
    try {
      const res = await api<{ job: { id: number; jobNumber: number } }>(`/quotes/${id}/convert`, {
        method: 'POST',
      });
      navigate(`/jobs/${res.job.jobNumber}`);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Conversion failed' });
    }
  }

  function insertPrefix(ref: React.RefObject<HTMLTextAreaElement | null>, val: string, setVal: (v: string) => void, prefix: string) {
    const el = ref.current;
    if (!el) {
      setVal(val ? `${val}\n${prefix}` : prefix);
      return;
    }
    const start = el.selectionStart ?? val.length;
    const end = el.selectionEnd ?? val.length;
    const selectedTxt = val.slice(start, end);
    const formatted = (selectedTxt || '')
      .split('\n')
      .map((l, idx) => (prefix === '1. ' ? `${idx + 1}. ${l}` : `${prefix}${l}`))
      .join('\n');
    setVal(val.slice(0, start) + formatted + val.slice(end));
  }

  async function parseWoFile(file: File) {
    const text = await file.text().catch(() => '');
    const res = await api<{
      clientName?: string;
      siteName?: string;
      orderRef?: string;
      title?: string;
      description?: string;
    }>('/jobs/parse-wo', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, content: text.slice(0, 12000) }),
    }).catch(() => null);
    if (!res) return;
    if (res.title) setTitle(res.title);
    if (res.orderRef) setOrderRef(res.orderRef);
    if (res.description) setNotes(res.description);
    if (res.clientName) {
      const match = clients.find((c) => c.name.toLowerCase().includes(res.clientName!.toLowerCase()));
      if (match) {
        setClientId(String(match.id));
        const sm = sites.find((s) => s.clientId === match.id);
        if (sm) setSiteId(String(sm.id));
      }
    }
  }

  if (view === 'new') {
    return (
      <Layout
        title="New quote"
        hideTopBar
        headerActions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                closeTab('new-quote');
                navigate('/quotes');
              }}
              className="ion-btn ion-btn-sm h-10 px-4"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => createQuote()}
              className="ion-btn ion-btn-go ion-btn-sm h-10 px-4"
            >
              <Check className="w-4 h-4" />
              <span>{busy ? 'Creating…' : 'Create quote'}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {banner && <AlertBanner type={banner.type} text={banner.text} />}
          <div>
            <h1 className="m-0 text-[24px] font-extrabold text-[var(--head)] tracking-[-0.4px]">
              New quote <span className="text-[var(--faint)] font-bold">QU-{100 + quotes.length + 1}</span>
            </h1>
            <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
              Upload the client request to fill this in, or type it yourself.
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] gap-4 items-start">
            <div className="space-y-4">
              <section className="ion-card p-6 space-y-4">
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Client and site</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] font-bold text-[var(--head)]">
                      <span>
                        Client <em className="text-[var(--red)] not-italic">*</em>
                      </span>
                      <button type="button" onClick={() => navigate('/clients')} className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer">
                        + New
                      </button>
                    </div>
                    <Dropdown
                      searchable
                      value={clientId}
                      placeholder="Search or choose a client"
                      options={clients.map((c) => ({ value: String(c.id), label: c.name }))}
                      onChange={(val) => {
                        setClientId(val);
                        const firstSite = sites.find((s) => s.clientId === Number(val));
                        setSiteId(firstSite ? String(firstSite.id) : '');
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] font-bold text-[var(--head)]">
                      <span>
                        Site <em className="text-[var(--red)] not-italic">*</em>
                      </span>
                      <button type="button" onClick={() => navigate('/sites')} className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer">
                        + New
                      </button>
                    </div>
                    <Dropdown
                      searchable
                      disabled={!clientId}
                      value={siteId}
                      placeholder={clientId ? 'Choose a site' : 'Choose a client first'}
                      options={filteredSites.map((s) => ({ value: String(s.id), label: s.name }))}
                      onChange={setSiteId}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] font-bold text-[var(--head)]">
                      <span>Client contact</span>
                      <button type="button" onClick={() => navigate('/clients')} className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer">
                        + New
                      </button>
                    </div>
                    <Dropdown
                      disabled={!clientId}
                      value={newClientContact}
                      placeholder={clientId ? 'Choose client contact' : 'Choose a client first'}
                      options={clientContacts.map((c) => ({ value: String(c.id), label: c.name, sub: c.email || undefined }))}
                      onChange={setNewClientContact}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] font-bold text-[var(--head)]">
                      <span>Site contact</span>
                      <button type="button" onClick={() => navigate('/sites')} className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer">
                        + New
                      </button>
                    </div>
                    <Dropdown
                      disabled={!siteId}
                      value={newSiteContact}
                      placeholder={siteId ? 'Choose site contact' : 'Choose a site first'}
                      options={siteContacts.map((c) => ({ value: String(c.id), label: c.name, sub: c.email || undefined }))}
                      onChange={setNewSiteContact}
                    />
                  </div>
                </div>
              </section>

              <section className="ion-card p-6 space-y-4">
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">The quote</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-bold text-[var(--head)]">Quote name</label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Intruder alarm installation"
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-bold text-[var(--head)]">Quote type</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {QUOTE_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setQuoteType(t)}
                          className={`h-[42px] rounded-[12px] border text-[12.5px] font-semibold cursor-pointer ${
                            quoteType === t
                              ? 'border-[var(--lime)] bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold'
                              : 'border-[var(--line)] bg-white text-[var(--head)]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <b className="text-[var(--head)]">Category</b>
                      <span className="text-[11.5px] text-[var(--muted)]">Trade covered</span>
                    </div>
                    <Dropdown
                      value={category}
                      options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                      onChange={setCategory}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <b className="text-[var(--head)]">Client order no.</b>
                      <span className="text-[11.5px] text-[var(--muted)]">PO or WO</span>
                    </div>
                    <input
                      value={orderRef}
                      onChange={(e) => setOrderRef(e.target.value)}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <b className="text-[var(--head)]">Quoted cost</b>
                      <span className="text-[11.5px] text-[var(--muted)]">Optional. Add the detail in Costs later</span>
                    </div>
                    <div className="flex items-center h-[42px] px-3 rounded-[12px] border border-[var(--line)] bg-white">
                      <span className="text-[var(--muted)] font-semibold mr-2">£</span>
                      <input
                        type="number"
                        step="0.01"
                        value={quotedCost}
                        onChange={(e) => setQuotedCost(e.target.value)}
                        className="w-full bg-transparent text-[13.5px] num focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[13px] font-bold text-[var(--head)]">
                    Quoted works description <em className="text-[var(--red)] not-italic">*</em>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => insertPrefix(descRef, notes, setNotes, '• ')} className="chipb">
                      <List className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Bullets</span>
                    </button>
                    <button type="button" onClick={() => insertPrefix(descRef, notes, setNotes, '1. ')} className="chipb">
                      <ListOrdered className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Numbers</span>
                    </button>
                  </div>
                  <textarea
                    ref={descRef}
                    rows={5}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Describe the works to be quoted..."
                    className="w-full p-3.5 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <b className="text-[var(--head)]">Notes for the engineer</b>
                    <span className="text-[11.5px] text-[var(--muted)]">In case a site visit is needed</span>
                  </div>
                  <div className="relative">
                    <textarea
                      rows={3}
                      value={newEngNote}
                      onChange={(e) => setNewEngNote(e.target.value)}
                      className={`w-full p-3 rounded-[12px] border text-[13px] focus:outline-none ${
                        newEngImp ? 'border-[#EBCB8E] bg-[#FFF8EC]' : 'border-[var(--line)] bg-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setNewEngImp((v) => !v)}
                      className={`chipb absolute right-2 bottom-2 ${newEngImp ? 'border-[#EBCB8E] bg-[#FFF2DD] text-[var(--amberInk)]' : ''}`}
                    >
                      Important
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <b className="text-[var(--head)]">Internal notes</b>
                    <span className="text-[11.5px] text-[var(--muted)]">Office staff only. Never shown to engineers or clients</span>
                  </div>
                  <textarea
                    rows={3}
                    value={newIntNote}
                    onChange={(e) => setNewIntNote(e.target.value)}
                    className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] focus:outline-none focus:border-[var(--limeDeep)]"
                  />
                </div>
              </section>

              {/* Assets */}
              <section className="ion-card p-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Assets</h2>
                  <p className="m-0 text-[12.5px] text-[var(--muted)]">
                    Optional. Add them if this quote is for specific assets. Opens by itself for a PPM quote.
                  </p>
                </div>
                <button type="button" onClick={() => navigate('/assets')} className="ion-btn ion-btn-sm shrink-0">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add assets</span>
                </button>
              </section>

              {/* Schedule */}
              <section className="ion-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Schedule</h2>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={newNoSiteVisit}
                      onClick={() => setSchedOpen(true)}
                      className="ion-btn ion-btn-sm disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Schedule</span>
                    </button>
                    <button
                      type="button"
                      disabled={newNoSiteVisit}
                      onClick={() => setSchedOpen(true)}
                      className="ion-btn ion-btn-sm disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <FileText className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Site visit request</span>
                    </button>
                    <button
                      type="button"
                      disabled={newNoSiteVisit}
                      className="ion-btn ion-btn-sm disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Mail className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>ETA</span>
                    </button>
                  </div>
                </div>
                <label className="flex items-start gap-3 p-3.5 rounded-[14px] bg-[var(--soft)] border border-[var(--line2)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newNoSiteVisit}
                    onChange={(e) => setNewNoSiteVisit(e.target.checked)}
                    className="mt-0.5 accent-[var(--limeDeep)] w-4 h-4"
                  />
                  <div className="text-xs">
                    <b className="text-[var(--head)] block text-[13px]">No site visit needed</b>
                    <span className="text-[var(--muted)]">Not scheduled. Untick to book an engineer for a site visit.</span>
                  </div>
                </label>
              </section>

              {/* Documents */}
              <section className="ion-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Documents</h2>
                    <p className="m-0 text-[12.5px] text-[var(--muted)]">Includes photos and forms from the engineer app.</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button type="button" onClick={() => newSapRef.current?.click()} className="ion-btn ion-btn-sm">
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Add Site Audit Pro</span>
                    </button>
                    <button type="button" onClick={() => newDocRef.current?.click()} className="ion-btn ion-btn-sm">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Upload</span>
                    </button>
                    <input
                      ref={newSapRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []).map((f, i) => ({ id: Date.now() + i, name: f.name }));
                        setNewDocs((prev) => [...prev, ...files]);
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={newDocRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []).map((f, i) => ({ id: Date.now() + i, name: f.name }));
                        setNewDocs((prev) => [...prev, ...files]);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
                {newDocs.length === 0 ? (
                  <div className="docsempty">No documents yet. Upload files, or they arrive here from the engineer app and WhatsApp.</div>
                ) : (
                  <div className="space-y-1.5">
                    {newDocs.map((d) => (
                      <div key={d.id} className="p-2.5 rounded-[12px] border border-[var(--line2)] bg-white text-xs font-semibold text-[var(--head)]">
                        {d.name}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Bottom Cancel / Create quote */}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    closeTab('new-quote');
                    navigate('/quotes');
                  }}
                  className="ion-btn ion-btn-sm h-10 px-4"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => createQuote()}
                  className="ion-btn ion-btn-go ion-btn-sm h-10 px-4"
                >
                  <Check className="w-4 h-4" />
                  <span>{busy ? 'Creating…' : 'Create quote'}</span>
                </button>
              </div>
            </div>

            <section className="ion-card p-5 space-y-3 xl:sticky xl:top-5">
              <div
                onClick={() => woInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) parseWoFile(f);
                }}
                className="p-8 rounded-[16px] border-2 border-dashed border-[var(--limeLine)] bg-[var(--limeSoft)]/55 text-center space-y-2 cursor-pointer hover:bg-[var(--limeSoft)]"
              >
                <span className="w-11 h-11 rounded-xl bg-white border border-[var(--limeLine)] inline-flex items-center justify-center text-[var(--limeInk)]">
                  <Upload className="w-5 h-5" />
                </span>
                <div className="text-[15px] font-bold text-[var(--head)]">Upload the works order, PO or email</div>
                <p className="m-0 text-[12.5px] text-[var(--muted)]">
                  Drag a PDF or saved email (.eml) here, or <span className="underline text-[var(--limeInk)] font-semibold">choose a file</span>. We&apos;ll read it and fill in the quote.
                </p>
                <input
                  ref={woInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) parseWoFile(f);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[var(--muted)]">Try one of ION&apos;s real examples</div>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLES.map((sp) => (
                    <button
                      key={sp.label}
                      type="button"
                      onClick={() => {
                        setTitle(sp.title);
                        setOrderRef(sp.orderRef);
                        setNotes(sp.desc);
                        const mc = clients.find((c) => c.name.toLowerCase().includes(sp.client.toLowerCase())) || clients[0];
                        if (mc) {
                          setClientId(String(mc.id));
                          const ms = sites.find((s) => s.clientId === mc.id);
                          if (ms) setSiteId(String(ms.id));
                        }
                      }}
                      className="px-2.5 py-1 rounded-full bg-[var(--limeSoft)] border border-[var(--limeLine)] text-[11.5px] font-bold text-[var(--limeInk)] cursor-pointer hover:bg-[var(--lime)]/20"
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      </Layout>
    );
  }

  if (view === 'detail' && activeQuote) {
    const sm = QUOTE_STATUS_META[activeQuote.status] || QUOTE_STATUS_META.DRAFT;
    const acts = quoteActs[activeQuote.id] || [];
    return (
      <Layout
        title={activeQuote.quoteNumber}
        hideTopBar
        headerActions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                closeTab('new-quote');
                navigate('/quotes');
              }}
              className="ion-btn ion-btn-sm h-10 px-4"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await api(`/quotes/${activeQuote.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ notes: detDesc }),
                });
                await load();
                setBanner({ type: 'ok', text: 'Quote saved' });
              }}
              className="ion-btn ion-btn-sm h-10 px-4"
            >
              <Check className="w-4 h-4" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await api(`/quotes/${activeQuote.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ notes: detDesc }),
                });
                await load();
                closeTab(`quote-${activeQuote.quoteNumber}`);
                navigate('/quotes');
              }}
              className="ion-btn ion-btn-go ion-btn-sm h-10 px-4"
            >
              Save and close
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {banner && <AlertBanner type={banner.type} text={banner.text} />}

          <section className="ion-card">
            {editModalOpen ? (
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Job details</h2>
                  <button
                    type="button"
                    onClick={async () => {
                      await api(`/quotes/${activeQuote.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                          title: activeQuote.title,
                          orderRef: activeQuote.orderRef,
                          category: activeQuote.category,
                        }),
                      }).catch(() => null);
                      setEditModalOpen(false);
                      await load();
                    }}
                    className="ion-btn ion-btn-go ion-btn-sm h-9 px-4"
                  >
                    <Check className="w-4 h-4" />
                    <span>Done</span>
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] font-bold text-[var(--head)]">
                      <span>Client <em className="text-[var(--red)] not-italic">*</em></span>
                      <span className="flex items-center gap-3 text-xs font-bold text-[var(--limeInk)]">
                        <button type="button" onClick={() => navigate('/clients')} className="hover:underline cursor-pointer">Edit</button>
                        <button type="button" onClick={() => navigate('/clients')} className="hover:underline cursor-pointer">+ New</button>
                      </span>
                    </div>
                    <Dropdown
                      searchable
                      value={String(activeQuote.client.id)}
                      options={clients.map((c) => ({ value: String(c.id), label: c.name }))}
                      onChange={(val) => {
                        const c = clients.find((x) => String(x.id) === val);
                        if (!c) return;
                        setQuotes((prev) => prev.map((x) => (x.id === activeQuote.id ? { ...x, client: c } : x)));
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] font-bold text-[var(--head)]">
                      <span>Site <em className="text-[var(--red)] not-italic">*</em></span>
                      <span className="flex items-center gap-3 text-xs font-bold text-[var(--limeInk)]">
                        <button type="button" onClick={() => navigate(`/sites/${activeQuote.site.id}`)} className="hover:underline cursor-pointer">Edit</button>
                        <button type="button" onClick={() => navigate('/sites')} className="hover:underline cursor-pointer">+ New</button>
                      </span>
                    </div>
                    <Dropdown
                      searchable
                      value={String(activeQuote.site.id)}
                      options={sites
                        .filter((st) => st.clientId === activeQuote.client.id)
                        .map((st) => ({
                          value: String(st.id),
                          label: [st.name, st.address, st.postcode].filter(Boolean).join(', '),
                        }))}
                      onChange={(val) => {
                        const st = sites.find((x) => String(x.id) === val);
                        if (!st) return;
                        setQuotes((prev) => prev.map((x) => (x.id === activeQuote.id ? { ...x, site: st } : x)));
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-bold text-[var(--head)]">Quote name</label>
                    <input
                      value={activeQuote.title}
                      onChange={(e) =>
                        setQuotes((prev) => prev.map((x) => (x.id === activeQuote.id ? { ...x, title: e.target.value } : x)))
                      }
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-bold text-[var(--head)]">Quote type</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {QUOTE_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setQuoteType(t)}
                          className={`h-[42px] rounded-[12px] border text-[12.5px] font-semibold cursor-pointer ${
                            quoteType === t
                              ? 'border-[var(--lime)] bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold'
                              : 'border-[var(--line)] bg-white text-[var(--head)]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <b className="text-[var(--head)]">Category</b>
                      <span className="text-[11.5px] text-[var(--muted)]">Trade covered</span>
                    </div>
                    <Dropdown
                      value={activeQuote.category}
                      options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                      onChange={(val) =>
                        setQuotes((prev) => prev.map((x) => (x.id === activeQuote.id ? { ...x, category: val } : x)))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <b className="text-[var(--head)]">Client order no.</b>
                      <span className="text-[11.5px] text-[var(--muted)]">PO or WO</span>
                    </div>
                    <input
                      value={activeQuote.orderRef || ''}
                      onChange={(e) =>
                        setQuotes((prev) => prev.map((x) => (x.id === activeQuote.id ? { ...x, orderRef: e.target.value } : x)))
                      }
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)]"
                    />
                  </div>
                </div>
              </div>
            ) : (
            <div className="p-5 pb-4 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-[260px] flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-[#F0EBFA] text-[#5A4596] font-bold">Quote</span>
                  <span className="font-extrabold text-[var(--head)] num text-[13.5px]">{activeQuote.quoteNumber}</span>
                  <span className="text-[var(--muted)] font-semibold">{activeQuote.category}</span>
                </div>
                <h1 className="m-0 text-[22px] font-extrabold text-[var(--head)] tracking-[-0.4px]">{activeQuote.title}</h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--ink)]">
                  <b className="text-[var(--head)]">{activeQuote.client.name}</b>
                  <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                    <MapPin className="w-3.5 h-3.5" />
                    {activeQuote.site.name}
                    {activeQuote.site.postcode ? `, ${activeQuote.site.postcode}` : ''}
                  </span>
                  <span className="text-[var(--muted)]">
                    Order no. <b className="num text-[var(--head)]">{activeQuote.orderRef || 'Add PO no.'}</b>
                  </span>
                </div>
                <div className="text-[12.5px] text-[var(--muted)]">
                  Value <b className="num text-[var(--head)] ml-1">{formatGBP(activeQuote.total)}</b>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 h-11 px-4 rounded-full border border-[var(--line)] bg-[var(--soft)]/80 relative q-pop-wrap">
                  <span className="text-[12px] font-semibold text-[var(--muted)]">Status</span>
                  <button
                    type="button"
                    onClick={() => setDetStatusOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[12.5px] font-bold cursor-pointer"
                    style={{ background: sm.bg, color: sm.ink }}
                  >
                    <i className="w-2 h-2 rounded-full" style={{ background: sm.color }} />
                    <span>{sm.label}</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                  </button>
                  {detStatusOpen && (
                    <div className="absolute left-0 top-[calc(100%+8px)] z-50 w-48 p-2 rounded-[16px] bg-white border border-[var(--line)] shadow-[0_14px_34px_rgba(0,0,0,0.14)] flex flex-col gap-0.5">
                      {Object.entries(QUOTE_STATUS_META).map(([sk, meta]) => (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => {
                            setDetStatusOpen(false);
                            setQuoteStatus(activeQuote.id, sk);
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-[10px] hover:bg-[var(--soft)] cursor-pointer"
                        >
                          <span
                            className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[12px] font-bold"
                            style={{ background: meta.bg, color: meta.ink }}
                          >
                            <i className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
                            {meta.label}
                          </span>
                          {activeQuote.status === sk && <Check className="w-4 h-4 text-[var(--head)]" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSendModalOpen(true)}
                  className="ion-btn ion-btn-go h-11 px-4"
                >
                  <Mail className="w-4 h-4" />
                  <span>{activeQuote.status === 'DRAFT' ? 'Send quote' : 'Send revised quote'}</span>
                </button>

                <button type="button" onClick={() => setEditModalOpen(true)} className="ion-btn h-11 px-4">
                  <Edit3 className="w-4 h-4" />
                  <span>Edit</span>
                </button>

                <div className="relative q-pop-wrap">
                  <button
                    type="button"
                    onClick={() => setDetMoreOpen((v) => !v)}
                    className="w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--soft)] flex items-center justify-center cursor-pointer hover:bg-[var(--limeSoft)]"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                  {detMoreOpen && (
                    <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-48 p-2 rounded-[18px] bg-white border border-[var(--line)] shadow-[0_14px_34px_rgba(0,0,0,0.14)] flex flex-col gap-0.5">
                      {!activeQuote.convertedJobId && (
                        <button
                          type="button"
                          onClick={() => {
                            setDetMoreOpen(false);
                            convertQuote(activeQuote.id);
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-[12px] text-[13.5px] font-semibold text-[var(--head)] hover:bg-[var(--soft)] cursor-pointer"
                        >
                          Convert to job
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDetMoreOpen(false);
                          setQuoteStatus(activeQuote.id, 'CONVERTED');
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-[12px] text-[13.5px] font-semibold text-[var(--head)] hover:bg-[var(--soft)] cursor-pointer"
                      >
                        Archive quote
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDetMoreOpen(false);
                          setQuoteStatus(activeQuote.id, 'DECLINED');
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-[12px] text-[13.5px] font-semibold text-[var(--redInk)] hover:bg-[var(--redSoft)] cursor-pointer"
                      >
                        Mark declined
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            )}

            <div className="flex items-center gap-6 px-6 border-t border-[var(--line2)]">
              {[
                { key: 'quote' as const, label: 'Quote', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
                { key: 'schedule' as const, label: 'Schedule', icon: <Calendar className="w-3.5 h-3.5" /> },
                {
                  key: 'costs' as const,
                  label: 'Costs',
                  icon: <Receipt className="w-3.5 h-3.5" />,
                  badge: formatGBP(activeQuote.total),
                },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => (t.key === 'schedule' ? setSchedOpen(true) : setDetailTab(t.key))}
                  className={`inline-flex items-center gap-2 py-3 text-[13.5px] font-bold border-b-2 cursor-pointer ${
                    detailTab === t.key ? 'border-[var(--limeDeep)] text-[var(--head)]' : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge && <span className="text-[12px] font-semibold text-[var(--muted)] num">{t.badge}</span>}
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
            <div className="space-y-4 min-w-0">
              {detailTab === 'quote' && (
                <>
                  <section className="ion-card p-6">
                    <div className="grid lg:grid-cols-2 gap-5">
                      <div className="space-y-2.5">
                        <label className="text-[13px] font-bold text-[var(--head)] block">Quoted works description</label>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => insertPrefix(detDescRef, detDesc, setDetDesc, '• ')} className="chipb">
                            <List className="w-3.5 h-3.5 text-[var(--muted)]" />
                            <span>Bullets</span>
                          </button>
                          <button type="button" onClick={() => insertPrefix(detDescRef, detDesc, setDetDesc, '1. ')} className="chipb">
                            <ListOrdered className="w-3.5 h-3.5 text-[var(--muted)]" />
                            <span>Numbers</span>
                          </button>
                        </div>
                        <textarea
                          ref={detDescRef}
                          rows={6}
                          value={detDesc}
                          onChange={(e) => setDetDesc(e.target.value)}
                          className="w-full p-3.5 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px] leading-relaxed focus:outline-none focus:border-[var(--limeDeep)]"
                        />
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[13px]">
                            <b className="text-[var(--head)]">Notes for the engineer</b>
                            <span className="text-[11.5px] text-[var(--muted)]">Shown on the mobile app</span>
                          </div>
                          <div className="relative">
                            <textarea
                              rows={3}
                              value={detEngNote}
                              onChange={(e) => setDetEngNote(e.target.value)}
                              placeholder="Add a note for the engineer"
                              className={`w-full p-3 rounded-[12px] border text-[13px] focus:outline-none ${
                                detEngImp ? 'border-[#EBCB8E] bg-[#FFF8EC]' : 'border-[var(--line)] bg-white'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => setDetEngImp((v) => !v)}
                              className={`chipb absolute right-2 bottom-2 ${detEngImp ? 'border-[#EBCB8E] bg-[#FFF2DD] text-[var(--amberInk)]' : ''}`}
                            >
                              Important
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[13px]">
                            <b className="text-[var(--head)]">Internal notes</b>
                            <span className="text-[11.5px] text-[var(--muted)]">Office only</span>
                          </div>
                          <textarea
                            rows={3}
                            value={detIntNote}
                            onChange={(e) => setDetIntNote(e.target.value)}
                            placeholder="Add an internal note"
                            className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="ion-card p-5 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Assets</h2>
                      <p className="m-0 text-[12.5px] text-[var(--muted)]">None on this quote.</p>
                    </div>
                    <button type="button" onClick={() => navigate('/assets')} className="ion-btn ion-btn-sm">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add assets</span>
                    </button>
                  </section>

                  <div className="grid lg:grid-cols-2 gap-4 items-start">
                    <section className="ion-card p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Schedule</h2>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={noSiteVisit}
                            onClick={() => setSchedOpen(true)}
                            className="ion-btn ion-btn-sm disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <Calendar className="w-3.5 h-3.5 text-[var(--muted)]" />
                            <span>Schedule</span>
                          </button>
                          <button
                            type="button"
                            disabled={noSiteVisit}
                            onClick={() => setSchedOpen(true)}
                            className="ion-btn ion-btn-sm disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <FileText className="w-3.5 h-3.5 text-[var(--muted)]" />
                            <span>Site visit request</span>
                          </button>
                          <button
                            type="button"
                            disabled={noSiteVisit}
                            onClick={() => setSendModalOpen(true)}
                            className="ion-btn ion-btn-sm disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <Mail className="w-3.5 h-3.5 text-[var(--muted)]" />
                            <span>ETA</span>
                          </button>
                        </div>
                      </div>
                      <label className="flex items-start gap-3 p-3.5 rounded-[14px] bg-[var(--soft)] border border-[var(--line2)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noSiteVisit}
                          onChange={(e) => setNoSiteVisit(e.target.checked)}
                          className="mt-0.5 accent-[var(--limeDeep)] w-4 h-4"
                        />
                        <div className="text-xs">
                          <b className="text-[var(--head)] block text-[13px]">No site visit needed</b>
                          <span className="text-[var(--muted)]">Not scheduled. Untick to book an engineer for a site visit.</span>
                        </div>
                      </label>
                    </section>

                    <section className="ion-card p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Documents</h2>
                          <p className="m-0 text-[12.5px] text-[var(--muted)]">Includes photos and forms from the engineer app.</p>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button type="button" onClick={() => qSapRef.current?.click()} className="ion-btn ion-btn-sm">
                            <ShieldCheck className="w-3.5 h-3.5 text-[var(--muted)]" />
                            <span>Add Site Audit Pro</span>
                          </button>
                          <button type="button" onClick={() => qDocRef.current?.click()} className="ion-btn ion-btn-sm">
                            <Plus className="w-3.5 h-3.5" />
                            <span>Upload</span>
                          </button>
                          <input
                            ref={qSapRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []).map((f, i) => ({ id: Date.now() + i, name: f.name }));
                              setQuoteDocs((prev) => [...prev, ...files]);
                              e.target.value = '';
                            }}
                          />
                          <input
                            ref={qDocRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []).map((f, i) => ({ id: Date.now() + i, name: f.name }));
                              setQuoteDocs((prev) => [...prev, ...files]);
                              e.target.value = '';
                            }}
                          />
                        </div>
                      </div>
                      {quoteDocs.length === 0 ? (
                        <div className="docsempty">No documents yet. Upload files, or they arrive here from the engineer app and WhatsApp.</div>
                      ) : (
                        <div className="space-y-1.5">
                          {quoteDocs.map((d) => (
                            <div key={d.id} className="flex items-center justify-between p-2.5 rounded-[12px] border border-[var(--line2)] bg-white text-xs font-semibold text-[var(--head)]">
                              <span>{d.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Site history */}
                  {(() => {
                    const hq = historyQuery.trim().toLowerCase();
                    const filteredHistory = siteHistory.filter((hj) => {
                      if (!hq) return true;
                      const hay = `${hj.jobNumber} ${hj.name} ${hj.category} ${hj.assignments?.map((a) => a.engineer.name).join(' ') || ''}`.toLowerCase();
                      return hay.includes(hq);
                    });
                    return (
                      <section className="ion-card p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div>
                            <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Site history</h2>
                            <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
                              {siteHistory.length} other job{siteHistory.length === 1 ? '' : 's'} at {activeQuote.site.name}. Engineers see this in the app.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 px-3 h-10 rounded-full border border-[var(--line)] bg-white min-w-[210px]">
                            <Search className="w-4 h-4 text-[var(--muted)]" />
                            <input
                              type="text"
                              value={historyQuery}
                              onChange={(e) => setHistoryQuery(e.target.value)}
                              placeholder="Search history"
                              className="w-full bg-transparent text-[13px] focus:outline-none"
                            />
                          </div>
                        </div>

                        {filteredHistory.length === 0 ? (
                          <div className="p-5 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[14px]">
                            No other jobs recorded at this site.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="ion-table text-xs">
                              <thead>
                                <tr>
                                  <th>Date ↓</th>
                                  <th>Job</th>
                                  <th>Engineer and notes</th>
                                  <th>Status</th>
                                  <th />
                                </tr>
                              </thead>
                              <tbody>
                                {filteredHistory.map((hj) => {
                                  const engNames = hj.assignments?.map((a) => a.engineer.name).join(', ') || '—';
                                  return (
                                    <tr key={hj.id} onClick={() => navigate(`/jobs/${hj.jobNumber}`)} className="cursor-pointer">
                                      <td className="num text-[var(--muted)] whitespace-nowrap">
                                        {new Date(hj.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                                      </td>
                                      <td>
                                        <div className="flex items-center gap-2">
                                          <TypeBadge type={hj.type} />
                                          <b className="num text-[var(--head)]">{hj.jobNumber}</b>
                                          <span className="font-semibold text-[var(--head)]">{hj.name}</span>
                                        </div>
                                      </td>
                                      <td className="text-[var(--muted)]">{engNames}</td>
                                      <td>
                                        <StatusBadge status={hj.status} />
                                      </td>
                                      <td className="text-right text-[var(--muted)] font-bold">›</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </section>
                    );
                  })()}
                </>
              )}

              {detailTab === 'schedule' && (
                <section className="ion-card p-6 space-y-3">
                  <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Site visit schedule</h2>
                  <p className="m-0 text-[13px] text-[var(--muted)]">
                    Convert this quote to a job when accepted, or book a site survey from the Schedule page.
                  </p>
                  <div className="flex gap-2">
                    <Button onClick={() => navigate('/schedule')}>Open schedule</Button>
                    {!activeQuote.convertedJobId && (
                      <Button variant="secondary" onClick={() => convertQuote(activeQuote.id)}>
                        <ArrowRightCircle className="w-4 h-4" />
                        Convert to job
                      </Button>
                    )}
                  </div>
                </section>
              )}

              {detailTab === 'costs' && (() => {
                const qLines = quoteCostLines[activeQuote.id] || [];
                const updateLines = (next: JobCostLine[]) => {
                  setQuoteCostLines((prev) => ({ ...prev, [activeQuote.id]: next }));
                  const net = next
                    .filter((x) => x.kind !== 'nonbillable')
                    .reduce((sum, x) => sum + Number(x.qty || 0) * Number(x.unitSell || 0), 0);
                  setQuotes((prev) => prev.map((x) => (x.id === activeQuote.id ? { ...x, total: Number(net.toFixed(2)) } : x)));
                };
                return (
                  <JobCostsTab
                    job={{
                      id: -activeQuote.id,
                      jobNumber: 0,
                      type: 'QUOTE',
                      status: 'NEW',
                      name: activeQuote.title,
                      category: activeQuote.category,
                      clientId: activeQuote.client.id,
                      siteId: activeQuote.site.id,
                      priority: 3,
                      value: activeQuote.total,
                      ramsRequired: false,
                      ramsSent: false,
                      autoLogged: false,
                      awaitingPo: false,
                      extraWorks: false,
                      returnVisit: false,
                      whatsappGroup: false,
                      createdAt: activeQuote.createdAt,
                      updatedAt: activeQuote.createdAt,
                      client: activeQuote.client,
                      site: activeQuote.site,
                      assignments: [],
                      costLines: qLines,
                    }}
                    stockItems={stockItems}
                    onReload={() => {}}
                    onRequestPo={() => setPreviewQuoteOpen(true)}
                    onRaiseInvoice={() => setSendModalOpen(true)}
                    onPreviewQuote={() => setPreviewQuoteOpen(true)}
                    onSendQuote={() => setSendModalOpen(true)}
                    quoteDesc={detDesc}
                    onChangeQuoteDesc={setDetDesc}
                    quoteIntNote={detIntNote}
                    onChangeQuoteIntNote={setDetIntNote}
                    onPreviewAtt={() => {}}
                    onCustomAddLine={(line) => {
                      updateLines([
                        ...qLines,
                        {
                          id: Date.now() + Math.floor(Math.random() * 1000),
                          jobId: -activeQuote.id,
                          sortOrder: qLines.length,
                          kind: 'quote',
                          description: line.description,
                          qty: line.qty,
                          unitCost: line.unitCost,
                          markupPct: line.markupPct,
                          unitSell: line.unitSell,
                          vatCode: 'std',
                          stockItemId: line.stockItemId,
                          tbc: false,
                        },
                      ]);
                    }}
                    onCustomPatchLine={(lineId, body) => {
                      updateLines(
                        qLines.map((x) => {
                          if (x.id !== lineId) return x;
                          const uc = body.unitCost !== undefined ? Number(body.unitCost) : x.unitCost;
                          const mk = body.markupPct !== undefined ? Number(body.markupPct) : x.markupPct;
                          const us =
                            body.unitSell !== undefined
                              ? Number(body.unitSell)
                              : body.unitCost !== undefined || body.markupPct !== undefined
                                ? Number((uc * (1 + mk / 100)).toFixed(2))
                                : x.unitSell;
                          return {
                            ...x,
                            ...(body.kind !== undefined ? { kind: String(body.kind) === 'item' ? 'quote' : String(body.kind) } : {}),
                            ...(body.description !== undefined ? { description: String(body.description) } : {}),
                            ...(body.qty !== undefined ? { qty: Number(body.qty) } : {}),
                            ...(body.vatCode !== undefined ? { vatCode: String(body.vatCode) } : {}),
                            unitCost: uc,
                            markupPct: mk,
                            unitSell: us,
                          };
                        }),
                      );
                    }}
                    onCustomDeleteLine={(line) => updateLines(qLines.filter((x) => x.id !== line.id))}
                    onCustomReorderLines={(ids) => {
                      const byId = new Map(qLines.map((x) => [x.id, x]));
                      updateLines(ids.map((id) => byId.get(id)!).filter(Boolean));
                    }}
                  />
                );
              })()}
            </div>

            <JobActivityPanel
              activities={acts}
              onEmailClient={() => setSendModalOpen(true)}
              onAddNote={(text) => {
                setQuoteActs((prev) => ({
                  ...prev,
                  [activeQuote.id]: [
                    {
                      id: Date.now(),
                      jobId: activeQuote.id,
                      actorName: 'Office',
                      kind: 'note',
                      message: text,
                      createdAt: new Date().toISOString(),
                    },
                    ...(prev[activeQuote.id] || []),
                  ],
                }));
              }}
            />
          </div>
        </div>

        <EmailClientModal
          open={sendModalOpen}
          mode="quote"
          quoteNumber={activeQuote.quoteNumber}
          isRevised={activeQuote.status !== 'DRAFT'}
          quoteDocs={quoteDocs}
          onPreviewQuote={() => setPreviewQuoteOpen(true)}
          job={{
            id: -activeQuote.id,
            jobNumber: 0,
            type: 'QUOTE',
            status: 'NEW',
            name: activeQuote.title,
            category: activeQuote.category,
            clientId: activeQuote.client.id,
            siteId: activeQuote.site.id,
            priority: 3,
            value: activeQuote.total,
            orderRef: activeQuote.orderRef,
            ramsRequired: false,
            ramsSent: false,
            autoLogged: false,
            awaitingPo: false,
            extraWorks: false,
            returnVisit: false,
            whatsappGroup: false,
            createdAt: activeQuote.createdAt,
            updatedAt: activeQuote.createdAt,
            client: activeQuote.client,
            site: activeQuote.site,
            assignments: [],
          }}
          onClose={() => setSendModalOpen(false)}
          onSent={async (msg) => {
            setSendModalOpen(false);
            await setQuoteStatus(activeQuote.id, 'SENT');
            setBanner({ type: 'ok', text: msg });
          }}
        />

      </Layout>
    );
  }

  const sentQuotes = quotes.filter((x) => x.status === 'SENT');
  const sentTotal = sentQuotes.reduce((s, x) => s + Number(x.total || 0), 0);
  const draftCount = quotes.filter((x) => x.status === 'DRAFT').length;
  const expiredCount = quotes.filter((x) => x.validUntil && new Date(x.validUntil).getTime() < Date.now()).length;

  return (
    <Layout title="Quotes">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <section className="attn">
          <div className="att" onClick={() => setStatus('SENT')}>
            <span className="bar" />
            <span className="n num">{sentQuotes.length}</span>
            <span className="l">
              Awaiting a reply
              <small>Sent to the client, {formatGBP(sentTotal)}</small>
            </span>
          </div>
          <div className="att" onClick={() => setStatus('DRAFT')}>
            <span className="bar" />
            <span className="n num">{draftCount}</span>
            <span className="l">
              Drafts
              <small>Not sent yet</small>
            </span>
          </div>
          <div className="att amber" onClick={() => setStatus('SENT')}>
            <span className="bar" />
            <span className="n num">{expiredCount}</span>
            <span className="l">
              Expiring or expired
              <small>Valid for 30 days from sending</small>
            </span>
          </div>
          <Button onClick={openNewQuote} className="ml-auto h-12 px-[22px]">
            <Plus className="w-4 h-4" />
            <span>New quote</span>
          </Button>
        </section>

        <div className="ion-card">
          <div className="ion-tabs">
            {QUOTE_STATUS_TABS.map((sKey) => {
              const cnt = sKey === 'ALL' ? quotes.length : quotes.filter((x) => x.status === sKey).length;
              const meta = sKey === 'ALL' ? null : QUOTE_STATUS_META[sKey];
              return (
                <button
                  key={sKey}
                  type="button"
                  onClick={() => setStatus(sKey)}
                  className={`ion-tab ${status === sKey ? 'on' : ''}`}
                >
                  {meta && <i className="w-2 h-2 rounded-full" style={{ background: meta.color }} />}
                  <span>{sKey === 'ALL' ? 'All' : meta?.label}</span>
                  <span className="text-[11.5px] text-[var(--muted)] num">{cnt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-b border-[var(--line2)]">
            <div className="seg">
              {TYPE_FILTERS.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTypeFilter(tf)}
                  className={typeFilter === tf ? 'on' : ''}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <Dropdown
                size="sm"
                className="w-[180px]"
                value={clientFilter}
                placeholder="All clients"
                options={[
                  { value: '', label: 'All clients' },
                  ...clients.map((c) => ({ value: String(c.id), label: c.name })),
                ]}
                onChange={setClientFilter}
              />
              <SearchInput value={q} onChange={setQ} placeholder="Search" className="w-56" />
              <Button
                variant="secondary"
                onClick={() => {
                  const list = selected.size > 0 ? filteredQuotes.filter((qt) => selected.has(qt.id)) : filteredQuotes;
                  exportToCsv(
                    `ionfm-quotes-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Quote #', 'Title', 'Client', 'Site', 'Order No', 'Status', 'Total GBP'],
                    list.map((qt) => [
                      qt.quoteNumber,
                      qt.title,
                      qt.client.name,
                      qt.site.name,
                      qt.orderRef || '',
                      qt.status,
                      qt.total.toFixed(2),
                    ]),
                  );
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export{selected.size > 0 ? ` (${selected.size})` : ''}</span>
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading quotes...</div>
          ) : filteredQuotes.length === 0 ? (
            <EmptyState message="No quotes match" sub="Create a quote to price remedial or project works." />
          ) : (
            <div className="overflow-x-auto">
              <table className="ion-table text-xs">
                <thead>
                  <tr>
                    <th className="w-9">
                      <input
                        type="checkbox"
                        checked={selected.size === filteredQuotes.length && filteredQuotes.length > 0}
                        onChange={() =>
                          setSelected(
                            selected.size === filteredQuotes.length ? new Set() : new Set(filteredQuotes.map((x) => x.id)),
                          )
                        }
                        className="rounded accent-[var(--lime)]"
                      />
                    </th>
                    <th>Type</th>
                    <th>Quote ↓</th>
                    <th>Client and site</th>
                    <th>Order no.</th>
                    <th className="text-right">Value</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filteredQuotes.map((qt) => {
                    const sm = QUOTE_STATUS_META[qt.status] || QUOTE_STATUS_META.DRAFT;
                    return (
                      <tr key={qt.id} onClick={() => openDetail(qt)} className="cursor-pointer">
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selected.has(qt.id)}
                            onChange={() =>
                              setSelected((prev) => {
                                const next = new Set(prev);
                                if (next.has(qt.id)) next.delete(qt.id);
                                else next.add(qt.id);
                                return next;
                              })
                            }
                            className="rounded accent-[var(--lime)]"
                          />
                        </td>
                        <td>
                          <span className="px-2 py-0.5 rounded-md bg-[#E3EEF8] text-[#24527F] text-[11px] font-bold">
                            {qt.category}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <b className="num text-[var(--head)]">{qt.quoteNumber}</b>
                            <span className="font-semibold text-[var(--head)]">{qt.title}</span>
                          </div>
                        </td>
                        <td>
                          <div className="font-bold text-[var(--head)]">{qt.client.name}</div>
                          <div className="text-[11.5px] text-[var(--muted)]">{qt.site.name}</div>
                        </td>
                        <td className="num font-semibold text-[var(--head)]">{qt.orderRef || '—'}</td>
                        <td className="text-right font-bold text-[var(--head)] num">{formatGBP(qt.total)}</td>
                        <td onClick={(e) => e.stopPropagation()} className="relative q-pop-wrap">
                          <button
                            type="button"
                            onClick={() => setRowStatusId(rowStatusId === qt.id ? null : qt.id)}
                            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[12px] font-bold cursor-pointer"
                            style={{ background: sm.bg, color: sm.ink }}
                          >
                            <i className="w-1.5 h-1.5 rounded-full" style={{ background: sm.color }} />
                            <span>{sm.label}</span>
                            <ChevronDown className="w-3 h-3 opacity-75" />
                          </button>
                          {rowStatusId === qt.id && (
                            <div className="absolute left-0 top-[calc(100%+4px)] z-50 w-44 p-1.5 rounded-[14px] bg-white border border-[var(--line)] shadow-[0_12px_30px_rgba(0,0,0,0.14)] flex flex-col gap-0.5">
                              {Object.entries(QUOTE_STATUS_META).map(([sk, meta]) => (
                                <button
                                  key={sk}
                                  type="button"
                                  onClick={() => {
                                    setRowStatusId(null);
                                    setQuoteStatus(qt.id, sk);
                                  }}
                                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-[9px] hover:bg-[var(--soft)] cursor-pointer"
                                >
                                  <span
                                    className="inline-flex items-center gap-1.5 h-6 px-2 rounded-full text-[11.5px] font-bold"
                                    style={{ background: meta.bg, color: meta.ink }}
                                  >
                                    <i className="w-1.5 h-1.5 rounded-full" style={{ background: meta.color }} />
                                    {meta.label}
                                  </span>
                                  {qt.status === sk && <Check className="w-3.5 h-3.5" />}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="num text-[var(--muted)]">{formatDateShort(qt.createdAt)}</td>
                        <td onClick={(e) => e.stopPropagation()} className="text-right relative q-pop-wrap">
                          <button
                            type="button"
                            onClick={() => setRowMenuId(rowMenuId === qt.id ? null : qt.id)}
                            className="w-8 h-8 rounded-full hover:bg-[var(--soft)] inline-flex items-center justify-center cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4 text-[var(--muted)]" />
                          </button>
                          {rowMenuId === qt.id && (
                            <div className="absolute right-0 top-[calc(100%+4px)] z-50 w-44 p-1.5 rounded-[14px] bg-white border border-[var(--line)] shadow-[0_12px_30px_rgba(0,0,0,0.14)] flex flex-col gap-0.5 text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setRowMenuId(null);
                                  openDetail(qt);
                                }}
                                className="px-3 py-2 rounded-[9px] text-[12.5px] font-semibold text-[var(--head)] hover:bg-[var(--soft)] cursor-pointer"
                              >
                                Open quote
                              </button>
                              {!qt.convertedJobId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRowMenuId(null);
                                    convertQuote(qt.id);
                                  }}
                                  className="px-3 py-2 rounded-[9px] text-[12.5px] font-semibold text-[var(--limeInk)] hover:bg-[var(--limeSoft)] cursor-pointer"
                                >
                                  Convert to job
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[var(--soft)]/60 font-bold text-[var(--head)]">
                    <td colSpan={5}>Total</td>
                    <td className="text-right num font-extrabold">
                      {formatGBP(filteredQuotes.reduce((s, qt) => s + Number(qt.total || 0), 0))}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
