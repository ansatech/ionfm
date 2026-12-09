import { useRef, useState, type DragEvent } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { useInboxAttachmentUrl } from '../../inbox/inboxApi';
import { woFiles, type WoDoc } from './worksOrder';

const ACCEPT = '.pdf,.eml,.txt,application/pdf,message/rfc822,text/plain';

const when = (d?: string) => {
  if (!d) return '';
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
};

/** One PDF of the document, shown in the browser's own PDF viewer. */
function PdfView({ pdf }: { pdf: WoDoc['pdfs'][number] }) {
  const inbox = useInboxAttachmentUrl(pdf.inboxAttachmentId);
  const local = pdf.fileKey ? woFiles.url(pdf.fileKey) : null;
  const url = pdf.inboxAttachmentId != null ? inbox.data : local;
  return (
    <div className="pdfv">
      {url ? (
        <iframe src={url} title={pdf.name} style={{ width: '100%', height: '56vh', border: 0, borderRadius: 6, background: '#fff' }} />
      ) : (
        <div className="pdfload">
          {inbox.isError
            ? `Could not open the PDF: ${inbox.error.message}`
            : pdf.fileKey && !local
              ? 'The PDF was too large to keep after a reload. Replace it to see it again.'
              : 'Opening the PDF'}
        </div>
      )}
    </div>
  );
}

type Props = {
  doc: WoDoc | null;
  scanning: string | null;
  isQuote: boolean;
  onFile: (f: File) => void;
  onRemove: () => void;
  onView: (i: number) => void;
};

/** The works order beside the New job form: drop zone, reading, then the document and what was filled (docPanel). */
export function WorksOrderPanel({ doc, scanning, isQuote, onFile, onRemove, onView }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const pick = (files: FileList | null) => {
    const f = files?.[0];
    if (f) onFile(f);
    if (input.current) input.current.value = '';
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    pick(e.dataTransfer.files);
  };
  const fileInput = (
    <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => pick(e.target.files)} />
  );

  if (scanning) {
    return (
      <section className="card docp">
        <div className="scan">
          <div className="scanbar">
            <i />
          </div>
          <b>Reading {scanning}</b>
          <p>Finding the client, site, order numbers, priority and deadlines.</p>
        </div>
      </section>
    );
  }

  if (!doc) {
    return (
      <section className="card docp">
        <label
          className={over ? 'drop2 over' : 'drop2'}
          tabIndex={0}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              input.current?.click();
            }
          }}
        >
          {fileInput}
          <span className="dicon">
            <Icon name="doc" />
          </span>
          <b>{isQuote ? 'Upload the client request, PO or email' : 'Upload the works order, PO or email'}</b>
          <span>
            Drag a PDF or saved email (.eml) here, or <u>choose a file</u>. We&apos;ll read it and fill in the{' '}
            {isQuote ? 'quote' : 'job'}.
          </span>
        </label>
      </section>
    );
  }

  const views: { label: string; k: 'email' | number }[] = [];
  if (doc.text) views.push({ label: doc.kind === 'email' ? 'Email' : 'Text', k: 'email' });
  doc.pdfs.forEach((p, i) => views.push({ label: p.name, k: i }));
  const v = views[Math.min(doc.view, views.length - 1)];

  return (
    <section
      className="card docp"
      onDragOver={(e) => e.preventDefault()}
      onDrop={drop}
    >
      <div className="dph">
        <span className="dicon sm">
          <Icon name={doc.kind === 'email' ? 'mail' : 'doc'} />
        </span>
        <div className="grow">
          <b>{doc.name}</b>
          <small>
            {doc.found.length
              ? `${doc.found.length} details filled in. Check them against the document.`
              : 'No job details found. Fill the form in from the document.'}
          </small>
        </div>
        <button type="button" className="btn sm" onClick={() => input.current?.click()}>
          Replace
        </button>
        <button type="button" className="circ sm" onClick={onRemove} aria-label="Remove document">
          <Icon name="x" />
        </button>
      </div>
      {views.length > 1 && (
        <div className="dvt">
          {views.map((x, i) => (
            <button key={i} type="button" className={x === v ? 'on' : undefined} onClick={() => onView(i)}>
              <Icon name={x.k === 'email' ? 'mail' : 'doc'} />
              <span>{x.label}</span>
            </button>
          ))}
        </div>
      )}
      {v && (
        <div className="dview">
          {v.k === 'email' ? (
            <div className="mailv">
              {doc.kind === 'email' && (
                <div className="mh2">
                  <b>{doc.subject ?? ''}</b>
                  <small>
                    From {doc.from ?? ''}
                    {doc.date && (
                      <>
                        <br />
                        {when(doc.date)}
                      </>
                    )}
                  </small>
                </div>
              )}
              <pre>{doc.text}</pre>
            </div>
          ) : (
            <PdfView key={`${doc.name}-${v.k}`} pdf={doc.pdfs[v.k]} />
          )}
        </div>
      )}
      {doc.warnings.map((w) => (
        <p key={w} className="muted" style={{ margin: '12px 0 0', fontSize: 13 }}>
          {w}
        </p>
      ))}
      {doc.found.length > 0 && (
        <div className="foundl">
          <b>Filled from this document</b>
          {doc.found.map((f) => (
            <div key={f.label}>
              <span>{f.label}</span>
              <em>{f.display}</em>
            </div>
          ))}
        </div>
      )}
      {fileInput}
    </section>
  );
}
