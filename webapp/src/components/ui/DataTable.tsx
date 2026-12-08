import type { ReactNode } from 'react';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  width?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  tableClassName?: string;
  colWidths?: (string | undefined)[];
  sortKey?: string;
  sortDir?: 1 | -1;
  onSort?: (columnKey: string) => void;
  showChevron?: boolean;
}

function alignClass(align?: 'left' | 'right' | 'center'): string | undefined {
  if (align === 'right') return 'r';
  if (align === 'center') return 'c';
  return undefined;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  emptyTitle = 'No records yet',
  emptyDescription,
  onRowClick,
  tableClassName = 'jobs',
  colWidths,
  sortKey,
  sortDir = 1,
  onSort,
  showChevron = false,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const widths = colWidths || (columns.some((c) => c.width) ? columns.map((c) => c.width) : null);
  const renderChevronCol = Boolean(onRowClick && showChevron);

  return (
    <div className="tw">
      <table className={tableClassName}>
        {widths ? (
          <colgroup>
            {widths.map((w, i) => (
              <col key={columns[i]?.key ?? i} style={w ? { width: w } : undefined} />
            ))}
            {renderChevronCol ? <col style={{ width: '44px' }} /> : null}
          </colgroup>
        ) : null}
        <thead>
          <tr>
            {columns.map((c) => {
              const isActive = sortKey === c.key;
              return (
                <th key={c.key} className={alignClass(c.align)}>
                  {c.sortable && onSort ? (
                    <button
                      type="button"
                      className={`rcth${isActive ? ' on' : ''}`}
                      onClick={() => onSort(c.key)}
                    >
                      {c.header}
                      <span>{isActive && sortDir === -1 ? '↓' : '↑'}</span>
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
            {renderChevronCol ? <th /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={
                onRowClick
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {columns.map((c) => (
                <td key={c.key} className={alignClass(c.align)}>
                  {c.render(row)}
                </td>
              ))}
              {renderChevronCol ? (
                <td className="r">
                  <span className="rcgo">›</span>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
