import { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { Field } from '../jobs/form/Field';
import { useAddClient, type ClientRow } from './clientsApi';

/** Name, and optionally phone and invoice email; everything else is filled in on the client's page. */
export function AddClientModal({ onClose, onAdded }: { onClose: () => void; onAdded: (c: ClientRow) => void }) {
  const toast = useToast();
  const add = useAddClient();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const save = () => {
    if (!name.trim()) return toast('Give the client a name', { warn: true });
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return toast("That invoice email doesn't look right", { warn: true });
    add.mutate(
      {
        name: name.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(email.trim() ? { invoiceEmail: email.trim() } : {}),
      },
      {
        onSuccess: (c) => {
          toast(`${c.name} added`);
          onClose();
          onAdded(c);
        },
        onError: (e) => toast(`Couldn't add the client: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <Modal
      open
      title="Add client"
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          <span className="grow">
            <small className="muted">Add sites, contacts and rates on the next page.</small>
          </span>
          <button type="button" className="btn" onClick={onClose} disabled={add.isPending}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={save} disabled={add.isPending}>
            <Icon name="check" />
            Add client
          </button>
        </>
      }
    >
      <Field label="Client name" req full>
        <input
          className="in"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          aria-label="Client name"
          maxLength={120}
        />
      </Field>
      <Field label="Phone" hint="Optional">
        <input className="in num" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Phone" />
      </Field>
      <Field label="Invoice email" hint="Optional">
        <input
          className="in"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Invoice email"
        />
      </Field>
    </Modal>
  );
}
