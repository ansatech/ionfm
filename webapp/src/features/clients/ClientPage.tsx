import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Icon, type IconName } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { AddSiteModal } from '../sites/AddSiteModal';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { gbp } from '../jobs/jobList';
import { newJobStore } from '../jobs/new/newJobStore';
import { DocumentsCard } from '../records/DocumentsCard';
import { useDocuments } from '../records/documentsApi';
import { HistoryCard } from '../records/HistoryCard';
import { ContactsCard, RecordCard, RecordChoice, RecordText, RecordToggle, SavedNote } from '../records/RecordParts';
import { PO_RULES, TERMS_OPTIONS, VAT_TREATMENTS, termsLabel } from './clientMeta';
import { useClient, useContacts, useUpdateClient, type ClientDetail, type ClientFields } from './clientsApi';

const TABS: { key: string; label: string; icon: IconName }[] = [
  { key: 'details', label: 'Details', icon: 'build' },
  { key: 'contacts', label: 'Contacts', icon: 'users' },
  { key: 'rates', label: 'Rates', icon: 'inv' },
  { key: 'sites', label: 'Sites', icon: 'pin' },
  { key: 'history', label: 'History', icon: 'clock' },
  { key: 'docs', label: 'Documents', icon: 'doc' },
];

/** One client: header figures, then Details, Contacts, Rates, Sites and History tabs (the prototype's rcDetail). */
export function ClientPage() {
  const id = Number(useParams().clientId);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = useClient(id);
  const contacts = useContacts('client', id);
  const docs = useDocuments('client', id);
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab')! : 'details';
  const c = q.data;

  const back = (
    <div className="aph2 rcbk">
      <Link className="lnk apback" to="/clients">
        ‹ All clients
      </Link>
    </div>
  );

  if (!c) {
    return (
      <>
        <WorkspaceTabs />
        {back}
        <section className="card rcl">
          <div className="empty">
            {q.isError ? (
              <>
                <b>Couldn&rsquo;t open this client</b>
                <p>{q.error.message}</p>
              </>
            ) : (
              <b>Loading…</b>
            )}
          </div>
        </section>
      </>
    );
  }

  const counts: Record<string, number | undefined> = {
    contacts: contacts.data?.length,
    sites: c.sites.length,
    docs: docs.data?.length,
  };
  const cell = (label: string, value: ReactNode) => (
    <div className="rchc">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );

  return (
    <>
      <WorkspaceTabs />
      {back}
      <section className="card rch rch2">
        <div className="rch1">
          <div className="rcht">
            <small>client</small>
            <h1>{c.name}</h1>
            <p>
              {c.sites.length} site{c.sites.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="rchp">
            {cell('Sites', c.sites.length)}
            {cell('Open jobs', c.openJobs)}
            {cell('Owed', <span className={c.overdue ? 'num red' : 'num'}>{gbp(c.owed)}</span>)}
            {cell('Terms', termsLabel(c.paymentTermsDays))}
          </div>
          <div className="rcha">
            <button
              type="button"
              className="btn go"
              onClick={() => {
                newJobStore.open();
                newJobStore.update({ clientId: c.id, siteId: c.sites.length === 1 ? c.sites[0].id : null });
                navigate('/jobs/new');
              }}
            >
              <Icon name="plus" />
              New job
            </button>
          </div>
        </div>
        <nav className="jtabs jnav rcjt" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={tab === t.key ? 'on' : undefined}
              onClick={() => setParams(t.key === 'details' ? {} : { tab: t.key }, { replace: true })}
            >
              <Icon name={t.icon} />
              {t.label}
              {counts[t.key] !== undefined && <span className="c">{counts[t.key] || ''}</span>}
            </button>
          ))}
        </nav>
      </section>
      <div className="rcb">
        {tab === 'details' && <DetailsTab c={c} />}
        {tab === 'contacts' && <ContactsCard type="client" id={c.id} />}
        {tab === 'rates' && <RatesTab c={c} />}
        {tab === 'sites' && <SitesTab c={c} />}
        {tab === 'docs' && <DocumentsCard type="client" id={c.id} />}
        {tab === 'history' && <HistoryCard what="client" jobs={c.jobs} quotes={c.quotes} invoices={c.invoices} />}
      </div>
    </>
  );
}

function useSave(c: ClientDetail) {
  const toast = useToast();
  const update = useUpdateClient(c.id);
  return (patch: Partial<ClientFields>) =>
    update.mutate(patch, { onError: (e) => toast(`Couldn't save: ${e.message}`, { warn: true }) });
}

const orNull = (v: string) => v || null;

