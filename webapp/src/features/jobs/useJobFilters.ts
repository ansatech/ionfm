import { useCallback, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { JobStatus } from '../../types/api';
import { STATUSES } from './jobMeta';
import { ATTENTION, type AttnKey, type JobFilters, type ListType, type SortKey, type SourceKey } from './jobList';

/** Jobs list filter defaults. Defaults are left out of the URL to keep it short. */
export const DEFAULT_FILTERS: JobFilters = {
  tab: 'ALL',
  sub: '',
  attn: '',
  type: 'ALL',
  q: '',
  clients: [],
  engineers: [],
  sources: [],
  sort: 'no',
  dir: -1,
};

const TABS = new Set<string>(['ALL', ...STATUSES.map((s) => s.key)]);
const TYPES = new Set<string>(['ALL', 'CALL', 'SERVICE', 'PROJECT', 'INSTALL']);
const SORTS = new Set<string>(['type', 'no', 'client', 'val', 'status', 'target', 'sched', 'eng']);
const SOURCES = new Set<string>(['auto', 'po', 'extra', 'ret']);
const ATTNS = new Set<string>(ATTENTION.map((a) => a.key));

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);

function parse(p: URLSearchParams): JobFilters {
  const pick = <T extends string>(key: string, allowed: Set<string>, fallback: T): T => {
    const v = p.get(key);
    return v && allowed.has(v) ? (v as T) : fallback;
  };
  return {
    tab: pick<JobStatus | 'ALL'>('tab', TABS, 'ALL'),
    sub: p.get('sub') ?? '',
    attn: pick<AttnKey | ''>('attn', ATTNS, ''),
    type: pick<ListType>('type', TYPES, 'ALL'),
    q: p.get('q') ?? '',
    clients: list(p.get('client')),
    engineers: list(p.get('eng')),
    sources: list(p.get('src')).filter((s): s is SourceKey => SOURCES.has(s)),
    sort: pick<SortKey>('sort', SORTS, DEFAULT_FILTERS.sort),
    dir: p.get('dir') === 'asc' ? 1 : p.get('dir') === 'desc' ? -1 : DEFAULT_FILTERS.dir,
  };
}

function serialise(f: JobFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.tab !== 'ALL') p.set('tab', f.tab);
  if (f.sub) p.set('sub', f.sub);
  if (f.attn) p.set('attn', f.attn);
  if (f.type !== 'ALL') p.set('type', f.type);
  if (f.q) p.set('q', f.q);
  if (f.clients.length) p.set('client', f.clients.join(','));
  if (f.engineers.length) p.set('eng', f.engineers.join(','));
  if (f.sources.length) p.set('src', f.sources.join(','));
  if (f.sort !== DEFAULT_FILTERS.sort || f.dir !== DEFAULT_FILTERS.dir) {
    p.set('sort', f.sort);
    p.set('dir', f.dir === 1 ? 'asc' : 'desc');
  }
  return p;
}

/**
 * Filters live in React state so every change (including each keystroke in
 * search) applies immediately. They are mirrored into the URL with `replace`,
 * so coming back to the list from a job restores them without each filter
 * change adding a back-button step.
 */
export function useJobFilters() {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState(() => parse(params));
  const latest = useRef(filters);

  const update = useCallback(
    (patch: Partial<JobFilters>) => {
      const next = { ...latest.current, ...patch };
      latest.current = next;
      setFilters(next);
      setParams(serialise(next), { replace: true });
    },
    [setParams],
  );

  return { filters, update };
}
