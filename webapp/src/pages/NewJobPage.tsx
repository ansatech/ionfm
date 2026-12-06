import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { api, type Client, type Engineer, type Job, type Site } from '../lib/api';
import { CATEGORIES, type JobType, PRIORITY_META } from '../lib/constants';

export function NewJobPage() {
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);

  const [type, setType] = useState<JobType>('CALL');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [clientId, setClientId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [priority, setPriority] = useState(3);
  const [value, setValue] = useState('');
  const [targetAt, setTargetAt] = useState('');
  const [description, setDescription] = useState('');
  const [awaitingPo, setAwaitingPo] = useState(false);
  const [ramsRequired, setRamsRequired] = useState(false);
  const [selectedEngs, setSelectedEngs] = useState<number[]>([]);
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
    if (!clientId) return;
    api<Site[]>(`/sites?clientId=${clientId}`).then((s) => {
      setSites(s);
      setSiteId(s[0] ? String(s[0].id) : '');
    });
  }, [clientId]);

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
          value: value ? Number(value) : 0,
          targetAt: targetAt ? new Date(targetAt).toISOString() : undefined,
          description: description || undefined,
          awaitingPo,
          ramsRequired,
          engineerIds: selectedEngs,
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
      <form onSubmit={onSubmit} className="max-w-3xl bg-white rounded-xl border border-[var(--line)] p-6 space-y-5">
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
          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Client</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Site</label>
            <select
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            >
              {Object.entries(PRIORITY_META).map(([k, v]) => (
                <option key={k} value={k}>
                  P{k} — {v.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Order / PO Ref</label>
            <input
              type="text"
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="e.g. CBRE-44200"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Value (£)</label>
            <input
              type="number"
              step="0.01"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--head)] mb-1">Target Date</label>
            <input
              type="datetime-local"
              value={targetAt}
              onChange={(e) => setTargetAt(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--head)] mb-1">Assign Engineers</label>
          <div className="flex flex-wrap gap-2">
            {engineers.map((eng) => {
              const on = selectedEngs.includes(eng.id);
              return (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() =>
                    setSelectedEngs((prev) =>
                      on ? prev.filter((x) => x !== eng.id) : [...prev, eng.id],
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                    on
                      ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)] font-semibold'
                      : 'bg-white border-[var(--line)] text-[var(--ink)]'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center"
                    style={{ background: eng.avatarColor }}
                  >
                    {eng.code}
                  </span>
                  <span>{eng.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-xs font-medium text-[var(--head)]">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={awaitingPo} onChange={(e) => setAwaitingPo(e.target.checked)} />
            Awaiting PO
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={ramsRequired} onChange={(e) => setRamsRequired(e.target.checked)} />
            RAMS Required
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--head)] mb-1">Description / Scope</label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2 rounded-lg bg-[var(--lime)] hover:bg-[var(--limeDeep)] text-white text-sm font-semibold disabled:opacity-60"
          >
            {busy ? 'Creating...' : 'Create Job'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/jobs')}
            className="px-4 py-2 rounded-lg border border-[var(--line)] text-sm text-[var(--ink)]"
          >
            Cancel
          </button>
        </div>
      </form>
    </Layout>
  );
}
