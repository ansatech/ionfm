import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { dmy, hm } from '../jobs/jobList';
import { Signature } from './Signature';

export type MailCopy = { from?: string; to: string; cc?: string; bcc?: string; subject: string; body: string; atts?: string[] };

/** A sent email from the job's activity (the prototype's showMail). */
export function ShowMail({
  mail,
  who,
  at,
  onClose,
}: {
  mail: MailCopy;
  who: string;
  at: string;
  onClose: () => void;
}) {
  return (
    <Modal
      open
      title={
        <>
          {mail.subject || 'Email'}
          <p className="ahsub">
            Sent by {who}, {dmy(at)} {hm(at)}
          </p>
        </>
      }
      onClose={onClose}
      className="wom"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <dl className="mailh">
        <dt>To</dt>
        <dd>{mail.to}</dd>
        {mail.cc && (
          <>
            <dt>Cc</dt>
            <dd>{mail.cc}</dd>
          </>
        )}
        {mail.bcc && (
          <>
            <dt>Bcc</dt>
            <dd>{mail.bcc}</dd>
          </>
        )}
        <dt>Subject</dt>
        <dd>{mail.subject}</dd>
      </dl>
      {mail.atts?.length ? (
        <div className="matts">
          {mail.atts.map((n) => (
            <span key={n} className="echip">
              <Icon name="doc" />
              {n}
            </span>
          ))}
        </div>
      ) : null}
      <pre className="mailb">{mail.body}</pre>
      {mail.body && <Signature from={mail.from ?? null} name={who} />}
    </Modal>
  );
}
