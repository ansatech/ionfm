import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';

const PAGE = 25;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export type RecordCol<T> = {
  head: string;
  width: string;
  cls?: string;
  cell: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
};

/**
 * A list page for one kind of record: letter filter, search, sortable columns and paging, all kept in
 * the address bar (the prototype's rcList). Rows open `${path}/${id}`.
 */
export function RecordList<T extends { id: number; name: string }>({
  title,
  one,
  path,
  cols,
  query: q,
  hay,
  emptyHint,
  onAdd,
}: {
  title: string;
  /** Singular, lower case: "client". */
  one: string;
  path: string;
  cols: RecordCol<T>[];
  query: { data?: T[]; isPending: boolean; isError: boolean; error: Error | null };
  /** Text searched for a row, lower case. */
  hay: (row: T) => string;
  emptyHint: string;
  onAdd: () => void;
}) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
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
  const letters = new Set(all.map((r) => r.name[0]?.toUpperCase()));
  let list = all.filter((r) => (!needle || hay(r).includes(needle)) && (!az || r.name[0]?.toUpperCase() === az));
  const key = cols[sort]?.sort;
  if (key) list = [...list].sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * dir);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const pg = page < pages ? page : 0;
  const view = list.slice(pg * PAGE, pg * PAGE + PAGE);
  const open = (id: number) => navigate(`${path}/${id}`);

  return (
    <>
      <WorkspaceTabs />
      <Topbar title={title} />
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
              placeholder={`Search ${title.toLowerCase()}`}
              aria-label={`Search ${title.toLowerCase()}`}
            />
          </label>
          <span className="muted sm num rcn">
            {list.length} of {all.length}
          </span>
          <button type="button" className="btn go" onClick={onAdd}>
            <Icon name="plus" />
            <span>Add {one}</span>
          </button>
        </div>
        {q.isPending ? (
          <div className="empty">
            <b>Loading {title.toLowerCase()}…</b>
          </div>
        ) : q.isError ? (
          <div className="empty">
            <b>Couldn&rsquo;t load the {title.toLowerCase()}</b>
            <p>{q.error?.message}</p>
          </div>
        ) : !all.length ? (
          <div className="empty">
            <b>No {title.toLowerCase()} yet</b>
            <p>{emptyHint}</p>
          </div>
        ) : view.length ? (
          <>
            <div className="tw">
              <table className="rct">
                <colgroup>
                  {cols.map((c) => (
                    <col key={c.head} style={{ width: c.width }} />
                  ))}
                  <col style={{ width: 44 }} />
                </colgroup>
                <thead>
                  <tr>
                    {cols.map((c, i) => (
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
                  {view.map((r) => (
                    <tr
                      key={r.id}
                      tabIndex={0}
                      data-row={r.id}
                      onClick={() => open(r.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') open(r.id);
                      }}
                    >
                      {cols.map((col) => (
                        <td key={col.head} className={col.cls}>
                          {col.cell(r)}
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
    </>
  );
}
