import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useCurrentUser } from '../../api/auth';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { printElement } from '../../lib/print';
import { downloadPdf, pdfDataUrl } from '../../lib/textPdf';
import { useContacts } from '../clients/clientsApi';
import { quotePdf } from '../invoices/invoiceDocs';
import { Field } from '../jobs/form/Field';
import { Ack } from '../jobs/job/invoice/InvoiceParts';
import { useJob, type JobAttachment, type JobDetail } from '../jobs/job/jobApi';
import { gbp } from '../jobs/jobList';
import { MailCompose } from '../mail/MailCompose';
import { emailListError, fileToDataUrl, tidyEmails, toPayload, type MailAtt } from '../mail/mailTypes';
import { RoleChips } from '../mail/RoleChips';
import { fnMails, roleWho } from '../mail/roles';
import { Signature } from '../mail/Signature';
import { QuoteDocument } from './QuoteDocument';
import { chaseEmailText, nextQuoteFile, quoteDocData, sendEmailText, sentQuoteFile, type QuoteDocJob } from './quoteEmail';
import { useQuoteAccept, useQuoteChase, useQuoteSent } from './quotesApi';

/** The quote's view of the job page's detail. */
const quoteJob = (job: JobDetail): QuoteDocJob => {
  const site = job.site as { name?: string; address?: string | null; postcode?: string | null };
  return {
    ...job,
    client: { name: job.client.name, invoiceEmail: job.client.invoiceEmail },
    site: { name: site.name ?? '', address: site.address ?? null, postcode: site.postcode ?? null },
  };
};

/** The quote document on its own, with Print (the prototype's Preview quote). */
export function QuotePreviewModal({ job, onClose }: { job: JobDetail; onClose: () => void }) {
  const contacts = useContacts('client', job.client.id);
  const now = useNow(60_000);
  const doc = useRef<HTMLDivElement>(null);
  const d = quoteDocData(quoteJob(job), contacts.data ?? [], now);
  return (
    <Modal
      open
      title={`Quote QU-${job.jobNumber}`}
      onClose={onClose}
      className="qpmodal"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn" onClick={() => downloadPdf(`Quote QU-${job.jobNumber}.pdf`, quotePdf(d))}>
            <Icon name="down" />
            Download
          </button>
          <button
            type="button"
            className="btn go"
            onClick={() => doc.current && printElement(doc.current, `Quote QU-${job.jobNumber}`)}
          >
            <Icon name="doc" />
            Print or save as PDF
          </button>
        </>
      }
    >
      <div className="worev one">
        <QuoteDocument ref={doc} d={d} />
      </div>
    </Modal>
  );
}

type QAtt = MailAtt & { sub: string; off?: boolean; doc?: JobAttachment };
const kindOf = (d: JobAttachment) =>
  d.mimeType.startsWith('image/') ? 'Photo' : d.mimeType.startsWith('video/') ? 'Video' : 'Document';

/**
 * Send the quote (the prototype's qSendOpen with mlDecor): To, Cc, Subject, message, the quote PDF
 * and documents to tick, then Send. Sending is switched off: Send records the email on the quote,
 * saves the PDF to its documents and marks it sent.
 */
