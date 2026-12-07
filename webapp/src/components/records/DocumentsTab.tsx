import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, FileText, Trash2, Upload } from 'lucide-react';
import { Button } from '../ui';
import { api } from '../../lib/api';
import { formatDateShort } from '../../lib/constants';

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

export function DocumentsTab({ entityType, entityId }: { entityType: string; entityId: number }) {
  const [docs, setDocs] = useState<RecordDoc[]>([]);
  const [docName, setDocName] = useState('');
  const [category, setCategory] = useState('doc');
  const [expiresAt, setExpiresAt] = useState('');
  const [visibleToEng, setVisibleToEng] = useState(false);
  const [dataUrl, setDataUrl] = useState<string | undefined>();
  const [mimeType, setMimeType] = useState<string | undefined>();

  const load = useCallback(() => {
    api<RecordDoc[]>(`/records/${entityType}/${entityId}/documents`)
      .then(setDocs)
      .catch(() => setDocs([]));
  }, [entityType, entityId]);

  useEffect(() => {
    load();
  }, [load]);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!docName.trim()) setDocName(file.name);
    setMimeType(file.type || 'application/octet-stream');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!docName.trim()) return;
    await api(`/records/${entityType}/${entityId}/documents`, {
      method: 'POST',
      body: JSON.stringify({
        name: docName.trim(),
        category,
        mimeType,
        dataUrl,
        expiresAt: expiresAt || undefined,
        visibleToEngineers: visibleToEng,
      }),
    });
    setDocName('');
    setExpiresAt('');
    setVisibleToEng(false);
    setDataUrl(undefined);
    load();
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
      <form onSubmit={upload} className="p-3.5 rounded-xl bg-[var(--soft)] border border-[var(--line2)] space-y-2.5">
        <div className="font-bold text-[var(--head)]">Upload Document</div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            required
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
            placeholder="Document title *"
            className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
          >
            <option value="doc">General / O&M</option>
            <option value="rams">RAMS</option>
            <option value="insurance">Insurance</option>
            <option value="map">Site Map / Drawing</option>
            <option value="cert">Certificate</option>
          </select>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            title="Expiry date (optional)"
            className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[var(--line)] cursor-pointer font-semibold">
              <Upload className="w-3.5 h-3.5" />
              <span>{dataUrl ? 'File attached ✓' : 'Attach file'}</span>
              <input type="file" onChange={onFile} className="hidden" />
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[var(--head)]">
              <input
                type="checkbox"
                checked={visibleToEng}
                onChange={(e) => setVisibleToEng(e.target.checked)}
                className="accent-[var(--lime)]"
              />
              Show to engineers on mobile app
            </label>
          </div>
          <Button type="submit">Add Document</Button>
        </div>
      </form>

      {docs.length === 0 ? (
        <div className="p-4 rounded-xl bg-[var(--soft)] text-[var(--muted)]">No documents uploaded yet.</div>
      ) : (
        <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl bg-white">
          {docs.map((d) => (
            <div key={d.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-[var(--limeDeep)]" />
                <div>
                  <div className="font-bold text-[var(--head)]">{d.name}</div>
                  <div className="text-[11px] text-[var(--muted)]">
                    {d.category} · Uploaded {formatDateShort(d.createdAt)}
                    {d.expiresAt ? ` · Expires ${formatDateShort(d.expiresAt)}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleEngineerVisible(d)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                    d.visibleToEngineers
                      ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                      : 'bg-[var(--soft)] border-[var(--line)] text-[var(--muted)]'
                  }`}
                >
                  {d.visibleToEngineers ? 'Shown to engineers' : 'Office only'}
                </button>
                {d.dataUrl && (
                  <a
                    href={d.dataUrl}
                    download={d.name}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg border border-[var(--line)] hover:bg-[var(--soft)]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => remove(d.id)}
                  className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--redInk)]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
