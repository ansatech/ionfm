import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  Inbox,
  Mail,
  MapPin,
  Pencil,
  Receipt,
  User,
} from 'lucide-react';
import type { JobActivity } from '../../lib/api';

/* Prototype activity keys (k) and groups, mapped from backend activity kinds */
type ActKey = 'note' | 'mail' | 'cal' | 'pin' | 'done' | 'warn' | 'alloc' | 'st' | 'po' | 'inv' | 'doc' | 'edit' | 'log';

const AGRP: Record<string, ActKey[]> = {
  notes: ['note'],
  emails: ['mail'],
  visits: ['cal', 'pin', 'done', 'warn', 'alloc'],
  changes: ['edit', 'st', 'po', 'inv', 'log', 'doc'],
};

const FILTERS: [string, string][] = [
  ['all', 'All activity'],
  ['notes', 'Notes'],
  ['emails', 'Emails'],
  ['visits', 'Visits'],
  ['changes', 'Changes'],
];

function actKey(a: JobActivity): ActKey {
  const m = (a.message || '').toLowerCase();
  switch (a.kind) {
    case 'note':
      return 'note';
    case 'email':
    case 'mail':
      return 'mail';
    case 'visit':
      if (/finished|completed|day finished/.test(m)) {
        return /no access|parts|return|quote required|follow-up|issue/.test(m) ? 'warn' : 'done';
      }
      if (/arrived|travel/.test(m)) return 'pin';
      if (/allocat|assigned/.test(m)) return 'alloc';
      return 'cal';
    case 'form':
      return 'doc';
    case 'attachment':
      return 'doc';
    case 'status':
      return 'st';
    case 'po':
      return 'po';
    case 'cost':
    case 'material':
      return 'inv';
    case 'created':
      return 'log';
    default:
      return /email/.test(m) ? 'mail' : 'edit';
  }
}

const ICONS: Record<ActKey, React.ComponentType<{ className?: string }>> = {
  note: Pencil,
  mail: Mail,
  cal: Calendar,
  pin: MapPin,
  done: Check,
  warn: AlertTriangle,
  alloc: User,
  st: ArrowRightLeft,
  po: ClipboardList,
  inv: Receipt,
  doc: FileText,
  edit: Pencil,
  log: Inbox,
};

const pad = (n: number) => String(n).padStart(2, '0');
function stamp(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const PER_PAGE = 8;

export function JobActivityPanel({
  activities,
  onAddNote,
  onEmailClient,
}: {
  activities: JobActivity[];
  onAddNote: (text: string) => Promise<void> | void;
  onEmailClient: () => void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('all');
  const [oldest, setOldest] = useState(false);
  const [page, setPage] = useState(0);
  const [ddOpen, setDdOpen] = useState(false);
  const ddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ddOpen) return;
    const off = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [ddOpen]);

  const all = useMemo(() => {
    const dir = oldest ? 1 : -1;
    return [...activities]
      .map((a) => ({ a, k: actKey(a) }))
      .sort((x, y) => (new Date(x.a.createdAt).getTime() - new Date(y.a.createdAt).getTime()) * dir);
  }, [activities, oldest]);

  const list = filter === 'all' ? all : all.filter((r) => AGRP[filter]?.includes(r.k));
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const pg = Math.min(page, pages - 1);
  const shown = list.slice(pg * PER_PAGE, (pg + 1) * PER_PAGE);
  const countFor = (v: string) => (v === 'all' ? all.length : all.filter((r) => AGRP[v]?.includes(r.k)).length);

  async function add() {
    const t = note.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      await onAddNote(t);
      setNote('');
      setPage(0);
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="ion-card jact xl:sticky xl:top-5">
      <div className="jact-h">
        <h2>Activity</h2>
        <button type="button" className="jact-btn go" onClick={onEmailClient}>
          <Mail />
          Email client
        </button>
      </div>

      <div className="jact-note">
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add a note for the office. Enter to add"
        />
        <button type="button" className="jact-btn go" disabled={busy} onClick={add}>
          Add note
        </button>
      </div>

      <div className="jact-bar">
        <div className="jact-dd" ref={ddRef}>
          <button type="button" className="jact-ddb" aria-haspopup="listbox" aria-expanded={ddOpen} onClick={() => setDdOpen((v) => !v)}>
            <span>{FILTERS.find(([v]) => v === filter)?.[1]}</span>
            <ChevronDown />
          </button>
          {ddOpen && (
            <div className="jact-ddm" role="listbox">
              {FILTERS.map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  role="option"
                  aria-selected={filter === v}
                  className={filter === v ? 'on' : ''}
                  onClick={() => {
                    setFilter(v);
                    setPage(0);
                    setDdOpen(false);
                  }}
                >
                  <span className="grow">
                    <b>{l}</b>
                    <small>{countFor(v)} entries</small>
                  </span>
                  {filter === v && <Check />}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className="jact-btn"
          title="Change order"
          onClick={() => {
            setOldest((v) => !v);
            setPage(0);
          }}
        >
          <ArrowRightLeft />
          {oldest ? 'Oldest' : 'Newest'}
        </button>
      </div>

      <ol className="jact-tl">
        {shown.length === 0 ? (
          <li className="none">
            <p className="muted">Nothing here yet.</p>
          </li>
        ) : (
          shown.map(({ a, k }) => {
            const Ico = ICONS[k] || Clock;
            return (
              <li key={a.id} className={k}>
                <span className="tli">
                  <Ico />
                </span>
                <div>
                  <p>
                    {k === 'note' ? (
                      <>
                        <b>Note</b> {a.message}
                      </>
                    ) : (
                      a.message
                    )}
                  </p>
                  <small>
                    {a.actorName}, {stamp(a.createdAt)}
                  </small>
                </div>
              </li>
            );
          })
        )}
      </ol>

      {pages > 1 && (
        <div className="jact-pg">
          <button type="button" className="circ" disabled={pg === 0} aria-label="Previous page" onClick={() => setPage(pg - 1)}>
            <ChevronLeft />
          </button>
          <span>
            Page {pg + 1} of {pages}
          </span>
          <button
            type="button"
            className="circ"
            disabled={pg >= pages - 1}
            aria-label="Next page"
            onClick={() => setPage(pg + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </aside>
  );
}
