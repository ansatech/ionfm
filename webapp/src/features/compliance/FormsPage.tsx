import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface FormFieldPreview {
  label: string;
  type: string;
  required?: boolean;
}

interface FormRow {
  id: string;
  title: string;
  category: string;
  description: string;
  fields: FormFieldPreview[];
  fieldsCount: number;
  status: string;
  updatedAt: Date | null;
}

function extractFormFields(raw: Record<string, unknown>): FormFieldPreview[] {
  const candidates = raw.fields ?? raw.items ?? raw.checks ?? raw.schema;
  if (!Array.isArray(candidates)) return [];
  return candidates.map((entry, idx) => {
    if (typeof entry === 'string') {
      return { label: entry, type: 'Check' };
    }
    if (entry && typeof entry === 'object') {
      const obj = entry as Record<string, unknown>;
      return {
        label: String(obj.label || obj.name || obj.title || `Field ${idx + 1}`),
        type: String(obj.type || obj.kind || 'Input'),
        required: Boolean(obj.required),
      };
    }
    return { label: `Field ${idx + 1}`, type: 'Input' };
  });
}

const COLUMNS: Column<FormRow>[] = [
  {
    key: 'title',
    header: 'Form template',
    sortable: true,
    width: '36%',
    render: (row) => (
      <>
        <b>{row.title}</b>
        {row.description ? <small className="muted">{row.description}</small> : null}
      </>
    ),
  },
  {
    key: 'category',
    header: 'Category',
    sortable: true,
    width: '20%',
    render: (row) => row.category,
  },
  {
    key: 'fields',
    header: 'Fields',
    align: 'right',
    sortable: true,
    width: '12%',
    render: (row) => <span className="num">{row.fieldsCount}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    width: '16%',
    render: (row) => <StatusBadge status={row.status.toLowerCase()} label={row.status} />,
  },
  {
    key: 'updated',
    header: 'Updated',
    sortable: true,
    width: '16%',
    render: (row) => <span className="num">{formatShortDate(row.updatedAt)}</span>,
  },
];

export function FormsPage() {
  const { data, loading } = useWorkspace();
  const [selectedForm, setSelectedForm] = useState<FormRow | null>(null);

  const rows = useMemo<FormRow[]>(() => {
    if (!data) return [];
    return (data.forms || []).map((f, idx) => {
      const raw = (f || {}) as Record<string, unknown>;
      const fields = extractFormFields(raw);
      const updatedRaw = raw.updatedAt ?? raw.createdAt;
      return {
        id: String(raw.id ?? idx),
        title: String(raw.title || raw.name || `Form #${idx + 1}`),
        category: String(raw.category || raw.type || 'Compliance'),
        description: String(raw.description || ''),
        fields,
        fieldsCount: fields.length || Number(raw.fieldCount) || 0,
        status: raw.active === false ? 'Archived' : String(raw.status || 'Active'),
        updatedAt: updatedRaw ? new Date(String(updatedRaw)) : null,
      };
    });
  }, [data]);

  return (
    <FilteredTablePage
      title="Forms"
      rows={rows}
      columns={COLUMNS}
      rowKey={(r) => r.id}
      getSearchText={(r) => `${r.title} ${r.category} ${r.description} ${r.status}`}
      searchPlaceholder="Search form templates"
      getSortValue={(r, key) => {
        if (key === 'category') return r.category.toLowerCase();
        if (key === 'fields') return r.fieldsCount;
        if (key === 'status') return r.status.toLowerCase();
        if (key === 'updated') return r.updatedAt ? r.updatedAt.getTime() : 0;
        return r.title.toLowerCase();
      }}
      defaultSortKey="title"
      onRowClick={(row) => setSelectedForm(row)}
      loading={loading}
    >
      <Drawer
        open={Boolean(selectedForm)}
        title={selectedForm?.title || 'Form template'}
        subtitle={selectedForm?.category}
        onClose={() => setSelectedForm(null)}
        footer={
          <>
            <span className="grow" />
            <button type="button" className="btn go" onClick={() => setSelectedForm(null)}>
              Done
            </button>
          </>
        }
      >
        {selectedForm ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <StatusBadge status={selectedForm.status.toLowerCase()} label={selectedForm.status} />
              <small className="muted num">Updated {formatShortDate(selectedForm.updatedAt)}</small>
            </div>
            {selectedForm.description ? (
              <p style={{ margin: 0, lineHeight: 1.5 }}>{selectedForm.description}</p>
            ) : null}
            <div>
              <b style={{ display: 'block', marginBottom: '8px' }}>
                Fields ({selectedForm.fields.length})
              </b>
              {selectedForm.fields.length === 0 ? (
                <p className="muted sm">No field schema stored on this template yet.</p>
              ) : (
                <div className="tw">
                  <table className="rct">
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedForm.fields.map((field, idx) => (
                        <tr key={`${field.label}-${idx}`}>
                          <td>
                            <b>{field.label}</b>
                            {field.required ? <small className="muted"> · Required</small> : null}
                          </td>
                          <td className="muted">{field.type}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Drawer>
    </FilteredTablePage>
  );
}
