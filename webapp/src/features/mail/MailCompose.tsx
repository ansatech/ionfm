import { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import type { RecordContact } from '../clients/clientsApi';
import { useCurrentUser } from '../../api/auth';
import { emailListError, fileToDataUrl, tidyEmails, toPayload, type EmailPayload, type MailAtt } from './mailTypes';
import { RoleChips } from './RoleChips';
import { roleWho } from './roles';
import { Signature } from './Signature';

export type MailComposeProps = {
  title: string;
  to: string;
  subject: string;
  body: string;
  atts: MailAtt[];
  /** Client contacts to tap in under To, for this kind of email (Invoices, Quotes, Statements…). */
  contacts?: RecordContact[];
  fn?: string;
  /** Keep `to` rather than starting with the main contact for `fn`. */
  keepTo?: boolean;
  /** "and saves a copy." or "and saves a copy to the quote." */
  saves?: string;
  /** The address it sends from, when not the signed-in user's (an Inbox reply goes from the shared mailbox). */
  from?: string;
  /** Offer "Attach file" (the general compose window does; the quote one doesn't). */
  upload?: boolean;
  /** Documents to add from, e.g. the quote's (the prototype's "Add from the quote documents"). */
  picker?: { label: string; empty: string; docs: MailAtt[] };
  /** Toast when To is not an email address. */
  missTo?: string;
  sendLabel?: string;
  onSend: (email: EmailPayload) => Promise<unknown>;
  onClose: () => void;
};

/**
 * The prototype's mailCompose: To, Subject, message, attachments, signature, then Send. Sending is
 * switched off for now, as in the prototype: Send records the email on the job and the caller
 * confirms with a toast.
 */
export function MailCompose(p: MailComposeProps) {
  const toast = useToast();
  const sender = useCurrentUser().data?.email ?? null;
  const main = p.contacts && p.fn ? roleWho(p.contacts, p.fn).main : null;
  const [toEdit, setTo] = useState<string | null>(null);
  const to = toEdit ?? (!p.keepTo && main?.email ? main.email : p.to);
  const [subject, setSubject] = useState(p.subject);
  const [body, setBody] = useState(p.body);
  const [atts, setAtts] = useState<MailAtt[]>(p.atts);
  const [pv, setPv] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const shown = atts.find((a) => a.name === pv);

  const send = async () => {
    const list = tidyEmails(to);
    if (!list.length) return toast(p.missTo ?? 'Add an email address', { warn: true });
    const bad = emailListError('To', to);
    if (bad) return toast(bad, { warn: true });
    setBusy(true);
    try {
      await p.onSend(toPayload({ to: list, subject, body, atts }));
      p.onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'The email was not sent', { warn: true });
    } finally {
      setBusy(false);
    }
  };

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const added: MailAtt[] = [];
    for (const f of [...files]) {
      if (f.size > 10 * 1024 * 1024) {
        toast(`${f.name} is over 10 MB`, { warn: true });
        continue;
      }
      added.push({ name: f.name, dataUrl: await fileToDataUrl(f) });
    }
    setAtts((a) => [...a, ...added]);
  };

  const pickable = (p.picker?.docs ?? []).filter((d) => !atts.some((a) => a.name === d.name));

  return (
    <Modal
      open
      title={p.title}
      onClose={onCloseIfIdle(busy, p.onClose)}
      className="eta"
      bodyClass="etab"
      footer={
        <>
          <span className="hint grow">{(p.from ?? sender) ? `Sends from ${p.from ?? sender} ${p.saves ?? 'and saves a copy.'}` : ''}</span>
          <button type="button" className="btn" onClick={p.onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={send} disabled={busy}>
            <Icon name="mail" />
            {busy ? 'Sending…' : (p.sendLabel ?? 'Send')}
          </button>
        </>
      }
    >
      <label className="ef">
        <span>To</span>
        <input className="in" inputMode="email" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
      </label>
      {p.contacts && p.fn && <RoleChips contacts={p.contacts} fn={p.fn} value={to} onChange={setTo} />}
      <label className="ef">
        <span>Subject</span>
        <input className="in" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
      </label>
      <textarea
        className="in etabody"
        rows={8}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="Message"
      />
      <div className="rpatt">
        {atts.length || p.upload !== false ? null : <small className="muted">No attachments.</small>}
        {atts.map((a) => (
          <span key={a.name} className={pv === a.name ? 'pcatt rpa on' : 'pcatt rpa'}>
            <span className="rpav">
              <Icon name="doc" />
              {a.name}
            </span>
            {a.preview && (
              <button
                type="button"
                className="gmav"
                aria-label={`Preview ${a.name}`}
                title={pv === a.name ? 'Hide preview' : 'Preview'}
                onClick={() => setPv(pv === a.name ? null : a.name)}
              >
                <Icon name="eye" />
              </button>
            )}
            <button
              type="button"
              className="gmax"
              aria-label={`Remove ${a.name}`}
              title="Remove"
              onClick={() => {
                setAtts((x) => x.filter((y) => y !== a));
                if (pv === a.name) setPv(null);
              }}
            >
              <Icon name="x" />
            </button>
          </span>
        ))}
        {p.upload !== false && (
          <label className="gmadd">
            <Icon name="plus" />
            Attach file
            <input
              type="file"
              hidden
              multiple
              onChange={(e) => {
                void addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>
      {p.picker && (
        <>
          <div className="qmadd">
            <button type="button" className="btn sm" onClick={() => setPicking((v) => !v)}>
              <Icon name="plus" />
              {p.picker.label}
            </button>
          </div>
          {picking && (
            <div className="qepick">
              {pickable.length ? (
                pickable.map((d) => (
                  <button key={d.name} type="button" className="qepr qmp" onClick={() => setAtts((a) => [...a, d])}>
                    <span className="dicon xs">
                      <Icon name="doc" />
                    </span>
                    <span className="grow">{d.name}</span>
                    <Icon name="plus" />
                  </button>
                ))
              ) : (
                <small className="muted">{p.picker.empty}</small>
              )}
            </div>
          )}
        </>
      )}
      {shown?.preview && (
        <div className="pilprev gmprev">
          <div className="worev one">{shown.preview()}</div>
        </div>
      )}
      <Signature from={sender} />
    </Modal>
  );
}

/** Closing mid-send would lose the result, so wait. */
const onCloseIfIdle = (busy: boolean, close: () => void) => () => {
  if (!busy) close();
};
