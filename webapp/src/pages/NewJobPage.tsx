import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { api, type Client, type Engineer, type Job, type Site } from '../lib/api';
import { CATEGORIES, type JobType, PRIORITY_META } from '../lib/constants';

interface SiteAssetOpt {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  status: string;
}

export function NewJobPage() {
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [siteAssets, setSiteAssets] = useState<SiteAssetOpt[]>([]);

  // Works order parser
  const [woOpen, setWoOpen] = useState(true);
  const [woText, setWoText] = useState('');
  const [woNotice, setWoNotice] = useState('');
  const [parsing, setParsing] = useState(false);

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
      setSiteId((prev) => (prev && s.some((x) => String(x.id) === prev) ? prev : s[0] ? String(s[0].id) : ''));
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

  async function parseWorksOrder() {
    if (!woText.trim()) return;
    setParsing(true);
    setWoNotice('');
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
        body: JSON.stringify({ rawText: woText }),
      });
      if (res.matchedClientId) setClientId(String(res.matchedClientId));
      if (res.matchedSiteId) setTimeout(() => setSiteId(String(res.matchedSiteId)), 150);
      if (res.orderRef) setOrderRef(res.orderRef);
      if (res.category) setCategory(res.category);
      if (res.type) setType(res.type);
      if (res.priority) setPriority(res.priority);
      if (res.targetAt) {
        const dt = new Date(res.targetAt);
        const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        setTargetAt(local);
      }
      if (res.suggestedTitle && !name) setName(res.suggestedTitle);
      if (res.cleanDescription) setDescription(res.cleanDescription);

      const hits = [
        res.matchedClientId ? 'Client matched' : null,
        res.matchedSiteId ? 'Site matched' : res.extractedPostcode ? `Postcode ${res.extractedPostcode}` : null,
        res.orderRef ? `Order ${res.orderRef}` : null,
        res.category,
        `P${res.priority}`,
      ].filter(Boolean);
      setWoNotice(`Parsed: ${hits.join(' · ')}`);
    } catch (err) {
      setWoNotice(err instanceof Error ? err.message : 'Parser error');
    } finally {
      setParsing(false);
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

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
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

  return (
    <Layout title="New Job">
      <div className="max-w-4xl space-y-5">
        {/* Paste works order / email parser */}
        <section className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          <button
            type="button"
            onClick={() => setWoOpen((v) => !v)}
            className="w-full px-5 py-3 bg-[var(--soft)] border-b border-[var(--line2)] flex items-center justify-between text-left"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-[var(--head)]">
              <Sparkles className="w-4 h-4 text-[var(--limeDeep)]" />
              Paste works order or email to auto-fill
            </span>
            <span className="text-[11px] text-[var(--muted)]">{woOpen ? 'Hide' : 'Show'}</span>
          </button>
          {woOpen && (
            <div className="p-4 space-y-2.5">
              <textarea
                rows={3}
                value={woText}
                onChange={(e) => setWoText(e.target.value)}
                placeholder="Paste client works order email text here (e.g. 'WO #WO-98412: Urgent 4hr fire alarm fault at Retail Park, SW1A 1AA...')"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--line)]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={parsing || !woText.trim()}
                  onClick={parseWorksOrder}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--lime)] text-white text-xs font-semibold hover:bg-[var(--limeDeep)] disabled:opacity-50"
                >
                  {parsing ? 'Parsing...' : 'Parse & fill fields'}
                </button>
                {woNotice && <span className="text-xs font-semibold text-[var(--limeInk)]">{woNotice}</span>}
              </div>
            </div>
          )}
        </section>

        <form onSubmit={onSubmit} className="bg-white rounded-xl border border-[var(--line)] p-6 space-y-5">
          {error && <div className="p-3 rounded-lg bg-[var(--redSoft)] text-[var(--redInk)] text-xs">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--head)] mb-1">Job Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as JobType)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
              >
                <option value="CALL">Call-out</option>
                <option value="SERVICE">PPM</option>
                <option value="PROJECT">Project</option>
                <option value="INSTALL">Installation</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--head)] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Job Summary / Title</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Fire panel Zone 2 fault"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--head)]">Client</label>
                <button
                  type="button"
                  onClick={() => setAddingClient((v) => !v)}
                  className="text-[11px] font-semibold text-[var(--limeInk)] hover:underline inline-flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> New client
                </button>
              </div>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {addingClient && (
                <div className="p-2.5 rounded-lg bg-[var(--soft)] border border-[var(--line)] space-y-2">
                  <input
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Client name *"
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[var(--line)] bg-white"
                  />
                  <input
                    value={newClientRef}
                    onChange={(e) => setNewClientRef(e.target.value)}
                    placeholder="Account ref (optional)"
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[var(--line)] bg-white"
                  />
                  <button
                    type="button"
                    onClick={quickCreateClient}
                    className="px-2.5 py-1 rounded bg-[var(--lime)] text-white text-xs font-semibold"
                  >
                    Save client
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--head)]">Site</label>
                {clientId && (
                  <button
                    type="button"
                    onClick={() => setAddingSite((v) => !v)}
                    className="text-[11px] font-semibold text-[var(--limeInk)] hover:underline inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> New site
                  </button>
                )}
              </div>
              <select
                required
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
              >
                <option value="">Select site...</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.postcode ? `(${s.postcode})` : ''}
                  </option>
                ))}
              </select>
              {addingSite && (
                <div className="p-2.5 rounded-lg bg-[var(--soft)] border border-[var(--line)] space-y-2">
                  <input
                    value={newSiteName}
                    onChange={(e) => setNewSiteName(e.target.value)}
                    placeholder="Site name *"
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[var(--line)] bg-white"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={newSiteAddress}
                      onChange={(e) => setNewSiteAddress(e.target.value)}
                      placeholder="Address"
                      className="px-2.5 py-1.5 text-xs rounded border border-[var(--line)] bg-white"
                    />
                    <input
                      value={newSitePostcode}
                      onChange={(e) => setNewSitePostcode(e.target.value)}
                      placeholder="Postcode"
                      className="px-2.5 py-1.5 text-xs rounded border border-[var(--line)] bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={quickCreateSite}
                    className="px-2.5 py-1 rounded bg-[var(--lime)] text-white text-xs font-semibold"
                  >
                    Save site
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--head)] mb-1">Order no. / WO ref</label>
              <input
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="e.g. WO-48210"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--head)] mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
              >
                {Object.entries(PRIORITY_META).map(([k, m]) => (
                  <option key={k} value={k}>
                    P{k} · {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[var(--head)]">SLA Target</label>
                <label className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noTarget}
                    onChange={(e) => setNoTarget(e.target.checked)}
                    className="accent-[var(--lime)]"
                  />
                  No target
                </label>
              </div>
              <input
                type="datetime-local"
                disabled={noTarget}
                value={targetAt}
                onChange={(e) => setTargetAt(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)] disabled:bg-[var(--soft)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--head)] mb-1">Estimated Value (£)</label>
              <input
                type="number"
                step="0.01"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Description / Scope</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Client-facing scope of works..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--head)]">Notes for engineer</label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--amberInk)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={engineerNoteImportant}
                    onChange={(e) => setEngineerNoteImportant(e.target.checked)}
                    className="accent-[var(--amber)]"
                  />
                  Important (highlight on phone)
                </label>
              </div>
              <textarea
                rows={2}
                value={officeNotesForEngineer}
                onChange={(e) => setOfficeNotesForEngineer(e.target.value)}
                placeholder="Visible on engineer mobile app..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--line)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--head)]">Internal office notes</label>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Office-only commercial/admin notes..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>

          {siteAssets.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-[var(--head)] mb-1.5">
                Site assets to service ({selectedAssetIds.length} selected)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2.5 rounded-lg bg-[var(--soft)] border border-[var(--line2)]">
                {siteAssets.map((a) => {
                  const checked = selectedAssetIds.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className="flex items-center gap-2 text-xs bg-white px-2.5 py-1.5 rounded border border-[var(--line2)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedAssetIds((prev) =>
                            prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id],
                          )
                        }
                        className="accent-[var(--lime)]"
                      />
                      <span className="font-semibold text-[var(--head)] truncate">{a.name}</span>
                      <span className="text-[10px] text-[var(--muted)] ml-auto shrink-0">{a.assetTag}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Initial visit booking */}
          <div className="p-4 rounded-xl bg-[var(--soft)] border border-[var(--line2)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--head)]">Book Initial Visit (optional)</span>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="px-2 py-1 rounded border border-[var(--line)] bg-white"
                />
                <input
                  type="time"
                  value={visitStart}
                  onChange={(e) => setVisitStart(e.target.value)}
                  className="px-2 py-1 rounded border border-[var(--line)] bg-white"
                />
                <span className="text-[var(--muted)]">to</span>
                <input
                  type="time"
                  value={visitEnd}
                  onChange={(e) => setVisitEnd(e.target.value)}
                  className="px-2 py-1 rounded border border-[var(--line)] bg-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {engineers.map((eng) => {
                const active = visitEngIds.includes(eng.id);
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() =>
                      setVisitEngIds((prev) =>
                        prev.includes(eng.id) ? prev.filter((x) => x !== eng.id) : [...prev, eng.id],
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                        : 'bg-white border-[var(--line)] text-[var(--ink)]'
                    }`}
                  >
                    {eng.code} · {eng.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs text-[var(--head)] cursor-pointer">
              <input
                type="checkbox"
                checked={awaitingPo}
                onChange={(e) => setAwaitingPo(e.target.checked)}
                className="accent-[var(--lime)]"
              />
              Awaiting Client PO
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--head)] cursor-pointer">
              <input
                type="checkbox"
                checked={ramsRequired}
                onChange={(e) => setRamsRequired(e.target.checked)}
                className="accent-[var(--lime)]"
              />
              RAMS Required
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--line2)]">
            <button
              type="button"
              onClick={() => navigate('/jobs')}
              className="px-4 py-2 rounded-lg border border-[var(--line)] text-xs font-semibold text-[var(--ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-[var(--lime)] text-white text-xs font-semibold hover:bg-[var(--limeDeep)] disabled:opacity-50"
            >
              {busy ? 'Creating...' : 'Create Job'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
