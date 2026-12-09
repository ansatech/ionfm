import { useRef, useState } from 'react';
import { ConfirmDelete } from '../../../../components/ui/ConfirmDelete';
import { Icon, type IconName } from '../../../../components/ui/Icon';
import { PreviewLayer } from '../../../../components/ui/PreviewLayer';
import { useToast } from '../../../../components/ui/toastContext';
import { fileToDataUrl } from '../../../mail/mailTypes';
import { dmy, hm } from '../../jobList';
import { JobDocPreview } from '../invoice/InvoiceParts';
import type { JobAttachment, JobDetail } from '../jobApi';
import { useDeleteJobDocument, useUpdateJobDocument, useUploadJobDocument } from './docsApi';

/** Where a document came from, as the prototype's `source` line says it. */
const SOURCE: Record<string, string> = {
  photo: 'Photo',
  doc: 'Uploaded',
  jobcard: 'Job report',
  inv: 'Invoice',
  cn: 'Credit note',
  quote: 'Quote',
  customer_sig: 'Customer signature',
  engineer_sig: 'Engineer signature',
};
const isImg = (d: JobAttachment) => d.mimeType.startsWith('image/');
const iconOf = (d: JobAttachment): IconName =>
  d.kind === 'sap' ? 'shield' : d.kind === 'jobcard' ? 'form' : isImg(d) ? 'eye' : 'doc';

/**
 * The job's documents (the prototype's njDocsCard): uploads, photos and forms from the engineer app,
 * job cards, invoices and credit notes. Rename, show to the engineer, preview and delete.
 */
