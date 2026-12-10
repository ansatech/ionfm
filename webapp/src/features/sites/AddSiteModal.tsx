import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { clean, fieldError, inputProps, tidy } from '../../lib/fieldRules';
import { useClientList } from '../clients/clientsApi';
import { Field } from '../jobs/form/Field';
import { useCreateSite, type SiteRow } from '../jobs/form/formApi';

/**
 * Add a site. With `client` set the site goes on that client; without it the form asks which client.
 */
export function AddSiteModal({
  client,
  onClose,
  onAdded,
}: {
  client?: { id: number; name: string };
  onClose: () => void;
  onAdded?: (s: SiteRow) => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const create = useCreateSite();
  const clients = useClientList();
  const [clientId, setClientId] = useState(client ? String(client.id) : '');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [postcode, setPostcode] = useState('');
  const save = () => {
    if (!clientId) return toast('Pick the client this site belongs to', { warn: true });
    if (!name.trim()) return toast('Give the site a name', { warn: true });
    const bad = fieldError('Postcode', 'postcode', postcode);
    if (bad) return toast(bad, { warn: true });
    create.mutate(
      {
        clientId: Number(clientId),
        name: name.trim(),
        ...(address.trim() ? { address: address.trim() } : {}),
        ...(postcode.trim() ? { postcode: tidy('postcode', postcode) } : {}),
      },
      {
        onSuccess: (s) => {
          qc.invalidateQueries({ queryKey: ['clients'] });
          qc.invalidateQueries({ queryKey: ['sites'] });
          toast(`${s.name} added`);
          onClose();
          onAdded?.(s);
        },
        onError: (e) => toast(`Couldn't add the site: ${e.message}`, { warn: true }),
      },
    );
  };
  return (
    <Modal
      open
      title={client ? `Add a site for ${client.name}` : 'Add a site'}
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose} disabled={create.isPending}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={save} disabled={create.isPending}>
            <Icon name="check" />
            Add site
          </button>
        </>
      }
    >
      {!client && (
        <Field label="Client" req full>
          <Dropdown
            search
            ariaLabel="Client"
            placeholder={clients.isPending ? 'Loading clients…' : 'Pick a client'}
            value={clientId}
            onChange={setClientId}
            options={(clients.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
          />
        </Field>
      )}
      <Field label="Site name" req full>
        <input className="in" value={name} onChange={(e) => setName(e.target.value)} aria-label="Site name" />
      </Field>
      <Field label="Address" full>
        <input className="in" value={address} onChange={(e) => setAddress(e.target.value)} aria-label="Address" />
      </Field>
      <Field label="Postcode">
        <input
          className="in"
          {...inputProps('postcode')}
          value={postcode}
          onChange={(e) => setPostcode(clean('postcode', e.target.value))}
          aria-label="Postcode"
        />
      </Field>
    </Modal>
  );
}
