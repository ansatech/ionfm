import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../../components/ui/Avatar';
import { Dropdown, type DropdownOption } from '../../../components/ui/Dropdown';
import { Icon } from '../../../components/ui/Icon';
import { PopoverMenu } from '../../../components/ui/PopoverMenu';
import type { JobStatus } from '../../../types/api';
import { JOB_TYPES, STATUS_BY_KEY, STATUSES, SUB_STATUS } from '../jobMeta';
import { ATTENTION, type AttnKey, type JobFilters, type ListType, type SourceKey } from '../jobList';
import type { ClientOption, EngineerOption } from '../types';
import { statusMenuItems } from './statusMenuItems';

/* ---------- attention strip ---------- */

type AttentionStripProps = {
  counts: Record<AttnKey, number>;
  active: AttnKey | '';
  onToggle: (key: AttnKey) => void;
};

export function AttentionStrip({ counts, active, onToggle }: AttentionStripProps) {
  return (
    <section className="attn" aria-label="Needs attention">
      <div className="alerts">
        {ATTENTION.map((a) => {
          const n = counts[a.key];
          const on = active === a.key;
          return (
            <button
              key={a.key}
              type="button"
              className={['alrt', a.key, on ? 'on' : null, n ? null : 'zero'].filter(Boolean).join(' ')}
              aria-pressed={on}
              onClick={() => onToggle(a.key)}
            >
              <span className="an num">{n}</span>
              <span className="at">
                <b>{a.label(n)}</b>
                <small>{a.sub}</small>
              </span>
              {on && (
                <span className="ax">
                  <Icon name="x" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <Link className="btn go" to="/jobs/new">
        <Icon name="plus" />
        <span>New job</span>
      </Link>
    </section>
  );
}

/* ---------- status tabs ---------- */

type StatusTabsProps = {
  filters: JobFilters;
  counts: Record<JobStatus | 'ALL', number>;
  subCounts: Record<string, number>;
  onTab: (tab: JobStatus | 'ALL', sub?: string) => void;
};

export function StatusTabs({ filters, counts, subCounts, onTab }: StatusTabsProps) {
  const tab = (key: JobStatus | 'ALL', label: string, n: number, c?: string) => {
    const on = !filters.attn && filters.tab === key;
    const tinted = c && n;
    return (
      <button key={key} type="button" role="tab" aria-selected={on} className={on ? 'tab on' : 'tab'} onClick={() => onTab(key)}>
        {c && <span className="sd" style={{ background: c }} />}
        {label}
        <span
          className={tinted ? 'c num tc' : 'c num'}
          style={
            tinted
              ? {
                  background: `color-mix(in srgb,${c} 18%,#fff)`,
                  color: `color-mix(in srgb,${c} 60%,#1c211b)`,
                }
              : undefined
          }
        >
          {n}
        </span>
      </button>
    );
  };

  const current = !filters.attn && filters.tab !== 'ALL' ? STATUS_BY_KEY[filters.tab] : undefined;

  return (
    <>
      <div className="tabs" role="tablist">
        {tab('ALL', 'All', counts.ALL)}
        {STATUSES.map((s) => tab(s.key, s.label, counts[s.key], s.c))}
      </div>
      {current?.subs && (
        <div className="subrow" role="tablist" aria-label={`${current.label} sub-status`}>
          <button type="button" className={filters.sub ? 'sbt' : 'sbt on'} onClick={() => onTab(current.key)}>
            All<span className="c num">{counts[current.key]}</span>
          </button>
          {current.subs.map((x) => {
            const sb = SUB_STATUS[x];
            const on = filters.sub === x;
            return (
              <button
                key={x}
                type="button"
                className={on ? 'sbt on' : 'sbt'}
                style={on && sb ? { background: sb.bg, borderColor: sb.c, color: sb.ink } : undefined}
                onClick={() => onTab(current.key, x)}
              >
                <span className="sd" style={{ background: sb?.c }} />
                {x}
                <span className="c num">{subCounts[x] ?? 0}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ---------- filter bar ---------- */

const SOURCE_OPTIONS: DropdownOption[] = [
  { value: '', label: 'All jobs' },
  { value: 'auto', label: 'Auto-logged PPMs', sub: 'Logged 14 days before due' },
  { value: 'po', label: 'Awaiting PO' },
  { value: 'extra', label: 'Extra works by site' },
  { value: 'ret', label: 'Return visits' },
];

/** "All clients", the one name, or "3 clients" — as the prototype's fLab. */
function multiLabel(values: string[], all: string, many: string, nameOf: (v: string) => string | undefined) {
  if (!values.length) return all;
  if (values.length === 1) return nameOf(values[0]) ?? values[0];
  return `${values.length} ${many}`;
}

type FiltersBarProps = {
  filters: JobFilters;
  update: (patch: Partial<JobFilters>) => void;
  clients: ClientOption[];
  engineers: EngineerOption[];
  /** Rows ticked; the Export button then exports only those. */
  tickedCount: number;
  onExport: () => void;
};

export function FiltersBar({ filters: f, update, clients, engineers, tickedCount, onExport }: FiltersBarProps) {
  const anyFilter =
    f.type !== 'ALL' || f.clients.length || f.engineers.length || f.q || f.attn || f.sources.length;

  const clientOptions: DropdownOption[] = [
    { value: '', label: 'All clients' },
    ...clients.map((c) => ({ value: String(c.id), label: c.name })),
  ];
  const engineerOptions: DropdownOption[] = [
    { value: '', label: 'All engineers' },
    { value: 'none', label: 'Unassigned' },
    ...engineers.map((e) => ({
      value: String(e.id),
      label: e.name,
      sub: e.isSubcontractor ? 'Subcontractor' : undefined,
      pre: <Avatar initials={e.code} color={e.avatarColor} size="sm" />,
    })),
  ];
  const sourceLabels: Record<string, string> = Object.fromEntries(SOURCE_OPTIONS.map((o) => [o.value, o.label]));

  const types: [ListType, string][] = [
    ['ALL', 'All types'],
    ...(Object.entries(JOB_TYPES) as [ListType, { filterLabel: string }][]).map(
      ([k, t]): [ListType, string] => [k, t.filterLabel],
    ),
  ];

  return (
    <div className="filters">
      <div className="seg" role="group" aria-label="Job type">
        {types.map(([k, l]) => (
          <button key={k} type="button" className={f.type === k ? 'on' : undefined} onClick={() => update({ type: k })}>
            {l}
          </button>
        ))}
      </div>
      {anyFilter ? (
        <button
          type="button"
          className="clearf"
          onClick={() => update({ type: 'ALL', clients: [], engineers: [], q: '', attn: '', sources: [] })}
        >
          Clear filters
        </button>
      ) : null}
      <div className="fgrp fgr15">
        <Dropdown
          multi
          ariaLabel="Job kinds"
          value={f.sources}
          onChange={(v) => update({ sources: v as SourceKey[] })}
          label={multiLabel(f.sources, 'All jobs', 'kinds', (v) => sourceLabels[v])}
          options={SOURCE_OPTIONS}
        />
        <Dropdown
          multi
          search
          ariaLabel="Clients"
          value={f.clients}
          onChange={(v) => update({ clients: v })}
          label={multiLabel(f.clients, 'All clients', 'clients', (v) => clients.find((c) => String(c.id) === v)?.name)}
          options={clientOptions}
        />
        <Dropdown
          multi
          ariaLabel="Engineers"
          value={f.engineers}
          onChange={(v) => update({ engineers: v })}
          label={multiLabel(f.engineers, 'All engineers', 'engineers', (v) =>
            v === 'none' ? 'Unassigned' : engineers.find((e) => String(e.id) === v)?.name,
          )}
          options={engineerOptions}
        />
        <label className="fsearch">
          <Icon name="search" />
          <input
            value={f.q}
            onChange={(e) => update({ q: e.target.value })}
            aria-label="Search jobs"
          />
        </label>
        <button
          type="button"
          className="btn sm lcsv"
          title={tickedCount ? 'Download the ticked rows as a spreadsheet' : 'Download this list as a spreadsheet'}
          onClick={onExport}
        >
          <Icon name="down" />
          Export{tickedCount ? ` (${tickedCount})` : ''}
        </button>
      </div>
    </div>
  );
}

/* ---------- bulk bar ---------- */

type BulkBarProps = {
  count: number;
  busy: boolean;
  onStatus: (status: JobStatus, subStatus: string | null) => void;
  onClear: () => void;
};

export function BulkBar({ count, busy, onStatus, onClear }: BulkBarProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <div className="bulk">
      <span className="grow">
        {count} selected{' '}
        <span style={{ fontWeight: 500, opacity: 0.75 }}>Ctrl-click to add or remove, Shift-click to select a range</span>
      </span>
      <button ref={ref} type="button" className="btn sm" disabled={busy} onClick={() => setOpen((o) => !o)}>
        <Icon name="swap" />
        Change status
      </button>
      <button type="button" className="btn sm ghost" onClick={onClear}>
        Clear
      </button>
      <PopoverMenu anchorRef={ref} open={open} onClose={close} items={statusMenuItems(onStatus)} />
    </div>
  );
}
