import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, FileText, Mail, Plus, Sparkles, Upload } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button } from '../components/ui';
import { api, type Client, type Engineer, type Job, type Site } from '../lib/api';
import { CATEGORIES, type JobType, PRIORITY_META } from '../lib/constants';

interface SiteAssetOpt {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  status: string;
}

const JOB_TYPES: [JobType, string][] = [
  ['CALL', 'Call-out'],
  ['SERVICE', 'PPM'],
  ['PROJECT', 'Project'],
  ['INSTALL', 'Installation'],
];

export function NewJobPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [siteAssets, setSiteAssets] = useState<SiteAssetOpt[]>([]);

  // Right document reader state
  const [readerTab, setReaderTab] = useState<'drop' | 'paste'>('drop');
  const [dragOver, setDragOver] = useState(false);
  const [docName, setDocName] = useState('');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [woText, setWoText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [filledFields, setFilledFields] = useState<{ label: string; value: string }[]>([]);
  const [filledKeys, setFilledKeys] = useState<Set<string>>(new Set());

  // Inline client/site creation
  const [addingClient, setAddingClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientRef, setNewClientRef] = useState('');
  const [addingSite, setAddingSite] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteAddress, setNewSiteAddress] = useState('');
  const [newSitePostcode, setNewSitePostcode] = useState('');

  // Core job fields
  const [type, setType] = useState<JobType>('CALL');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [clientId, setClientId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [priority, setPriority] = useState(3);
  const [noTarget, setNoTarget] = useState(false);
  const [value, setValue] = useState('');
  const [targetAt, setTargetAt] = useState('');
  const [description, setDescription] = useState('');
  const [officeNotesForEngineer, setOfficeNotesForEngineer] = useState('');
  const [engineerNoteImportant, setEngineerNoteImportant] = useState(false);
  const [internalNotes, setInternalNotes] = useState('');
  const [awaitingPo, setAwaitingPo] = useState(false);
  const [ramsRequired, setRamsRequired] = useState(false);
  const [selectedAssetIds, setSelectedAssetIds] = useState<number[]>([]);

  // Initial visit booking
  const [visitEngIds, setVisitEngIds] = useState<number[]>([]);
  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [visitStart, setVisitStart] = useState('09:00');
  const [visitEnd, setVisitEnd] = useState('11:00');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Client[]>('/clients').then((c) => {
      setClients(c);
      if (c[0]) setClientId(String(c[0].id));
    });
    api<Engineer[]>('/engineers').then(setEngineers);
  }, []);

  useEffect(() => {
    if (!clientId) {
      setSites([]);
      setSiteId('');
      return;
    }
    api<Site[]>(`/sites?clientId=${clientId}`).then((s) => {
      setSites(s);
      setSiteId((prev) =>
        prev && s.some((x) => String(x.id) === prev) ? prev : s[0] ? String(s[0].id) : '',
      );
    });
  }, [clientId]);

  useEffect(() => {
    if (!siteId) {
      setSiteAssets([]);
      setSelectedAssetIds([]);
      return;
    }
    api<SiteAssetOpt[]>(`/assets?siteId=${siteId}`)
      .then((a) => {
        setSiteAssets(a || []);
        setSelectedAssetIds([]);
      })
      .catch(() => setSiteAssets([]));
  }, [siteId]);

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
        setTimeout(() => setSiteId(String(res.matchedSiteId)), 150);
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
        setCategory(res.category);
        keys.add('category');
        found.push({ label: 'Category', value: res.category });
      }
      if (res.type) {
        setType(res.type);
        keys.add('type');
        found.push({ label: 'Type', value: res.type });
      }
      if (res.priority) {
        setPriority(res.priority);
        keys.add('priority');
        found.push({
          label: 'Priority',
          value: `P${res.priority} · ${PRIORITY_META[res.priority]?.label || ''}`,
        });
      }
      if (res.targetAt) {
        const dt = new Date(res.targetAt);
        const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        setTargetAt(local);
        keys.add('targetAt');
      }
      if (res.suggestedTitle && !name) {
        setName(res.suggestedTitle);
        keys.add('name');
        found.push({ label: 'Summary', value: res.suggestedTitle });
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
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setPdfUrl(URL.createObjectURL(file));
      await parseWorksOrder(`Works Order PDF attached: ${file.name}\n${woText}`);
    } else {
      setPdfUrl(null);
      const txt = await file.text();
      setWoText(txt);
      setReaderTab('paste');
      await parseWorksOrder(txt);
    }
  }

  async function quickCreateClient() {
    if (!newClientName.trim()) return;
    const c = await api<Client>('/clients', {
      method: 'POST',
      body: JSON.stringify({ name: newClientName.trim(), accountRef: newClientRef.trim() || undefined }),
    });
    setClients((prev) => [...prev, c]);
    setClientId(String(c.id));
    setNewClientName('');
    setNewClientRef('');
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

  async function submitJob(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await api<Job>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          type,
          name,
          category,
          clientId: Number(clientId),
          siteId: Number(siteId),
          orderRef: orderRef || undefined,
          priority: Number(priority),
          noTarget,
          value: value ? Number(value) : 0,
          targetAt: !noTarget && targetAt ? new Date(targetAt).toISOString() : undefined,
          description: description || undefined,
          officeNotesForEngineer: officeNotesForEngineer || undefined,
          engineerNoteImportant,
          internalNotes: internalNotes || undefined,
          awaitingPo,
          ramsRequired,
          engineerIds: visitEngIds,
          assetIds: selectedAssetIds,
          initialVisit:
            visitEngIds.length > 0 && visitDate
              ? { engineerIds: visitEngIds, date: visitDate, startTime: visitStart, endTime: visitEnd }
              : undefined,
        }),
      });
      navigate(`/jobs/${created.jobNumber}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create job');
    } finally {
      setBusy(false);
    }
  }

  const fieldCls = (k: string) =>
    `w-full h-11 px-3.5 rounded-[12px] border text-[13.5px] font-medium focus:outline-none focus:border-[var(--limeDeep)] ${
      filledKeys.has(k)
        ? 'border-[var(--limeLine)] bg-[#FBFDF7]'
        : 'border-[var(--line)] bg-white'
    }`;

  return (
    <Layout
      title="New job"
      headerActions={
        <>
          <Button variant="secondary" onClick={() => navigate('/jobs')}>
            Cancel
          </Button>
          <Button onClick={() => submitJob()} disabled={busy || !name || !clientId || !siteId}>
            <Check className="w-4 h-4" />
            <span>{busy ? 'Creating...' : 'Create job'}</span>
          </Button>
        </>
      }
    >
      {error && <AlertBanner type="err" text={error} />}

      <form
        onSubmit={submitJob}
        className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(380px,1fr)] gap-5 items-start"
      >
        {/* Left Form Column */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Card 1: Client, site & job type */}
          <section className="ion-card p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Client and job</h2>
              <div className="seg">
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

            <div className="grid sm:grid-cols-2 gap-4">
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
                    <Plus className="w-3 h-3" /> New client
                  </button>
                </div>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className={fieldCls('client')}
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {addingClient && (
                  <div className="mt-2 p-3 rounded-[14px] bg-[var(--soft)] border border-[var(--line)] space-y-2">
                    <input
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="Client name"
                      className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={newClientRef}
                        onChange={(e) => setNewClientRef(e.target.value)}
                        placeholder="Account ref (optional)"
                        className="flex-1 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <Button size="sm" onClick={quickCreateClient}>
                        Add
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">
                    Site <span className="text-[var(--red)]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddingSite((v) => !v)}
                    className="text-xs font-bold text-[var(--limeInk)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> New site
                  </button>
                </div>
                <select
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  className={fieldCls('site')}
                >
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.postcode ? `(${s.postcode})` : ''}
                    </option>
                  ))}
                </select>
                {addingSite && (
                  <div className="mt-2 p-3 rounded-[14px] bg-[var(--soft)] border border-[var(--line)] space-y-2">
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
                        placeholder="Street address"
                        className="flex-1 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <input
                        value={newSitePostcode}
                        onChange={(e) => setNewSitePostcode(e.target.value)}
                        placeholder="Postcode"
                        className="w-24 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                      />
                      <Button size="sm" onClick={quickCreateSite}>
                        Add
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">
                  Job title / short summary <span className="text-[var(--red)]">*</span>
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Shutter motor tripping, Zone 3 fault"
                  className={fieldCls('name')}
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={fieldCls('category')}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">Order / PO ref</label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--amberInk)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={awaitingPo}
                      onChange={(e) => setAwaitingPo(e.target.checked)}
                      className="accent-[var(--limeDeep)]"
                    />
                    Awaiting PO
                  </label>
                </div>
                <input
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  placeholder="e.g. WO 439021"
                  className={fieldCls('orderRef')}
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">
                  Quoted value (net)
                </label>
                <div className="flex items-center gap-2 h-11 px-3.5 rounded-[12px] border border-[var(--line)] bg-white">
                  <span className="text-[var(--muted)] font-bold">£</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-full bg-transparent text-[13.5px] font-semibold num focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-end">
                <label className="w-full h-11 px-3.5 rounded-[12px] border border-[var(--line)] bg-[var(--soft)] flex items-center justify-between cursor-pointer">
                  <span className="text-[13px] font-bold text-[var(--head)]">RAMS required before attend</span>
                  <input
                    type="checkbox"
                    checked={ramsRequired}
                    onChange={(e) => setRamsRequired(e.target.checked)}
                    className="accent-[var(--limeDeep)]"
                  />
                </label>
              </div>
            </div>

            {siteAssets.length > 0 && (
              <div className="pt-2 border-t border-[var(--line2)]">
                <div className="text-[13px] font-bold text-[var(--head)] mb-2">
                  Site assets ({siteAssets.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {siteAssets.map((a) => {
                    const on = selectedAssetIds.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setSelectedAssetIds((prev) =>
                            on ? prev.filter((x) => x !== a.id) : [...prev, a.id],
                          )
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                          on
                            ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                            : 'bg-white border-[var(--line)] text-[var(--ink)]'
                        }`}
                      >
                        {a.name} ({a.assetTag})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Card 2: Priority & SLA Target */}
          <section className="ion-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Priority and target</h2>
              <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={noTarget}
                  onChange={(e) => setNoTarget(e.target.checked)}
                  className="accent-[var(--limeDeep)]"
                />
                No target deadline
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((p) => {
                const on = priority === p;
                const meta = PRIORITY_META[p];
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`p-3 rounded-[14px] border text-left cursor-pointer transition-all ${
                      on
                        ? 'bg-[var(--limeSoft)] border-[var(--head)] ring-2 ring-[var(--limeSoft)]'
                        : 'bg-white border-[var(--line)] hover:bg-[var(--soft)]'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold text-[var(--muted)]">P{p}</div>
                    <div className="text-[14px] font-bold text-[var(--head)]">{meta?.label}</div>
                  </button>
                );
              })}
            </div>

            {!noTarget && (
              <div>
                <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">
                  Target completion date &amp; time
                </label>
                <input
                  type="datetime-local"
                  value={targetAt}
                  onChange={(e) => setTargetAt(e.target.value)}
                  className={fieldCls('targetAt')}
                />
              </div>
            )}
          </section>

          {/* Card 3: Description & Notes */}
          <section className="ion-card p-6 space-y-4">
            <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Work description and notes</h2>

            <div>
              <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">
                Description of works
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Fault symptoms, access codes, or scope of work..."
                className="w-full p-3.5 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px] focus:outline-none focus:border-[var(--limeDeep)]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[var(--head)]">Note for engineer</label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--redInk)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={engineerNoteImportant}
                      onChange={(e) => setEngineerNoteImportant(e.target.checked)}
                      className="accent-[var(--red)]"
                    />
                    Important
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={officeNotesForEngineer}
                  onChange={(e) => setOfficeNotesForEngineer(e.target.value)}
                  placeholder="Shown in the engineer mobile app..."
                  className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[var(--head)] mb-1.5">
                  Internal office notes
                </label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Not shown to engineer or client..."
                  className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px]"
                />
              </div>
            </div>
          </section>

          {/* Card 4: Optional First Visit */}
          <section className="ion-card p-6 space-y-4">
            <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">
              Schedule first visit <small className="text-[var(--muted)] font-medium text-[13px]">(optional)</small>
            </h2>

            <div className="flex flex-wrap gap-2">
              {engineers.map((eng) => {
                const on = visitEngIds.includes(eng.id);
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() =>
                      setVisitEngIds((prev) =>
                        on ? prev.filter((x) => x !== eng.id) : [...prev, eng.id],
                      )
                    }
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                      on
                        ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                        : 'bg-white border-[var(--line)] text-[var(--head)] hover:bg-[var(--soft)]'
                    }`}
                  >
                    <Avatar initials={eng.code} color={eng.avatarColor} size="sm" />
                    <span>{eng.name}</span>
                  </button>
                );
              })}
            </div>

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
                  <label className="block text-xs font-bold text-[var(--muted)] mb-1">Start (24h)</label>
                  <input
                    type="text"
                    value={visitStart}
                    onChange={(e) => setVisitStart(e.target.value)}
                    placeholder="09:00"
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs font-semibold num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--muted)] mb-1">End (24h)</label>
                  <input
                    type="text"
                    value={visitEnd}
                    onChange={(e) => setVisitEnd(e.target.value)}
                    placeholder="11:00"
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs font-semibold num"
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Works Order Dropzone & Reader */}
        <aside className="xl:sticky xl:top-5 min-w-0">
          <section className="ion-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Works order reader</h2>
                <p className="m-0 text-[12.5px] text-[var(--muted)]">
                  Drop an email (.eml) or PDF, or paste the works order text.
                </p>
              </div>
              <div className="seg">
                <button
                  type="button"
                  onClick={() => setReaderTab('drop')}
                  className={readerTab === 'drop' ? 'on' : ''}
                >
                  <FileText className="w-3.5 h-3.5" /> File
                </button>
                <button
                  type="button"
                  onClick={() => setReaderTab('paste')}
                  className={readerTab === 'paste' ? 'on' : ''}
                >
                  <Mail className="w-3.5 h-3.5" /> Paste text
                </button>
              </div>
            </div>

            {readerTab === 'drop' ? (
              <div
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
                className={`border-2 border-dashed rounded-[18px] p-7 text-center cursor-pointer transition-colors ${
                  dragOver
                    ? 'border-[var(--limeDeep)] bg-[var(--limeSoft)]'
                    : 'border-[var(--line)] bg-[var(--soft)] hover:border-[var(--lime)]'
                }`}
              >
                <Upload className="w-8 h-8 mx-auto text-[var(--limeInk)] mb-2" />
                <div className="text-[14px] font-bold text-[var(--head)]">
                  {docName || 'Drop a works order PDF or .eml email here'}
                </div>
                <p className="text-xs text-[var(--muted)] mt-1">
                  or click to browse from your computer
                </p>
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
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={8}
                  value={woText}
                  onChange={(e) => setWoText(e.target.value)}
                  placeholder="Paste works order email, client ref, postcode, fault details..."
                  className="w-full p-3.5 rounded-[14px] border border-[var(--line)] bg-[var(--soft)] text-[13px] focus:outline-none focus:border-[var(--limeDeep)]"
                />
                <Button
                  type="button"
                  onClick={() => parseWorksOrder(woText)}
                  disabled={parsing || !woText.trim()}
                  className="w-full"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{parsing ? 'Reading document...' : 'Extract fields from text'}</span>
                </Button>
              </div>
            )}

            {pdfUrl && (
              <div className="rounded-[14px] overflow-hidden border border-[var(--line)] h-[320px] bg-[var(--soft)]">
                <iframe src={pdfUrl} title="Works order PDF preview" className="w-full h-full border-0" />
              </div>
            )}

            {filledFields.length > 0 && (
              <div className="rounded-[14px] bg-[var(--limeSoft)] border border-[var(--limeLine)] p-3.5 space-y-1.5">
                <div className="text-xs font-extrabold text-[var(--limeInk)]">
                  Filled from this document
                </div>
                {filledFields.map((f) => (
                  <div
                    key={f.label}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-t border-[var(--limeLine)]/60"
                  >
                    <span className="text-[var(--muted)] font-semibold">{f.label}</span>
                    <span className="font-bold text-[var(--head)]">{f.value}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </form>
    </Layout>
  );
}
