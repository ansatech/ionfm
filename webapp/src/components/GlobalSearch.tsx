import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../lib/api';

interface SearchGroup {
  group: string;
  items: { key: string; title: string; sub: string; path: string; badge?: string }[];
}

export function GlobalSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setGroups([]);
      setOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const lower = term.toLowerCase();
        const enc = encodeURIComponent(term);
        const [jobsRes, quotesRes, clientsRes, sitesRes, assetsRes, invRes, poRes] =
          await Promise.all([
            api<{ items: any[] }>(`/jobs?q=${enc}&limit=5`).catch(() => ({ items: [] })),
            api<any[]>(`/quotes?q=${enc}`).catch(() => []),
            api<any[]>('/clients').catch(() => []),
            api<any[]>('/sites').catch(() => []),
            api<any[]>(`/assets?q=${enc}`).catch(() => []),
            api<{ items: any[] }>(`/invoices?q=${enc}&limit=5`).catch(() => ({ items: [] })),
            api<{ items: any[] }>(`/purchase-orders?q=${enc}&limit=5`).catch(() => ({ items: [] })),
          ]);

        const next: SearchGroup[] = [];
        const jobs = (jobsRes.items || []).slice(0, 5);
        if (jobs.length) {
          next.push({
            group: 'Jobs',
            items: jobs.map((j) => ({
              key: `job-${j.id}`,
              title: `#${j.jobNumber} · ${j.name}`,
              sub: `${j.client?.name || ''} · ${j.site?.name || ''}`,
              path: `/jobs/${j.jobNumber}`,
              badge: j.orderRef || undefined,
            })),
          });
        }

        const quotes = (quotesRes || []).slice(0, 5);
        if (quotes.length) {
          next.push({
            group: 'Quotes',
            items: quotes.map((qt) => ({
              key: `q-${qt.id}`,
              title: `${qt.quoteNumber} · ${qt.title}`,
              sub: qt.client?.name || '',
              path: `/quotes`,
            })),
          });
        }

        const matchedClients = (clientsRes || [])
          .filter((c) => `${c.name} ${c.accountRef || ''}`.toLowerCase().includes(lower))
          .slice(0, 5);
        if (matchedClients.length) {
          next.push({
            group: 'Clients',
            items: matchedClients.map((c) => ({
              key: `c-${c.id}`,
              title: c.name,
              sub: c.accountRef ? `Ref ${c.accountRef}` : 'Client record',
              path: `/clients?id=${c.id}`,
            })),
          });
        }

        const matchedSites = (sitesRes || [])
          .filter((s) => `${s.name} ${s.postcode || ''} ${s.address || ''}`.toLowerCase().includes(lower))
          .slice(0, 5);
        if (matchedSites.length) {
          next.push({
            group: 'Sites',
            items: matchedSites.map((s) => ({
              key: `s-${s.id}`,
              title: s.name,
              sub: `${s.client?.name || ''}${s.postcode ? ` · ${s.postcode}` : ''}`,
              path: `/sites/${s.id}`,
            })),
          });
        }

        const assets = (assetsRes || []).slice(0, 5);
        if (assets.length) {
          next.push({
            group: 'Assets',
            items: assets.map((a) => ({
              key: `a-${a.id}`,
              title: `${a.name} (${a.assetTag})`,
              sub: `${a.site?.client?.name || ''} · ${a.site?.name || ''}`,
              path: `/assets?id=${a.id}`,
            })),
          });
        }

        const invs = (invRes.items || []).slice(0, 5);
        if (invs.length) {
          next.push({
            group: 'Invoices',
            items: invs.map((i) => ({
              key: `i-${i.id}`,
              title: i.invoiceNumber,
              sub: `${i.client?.name || ''} · ${i.status}`,
              path: `/invoices`,
            })),
          });
        }

        const pos = (poRes.items || []).slice(0, 5);
        if (pos.length) {
          next.push({
            group: 'Purchase orders',
            items: pos.map((p) => ({
              key: `po-${p.id}`,
              title: `${p.poNumber} · ${p.supplier}`,
              sub: p.description || '',
              path: `/purchase-orders`,
            })),
          });
        }

        setGroups(next);
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [q]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    navigate(`/jobs?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <div ref={wrapRef} className="relative flex-1 max-w-[420px] hidden md:block">
      <form onSubmit={onSubmit} className="relative">
        <Search className="w-[18px] h-[18px] text-[var(--muted)] absolute left-[15px] top-[13px] pointer-events-none" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => {
            if (groups.length > 0) setOpen(true);
          }}
          placeholder="Search jobs, quotes, clients, assets"
          aria-label="Search everything"
          className="w-full h-11 rounded-full bg-white border border-transparent pl-[42px] pr-4 text-[13.5px] text-[var(--head)] placeholder:text-[var(--faint)] focus:outline-none focus:border-[var(--limeLine)] focus:ring-3 focus:ring-[var(--limeSoft)]"
        />
      </form>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 bg-white border border-[var(--line)] rounded-[18px] shadow-[0_20px_50px_rgba(32,34,30,0.18)] p-2 max-h-[440px] overflow-y-auto">
          {loading && groups.length === 0 ? (
            <div className="p-4 text-xs text-[var(--muted)] text-center">Searching...</div>
          ) : groups.length === 0 ? (
            <div className="p-4 text-xs text-[var(--muted)] text-center">
              No matches for "{q.trim()}"
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.group} className="mb-1 last:mb-0">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--faint)]">
                  {g.group}
                </div>
                {g.items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(item.path);
                    }}
                    className="w-full text-left px-3 py-2 rounded-[10px] hover:bg-[var(--soft)] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[var(--head)] truncate">
                        {item.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--muted)] truncate">{item.sub}</div>
                    </div>
                    {item.badge && (
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--soft)] text-[var(--ink)] shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
