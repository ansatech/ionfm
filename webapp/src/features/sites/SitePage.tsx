import type { ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Icon, type IconName } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { useContacts } from '../clients/clientsApi';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { dmy } from '../jobs/jobList';
import { newJobStore } from '../jobs/new/newJobStore';
import { DocumentsCard } from '../records/DocumentsCard';
import { useDocuments } from '../records/documentsApi';
import { HistoryCard } from '../records/HistoryCard';
import { ContactsCard, RecordCard, RecordText, RecordToggle, SavedNote } from '../records/RecordParts';
import { useSite, useUpdateSite, type SiteDetail, type SiteFields } from './sitesApi';

const TABS: { key: string; label: string; icon: IconName }[] = [
  { key: 'details', label: 'Details', icon: 'pin' },
  { key: 'contacts', label: 'Contacts', icon: 'users' },
  { key: 'assets', label: 'Assets', icon: 'asset' },
  { key: 'history', label: 'History', icon: 'clock' },
  { key: 'docs', label: 'Documents', icon: 'doc' },
];

/** One site: header figures, then Details, Contacts, Assets, History and Documents tabs (the prototype's rcDetail). */
export function SitePage() {
  const id = Number(useParams().siteId);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = useSite(id);
  const contacts = useContacts('site', id);
  const docs = useDocuments('site', id);
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab')! : 'details';
  const s = q.data;

  const back = (
    <div className="aph2 rcbk">
      <Link className="lnk apback" to="/sites">
        ‹ All sites
      </Link>
    </div>
  );

  if (!s) {
    return (
      <>
        <WorkspaceTabs />
        {back}
        <section className="card rcl">
          <div className="empty">
            {q.isError ? (
              <>
                <b>Couldn&rsquo;t open this site</b>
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
    assets: s.assets.length,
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
            <small>site</small>
            <h1>{s.name}</h1>
            <p>{[s.address, s.postcode].filter(Boolean).join(', ') || s.client.name}</p>
          </div>
          <div className="rchp">
            {cell(
              'Client',
              <Link className="lnk" to={`/clients/${s.client.id}`}>
                {s.client.name}
              </Link>,
            )}
            {cell('Assets', s.assets.length)}
            {cell('Overdue', <span className={s.overdueAssets ? 'red' : undefined}>{s.overdueAssets}</span>)}
            {cell('Open jobs', s.openJobs)}
          </div>
          <div className="rcha">
            <button
              type="button"
              className="btn go"
              onClick={() => {
                newJobStore.open();
                newJobStore.update({ clientId: s.client.id, siteId: s.id });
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
        {tab === 'details' && <DetailsTab s={s} />}
        {tab === 'contacts' && <ContactsCard type="site" id={s.id} />}
        {tab === 'assets' && <AssetsTab s={s} />}
        {tab === 'history' && <HistoryCard what="site" jobs={s.jobs} quotes={s.quotes} invoices={s.invoices} />}
        {tab === 'docs' && <DocumentsCard type="site" id={s.id} />}
      </div>
    </>
  );
}

const orNull = (v: string) => v || null;

function DetailsTab({ s }: { s: SiteDetail }) {
  const toast = useToast();
  const update = useUpdateSite(s.id);
  const save = (patch: Partial<SiteFields>) =>
    update.mutate(patch, { onError: (e) => toast(`Couldn't save: ${e.message}`, { warn: true }) });
  return (
    <>
      <div className="rcg2">
        <div>
          <RecordCard title="Site">
            <div className="rcfg">
              <RecordText label="Site name" full required value={s.name} onSave={(v) => save({ name: v })} />
              <RecordText
                label="Address"
                full
                area
                rows={2}
                value={s.address}
                onSave={(v) => save({ address: orNull(v) })}
              />
              <RecordText
                label="Postcode"
                num
                value={s.postcode}
                onSave={(v) => save({ postcode: v ? v.toUpperCase() : null })}
              />
              <label className="rcf full">
                <span>
                  Client
                  <small>Set when the site was added</small>
                </span>
                <input className="in" value={s.client.name} readOnly aria-label="Client" />
              </label>
            </div>
          </RecordCard>
        </div>
        <div>
          <RecordCard title="Access" hint="Shown to the engineer on every job here.">
            <div className="rcfg">
              <RecordText
                label="Opening hours"
                full
                placeholder="Mon to Fri, 8am to 6pm"
                value={s.openingHours}
                onSave={(v) => save({ openingHours: orNull(v) })}
              />
              <RecordText
                label="Getting in"
                full
                area
                placeholder="Which entrance, who to report to, hazards on site"
                value={s.accessNotes}
                onSave={(v) => save({ accessNotes: orNull(v) })}
              />
              <RecordText
                label="Parking"
                full
                value={s.parkingNotes}
                onSave={(v) => save({ parkingNotes: orNull(v) })}
              />
              <RecordText
                label="Keys and codes"
                full
                placeholder="Key safe, alarm code, who holds keys"
                value={s.keysLocation}
                onSave={(v) => save({ keysLocation: orNull(v) })}
              />
              <RecordToggle
                label="Induction needed before the first visit"
                checked={s.inductionRequired}
                onSave={(v) => save({ inductionRequired: v })}
              />
            </div>
          </RecordCard>
        </div>
      </div>
      <SavedNote />
    </>
  );
}

const CONDITION: Record<string, string> = { GOOD: 'Good', FAIR: 'Fair', POOR: 'Poor', FAILED: 'Failed' };

function AssetsTab({ s }: { s: SiteDetail }) {
  const now = useNow(60_000).getTime();
  const list = [...s.assets].sort(
    (a, b) =>
      (a.nextServiceDue ? Date.parse(a.nextServiceDue) : 9e15) -
      (b.nextServiceDue ? Date.parse(b.nextServiceDue) : 9e15),
  );
  return (
    <RecordCard title="Assets" hint={`${s.assets.length} on this site, soonest service first.`}>
      {list.length ? (
        <div className="tw">
          <table className="rct">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Type</th>
                <th>Location</th>
                <th>Condition</th>
                <th>Last service</th>
                <th>Next service</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const overdue = a.nextServiceDue && Date.parse(a.nextServiceDue) < now;
                return (
                  <tr key={a.id} data-asset={a.id}>
                    <td>
                      <b>{a.name}</b>
                      <small className="muted num">{a.assetTag}</small>
                    </td>
                    <td>{a.category}</td>
                    <td>{a.location ?? ''}</td>
                    <td>{a.condition ? (CONDITION[a.condition] ?? a.condition) : ''}</td>
                    <td className="num">
                      {a.lastServiceAt ? dmy(a.lastServiceAt) : <span className="muted">Never</span>}
                    </td>
                    <td className={overdue ? 'num red b' : 'num'}>
                      {a.nextServiceDue ? dmy(a.nextServiceDue) : <span className="muted">Not set</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">No assets on this site yet.</div>
      )}
    </RecordCard>
  );
}
