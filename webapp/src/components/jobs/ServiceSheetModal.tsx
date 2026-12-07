import React, { useEffect, useState } from 'react';
import { Printer, Plus, Trash2 } from 'lucide-react';
import { Button, Modal } from '../ui';
import { api, type Job, type JobAssetItem } from '../../lib/api';
import {
  buildDefaultFormData,
  getServiceSheetForCategory,
  renderServiceCertificateHtml,
  type ServiceSheetDef,
} from '../../lib/serviceSheets';

export function ServiceSheetModal({
  open,
  job,
  jobAsset,
  onClose,
  onSaved,
}: {
  open: boolean;
  job: Job;
  jobAsset: JobAssetItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [condition, setCondition] = useState('Good');
  const [remedialNotes, setRemedialNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);

  const def: ServiceSheetDef | null = jobAsset ? getServiceSheetForCategory(jobAsset.asset.category) : null;

  useEffect(() => {
    if (!jobAsset || !def) return;
    const base = buildDefaultFormData(def);
    const saved = (jobAsset.formDataJson || {}) as Record<string, unknown>;
    setFormData({
      ...base,
      ...saved,
      chk: { ...((base.chk as Record<string, string>) || {}), ...((saved.chk as Record<string, string>) || {}) },
      cmt: { ...((base.cmt as Record<string, string>) || {}), ...((saved.cmt as Record<string, string>) || {}) },
    });
    setCondition(jobAsset.condition || (saved.cond as string) || 'Good');
    setRemedialNotes(jobAsset.remedialNotes || (saved.rem as string) || '');
    setPreviewHtml(jobAsset.certificateHtml || null);
  }, [jobAsset, open]);

  if (!open || !jobAsset || !def) return null;

  function setField(k: string, v: unknown) {
    setFormData((prev) => ({ ...prev, [k]: v }));
  }

  function setCheck(k: string, v: string) {
    setFormData((prev) => ({
      ...prev,
      chk: { ...((prev.chk as Record<string, string>) || {}), [k]: v },
    }));
  }

  function setCheckCmt(k: string, v: string) {
    setFormData((prev) => ({
      ...prev,
      cmt: { ...((prev.cmt as Record<string, string>) || {}), [k]: v },
    }));
  }

  const anyFail =
    String(formData.pf || 'Pass') === 'Fail' ||
    Object.values((formData.chk as Record<string, string>) || {}).some((v) => v === 'No' || v === 'Fail');

  async function saveSheet(e: React.FormEvent) {
    e.preventDefault();
    if (anyFail && !remedialNotes.trim()) {
      alert('Please enter Remedials & Notes because one or more checks failed.');
      return;
    }
    setSaving(true);
    try {
      const formStatus = anyFail ? 'FAIL' : 'PASS';
      const nextData = { ...formData, cond: condition, rem: remedialNotes };
      const html = renderServiceCertificateHtml({
        jobNumber: job.jobNumber,
        clientName: job.client.name,
        siteName: job.site.name,
        siteAddress: job.site.address,
        assetName: jobAsset!.asset.name,
        assetTag: jobAsset!.asset.assetTag,
        category: jobAsset!.asset.category,
        formStatus,
        condition,
        remedialNotes,
        completedAt: new Date().toISOString(),
        formData: nextData,
      });

      await api(`/jobs/${job.id}/assets/${jobAsset!.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          formStatus,
          condition,
          remedialNotes: remedialNotes.trim() || null,
          formDataJson: nextData,
          certificateHtml: html,
        }),
      });
      setPreviewHtml(html);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  function printCert() {
    if (!previewHtml) return;
    const w = window.open('', '_blank', 'width=860,height=900');
    if (!w) return;
    w.document.write(previewHtml);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  }

  return (
    <Modal open={open} title={`${def.title} · ${jobAsset.asset.name}`} onClose={onClose} maxWidth="max-w-4xl">
      <div className="space-y-4 text-xs max-h-[75vh] overflow-y-auto pr-1">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line2)]">
          <div className="text-[var(--muted)]">
            Standard: <strong className="text-[var(--head)]">{def.std}</strong> · Asset Tag:{' '}
            <span className="font-mono">{jobAsset.asset.assetTag}</span>
          </div>
          {previewHtml && (
            <Button variant="secondary" onClick={printCert}>
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF Certificate</span>
            </Button>
          )}
        </div>

        <form onSubmit={saveSheet} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {def.fields.map((f) => (
              <div key={f.k} className={f.half ? '' : 'sm:col-span-2'}>
                <label className="block font-semibold text-[var(--head)] mb-1">{f.l}</label>
                {f.t === 'select' || f.t === 'yn' || f.t === 'yna' ? (
                  <select
                    value={String(formData[f.k] ?? '')}
                    onChange={(e) => setField(f.k, e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                  >
                    {(f.o || (f.t === 'yn' ? ['Yes', 'No'] : ['Yes', 'No', 'N/A'])).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={String(formData[f.k] ?? '')}
                    onChange={(e) => setField(f.k, e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                )}
              </div>
            ))}
          </div>

          {def.flags && (
            <div className="p-3 rounded-lg bg-[var(--soft)] border border-[var(--line2)]">
              <div className="font-bold text-[var(--head)] mb-2">System Purpose & Luminaire Types</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {def.flags.map((fl) => (
                  <label key={fl.k} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData[fl.k])}
                      onChange={(e) => setField(fl.k, e.target.checked)}
                      className="accent-[var(--lime)]"
                    />
                    <span>{fl.l}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {def.counts && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {def.counts.map((c) => (
                <div key={c.k}>
                  <label className="block font-semibold text-[var(--head)] mb-1">{c.l}</label>
                  <input
                    type="number"
                    min={0}
                    value={Number(formData[c.k] || 0)}
                    onChange={(e) => setField(c.k, Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
              ))}
            </div>
          )}

          {def.checks && (
            <div className="border border-[var(--line2)] rounded-xl overflow-hidden">
              <div className="px-3 py-2 bg-[var(--soft)] font-bold text-[var(--head)] border-b border-[var(--line2)]">
                {def.checksTitle || 'Inspection Checks'}
              </div>
              <div className="divide-y divide-[var(--line2)]">
                {def.checks.map((ch) => {
                  const val = ((formData.chk as Record<string, string>) || {})[ch.k] || 'Yes';
                  const cmt = ((formData.cmt as Record<string, string>) || {})[ch.k] || '';
                  return (
                    <div key={ch.k} className="p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex-1 min-w-[220px]">
                        {ch.g && <span className="text-[10px] font-bold text-[var(--muted)] mr-1.5">[{ch.g}]</span>}
                        <span className="text-[var(--head)]">{ch.l}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {(ch.o || ['Yes', 'No', 'N/A']).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setCheck(ch.k, opt)}
                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                              val === opt
                                ? opt === 'No' || opt === 'Fail'
                                  ? 'bg-[var(--redSoft)] border-[#F2C4C1] text-[var(--redInk)]'
                                  : 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                                : 'bg-white border-[var(--line)] text-[var(--muted)]'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                        {ch.cmt && (
                          <input
                            value={cmt}
                            onChange={(e) => setCheckCmt(ch.k, e.target.value)}
                            placeholder="Note"
                            className="w-28 px-2 py-0.5 rounded border border-[var(--line)]"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {def.tables?.map((t) => {
            const rows = (formData[t.k] as Record<string, string>[] | undefined) || [];
            return (
              <div key={t.k} className="border border-[var(--line2)] rounded-xl overflow-hidden">
                <div className="px-3 py-2 bg-[var(--soft)] flex items-center justify-between border-b border-[var(--line2)]">
                  <span className="font-bold text-[var(--head)]">{t.l}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      const blank: Record<string, string> = {};
                      t.cols.forEach((c) => {
                        blank[c.k] = c.o?.[0] || '';
                      });
                      setField(t.k, [...rows, blank]);
                    }}
                  >
                    <Plus className="w-3 h-3" /> Add row
                  </Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-white border-b border-[var(--line2)] text-[var(--muted)]">
                      <tr>
                        {t.cols.map((c) => (
                          <th key={c.k} className="px-2 py-1.5">
                            {c.l}
                          </th>
                        ))}
                        <th className="w-8" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line2)]">
                      {rows.map((r, ri) => (
                        <tr key={ri}>
                          {t.cols.map((c) => (
                            <td key={c.k} className="p-1">
                              {c.t === 'select' ? (
                                <select
                                  value={r[c.k] || ''}
                                  onChange={(e) => {
                                    const next = [...rows];
                                    next[ri] = { ...next[ri], [c.k]: e.target.value };
                                    setField(t.k, next);
                                  }}
                                  className="w-full px-1.5 py-1 rounded border border-[var(--line)] bg-white"
                                >
                                  {(c.o || []).map((o) => (
                                    <option key={o} value={o}>
                                      {o}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  value={r[c.k] || ''}
                                  onChange={(e) => {
                                    const next = [...rows];
                                    next[ri] = { ...next[ri], [c.k]: e.target.value };
                                    setField(t.k, next);
                                  }}
                                  className="w-full px-1.5 py-1 rounded border border-[var(--line)]"
                                />
                              )}
                            </td>
                          ))}
                          <td className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() => setField(t.k, rows.filter((_, idx) => idx !== ri))}
                              className="text-[var(--muted)] hover:text-[var(--redInk)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--line2)]">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Overall Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Poor">Poor</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[var(--head)] mb-1">
                Remedials & Notes {anyFail ? '*' : ''}
              </label>
              <input
                value={remedialNotes}
                onChange={(e) => setRemedialNotes(e.target.value)}
                placeholder="Note defects, parts required, or observations..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Service Sheet & Certificate'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
