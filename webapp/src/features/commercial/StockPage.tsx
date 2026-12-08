import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { Modal } from '../../components/ui/Modal';
import { formatGbp } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface StockRow {
  rowId: string;
  id: number;
  name: string;
  locationKey: string;
  locationLabel: string;
  qty: number;
  unitCost: number;
  totalValue: number;
}

const COLUMNS: Column<StockRow>[] = [
  {
    key: 'name',
    header: 'Item',
    sortable: true,
    width: '38%',
    render: (row) => <b>{row.name}</b>,
  },
  {
    key: 'location',
    header: 'Location',
    sortable: true,
    width: '24%',
    render: (row) => row.locationLabel,
  },
  {
    key: 'qty',
    header: 'Qty',
    align: 'right',
    sortable: true,
    width: '12%',
    render: (row) => <span className="num">{row.qty}</span>,
  },
  {
    key: 'unitCost',
    header: 'Unit cost',
    align: 'right',
    sortable: true,
    width: '13%',
    render: (row) => <span className="num">{formatGbp(row.unitCost)}</span>,
  },
  {
    key: 'totalValue',
    header: 'Total value',
    align: 'right',
    sortable: true,
    width: '13%',
    render: (row) => <span className="num b">{formatGbp(row.totalValue)}</span>,
  },
];

export function StockPage() {
  const { data, loading } = useWorkspace();
  const [vanFilter, setVanFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState<StockRow | null>(null);

  const allRows = useMemo<StockRow[]>(() => {
    if (!data) return [];
    const list: StockRow[] = [];
    Object.entries(data.vans || {}).forEach(([locKey, items]) => {
      const label =
        locKey === 'WAREHOUSE'
          ? 'Warehouse'
          : data.engineers?.[locKey]?.name || locKey;
      (items || []).forEach((item, idx) => {
        const qty = Number(item.qty) || 0;
        const unitCost = Number(item.cost) || 0;
        list.push({
          rowId: `${locKey}-${item.id ?? idx}`,
          id: item.id,
          name: item.d || 'Unnamed item',
          locationKey: locKey,
          locationLabel: label,
          qty,
          unitCost,
          totalValue: qty * unitCost,
        });
      });
    });
    return list;
  }, [data]);

  const tabs = useMemo<FilterTabItem[]>(() => {
    const counts = new Map<string, { label: string; count: number }>();
    allRows.forEach((row) => {
      const cur = counts.get(row.locationKey) || { label: row.locationLabel, count: 0 };
      cur.count += 1;
      counts.set(row.locationKey, cur);
    });
    return [
      { key: 'all', label: 'All', count: allRows.length },
      ...Array.from(counts.entries()).map(([key, meta]) => ({
        key,
        label: meta.label,
        count: meta.count,
      })),
    ];
  }, [allRows]);

  const visibleRows = useMemo(
    () => (vanFilter === 'all' ? allRows : allRows.filter((r) => r.locationKey === vanFilter)),
    [allRows, vanFilter],
  );

  return (
    <FilteredTablePage
      title="Van stock"
      tabs={tabs}
      activeTab={vanFilter}
      onTabChange={setVanFilter}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.rowId}
      getSearchText={(r) => `${r.name} ${r.locationLabel}`}
      searchPlaceholder="Search items or vans"
      getSortValue={(r, key) => {
        if (key === 'location') return r.locationLabel.toLowerCase();
        if (key === 'qty') return r.qty;
        if (key === 'unitCost') return r.unitCost;
        if (key === 'totalValue') return r.totalValue;
        return r.name.toLowerCase();
      }}
      defaultSortKey="name"
      onRowClick={(row) => setSelectedItem(row)}
      loading={loading}
    >
      <Modal
        open={Boolean(selectedItem)}
        title={selectedItem?.name || 'Stock item'}
        subtitle={selectedItem?.locationLabel}
        onClose={() => setSelectedItem(null)}
        footer={
          <>
            <span className="grow" />
            <button type="button" className="btn go" onClick={() => setSelectedItem(null)}>
              Done
            </button>
          </>
        }
      >
        {selectedItem ? (
          <div className="rcfg">
            <div className="rcf">
              <span>Location</span>
              <div className="in" style={{ display: 'flex', alignItems: 'center' }}>
                {selectedItem.locationLabel}
              </div>
            </div>
            <div className="rcf">
              <span>Quantity</span>
              <div className="in num" style={{ display: 'flex', alignItems: 'center' }}>
                {selectedItem.qty}
              </div>
            </div>
            <div className="rcf">
              <span>Unit cost</span>
              <div className="in num" style={{ display: 'flex', alignItems: 'center' }}>
                {formatGbp(selectedItem.unitCost)}
              </div>
            </div>
            <div className="rcf">
              <span>Total value</span>
              <div className="in num b" style={{ display: 'flex', alignItems: 'center' }}>
                {formatGbp(selectedItem.totalValue)}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </FilteredTablePage>
  );
}
