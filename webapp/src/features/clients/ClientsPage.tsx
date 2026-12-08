import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { gbp } from '../jobs/jobList';
import { AddClientModal } from './AddClientModal';
import { termsLabel } from './clientMeta';
import { useClientList, type ClientRow } from './clientsApi';

const PAGE = 25;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

type Col = {
  head: string;
  width: string;
  cls?: string;
  cell: (c: ClientRow) => React.ReactNode;
  sort?: (c: ClientRow) => string | number;
};

const COLS: Col[] = [
  { head: 'Client', width: '24%', cell: (c) => <b>{c.name}</b>, sort: (c) => c.name.toLowerCase() },
  { head: 'Sites', width: '7%', cls: 'num', cell: (c) => c._count.sites, sort: (c) => c._count.sites },
  {
    head: 'Main contact',
    width: '19%',
    cell: (c) =>
      c.mainContact ? (
        <>
          {c.mainContact.name}
          {c.mainContact.role && <small className="muted">{c.mainContact.role}</small>}
        </>
      ) : (
        <span className="muted">None saved</span>
      ),
  },
  { head: 'Phone', width: '13%', cell: (c) => <span className="num">{c.phone || c.mainContact?.phone || ''}</span> },
  {
    head: 'Open jobs',
    width: '9%',
    cls: 'num',
    cell: (c) => c.openJobs || <span className="muted">0</span>,
    sort: (c) => c.openJobs,
  },
  {
    head: 'Owed',
    width: '13%',
    cell: (c) =>
      c.owed ? (
        <>
          <b className="num">{gbp(c.owed)}</b>
          {c.overdue > 0 && <small className="red">{gbp(c.overdue)} overdue</small>}
        </>
      ) : (
        <span className="muted">Nothing</span>
      ),
    sort: (c) => c.owed,
  },
  { head: 'Terms', width: '10%', cell: (c) => termsLabel(c.paymentTermsDays) },
];

/** All clients: letter filter, search, sortable columns (the prototype's rcList for clients). */
export function ClientsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const q = useClientList();
  const all = q.data ?? [];

  const query = params.get('q') ?? '';
  const az = params.get('az') ?? '';
  const sort = Number(params.get('sort') ?? 0);
  const dir = params.get('dir') === 'desc' ? -1 : 1;
  const page = Number(params.get('page') ?? 0);
  const set = (patch: Record<string, string | null>) => {
    // From the address bar, not `params`: a change made just before may not have re-rendered yet.
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const needle = query.trim().toLowerCase();
  const hay = (c: ClientRow) =>
    [c.name, c.phone, c.invoiceEmail, c.accountRef, c.mainContact?.name, c.mainContact?.email]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
  const letters = new Set(all.map((c) => c.name[0]?.toUpperCase()));
  let list = all.filter((c) => (!needle || hay(c).includes(needle)) && (!az || c.name[0]?.toUpperCase() === az));
  const key = COLS[sort]?.sort;
  if (key) list = [...list].sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * dir);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const pg = page < pages ? page : 0;
  const view = list.slice(pg * PAGE, pg * PAGE + PAGE);

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Clients" />
      <section className="card rcl">
        <div className="rclh rclh2">
          <div className="rcaz" role="group" aria-label="Jump to a letter">
            <button type="button" className={az ? undefined : 'on'} onClick={() => set({ az: null, page: null })}>
              All
            </button>
            {LETTERS.map((l) => (
              <button
                key={l}
                type="button"
                className={az === l ? 'on' : undefined}
                disabled={!letters.has(l)}
                onClick={() => set({ az: l, page: null })}
              >
                {l}
              </button>
            ))}
          </div>
          <span className="rcsp" />
          <label className="fsearch rcs">
            <Icon name="search" />
            <input
              value={query}
              onChange={(e) => set({ q: e.target.value, page: null })}
              placeholder="Search clients"
              aria-label="Search clients"
            />
          </label>
          <span className="muted sm num rcn">
            {list.length} of {all.length}
          </span>
          <button type="button" className="btn go" onClick={() => setAdding(true)}>
            <Icon name="plus" />
            <span>Add client</span>
          </button>
        </div>
        {q.isPending ? (
          <div className="empty">
            <b>Loading clients…</b>
          </div>
        ) : q.isError ? (
          <div className="empty">
            <b>Couldn&rsquo;t load the clients</b>
            <p>{q.error.message}</p>
          </div>
        ) : !all.length ? (
          <div className="empty">
            <b>No clients yet</b>
            <p>Add your first client to start raising jobs for them.</p>
          </div>
        ) : view.length ? (
          <>
            <div className="tw">
              <table className="rct">
                <colgroup>
                  {COLS.map((c) => (
                    <col key={c.head} style={{ width: c.width }} />
                  ))}
                  <col style={{ width: 44 }} />
                </colgroup>
                <thead>
                  <tr>
                    {COLS.map((c, i) => (
                      <th key={c.head} className={c.cls}>
                        {c.sort ? (
                          <button
                            type="button"
                            className={sort === i ? 'rcth on' : 'rcth'}
                            onClick={() =>
                              set(
                                sort === i
                                  ? { dir: dir > 0 ? 'desc' : null }
                                  : { sort: i ? String(i) : null, dir: null },
                              )
                            }
                          >
                            {c.head}
                            <span>{sort === i && dir < 0 ? '↓' : '↑'}</span>
                          </button>
                        ) : (
                          c.head
                        )}
                      </th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {view.map((c) => (
                    <tr
                      key={c.id}
                      tabIndex={0}
                      data-client={c.id}
                      onClick={() => navigate(`/clients/${c.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') navigate(`/clients/${c.id}`);
                      }}
                    >
                      {COLS.map((col) => (
                        <td key={col.head} className={col.cls}>
                          {col.cell(c)}
                        </td>
                      ))}
                      <td className="r">
                        <span className="rcgo">›</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="rcpg">
                <button
                  type="button"
                  className="circ xs"
                  disabled={!pg}
                  aria-label="Previous page"
                  onClick={() => set({ page: String(pg - 1) })}
                >
                  ‹
                </button>
                <span className="num">
                  {pg * PAGE + 1} to {Math.min(list.length, pg * PAGE + PAGE)} of {list.length}
                </span>
                <button
                  type="button"
                  className="circ xs"
                  disabled={pg >= pages - 1}
                  aria-label="Next page"
                  onClick={() => set({ page: String(pg + 1) })}
                >
                  ›
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty">
            <b>Nothing matches</b>
            <p>Try a different search, or pick All.</p>
          </div>
        )}
      </section>
      {adding && <AddClientModal onClose={() => setAdding(false)} onAdded={(c) => navigate(`/clients/${c.id}`)} />}
    </>
  );
}
