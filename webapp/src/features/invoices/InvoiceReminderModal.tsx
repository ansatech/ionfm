import { useState } from 'react';
import { EmailFields } from '../../components/EmailFields';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { mailtoHref, openEmail, parseRecipients, recipientsFor } from '../../lib/email';
import { useContacts } from '../clients/clientsApi';
import { dmy, gbp } from '../jobs/jobList';
import { daysTo, placeOfInvoice, reminderText } from './invoiceMeta';
import { useInvoiceChase, type InvoiceRow } from './invoicesApi';

/**
 * Send a payment reminder (the prototype's ivChase). Opens the user's email app with the
 * message filled in and records the chase on the invoice and the job.
 */
export function InvoiceReminderModal({ inv, onClose }: { inv: InvoiceRow; onClose: () => void }) {
  const toast = useToast();
  const now = useNow(60_000).getTime();
  const contacts = useContacts('client', inv.client.id);
  const chase = useInvoiceChase();
  const text = reminderText({
    invoiceNumber: inv.invoiceNumber,
    place: placeOfInvoice(inv),
    total: gbp(inv.total),
    due: inv.dueDate ? dmy(inv.dueDate) : 'receipt',
    overdue: !!inv.dueDate && daysTo(inv.dueDate, now) < 0,
  });
  const [to, setTo] = useState<string | null>(null);
  const [subject, setSubject] = useState(text.subject);
  const [body, setBody] = useState(text.body);
  const shownTo = to ?? recipientsFor(contacts.data ?? [], 'Invoices', inv.client.invoiceEmail);

  const send = () => {
    const list = parseRecipients(shownTo);
    if (!list) return toast('Add the client email', { warn: true });
    openEmail(mailtoHref(list, subject, body));
    chase.mutate(
      { id: inv.id, to: list.join(', ') },
      {
        onSuccess: () => {
          toast(`Reminder for ${inv.invoiceNumber} recorded`);
          onClose();
        },
        onError: (e) => toast(`Couldn't record the reminder: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <Modal
      open
      title="Send payment reminder"
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          <span className="hint grow">Opens your email app with this message. Attach a copy of the invoice.</span>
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
