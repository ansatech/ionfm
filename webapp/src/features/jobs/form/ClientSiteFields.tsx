import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../../api/client';
import { Dropdown } from '../../../components/ui/Dropdown';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/toastContext';
import { firstError, tidy } from '../../../lib/fieldRules';
import { Field, LabelledInput } from './Field';
import { siteText } from './jobFormMeta';
import { useClientSites, useClients, useCreateClient, useCreateSite, type SiteRow } from './formApi';

export type ClientSite = { clientId: number | null; siteId: number | null };

type Props = ClientSite & {
  onChange: (next: ClientSite) => void;
  missingClient?: boolean;
  missingSite?: boolean;
};

/**
 * Client and Site fields from the prototype's job form. "New" opens a small form that
 * creates the client or site straight away and selects it.
 */
export function ClientSiteFields({ clientId, siteId, onChange, missingClient, missingSite }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const clients = useClients();
  const sites = useClientSites(clientId);
  const createClient = useCreateClient();
  const createSite = useCreateSite();

  const [newClient, setNewClient] = useState<{ name: string; email: string; terms: string } | null>(null);
  const [newSite, setNewSite] = useState<{
    name: string;
    line1: string;
    town: string;
    pc: string;
  } | null>(null);

  const pickClient = async (id: number) => {
    if (id === clientId) return;
    onChange({ clientId: id, siteId: null });
    setNewSite(null);
    // As in the prototype, a client with one site gets that site straight away.
    try {
      const list = await qc.fetchQuery({
        queryKey: ['sites', 'byClient', id],
        queryFn: ({ signal }) => api.get<SiteRow[]>('/sites', { clientId: id }, signal),
        staleTime: 60_000,
      });
      if (list.length === 1) onChange({ clientId: id, siteId: list[0].id });
    } catch {
      // The site list shows its own error state.
    }
  };

  const saveClient = () => {
    if (!newClient) return;
    const name = newClient.name.trim();
    if (!name) return toast('Add the company name', { warn: true });
    const bad = firstError([
      ['Invoice email', 'email', newClient.email],
      ['Payment terms', 'integer', newClient.terms],
    ]);
    if (bad) return toast(bad, { warn: true });
    const terms = Number.parseInt(newClient.terms, 10);
    createClient.mutate(
      {
        name,
        invoiceEmail: tidy('email', newClient.email) || undefined,
        paymentTermsDays: Number.isFinite(terms) ? terms : undefined,
      },
      {
        onSuccess: (c) => {
          setNewClient(null);
          onChange({ clientId: c.id, siteId: null });
          toast(`Client ${c.name} added`);
        },
        onError: (e) => toast(`Couldn't add the client: ${e.message}`, { warn: true }),
      },
    );
  };

  const saveSite = () => {
    if (!newSite || clientId === null) return;
    const name = newSite.name.trim();
    if (!name) return toast('Add the site name', { warn: true });
    const bad = firstError([['Postcode', 'postcode', newSite.pc]]);
    if (bad) return toast(bad, { warn: true });
    createSite.mutate(
      {
        clientId,
        name,
        address: [newSite.line1.trim(), newSite.town.trim()].filter(Boolean).join(', ') || undefined,
        postcode: tidy('postcode', newSite.pc) || undefined,
      },
      {
        onSuccess: (s) => {
          setNewSite(null);
          onChange({ clientId, siteId: s.id });
          toast(`Site ${s.name} added`);
        },
        onError: (e) => toast(`Couldn't add the site: ${e.message}`, { warn: true }),
      },
    );
  };

  const clientOptions = (clients.data ?? []).map((c) => {
    const n = c._count?.sites ?? 0;
    return { value: String(c.id), label: c.name, sub: `${n} site${n === 1 ? '' : 's'}` };
  });
  const siteOptions = (sites.data ?? []).map((s) => ({ value: String(s.id), label: s.name, sub: siteText(s) }));
  const site = sites.data?.find((s) => s.id === siteId);

  const newButton = (onClick: () => void, label: string) => (
    <button type="button" className="linkb" onClick={onClick}>
      <Icon name="plus" />
      {label}
    </button>
  );

  return (
    <>
      <Field
        label="Client"
        req
        missing={missingClient}
        act={newClient ? undefined : newButton(() => setNewClient({ name: '', email: '', terms: '30' }), 'New')}
      >
        {newClient ? (
          <div className="newbox">
            <div className="nbh">
              <b>New client</b>
              <button type="button" className="linkb" onClick={() => setNewClient(null)}>
                Cancel
              </button>
            </div>
            <LabelledInput
              label="Company name"
              value={newClient.name}
              autoFocus
              onChange={(name) => setNewClient({ ...newClient, name })}
            />
            <div className="two">
              <LabelledInput
                label="Invoice email"
                kind="email"
                value={newClient.email}
                onChange={(email) => setNewClient({ ...newClient, email })}
              />
              <LabelledInput
                label="Payment terms (days)"
                kind="integer"
                value={newClient.terms}
                onChange={(terms) => setNewClient({ ...newClient, terms })}
              />
            </div>
            <button type="button" className="btn sm go savebtn" onClick={saveClient} disabled={createClient.isPending}>
              <Icon name="check" />
              Add client
            </button>
          </div>
        ) : (
          <Dropdown
            value={clientId === null ? '' : String(clientId)}
            onChange={(v) => void pickClient(Number(v))}
            options={clientOptions}
            placeholder={
              clients.isPending
                ? 'Loading clients…'
                : clients.isError
                  ? "Couldn't load clients"
                  : 'Search or choose a client'
            }
            search
            ariaLabel="Client"
          />
        )}
      </Field>

      <Field
        label="Site"
        req
        missing={missingSite}
        act={
          newSite || clientId === null
            ? undefined
            : newButton(() => setNewSite({ name: '', line1: '', town: '', pc: '' }), 'New')
        }
      >
        {newSite ? (
          <div className="newbox">
            <div className="nbh">
              <b>New site</b>
              <button type="button" className="linkb" onClick={() => setNewSite(null)}>
                Cancel
              </button>
            </div>
            <LabelledInput
              label="Site name"
              value={newSite.name}
              autoFocus
              onChange={(name) => setNewSite({ ...newSite, name })}
            />
            <LabelledInput
              label="First line of address"
              value={newSite.line1}
              onChange={(line1) => setNewSite({ ...newSite, line1 })}
            />
            <div className="two">
              <LabelledInput label="Town" value={newSite.town} onChange={(town) => setNewSite({ ...newSite, town })} />
              <LabelledInput
                label="Postcode"
                upper
                kind="postcode"
                value={newSite.pc}
                onChange={(pc) => setNewSite({ ...newSite, pc })}
              />
            </div>
            <button type="button" className="btn sm go savebtn" onClick={saveSite} disabled={createSite.isPending}>
              <Icon name="check" />
              Add site
            </button>
          </div>
        ) : (
          <Dropdown
            value={siteId === null ? '' : String(siteId)}
            label={site ? [site.name, siteText(site)].filter(Boolean).join(', ') : undefined}
            onChange={(v) => onChange({ clientId, siteId: Number(v) })}
            options={siteOptions}
            placeholder={
              clientId === null
                ? 'Choose a client first'
                : sites.isPending
                  ? 'Loading sites…'
                  : siteOptions.length
                    ? 'Search or choose a site'
                    : 'No sites yet. Add one with New'
            }
            search
            ariaLabel="Site"
          />
        )}
      </Field>
    </>
  );
}
