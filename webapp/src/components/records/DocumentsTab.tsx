import React, { useCallback, useEffect, useState } from 'react';
import { Eye, FileText, Plus, X } from 'lucide-react';
import { api } from '../../lib/api';

interface RecordDoc {
  id: number;
  name: string;
  category: string;
  mimeType?: string | null;
  dataUrl?: string | null;
  expiresAt?: string | null;
  visibleToEngineers: boolean;
  uploadedBy: string;
  createdAt: string;
}

function dmyShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export function DocumentsTab({
  entityType,
  entityId,
  title = 'Documents',
  hint,
}: {
  entityType: string;
  entityId: number;
  title?: string;
  hint?: string;
}) {
  const [docs, setDocs] = useState<RecordDoc[]>([]);
  const [uploading, setUploading] = useState(false);

  const defaultHint =
    hint ??
    (entityType === 'engineer'
      ? "Contract, licence checks, signed policies. Only ticked documents show in the engineer's app."
      : entityType === 'subcontractor'
        ? 'Insurance, accreditations and RAMS. Add the expiry date so it flags before it runs out.'
        : entityType === 'supplier'
          ? 'Trade account forms, price lists, credit applications.'
          : 'Documents attached to this record. Ticked documents show in the engineer app.');

  const load = useCallback(() => {
    api<RecordDoc[]>(`/records/${entityType}/${entityId}/documents`)
      .then(setDocs)
      .catch(() => setDocs([]));
  }, [entityType, entityId]);

  useEffect(() => {
    load();
  }, [load]);

  async function onUploadFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const dataUrl = await new Promise<string | undefined>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
          reader.onerror = () => resolve(undefined);
          reader.readAsDataURL(file);
        });
        await api(`/records/${entityType}/${entityId}/documents`, {
          method: 'POST',
          body: JSON.stringify({
            name: file.name,
            category: 'doc',
            mimeType: file.type || 'application/octet-stream',
            dataUrl,
            visibleToEngineers: entityType !== 'engineer',
          }),
        });
      }
      load();
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function toggleEngineerVisible(doc: RecordDoc) {
    await api(`/records/documents/${doc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ visibleToEngineers: !doc.visibleToEngineers }),
    });
    load();
  }

  async function remove(id: number) {
    await api(`/records/documents/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">{title}</h3>
          {defaultHint && <p className="m-0 mt-0.5 text-[var(--muted)]">{defaultHint}</p>}
        </div>
        <label className="h-9 px-4 rounded-full bg-[var(--lime)] hover:bg-[#82B53A] text-[#1F340A] text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
          <Plus className="w-3.5 h-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          <input type="file" multiple onChange={onUploadFiles} className="hidden" />
        </label>
      </div>

      {docs.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-[var(--line)] py-8 text-center text-[var(--muted)]">
          No documents yet.
        </div>
      ) : (
        <div className="space-y-2">
          {docs.map((d) => (
            <div
              key={d.id}
              className="p-3 rounded-[14px] border border-[var(--line2)] bg-white flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-[10px] bg-[var(--soft)] inline-flex items-center justify-center text-[var(--muted)] shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="font-bold text-[var(--head)] truncate">{d.name}</div>
                  <div className="text-[11px] text-[var(--muted)] num">
                    Added {dmyShort(d.createdAt)}
                    {d.expiresAt ? `, expires ${dmyShort(d.expiresAt)}` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {entityType !== 'subcontractor' && entityType !== 'supplier' && (
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={d.visibleToEngineers}
                      onClick={() => toggleEngineerVisible(d)}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                        d.visibleToEngineers ? 'bg-[var(--lime)]' : 'bg-[#D6D9D1]'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                          d.visibleToEngineers ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <span className="font-semibold text-[var(--head)]">
                      {entityType === 'engineer' ? 'Engineer can see it' : 'Show to engineers'}
                    </span>
                  </label>
                )}

                {d.dataUrl && (
                  <a
                    href={d.dataUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={`Open ${d.name}`}
                    className="w-8 h-8 rounded-full bg-[var(--soft)] hover:bg-[var(--line2)] inline-flex items-center justify-center text-[var(--head)]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => remove(d.id)}
                  title={`Remove ${d.name}`}
                  className="w-8 h-8 rounded-full bg-[var(--soft)] hover:bg-[#FCEBEA] hover:text-[#A92F2F] inline-flex items-center justify-center text-[var(--muted)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
