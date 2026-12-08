import { useMemo, useState, type ReactNode } from 'react';
import { DataTable, type Column } from '../ui/DataTable';
import { FilterTabs, type FilterTabItem } from '../ui/FilterTabs';
import { WorkspaceTopbar } from './WorkspaceTopbar';

interface FilteredTablePageProps<T> {
  title: string;
  topbarActions?: ReactNode;
  tabs?: readonly FilterTabItem[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  getSearchText: (row: T) => string;
  searchPlaceholder?: string;
  getSortValue?: (row: T, columnKey: string) => string | number;
  defaultSortKey?: string;
  defaultSortDir?: 1 | -1;
  onRowClick?: (row: T) => void;
  showChevron?: boolean;
  pageSize?: number;
  loading?: boolean;
  children?: ReactNode;
}

/** Shared DRY page layout combining WorkspaceTopbar, optional FilterTabs, search, sorting, pagination, and DataTable. */
export function FilteredTablePage<T>({
  title,
  topbarActions,
  tabs,
  activeTab,
  onTabChange,
  rows,
  columns,
  rowKey,
  getSearchText,
  searchPlaceholder,
  getSortValue,
  defaultSortKey,
  defaultSortDir = 1,
  onRowClick,
  showChevron = true,
  pageSize = 25,
  loading = false,
  children,
}: FilteredTablePageProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string>(defaultSortKey || columns[0]?.key || '');
  const [sortDir, setSortDir] = useState<1 | -1>(defaultSortDir);
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? rows.filter((row) => getSearchText(row).toLowerCase().includes(q)) : [...rows];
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
  }, [rows, query, getSearchText, getSortValue, sortKey, sortDir]);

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
      <WorkspaceTopbar title={title} actions={topbarActions} />
      <section className="card rcl">
        {tabs && tabs.length > 0 && activeTab !== undefined && onTabChange ? (
          <FilterTabs
            tabs={tabs}
            activeKey={activeTab}
            onChange={(key) => {
              onTabChange(key);
              setPage(0);
            }}
            ariaLabel={`${title} filters`}
          />
        ) : null}

        <div className="rclh rclh2">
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
              placeholder={searchPlaceholder || `Search ${title.toLowerCase()}`}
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

          <span className="rcsp" />

          <span className="muted sm num rcn">
            {filtered.length} of {rows.length}
          </span>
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
          showChevron={showChevron}
          emptyTitle={loading && rows.length === 0 ? `Loading ${title.toLowerCase()}…` : 'Nothing matches'}
          emptyDescription={
            loading && rows.length === 0
              ? `Syncing ${title.toLowerCase()} from IonFM API.`
              : 'Try a different filter or search query.'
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
      {children}
    </>
  );
}
