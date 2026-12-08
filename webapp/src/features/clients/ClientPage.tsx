import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Icon, type IconName } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { useCreateSite } from '../jobs/form/formApi';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { dmy, gbp } from '../jobs/jobList';
import { JOB_TYPES, STATUS_BY_KEY, SUB_STATUS } from '../jobs/jobMeta';
import { newJobStore } from '../jobs/new/newJobStore';
import { Modal } from '../../components/ui/Modal';
import { Field } from '../jobs/form/Field';
import { ContactsCard, RecordCard, RecordChoice, RecordText, RecordToggle, SavedNote } from '../records/RecordParts';
import { PO_RULES, TERMS_OPTIONS, VAT_TREATMENTS, termsLabel } from './clientMeta';
import {
  clientKeys,
  useClient,
  useContacts,
  useUpdateClient,
  type ClientDetail,
  type ClientFields,
} from './clientsApi';

const TABS: { key: string; label: string; icon: IconName }[] = [
  { key: 'details', label: 'Details', icon: 'build' },
  { key: 'contacts', label: 'Contacts', icon: 'users' },
  { key: 'rates', label: 'Rates', icon: 'inv' },
  { key: 'sites', label: 'Sites', icon: 'pin' },
  { key: 'history', label: 'History', icon: 'clock' },
];

/** One client: header figures, then Details, Contacts, Rates, Sites and History tabs (the prototype's rcDetail). */
export function ClientPage() {
  const id = Number(useParams().clientId);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = useClient(id);
  const contacts = useContacts('client', id);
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
        {tab === 'history' && <HistoryTab c={c} />}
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
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} data-site={s.id}>
                  <td>
                    <b>{s.name}</b>
                  </td>
                  <td>{s.address || <span className="muted">Not set</span>}</td>
                  <td className="num">{s.postcode}</td>
                  <td>{s.openingHours || <span className="muted">Not set</span>}</td>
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

function AddSiteModal({ client, onClose }: { client: ClientDetail; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const create = useCreateSite();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [postcode, setPostcode] = useState('');
  const save = () => {
    if (!name.trim()) return toast('Give the site a name', { warn: true });
    create.mutate(
      {
        clientId: client.id,
        name: name.trim(),
        ...(address.trim() ? { address: address.trim() } : {}),
        ...(postcode.trim() ? { postcode: postcode.trim().toUpperCase() } : {}),
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: clientKeys.all });
          toast(`${name.trim()} added`);
          onClose();
        },
        onError: (e) => toast(`Couldn't add the site: ${e.message}`, { warn: true }),
      },
    );
  };
  return (
    <Modal
      open
      title={`Add a site for ${client.name}`}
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
      <Field label="Site name" req full>
        <input className="in" value={name} onChange={(e) => setName(e.target.value)} aria-label="Site name" />
      </Field>
      <Field label="Address" full>
        <input className="in" value={address} onChange={(e) => setAddress(e.target.value)} aria-label="Address" />
      </Field>
      <Field label="Postcode">
        <input className="in" value={postcode} onChange={(e) => setPostcode(e.target.value)} aria-label="Postcode" />
      </Field>
    </Modal>
  );
}

const IV_STATUS: Record<string, string> = { DRAFT: 'Draft', SENT: 'Sent', PAID: 'Paid', VOID: 'Void' };

function HistoryTab({ c }: { c: ClientDetail }) {
  const navigate = useNavigate();
  const [view, setView] = useState<'jobs' | 'quotes' | 'inv'>('jobs');
  const now = useNow(60_000).getTime();
  const seg = (k: typeof view, label: string, n: number) => (
    <button type="button" className={view === k ? 'on' : undefined} onClick={() => setView(k)}>
      {label}
      <span className="c num">{n}</span>
    </button>
  );
  return (
    <section className="card njc rcc">
      <div className="njch rccath">
        <div>
          <h2>History</h2>
          <p>The latest work for this client. Click a job to open it.</p>
        </div>
        <span className="grow" />
        <div className="seg">
          {seg('jobs', 'Jobs', c.jobs.length)}
          {seg('quotes', 'Quotes', c.quotes.length)}
          {seg('inv', 'Invoices', c.invoices.length)}
        </div>
      </div>
      {view === 'jobs' &&
        (c.jobs.length ? (
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Order no.</th>
                  <th>Site</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="r">Value</th>
                </tr>
              </thead>
              <tbody>
                {c.jobs.map((j) => {
                  const sub = j.subStatus ? SUB_STATUS[j.subStatus] : undefined;
                  const st = STATUS_BY_KEY[j.status];
                  const pill = sub ?? { a: st?.label ?? j.status, c: st?.c, bg: st?.bg, ink: st?.ink };
                  return (
                    <tr
                      key={j.id}
                      tabIndex={0}
                      data-job={j.jobNumber}
                      onClick={() => navigate(`/jobs/${j.jobNumber}`)}
                      onKeyDown={(e) => e.key === 'Enter' && navigate(`/jobs/${j.jobNumber}`)}
                    >
                      <td>
                        <b className="num">{j.jobNumber}</b> {j.name}
                        <small className="muted">{j.type === 'QUOTE' ? 'Quote' : JOB_TYPES[j.type].label}</small>
                      </td>
                      <td>{j.orderRef ?? ''}</td>
                      <td>{j.site.name}</td>
                      <td>
                        <span className="dtst" style={{ background: pill.bg, color: pill.ink }}>
                          <i style={{ background: pill.c }} />
                          {pill.a}
                        </span>
                      </td>
                      <td className="num">{dmy(j.createdAt)}</td>
                      <td className="num r">
                        {j.value ? <b>{gbp(j.value)}</b> : <span className="muted">Not priced</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="docsempty">No jobs yet.</div>
        ))}
      {view === 'quotes' &&
        (c.quotes.length ? (
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th>Quote</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="r">Value</th>
                </tr>
              </thead>
              <tbody>
                {c.quotes.map((qt) => (
                  <tr key={qt.id}>
                    <td>
                      <b className="num">{qt.quoteNumber}</b>
                    </td>
                    <td>{qt.title}</td>
                    <td>{qt.status.charAt(0) + qt.status.slice(1).toLowerCase()}</td>
                    <td className="num">{dmy(qt.createdAt)}</td>
                    <td className="num r">
                      <b>{gbp(qt.total)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="docsempty">No quotes yet.</div>
        ))}
      {view === 'inv' &&
        (c.invoices.length ? (
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Status</th>
                  <th>Sent</th>
                  <th>Due</th>
                  <th className="r">Total</th>
                </tr>
              </thead>
              <tbody>
                {c.invoices.map((iv) => {
                  const overdue = iv.status === 'SENT' && iv.dueDate && Date.parse(iv.dueDate) < now;
                  return (
                    <tr key={iv.id}>
                      <td>
                        <b className="num">{iv.invoiceNumber}</b>
                      </td>
                      <td>{overdue ? <span className="red b">Overdue</span> : (IV_STATUS[iv.status] ?? iv.status)}</td>
                      <td className="num">{iv.sentAt ? dmy(iv.sentAt) : <span className="muted">Not sent</span>}</td>
                      <td className={overdue ? 'num red b' : 'num'}>{iv.dueDate ? dmy(iv.dueDate) : ''}</td>
                      <td className="num r">
                        <b>{gbp(iv.total)}</b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="docsempty">No invoices yet.</div>
        ))}
    </section>
  );
}
