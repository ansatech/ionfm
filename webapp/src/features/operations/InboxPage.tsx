import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { openLegacyNewJob } from '../../services/backendHydrator';
import { formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface InboxRow {
  id: string;
  from: string;
  subject: string;
  body: string;
  receivedAt: Date | null;
  done: boolean;
}

const COLUMNS: Column<InboxRow>[] = [
  {
    key: 'from',
    header: 'From',
    sortable: true,
    width: '24%',
    render: (row) => <b>{row.from}</b>,
  },
  {
    key: 'subject',
    header: 'Message',
    sortable: true,
    width: '48%',
    render: (row) => (
      <>
        <b>{row.subject}</b>
        {row.body ? (
          <small className="muted">
            {row.body.slice(0, 110)}
            {row.body.length > 110 ? '…' : ''}
          </small>
        ) : null}
      </>
    ),
  },
  {
    key: 'received',
    header: 'Received',
    sortable: true,
    width: '14%',
    render: (row) => <span className="num">{formatShortDate(row.receivedAt)}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    width: '14%',
    render: (row) => (
      <StatusBadge
        status={row.done ? 'completed' : 'allocated'}
        label={row.done ? 'Done' : 'To do'}
      />
    ),
  },
];

export function InboxPage() {
  const { data, loading } = useWorkspace();
  const [tabFilter, setTabFilter] = useState<'todo' | 'done' | 'all'>('todo');
  const [selectedMsg, setSelectedMsg] = useState<InboxRow | null>(null);

  const allRows = useMemo<InboxRow[]>(() => {
    if (!data) return [];
    return (data.inbox || []).map((m, idx) => ({
      id: String(m.id ?? idx),
      from: m.from || 'Inbox',
      subject: m.sub || '(No subject)',
      body: m.body || '',
      receivedAt: m.d instanceof Date ? m.d : m.d ? new Date(m.d) : null,
      done: Boolean(m.done),
    }));
  }, [data]);

  const tabs = useMemo<FilterTabItem[]>(() => {
    const todo = allRows.filter((r) => !r.done).length;
    const done = allRows.filter((r) => r.done).length;
    return [
      { key: 'todo', label: 'To do', count: todo, dotColor: '#E39B2D' },
      { key: 'done', label: 'Done', count: done, dotColor: '#2E9A5B' },
      { key: 'all', label: 'All', count: allRows.length },
    ];
  }, [allRows]);

  const visibleRows = useMemo(() => {
    if (tabFilter === 'todo') return allRows.filter((r) => !r.done);
    if (tabFilter === 'done') return allRows.filter((r) => r.done);
    return allRows;
  }, [allRows, tabFilter]);

  return (
    <FilteredTablePage
      title="Inbox"
      tabs={tabs}
      activeTab={tabFilter}
      onTabChange={(k) => setTabFilter(k as 'todo' | 'done' | 'all')}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.id}
      getSearchText={(r) => `${r.from} ${r.subject} ${r.body}`}
      searchPlaceholder="Search sender, subject, or message"
      getSortValue={(r, key) => {
        if (key === 'from') return r.from.toLowerCase();
        if (key === 'subject') return r.subject.toLowerCase();
        if (key === 'status') return r.done ? 1 : 0;
        return r.receivedAt ? r.receivedAt.getTime() : 0;
      }}
      defaultSortKey="received"
      defaultSortDir={-1}
      onRowClick={(row) => setSelectedMsg(row)}
      loading={loading}
    >
      <Drawer
        open={Boolean(selectedMsg)}
        title={selectedMsg?.subject || 'Message'}
        subtitle={selectedMsg?.from}
        onClose={() => setSelectedMsg(null)}
        footer={
          <>
            <button
              type="button"
              className="btn go"
              onClick={() => {
                setSelectedMsg(null);
                openLegacyNewJob();
              }}
            >
              Create job from email
            </button>
            <span className="grow" />
            <button type="button" className="btn" onClick={() => setSelectedMsg(null)}>
              Close
            </button>
          </>
        }
      >
        {selectedMsg ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <StatusBadge
                status={selectedMsg.done ? 'completed' : 'allocated'}
                label={selectedMsg.done ? 'Done' : 'To do'}
              />
              <small className="muted num">{formatShortDate(selectedMsg.receivedAt)}</small>
            </div>
            <div
              style={{
                whiteSpace: 'pre-wrap',
                lineHeight: 1.55,
                padding: '12px 14px',
                borderRadius: '14px',
                background: 'var(--soft)',
              }}
            >
              {selectedMsg.body || 'No message body preview available.'}
            </div>
          </div>
        ) : null}
      </Drawer>
    </FilteredTablePage>
  );
}