export function SendQuoteModal({ job, onClose }: { job: JobDetail; onClose: () => void }) {
  const toast = useToast();
  const sender = useCurrentUser().data?.email ?? null;
  const contacts = useContacts('client', job.client.id).data ?? [];
  const now = useNow(60_000);
  const sent = useQuoteSent();
  const qj = quoteJob(job);
  const text = sendEmailText(qj);
  const main = roleWho(contacts, 'Quotes').main;
  const [toEdit, setTo] = useState<string | null>(null);
  const to = toEdit ?? (main?.email || fnMails(contacts, 'Quotes', []).join(', '));
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState(text.subject);
  const [body, setBody] = useState(text.body);
  const d = quoteDocData(qj, contacts, now);
  const mainName = nextQuoteFile(qj);
  const [extra, setExtra] = useState<QAtt[]>([]);
  const [mainOff, setMainOff] = useState(false);
  const [mainGone, setMainGone] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pv, setPv] = useState<string | null>(null);
  const atts: QAtt[] = [
    ...(mainGone
      ? []
      : [{ name: mainName, sub: 'Quote', off: mainOff, preview: () => <QuoteDocument d={d} /> } as QAtt]),
    ...extra,
  ];
  const have = new Set(atts.map((a) => a.name));
  const pickable = (job.attachments ?? []).filter((x) => !have.has(x.filename) && !/^Quote QU-/.test(x.filename));
  const shown = atts.find((a) => a.name === pv);

  const toggle = (a: QAtt, on: boolean) => {
    if (a.name === mainName && !a.doc && !a.dataUrl) setMainOff(!on);
    else setExtra((x) => x.map((y) => (y === a ? { ...y, off: !on } : y)));
  };
  const remove = (a: QAtt) => {
    if (a.name === mainName && !a.doc && !a.dataUrl) setMainGone(true);
    else setExtra((x) => x.filter((y) => y !== a));
    if (pv === a.name) setPv(null);
  };
  const upload = async (files: FileList | null) => {
    if (!files) return;
    const added: QAtt[] = [];
    for (const f of [...files]) {
      if (f.size > 10 * 1024 * 1024) {
        toast(`${f.name} is over 10 MB`, { warn: true });
        continue;
      }
      const dataUrl = await fileToDataUrl(f);
      added.push({
        name: f.name,
        sub: 'Uploaded',
        dataUrl,
        preview: f.type.startsWith('image/') ? () => <img src={dataUrl} alt={f.name} style={{ maxWidth: '100%' }} /> : undefined,
      });
    }
    setExtra((x) => [...x, ...added]);
  };

  const send = () => {
    const list = tidyEmails(to);
    if (!list.length) return toast('Add the client email', { warn: true });
    const bad = emailListError('To', to) ?? emailListError('Cc', cc);
    if (bad) return toast(bad, { warn: true });
    const ccList = tidyEmails(cc);
    const going: MailAtt[] = atts
      .filter((a) => !a.off)
      .map((a) => (a.name === mainName && !a.doc && !a.dataUrl ? { name: a.name, dataUrl: pdfDataUrl(quotePdf(d)) } : a));
    sent.mutate(
      { jobNumber: job.jobNumber, email: toPayload({ to: list, cc: ccList, subject, body, atts: going }) },
      {
        onSuccess: () => {
          toast(`Email sent to ${list.join(', ')}`);
          onClose();
        },
        onError: (e) => toast(`Couldn't send the quote: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <Modal
      open
      title="Send quote"
      onClose={sent.isPending ? () => {} : onClose}
      className="eta"
      bodyClass="etab"
      footer={
        <>
          <span className="hint grow">{sender ? `Sends from ${sender} and saves a copy to the quote.` : ''}</span>
          <button type="button" className="btn" onClick={onClose} disabled={sent.isPending}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={send} disabled={sent.isPending}>
            <Icon name="mail" />
            {sent.isPending ? 'Sending…' : 'Send'}
          </button>
        </>
      }
    >
      <label className="ef">
        <span>To</span>
        <input className="in" id="qmTo" inputMode="email" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
      </label>
      <RoleChips contacts={contacts} fn="Quotes" value={to} onChange={setTo} />
      <label className="ef">
        <span>Cc</span>
        <input
          className="in"
          id="mlCc"
          inputMode="email"
          value={cc}
          placeholder="Optional. Separate addresses with a comma"
          onChange={(e) => setCc(e.target.value)}
        />
      </label>
      <label className="ef">
        <span>Subject</span>
        <input className="in" id="qmSub" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </label>
      <textarea
        className="in etabody"
        id="qmBody"
        rows={8}
        value={body}
        aria-label="Message"
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="mlah">
        <b>Attach documents</b>
        <span className="grow" />
        <button type="button" className="btn sm" onClick={() => setPicking((v) => !v)}>
          <Icon name="plus" />
          From this quote
        </button>
        <label className="btn sm">
          <Icon name="plus" />
          Upload
          <input
            type="file"
            multiple
            hidden
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {picking && (
        <div id="qmPick">
          <div className="qepick">
            {pickable.length ? (
              pickable.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  className="qepr qmp"
                  onClick={() =>
                    setExtra((a) => [
                      ...a,
                      {
                        name: x.filename,
                        sub: kindOf(x),
                        jobAttachmentId: x.id,
                        doc: x,
                        preview: x.mimeType.startsWith('image/')
                          ? () => <img src={x.dataUrl} alt={x.filename} style={{ maxWidth: '100%' }} />
                          : undefined,
                      },
                    ])
                  }
                >
                  <span className="dicon xs">
                    {x.mimeType.startsWith('image/') ? <img src={x.dataUrl} alt="" /> : <Icon name="doc" />}
                  </span>
                  <span className="grow">
                    {x.filename}
                    <small>{x.uploadedBy}</small>
                  </span>
                  <Icon name="plus" />
                </button>
              ))
            ) : (
              <small className="muted">No other documents on this quote.</small>
            )}
          </div>
        </div>
      )}
      <div className="rpatt" id="qAtts">
        {atts.length ? (
          <div className="docs rpatl">
            {atts.map((a) => (
              <div key={a.name} className={a.off ? 'docr2 one off' : 'docr2 one'}>
                <span title={a.off ? 'Not attached. Tick to attach' : 'Attached to this email'}>
                  <Ack checked={!a.off} label={`Attach ${a.name}`} onChange={(on) => toggle(a, on)} />
                </span>
                <span className="dicon xs">
                  {a.doc?.mimeType.startsWith('image/') ? <img src={a.doc.dataUrl} alt="" /> : <Icon name="doc" />}
                </span>
                <div className="grow">
                  <b className="rpatn">{a.name}</b>
                  <small>{a.sub}</small>
                </div>
                <div className="dact">
                  <button
                    type="button"
                    className="circ sm"
                    title="Preview"
                    aria-label={`Preview ${a.name}`}
                    disabled={!a.preview}
                    onClick={() => setPv(pv === a.name ? null : a.name)}
                  >
                    <Icon name="eye" />
                  </button>
                  <button type="button" className="circ sm" aria-label={`Remove ${a.name}`} onClick={() => remove(a)}>
                    <Icon name="x" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <small className="muted">No attachments.</small>
        )}
      </div>
      {shown?.preview && (
        <div className="pilprev gmprev">
          <div className="worev one">{shown.preview()}</div>
        </div>
      )}
      <Signature from={sender} />
    </Modal>
  );
}

/** Chase a sent quote (the prototype's qChase), with the PDF that was sent. */
export function ChaseQuoteModal({ jobNumber, onClose }: { jobNumber: number; onClose: () => void }) {
  const toast = useToast();
  const job = useJob(jobNumber).data;
  const contacts = useContacts('client', job?.client.id ?? 0);
  const chase = useQuoteChase();
  if (!job || contacts.isPending) return null;
  const qj = quoteJob(job);
  const text = chaseEmailText(qj);
  const file = sentQuoteFile(qj);
  const pdf = (job.attachments ?? []).find((a) => a.filename === file);
  const list = contacts.data ?? [];
  return (
    <MailCompose
      title="Chase quote"
      fn="Quotes"
      contacts={list}
      to={fnMails(list, 'Quotes', [job.client.invoiceEmail]).join(', ')}
      subject={text.subject}
      body={text.body}
      atts={pdf ? [{ name: file, jobAttachmentId: pdf.id }] : []}
      onSend={async (email) => {
        await chase.mutateAsync({ jobNumber, email });
        toast(`Email sent to ${email.to.join(', ')}`);
      }}
      onClose={onClose}
    />
  );
}

/**
 * Accept a quote, and usually make the job from it (the prototype's qAcceptOpen and qConvert).
 * Afterwards it shows the job that was made, with a button to open it.
 */
export function AcceptQuoteModal({
  quote,
  onClose,
}: {
  quote: { jobNumber: number; name: string; orderRef: string | null; value: number; convertedJobNo: number | null };
  onClose: () => void;
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const accept = useQuoteAccept();
  const [po, setPo] = useState(quote.orderRef && quote.orderRef !== 'None' ? quote.orderRef : '');
  const [makeJob, setMakeJob] = useState(!quote.convertedJobNo);
  const [made, setMade] = useState<{ jobNumber: number; po: boolean } | null>(null);

  const submit = () =>
    accept.mutate(
      { jobNumber: quote.jobNumber, orderRef: po.trim() || undefined, createJob: makeJob },
      {
        onSuccess: (r) => {
          if (r.job) setMade({ jobNumber: r.job.jobNumber, po: !!po.trim() });
          else {
            toast(`Quote QU-${quote.jobNumber} marked accepted`);
            onClose();
          }
        },
        onError: (e) => toast(`Couldn't accept the quote: ${e.message}`, { warn: true }),
      },
    );

  if (made)
    return (
      <Modal
        open
        title={`Job ${made.jobNumber} created`}
        onClose={onClose}
        className="tomodal"
        footer={
          <>
            <span className="grow" />
            <button type="button" className="btn" onClick={onClose}>
              Done
            </button>
            <button
              type="button"
              className="btn go"
              onClick={() => {
                onClose();
                navigate(`/jobs/${made.jobNumber}`);
              }}
            >
              <Icon name="jobs" />
              Open job {made.jobNumber}
            </button>
          </>
        }
      >
        <p className="muted qokp">
          From quote QU-{quote.jobNumber}. The works, assets, documents and quoted costs are on the job
          {made.po ? '.' : '. No order number yet, so it is flagged as awaiting a purchase order.'}
        </p>
      </Modal>
    );

  return (
    <Modal
      open
      title={`Accept quote QU-${quote.jobNumber}`}
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose} disabled={accept.isPending}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={submit} disabled={accept.isPending}>
            <Icon name="check" />
            Accept quote
          </button>
        </>
      }
    >
      <div className="qsum">
        <b>{quote.name || `Quote QU-${quote.jobNumber}`}</b>
        <span className="num">{gbp(quote.value)}</span>
      </div>
      <Field label="Client purchase order number" hint="Leave empty if it's still to come" full>
        <input className="in" value={po} onChange={(e) => setPo(e.target.value)} aria-label="Purchase order number" />
      </Field>
      {quote.convertedJobNo ? (
        <p className="muted">Job {quote.convertedJobNo} was already created from this quote.</p>
      ) : (
        <label className={makeJob ? 'qnov on' : 'qnov'}>
          <input type="checkbox" checked={makeJob} onChange={(e) => setMakeJob(e.target.checked)} />
          <span className="qbx">
            <Icon name="check" />
          </span>
          <span>
            <b>Create the job now</b>
            <small>Copies the works, assets, documents and price into a new job, ready to schedule.</small>
          </span>
        </label>
      )}
    </Modal>
  );
}
