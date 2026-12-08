import { useState } from 'react';
import { useNavigate } from 'react-router';
import { gbp } from '../jobs/jobList';
import { RecordList, type RecordCol } from '../records/RecordList';
import { AddClientModal } from './AddClientModal';
import { termsLabel } from './clientMeta';
import { useClientList, type ClientRow } from './clientsApi';

const COLS: RecordCol<ClientRow>[] = [
  { head: 'Client', width: '24%', cell: (c) => <b>{c.name}</b>, sort: (c) => c.name.toLowerCase() },
  { head: 'Sites', width: '7%', cls: 'num', cell: (c) => c._count.sites, sort: (c) => c._count.sites },
  {
    head: 'Main contact',
    width: '19%',
    cell: (c) =>
      c.mainContact ? (
        <>
          {c.mainContact.name}
          {c.mainContact.role && <small className="muted">{c.mainContact.role}</small>}
        </>
      ) : (
        <span className="muted">None saved</span>
      ),
  },
  { head: 'Phone', width: '13%', cell: (c) => <span className="num">{c.phone || c.mainContact?.phone || ''}</span> },
  {
    head: 'Open jobs',
    width: '9%',
    cls: 'num',
    cell: (c) => c.openJobs || <span className="muted">0</span>,
    sort: (c) => c.openJobs,
  },
  {
    head: 'Owed',
    width: '13%',
    cell: (c) =>
      c.owed ? (
        <>
          <b className="num">{gbp(c.owed)}</b>
          {c.overdue > 0 && <small className="red">{gbp(c.overdue)} overdue</small>}
        </>
      ) : (
        <span className="muted">Nothing</span>
      ),
    sort: (c) => c.owed,
  },
  { head: 'Terms', width: '10%', cell: (c) => termsLabel(c.paymentTermsDays) },
];

/** All clients: letter filter, search, sortable columns (the prototype's rcList for clients). */
export function ClientsPage() {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const q = useClientList();
  return (
    <>
      <RecordList
        title="Clients"
        one="client"
        path="/clients"
        cols={COLS}
        query={q}
        hay={(c) =>
          [c.name, c.phone, c.invoiceEmail, c.accountRef, c.mainContact?.name, c.mainContact?.email]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
        }
        emptyHint="Add your first client to start raising jobs for them."
        onAdd={() => setAdding(true)}
      />
      {adding && <AddClientModal onClose={() => setAdding(false)} onAdded={(c) => navigate(`/clients/${c.id}`)} />}
    </>
  );
}
