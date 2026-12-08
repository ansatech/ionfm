import { useMemo } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import { KpiStrip, type KpiItem } from '../../components/ui/KpiStrip';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { openLegacyRecord } from '../../services/backendHydrator';
import { formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface TrackerRow {
  code: string;
  name: string;
  color: string;
  visitsCount: number;
  latestOutcome: string;
  lastPingAt: Date | null;
  coordsLabel: string;
}

const COLUMNS: Column<TrackerRow>[] = [
  {
    key: 'name',
    header: 'Engineer',
    sortable: true,
    width: '28%',
    render: (row) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
        <span className="av sm" style={{ background: row.color }}>
          {row.code}
        </span>
        <b>{row.name}</b>
      </span>
    ),
  },
  {
    key: 'visits',
    header: 'Visits',
    align: 'right',
    sortable: true,
    width: '12%',
    render: (row) => <span className="num">{row.visitsCount}</span>,
  },
  {
    key: 'outcome',
    header: 'Latest status',
    sortable: true,
    width: '20%',
    render: (row) => (
      <StatusBadge
        status={row.latestOutcome === 'Completed' ? 'completed' : 'allocated'}
        label={row.latestOutcome}
      />
    ),
  },
  {
    key: 'pingAt',
    header: 'Last GPS ping',
    sortable: true,
    width: '18%',
    render: (row) => <span className="num">{formatShortDate(row.lastPingAt)}</span>,
  },
  {
    key: 'coords',
    header: 'Location',
    sortable: true,
    width: '22%',
    render: (row) => <span className="num muted">{row.coordsLabel}</span>,
  },
];

export function TrackerPage() {
  const { data, loading } = useWorkspace();

  const { rows, kpis } = useMemo(() => {
    const visitMap = new Map<string, { count: number; latestOutcome: string }>();
    (data?.visits || []).forEach(({ visit }) => {
      const code = visit?.eng;
      if (!code) return;
      const cur = visitMap.get(code) || { count: 0, latestOutcome: 'No visits' };
      cur.count += 1;
      cur.latestOutcome = visit.outcome || cur.latestOutcome;
      visitMap.set(code, cur);
    });

    const pingByEngId = new Map<number, { at: Date | null; label: string }>();
    (data?.pings || []).forEach((p: Record<string, unknown>) => {
      const engId = Number(p.engineerId);
      if (!engId) return;
      const rawAt = p.createdAt ?? p.recordedAt ?? p.timestamp;
      const at = rawAt ? new Date(String(rawAt)) : null;
      const lat = p.lat ?? p.latitude;
      const lng = p.lng ?? p.longitude;
      const label =
        lat != null && lng != null
          ? `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`
          : String(p.location || p.postcode || 'Ping received');
      const existing = pingByEngId.get(engId);
      if (!existing || (at && existing.at && at > existing.at)) {
        pingByEngId.set(engId, { at, label });
      }
    });

    const list: TrackerRow[] = Object.entries(data?.engineers || {})
      .filter(([, eng]) => !eng.sub)
      .map(([code, eng]) => {
        const v = visitMap.get(code);
        const ping = pingByEngId.get(eng.id);
        return {
          code,
          name: eng.name,
          color: eng.c || '#4E7A1C',
          visitsCount: v?.count || 0,
          latestOutcome: v?.latestOutcome || 'Available',
          lastPingAt: ping?.at || null,
          coordsLabel: ping?.label || 'No recent GPS ping',
        };
      });

    const summaryKpis: KpiItem[] = [
      { label: 'Field engineers', value: list.length, tone: 'good' },
      { label: 'GPS pings logged', value: (data?.pings || []).length },
      { label: 'Tracked visits', value: (data?.visits || []).length },
    ];

    return { rows: list, kpis: summaryKpis };
  }, [data]);

  return (
    <>
      <FilteredTablePage
        title="Tracker"
        rows={rows}
        columns={COLUMNS}
        rowKey={(r) => r.code}
        getSearchText={(r) => `${r.name} ${r.code} ${r.latestOutcome} ${r.coordsLabel}`}
        searchPlaceholder="Search engineer, status, or coordinates"
        getSortValue={(r, key) => {
          if (key === 'visits') return r.visitsCount;
          if (key === 'outcome') return r.latestOutcome.toLowerCase();
          if (key === 'pingAt') return r.lastPingAt ? r.lastPingAt.getTime() : 0;
          if (key === 'coords') return r.coordsLabel.toLowerCase();
          return r.name.toLowerCase();
        }}
        defaultSortKey="name"
        onRowClick={(row) => openLegacyRecord('eng', row.code)}
        loading={loading}
      >
        <KpiStrip items={kpis} />
      </FilteredTablePage>
    </>
  );
}