function DetailsTab({ c }: { c: ClientDetail }) {
  const save = useSave(c);
  const toast = useToast();
  return (
    <>
      <div className="rcg2">
        <div>
          <RecordCard title="Company">
            <div className="rcfg">
              <RecordText label="Company name" full required value={c.name} onSave={(v) => save({ name: v })} />
              <RecordText label="VAT reg no." value={c.vatNumber} onSave={(v) => save({ vatNumber: orNull(v) })} />
              <RecordText
                label="Company no."
                num
                value={c.companyNumber}
                onSave={(v) => save({ companyNumber: orNull(v) })}
              />
              <RecordText label="Website" value={c.website} onSave={(v) => save({ website: orNull(v) })} />
              <RecordText label="Phone" num type="tel" value={c.phone} onSave={(v) => save({ phone: orNull(v) })} />
              <RecordText
                label="Our account ref"
                hint="On invoices and statements"
                value={c.accountRef}
                onSave={(v) => save({ accountRef: orNull(v) })}
              />
              <RecordText
                label="Billing address"
                full
                area
                placeholder="Head office address"
                value={c.billingAddress}
                onSave={(v) => save({ billingAddress: orNull(v) })}
              />
            </div>
          </RecordCard>
        </div>
        <div>
          <RecordCard title="Accounts" hint="How this client is invoiced.">
            <div className="rcfg">
              <RecordChoice
                label="Payment terms"
                value={String(c.paymentTermsDays)}
                options={TERMS_OPTIONS}
                onSave={(v) => save({ paymentTermsDays: Number(v) })}
              />
              <RecordText
                label="Invoice email"
                type="email"
                value={c.invoiceEmail}
                onSave={(v) =>
                  v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
                    ? toast("That email doesn't look right", { warn: true })
                    : save({ invoiceEmail: orNull(v) })
                }
              />
              <RecordChoice
                label="Purchase orders"
                full
                value={c.poRule}
                options={PO_RULES}
                onSave={(v) => save({ poRule: v })}
              />
              <RecordChoice
                label="VAT on invoices"
                full
                hint="Applied to this client's invoices"
                value={c.vatTreatment}
                options={VAT_TREATMENTS}
                onSave={(v) => save({ vatTreatment: v })}
              />
              <RecordToggle
                label="CIS applies to this client"
                checked={c.cisApplicable}
                onSave={(v) => save({ cisApplicable: v })}
              />
              <RecordText
                label="Invoice notes"
                full
                area
                placeholder="Anything accounts need to know, such as a portal to upload invoices to"
                value={c.notes}
                onSave={(v) => save({ notes: orNull(v) })}
              />
            </div>
          </RecordCard>
        </div>
      </div>
      <SavedNote />
    </>
  );
}

function RatesTab({ c }: { c: ClientDetail }) {
  const save = useSave(c);
  const toast = useToast();
  const money = (field: 'calloutRate' | 'hourlyRate', label: string) => (v: string) => {
    const n = Number(v.replace(/[£,\s]/g, ''));
    if (!v || !Number.isFinite(n) || n < 0) return toast(`${label} must be a number, 0 or more`, { warn: true });
    save({ [field]: Math.round(n * 100) / 100 });
  };
  return (
    <RecordCard title="Rates" hint={`What ${c.name} is charged. Used when pricing labour on their jobs.`}>
      <div className="rcfg">
        <RecordText
          label="Call-out charge"
          prefix="£"
          num
          value={c.calloutRate.toFixed(2)}
          onSave={money('calloutRate', 'Call-out charge')}
        />
        <RecordText
          label="Hourly rate"
          prefix="£"
          num
          value={c.hourlyRate.toFixed(2)}
          onSave={money('hourlyRate', 'Hourly rate')}
        />
      </div>
      <SavedNote />
    </RecordCard>
  );
}

function SitesTab({ c }: { c: ClientDetail }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const needle = q.trim().toLowerCase();
  const list = c.sites.filter((s) =>
    [s.name, s.address, s.postcode].filter(Boolean).join(' ').toLowerCase().includes(needle),
  );
  return (
    <RecordCard
      title="Sites"
      hint={`${c.sites.length} site${c.sites.length === 1 ? '' : 's'} for this client.`}
      action={
        <button type="button" className="btn sm go" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          Add site
        </button>
      }
    >
      {c.sites.length > 4 && (
        <div className="rcseg">
          <label className="fsearch rcs">
            <Icon name="search" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search sites"
              aria-label="Search sites"
            />
          </label>
        </div>
      )}
      {list.length ? (
        <div className="tw">
          <table className="rct">
            <thead>
              <tr>
                <th>Site</th>
                <th>Address</th>
                <th>Postcode</th>
                <th>Opening hours</th>
                <th style={{ width: 44 }} />
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr
                  key={s.id}
                  data-site={s.id}
                  tabIndex={0}
                  onClick={() => navigate(`/sites/${s.id}`)}
                  onKeyDown={(e) => e.key === 'Enter' && navigate(`/sites/${s.id}`)}
                >
                  <td>
                    <b>{s.name}</b>
                  </td>
                  <td>{s.address || <span className="muted">Not set</span>}</td>
                  <td className="num">{s.postcode}</td>
                  <td>{s.openingHours || <span className="muted">Not set</span>}</td>
                  <td className="r">
                    <span className="rcgo">›</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">{c.sites.length ? 'No sites match.' : 'No sites yet.'}</div>
      )}
      {adding && <AddSiteModal client={c} onClose={() => setAdding(false)} />}
    </RecordCard>
  );
}
