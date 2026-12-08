import { useMemo, useState } from 'react';
import { WorkspaceTopbar } from '../../components/layout/WorkspaceTopbar';
import { DataTable, type Column } from '../../components/ui/DataTable';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface DirectoryListViewProps<T> {
  title: string;
  singularLabel: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  getName: (row: T) => string;
  getSearchText: (row: T) => string;
  getSortValue?: (row: T, columnKey: string) => string | number;
  defaultSortKey?: string;
  onRowClick?: (row: T) => void;
  onAddNew?: () => void;
  pageSize?: number;
  loading?: boolean;
}

/** Reusable A-Z filterable, searchable, sortable, paginated directory list screen. */
export function DirectoryListView<T>({
  title,
  singularLabel,
  rows,
  columns,
  rowKey,
  getName,
  getSearchText,
  getSortValue,
  defaultSortKey,
  onRowClick,
  onAddNew,
  pageSize = 25,
  loading = false,
}: DirectoryListViewProps<T>) {
  const [query, setQuery] = useState('');
  const [letter, setLetter] = useState('');
  const [sortKey, setSortKey] = useState<string>(defaultSortKey || columns[0]?.key || '');
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [page, setPage] = useState(0);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((row) => {
      const ch = getName(row).trim()[0]?.toUpperCase();
      if (ch) set.add(ch);
    });
    return set;
  }, [rows, getName]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (letter && getName(row).trim()[0]?.toUpperCase() !== letter) return false;
      if (q && !getSearchText(row).toLowerCase().includes(q)) return false;
      return true;
    });

    if (getSortValue && sortKey) {
      list.sort((a, b) => {
        const av = getSortValue(a, sortKey);
        const bv = getSortValue(b, sortKey);
        if (av > bv) return sortDir;
        if (av < bv) return -sortDir;
        return 0;
      });
    }
    return list;
  }, [rows, query, letter, getName, getSearchText, getSortValue, sortKey, sortDir]);

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = useMemo(
    () => filtered.slice(safePage * pageSize, safePage * pageSize + pageSize),
    [filtered, safePage, pageSize],
  );

  const handleSort = (columnKey: string) => {
    if (sortKey === columnKey) {
      setSortDir((d) => (d === 1 ? -1 : 1));
    } else {
      setSortKey(columnKey);
      setSortDir(1);
    }
  };

  return (
    <>
      <WorkspaceTopbar title={title} />
      <section className="card rcl">
        <div className="rclh rclh2">
          <div className="rcaz" role="group" aria-label="Jump to a letter">
            <button
              type="button"
              className={letter === '' ? 'on' : undefined}
              onClick={() => {
                setLetter('');
                setPage(0);
              }}
            >
              All
            </button>
            {ALPHABET.map((l) => (
              <button
                key={l}
                type="button"
                className={letter === l ? 'on' : undefined}
                disabled={!availableLetters.has(l)}
                onClick={() => {
                  setLetter(l);
                  setPage(0);
                }}
              >
                {l}
              </button>
            ))}
          </div>

          <span className="rcsp" />

          <label className={`fsearch rcs${query ? ' hasq' : ''}`}>
            <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder={`Search ${title.toLowerCase()}`}
              aria-label={`Search ${title.toLowerCase()}`}
            />
            {query ? (
              <button
                type="button"
                className="fsx"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setPage(0);
                }}
              >
                <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            ) : null}
          </label>

          <span className="muted sm num rcn">
            {filtered.length} of {rows.length}
          </span>

          {onAddNew ? (
            <button type="button" className="btn go" onClick={onAddNew}>
              <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Add {singularLabel}</span>
            </button>
          ) : null}
        </div>

        <DataTable
          rows={pageRows}
          columns={columns}
          rowKey={rowKey}
          tableClassName="rct"
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={getSortValue ? handleSort : undefined}
          onRowClick={onRowClick}
          showChevron
          emptyTitle={loading && rows.length === 0 ? `Loading ${title.toLowerCase()}…` : 'Nothing matches'}
          emptyDescription={
            loading && rows.length === 0
              ? 'Syncing directory records from IonFM API.'
              : 'Try a different search, or pick All.'
          }
        />

        {totalPages > 1 ? (
          <div className="rcpg">
            <button
              type="button"
              className="circ xs"
              disabled={safePage === 0}
              aria-label="Previous page"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              ‹
            </button>
            <span className="num">
              {safePage * pageSize + 1} to {Math.min(filtered.length, (safePage + 1) * pageSize)} of{' '}
              {filtered.length}
            </span>
            <button
              type="button"
              className="circ xs"
              disabled={safePage >= totalPages - 1}
              aria-label="Next page"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              ›
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}
