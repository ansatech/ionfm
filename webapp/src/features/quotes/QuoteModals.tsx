import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { useContacts } from '../clients/clientsApi';
import { Field } from '../jobs/form/Field';
import type { JobDetail } from '../jobs/job/jobApi';
import { dmy, gbp } from '../jobs/jobList';
import { QuoteDocument } from './QuoteDocument';
import {
  chaseEmailText,
  mailtoHref,
  openEmail,
  parseRecipients,
  placeOf,
  printElement,
  quoteRecipients,
  sendEmailText,
} from './quoteEmail';
import { useQuoteAccept, useQuoteChase, useQuoteSent } from './quotesApi';

/** The quote document on its own, with Print (the prototype's Preview quote). */
export function QuotePreviewModal({ job, onClose }: { job: JobDetail; onClose: () => void }) {
  const contacts = useContacts('client', job.client.id);
  const now = useNow(60_000);
  const doc = useRef<HTMLDivElement>(null);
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
        <QuoteDocument ref={doc} job={job} contacts={contacts.data ?? []} date={now} />
      </div>
    </Modal>
  );
}

function EmailFields({
  to,
  subject,
  body,
  onTo,
  onSubject,
  onBody,
}: {
  to: string;
  subject: string;
  body: string;
  onTo: (v: string) => void;
  onSubject: (v: string) => void;
  onBody: (v: string) => void;
}) {
  return (
    <>
      <Field label="To" full hint="Separate addresses with commas">
        <input className="in" value={to} onChange={(e) => onTo(e.target.value)} aria-label="To" />
      </Field>
      <Field label="Subject" full>
        <input className="in" value={subject} onChange={(e) => onSubject(e.target.value)} aria-label="Subject" />
      </Field>
      <Field label="Message" full>
        <textarea className="in" rows={8} value={body} onChange={(e) => onBody(e.target.value)} aria-label="Message" />
      </Field>
    </>
  );
}

/**
 * Send the quote (the prototype's qSendOpen). Emails can't be sent from here yet, so this prints the quote
 * for attaching, opens the user's email app with the message filled in, and records the quote as sent.
 */
export function SendQuoteModal({ job, onClose }: { job: JobDetail; onClose: () => void }) {
  const toast = useToast();
  const contacts = useContacts('client', job.client.id);
  const now = useNow(60_000);
  const sent = useQuoteSent();
  const doc = useRef<HTMLDivElement>(null);
  const revised = !!job.quoteSentAt;
  const text = sendEmailText({ jobNumber: job.jobNumber, place: placeOf(job.site), revised });
  const [to, setTo] = useState<string | null>(null);
  const [subject, setSubject] = useState(text.subject);
  const [body, setBody] = useState(text.body);
  const shownTo = to ?? quoteRecipients(contacts.data ?? [], job.client.invoiceEmail);
  const file = `Quote QU-${job.jobNumber}${revised ? ` rev ${job.quoteRevision + 1}` : ''}`;

  const send = () => {
    const list = parseRecipients(shownTo);
    if (!list) return toast('Add the client email', { warn: true });
    openEmail(mailtoHref(list, subject, body));
    sent.mutate(
      { jobNumber: job.jobNumber, to: list.join(', ') },
      {
        onSuccess: () => {
          toast(`${revised ? 'Revised quote' : 'Quote'} QU-${job.jobNumber} marked as sent`);
          onClose();
        },
        onError: (e) => toast(`Couldn't record the quote as sent: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <Modal
      open
      title={revised ? 'Send revised quote' : 'Send quote'}
      onClose={onClose}
      className="qsmodal"
      footer={
        <>
          <span className="hint grow">Opens your email app with this message. Attach the PDF of the quote.</span>
          <button type="button" className="btn" onClick={onClose} disabled={sent.isPending}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={send} disabled={sent.isPending}>
            <Icon name="mail" />
            Email and mark as sent
          </button>
        </>
      }
    >
      <EmailFields to={shownTo} subject={subject} body={body} onTo={setTo} onSubject={setSubject} onBody={setBody} />
      <div className="nf full qsatt">
        <div className="nfl">
          <span>Attachment</span>
        </div>
        <span className="pcatt rpa">
          <Icon name="doc" />
          {file}.pdf
        </span>
        <button type="button" className="btn sm" onClick={() => doc.current && printElement(doc.current, file)}>
          <Icon name="doc" />
          Print or save as PDF
        </button>
      </div>
      <div className="worev one qsprev">
        <QuoteDocument ref={doc} job={job} contacts={contacts.data ?? []} date={now} />
      </div>
    </Modal>
  );
}

/** Chase a sent quote (the prototype's qChase). Opens the email app and records the chase. */
export function ChaseQuoteModal({
  quote,
  onClose,
}: {
  quote: {
    jobNumber: number;
    client: { id: number; invoiceEmail?: string | null };
    site: { name: string; postcode: string | null };
    quoteSentAt: string | null;
  };
  onClose: () => void;
}) {
  const toast = useToast();
  const contacts = useContacts('client', quote.client.id);
  const chase = useQuoteChase();
  const text = chaseEmailText({
    jobNumber: quote.jobNumber,
    place: placeOf(quote.site),
    sentOn: quote.quoteSentAt ? dmy(quote.quoteSentAt) : 'recently',
  });
  const [to, setTo] = useState<string | null>(null);
  const [subject, setSubject] = useState(text.subject);
  const [body, setBody] = useState(text.body);
  const shownTo = to ?? quoteRecipients(contacts.data ?? [], quote.client.invoiceEmail);

  const send = () => {
    const list = parseRecipients(shownTo);
    if (!list) return toast('Add the client email', { warn: true });
    openEmail(mailtoHref(list, subject, body));
    chase.mutate(
      { jobNumber: quote.jobNumber, to: list.join(', ') },
      {
        onSuccess: () => {
          toast(`Quote QU-${quote.jobNumber} marked as chased`);
          onClose();
        },
        onError: (e) => toast(`Couldn't record the chase: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <Modal
      open
      title={`Chase quote QU-${quote.jobNumber}`}
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          <span className="hint grow">Opens your email app with this message.</span>
          <button type="button" className="btn" onClick={onClose} disabled={chase.isPending}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={send} disabled={chase.isPending}>
            <Icon name="mail" />
            Email and mark as chased
          </button>
        </>
      }
    >
      <EmailFields to={shownTo} subject={subject} body={body} onTo={setTo} onSubject={setSubject} onBody={setBody} />
    </Modal>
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
