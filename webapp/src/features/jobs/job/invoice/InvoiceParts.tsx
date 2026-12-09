import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../../../components/ui/Icon';
import { Modal } from '../../../../components/ui/Modal';
import { useToast } from '../../../../components/ui/toastContext';
import { fileToDataUrl } from '../../../mail/mailTypes';
import type { JobAttachment } from '../jobApi';
import { useAddJobDocument } from './invoiceApi';

/** The prototype's tick box (`.ack`). */
export function Ack({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
  label?: string;
}) {
  return (
    <label className="ack">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span className="bx">
        <Icon name="check" />
      </span>
    </label>
  );
}

/** A document on its own (the prototype's invPreview, cnPreview). */
export function DocModal({
  title,
  onClose,
  children,
  extra,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      className="wom"
      bodyClass="worev one"
      footer={
        <>
          <span className="grow" />
          {extra}
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {children}
    </Modal>
  );
}

/** A job document: an image shown, a PDF in a frame. */
export function JobDocPreview({ doc, onClose }: { doc: JobAttachment; onClose: () => void }) {
  return (
    <DocModal title={doc.filename} onClose={onClose}>
      {doc.mimeType.startsWith('image/') ? (
        <img src={doc.dataUrl} alt={doc.filename} style={{ maxWidth: '100%' }} />
      ) : doc.mimeType === 'application/pdf' ? (
        <iframe title={doc.filename} src={doc.dataUrl} style={{ width: '100%', height: '70vh', border: 0 }} />
      ) : (
        <p className="muted">
          No preview for this file.{' '}
          <a href={doc.dataUrl} download={doc.filename}>
            Download it
          </a>
        </p>
      )}
    </DocModal>
  );
}


export type LockedRow = { key: string; icon: IconName; name: string; sub: string; onPreview: () => void };

/**
 * Attach documents (the prototype's draft card, and ivvDocs on a sent invoice): the PDFs that
 * always go, then the job's documents to tick.
 */
export function DocsCard({
  jobId,
  className,
  note,
  locked,
  docs,
  selected,
  onSelect,
  onPreview,
  selectAll,
}: {
  jobId: number;
  className: string;
  note: string;
  locked: LockedRow[];
  docs: JobAttachment[];
  selected: Set<number>;
  onSelect: (next: Set<number>) => void;
  onPreview: (d: JobAttachment) => void;
  selectAll?: boolean;
}) {
  const toast = useToast();
  const add = useAddJobDocument(jobId);
  const toggle = (id: number, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    onSelect(next);
  };
  const upload = async (files: FileList | null) => {
    if (!files) return;
    const next = new Set(selected);
    for (const f of [...files]) {
      if (f.size > 10 * 1024 * 1024) {
        toast(`${f.name} is over 10 MB`, { warn: true });
        continue;
      }
      const saved = await add
        .mutateAsync({ filename: f.name, mimeType: f.type || 'application/octet-stream', dataUrl: await fileToDataUrl(f) })
        .catch((e: Error) => {
          toast(`Couldn't add ${f.name}: ${e.message}`, { warn: true });
          return null;
        });
      if (saved) next.add(saved.id);
    }
    onSelect(next);
    toast('Added to the job documents');
  };
  const allOn = docs.length > 0 && docs.every((d) => selected.has(d.id));
  const inputId = `docup${jobId}${className.replace(/\W/g, '')}`;
  return (
    <section className={className}>
      <div className="njch">
        <div>
          <h2>Attach documents</h2>
          <p>{note}</p>
        </div>
        <div className="njbtns">
          <label className="btn sm" htmlFor={inputId}>
            <Icon name="plus" />
            Upload
          </label>
          <input
            type="file"
            id={inputId}
            multiple
            hidden
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </div>
      {selectAll && (
        <div className="dtool">
          <Ack
            checked={allOn}
            label="Select all"
            onChange={(on) => onSelect(on ? new Set(docs.map((d) => d.id)) : new Set())}
          />
          <span className="grow">Select all</span>
        </div>
      )}
      <div className="docs">
        {locked.map((r) => (
          <div key={r.key} className="docr2 one ison">
            <Ack checked disabled label={r.name} />
            <span className="dicon xs">
              <Icon name={r.icon} />
            </span>
            <div className="grow">
              <b>{r.name}</b>
              <small>{r.sub}</small>
            </div>
            <div className="dact">
              <button type="button" className="circ sm" aria-label={`Preview ${r.name}`} onClick={r.onPreview}>
                <Icon name="eye" />
              </button>
            </div>
          </div>
        ))}
        {docs.map((d) => {
          const on = selected.has(d.id);
          const img = d.mimeType.startsWith('image/');
          return (
            <div key={d.id} className={on ? 'docr2 one ison' : 'docr2 one'}>
              <Ack checked={on} label={d.filename} onChange={(v) => toggle(d.id, v)} />
              {img ? (
                <button type="button" className="dthumb" onClick={() => onPreview(d)}>
                  <img src={d.dataUrl} alt="" />
                </button>
              ) : (
                <span className="dicon xs">
                  <Icon name="doc" />
                </span>
              )}
              <div className="grow">
                <b>{d.filename}</b>
                <small>{d.uploadedBy}</small>
              </div>
              <div className="dact">
                <button type="button" className="circ sm" aria-label={`Preview ${d.filename}`} onClick={() => onPreview(d)}>
                  <Icon name="eye" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
