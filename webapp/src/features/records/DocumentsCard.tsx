import { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { dmy } from '../jobs/jobList';
import type { RecordEntity } from '../clients/clientsApi';
import { MAX_DOC_BYTES, readAsDataUrl, useDocumentMutations, useDocuments } from './documentsApi';

const HINT: Record<RecordEntity, string> = {
  client:
    'Inductions, permits, contracts and site rules. Tick Show to engineers and it appears in the app under Clients.',
  site: 'Drawings, asbestos register, site rules. Tick Show to engineers to put it on every job at this site.',
};

/** Files kept against a client or site (the prototype's rcDocs). */
export function DocumentsCard({ type, id }: { type: RecordEntity; id: number }) {
  const toast = useToast();
  const docs = useDocuments(type, id);
  const { add, update, remove } = useDocumentMutations(type, id);
  const [uploading, setUploading] = useState(0);
  const list = docs.data ?? [];

  const upload = async (files: File[]) => {
    const big = files.filter((f) => f.size > MAX_DOC_BYTES);
    if (big.length) toast(`${big.map((f) => f.name).join(', ')} is over 10 MB, so it wasn't added`, { warn: true });
    const ok = files.filter((f) => f.size <= MAX_DOC_BYTES);
    if (!ok.length) return;
    setUploading((n) => n + ok.length);
    let added = 0;
    for (const f of ok) {
      try {
        const dataUrl = await readAsDataUrl(f);
        await add.mutateAsync({ name: f.name, mimeType: f.type || undefined, dataUrl, visibleToEngineers: true });
        added++;
      } catch (e) {
        toast(`Couldn't add ${f.name}: ${(e as Error).message}`, { warn: true });
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (added) toast(added === 1 ? 'Document added' : `${added} documents added`);
  };

  return (
    <section className="card njc rcc">
      <div className="njch">
        <div>
          <h2>Documents</h2>
          <p>{HINT[type]}</p>
        </div>
        <span className="grow" />
        <label className={uploading ? 'btn sm go dis' : 'btn sm go'}>
          <Icon name="plus" />
          {uploading ? 'Uploading…' : 'Upload'}
          <input
            type="file"
            hidden
            multiple
            disabled={uploading > 0}
            aria-label="Upload documents"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = '';
              void upload(files);
            }}
          />
        </label>
      </div>
      {docs.isPending ? (
        <div className="docsempty">Loading…</div>
      ) : docs.isError ? (
        <div className="docsempty">Couldn&rsquo;t load the documents: {docs.error.message}</div>
      ) : list.length ? (
        <div className="rcdl">
          {list.map((d) => (
            <div className="rcd" key={d.id} data-doc={d.id}>
              <span className="dicon xs">
                <Icon name="doc" />
              </span>
              <div className="grow">
                {d.dataUrl ? (
                  <a className="lnk" href={d.dataUrl} download={d.name}>
                    <b>{d.name}</b>
                  </a>
                ) : (
                  <b>{d.name}</b>
                )}
                <small>
                  Added {dmy(d.createdAt)} by {d.uploadedBy}
                  {d.expiresAt ? `, expires ${dmy(d.expiresAt)}` : ''}
                </small>
              </div>
              <label className="rctg">
                <input
                  type="checkbox"
                  checked={d.visibleToEngineers}
                  onChange={(e) =>
                    update.mutate(
                      { docId: d.id, patch: { visibleToEngineers: e.target.checked } },
                      { onError: (er) => toast(`Couldn't save: ${er.message}`, { warn: true }) },
                    )
                  }
                />
                <i />
                <span>Show to engineers</span>
              </label>
              <button
                type="button"
                className="circ sm"
                aria-label={`Remove ${d.name}`}
                onClick={() => {
                  if (!window.confirm(`Remove ${d.name}? This can't be undone.`)) return;
                  remove.mutate(d.id, {
                    onSuccess: () => toast('Document removed'),
                    onError: (er) => toast(`Couldn't remove it: ${er.message}`, { warn: true }),
                  });
                }}
              >
                <Icon name="x" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="docsempty">No documents yet.</div>
      )}
    </section>
  );
}