export function JobDocsCard({ job }: { job: JobDetail }) {
  const toast = useToast();
  const upload = useUploadJobDocument(job.id);
  const update = useUpdateJobDocument(job.id);
  const remove = useDeleteJobDocument(job.id);
  const docs = job.attachments ?? [];
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [pv, setPv] = useState<JobAttachment | null>(null);
  const [del, setDel] = useState<JobAttachment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const upRef = useRef<HTMLInputElement>(null);
  const sapRef = useRef<HTMLInputElement>(null);

  const picked = docs.filter((d) => sel.has(d.id));
  const allOn = docs.length > 0 && picked.length === docs.length;
  const fail = (what: string) => (e: Error) => toast(`Couldn't ${what}: ${e.message}`, { warn: true });

  const add = async (files: FileList | null, sap: boolean) => {
    if (!files?.length) return;
    setBusy(true);
    let n = 0;
    for (const f of [...files]) {
      if (f.size > 10 * 1024 * 1024) {
        toast(`${f.name} is over 10 MB`, { warn: true });
        continue;
      }
      try {
        await upload.mutateAsync({
          filename: f.name,
          mimeType: f.type || 'application/octet-stream',
          dataUrl: await fileToDataUrl(f),
          ...(sap ? { kind: 'sap' as const } : {}),
        });
        n++;
      } catch (e) {
        toast(`Couldn't add ${f.name}: ${(e as Error).message}`, { warn: true });
      }
    }
    setBusy(false);
    if (n) toast(sap ? `${n} Site Audit Pro file${n > 1 ? 's' : ''} added` : `${n} file${n > 1 ? 's' : ''} uploaded`);
  };

  const rename = (d: JobAttachment, v: string) => {
    const name = v.trim();
    if (!name || name === d.filename) return;
    update.mutate({ id: d.id, patch: { filename: name } }, { onError: fail('rename it') });
  };

  const showAll = () => {
    const off = picked.filter((d) => !d.visibleToEngineer);
    Promise.all(off.map((d) => update.mutateAsync({ id: d.id, patch: { visibleToEngineer: true } })))
      .then(() => toast(`${picked.length} shown to the engineer`))
      .catch(fail('show them to the engineer'));
  };

  const doDelete = (list: JobAttachment[]) => {
    setDel(null);
    Promise.all(list.map((d) => remove.mutateAsync(d.id)))
      .then(() => {
        setSel(new Set());
        toast(`${list.length} deleted`);
      })
      .catch(fail('delete it'));
  };

  const tick = (id: number, on: boolean) =>
    setSel((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  return (
    <section className="card njc jdocs">
      <div className="njch">
        <div>
          <h2>Documents</h2>
          <p>Includes photos and forms from the engineer app.</p>
        </div>
        <div className="njbtns">
          <button type="button" className="btn sm" disabled={busy} onClick={() => sapRef.current?.click()}>
            <Icon name="shield" />
            Add Site Audit Pro
          </button>
          <input
            ref={sapRef}
            type="file"
            accept=".pdf,application/pdf,image/*"
            multiple
            hidden
            onChange={(e) => {
              add(e.target.files, true);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn sm" disabled={busy} onClick={() => upRef.current?.click()}>
            <Icon name="plus" />
            Upload
          </button>
          <input
            ref={upRef}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              add(e.target.files, false);
              e.target.value = '';
            }}
          />
        </div>
      </div>
      {docs.length ? (
        <>
          <div className="dtool">
            <label className="ack">
              <input
                type="checkbox"
                checked={allOn}
                onChange={(e) => setSel(e.target.checked ? new Set(docs.map((d) => d.id)) : new Set())}
                aria-label="Select all"
              />
              <span className="bx">
                <Icon name="check" />
              </span>
            </label>
            <span className="grow">{picked.length ? `${picked.length} selected` : 'Select all'}</span>
            {picked.length > 0 && (
              <>
                <button type="button" className="btn sm" onClick={showAll}>
                  <Icon name="eye" />
                  Show to engineer
                </button>
                <button type="button" className="btn sm danger" onClick={() => setDel(picked)}>
                  <Icon name="x" />
                  Delete
                </button>
              </>
            )}
          </div>
          <div className="docs">
            {docs.map((d) => (
              <div key={d.id} className={sel.has(d.id) ? 'docr2 one ison' : 'docr2 one'}>
                <label className="ack">
                  <input
                    type="checkbox"
                    checked={sel.has(d.id)}
                    onChange={(e) => tick(d.id, e.target.checked)}
                    aria-label={`Select ${d.filename}`}
                  />
                  <span className="bx">
                    <Icon name="check" />
                  </span>
                </label>
                {isImg(d) ? (
                  <button type="button" className="dthumb" onClick={() => setPv(d)}>
                    <img src={d.dataUrl} alt="" />
                  </button>
                ) : (
                  <span className="dicon xs">
                    <Icon name={iconOf(d)} />
                  </span>
                )}
                <div className="grow">
                  <input
                    key={d.filename}
                    className="dname"
                    defaultValue={d.filename}
                    aria-label={`Rename ${d.filename}`}
                    title="Click to rename"
                    onBlur={(e) => rename(d, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                      if (e.key === 'Escape') {
                        e.currentTarget.value = d.filename;
                        e.currentTarget.blur();
                      }
                    }}
                  />
                  <small>
                    {d.kind === 'sap' ? (
                      <span className="flag ok" style={{ marginRight: 6 }}>
                        Site Audit Pro
                      </span>
                    ) : (
                      `${SOURCE[d.kind] ?? 'Document'}, `
                    )}
                    {d.uploadedBy}, {dmy(d.createdAt)} {hm(d.createdAt)}
                  </small>
                </div>
                <div className="dact">
                  <label className={d.visibleToEngineer ? 'ecv on' : 'ecv'} title="Engineer can view this on the mobile app">
                    <input
                      type="checkbox"
                      checked={d.visibleToEngineer}
                      onChange={(e) =>
                        update.mutate(
                          { id: d.id, patch: { visibleToEngineer: e.target.checked } },
                          { onError: fail('change who can see it') },
                        )
                      }
                    />
                    <span className="bx">
                      <Icon name="check" />
                    </span>
                    Engineer
                  </label>
                  <button type="button" className="circ sm" title="Preview" aria-label={`Preview ${d.filename}`} onClick={() => setPv(d)}>
                    <Icon name="eye" />
                  </button>
                  <button type="button" className="circ sm" aria-label={`Delete ${d.filename}`} onClick={() => setDel([d])}>
                    <Icon name="x" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="docsempty">No documents yet. Upload files, or they arrive here from the engineer app.</div>
      )}
      {pv &&
        (pv.mimeType.startsWith('video/') ? (
          <PreviewLayer title={pv.filename} onClose={() => setPv(null)}>
            <video src={pv.dataUrl} controls style={{ width: '100%', borderRadius: 12 }} />
          </PreviewLayer>
        ) : (
          <JobDocPreview doc={pv} onClose={() => setPv(null)} />
        ))}
      {del && (
        <ConfirmDelete
          title={`Delete ${del.length > 1 ? `${del.length} documents` : del[0].filename}?`}
          what="This can't be undone."
          note="The deletion is recorded in the activity."
          onCancel={() => setDel(null)}
          onConfirm={() => doDelete(del)}
        />
      )}
    </section>
  );
}
