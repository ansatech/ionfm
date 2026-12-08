import { useState } from 'react';
import { useNavigate } from 'react-router';
import { dmy } from '../jobs/jobList';
import { RecordList, type RecordCol } from '../records/RecordList';
import { AddSiteModal } from './AddSiteModal';
import { useSiteList, type SiteListRow } from './sitesApi';

const COLS: RecordCol<SiteListRow>[] = [
  { head: 'Site', width: '22%', cell: (s) => <b>{s.name}</b>, sort: (s) => s.name.toLowerCase() },
  { head: 'Client', width: '17%', cell: (s) => s.client.name, sort: (s) => s.client.name.toLowerCase() },
  {
    head: 'Address',
    width: '22%',
    cell: (s) => (
      <>
        {s.address}
        {s.postcode && <small className="muted num">{s.postcode}</small>}
        {!s.address && !s.postcode && <span className="muted">Not set</span>}
      </>
    ),
  },
  { head: 'Assets', width: '8%', cls: 'num', cell: (s) => s._count.assets, sort: (s) => s._count.assets },
  {
    head: 'Next service',
    width: '13%',
    cell: (s) =>
      s.nextService ? (
        <>
          <span className={s.overdueAssets ? 'num red b' : 'num'}>{dmy(s.nextService)}</span>
          {s.overdueAssets > 0 && <small className="red">Overdue</small>}
        </>
      ) : (
        <span className="muted">No assets</span>
      ),
    sort: (s) => (s.nextService ? Date.parse(s.nextService) : 9e15),
  },
  {
    head: 'Open jobs',
    width: '9%',
    cls: 'num',
    cell: (s) => s.openJobs || <span className="muted">0</span>,
    sort: (s) => s.openJobs,
  },
];

/** All sites across every client (the prototype's rcList for sites). */
export function SitesPage() {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const q = useSiteList();
  return (
    <>
      <RecordList
        title="Sites"
        one="site"
        path="/sites"
        cols={COLS}
        query={q}
        hay={(s) => [s.name, s.client.name, s.address, s.postcode].filter(Boolean).join(' ').toLowerCase()}
        emptyHint="Add a site here, or from a client's Sites tab."
        onAdd={() => setAdding(true)}
      />
      {adding && <AddSiteModal onClose={() => setAdding(false)} onAdded={(s) => navigate(`/sites/${s.id}`)} />}
    </>
  );
}
