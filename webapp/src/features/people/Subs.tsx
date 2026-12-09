import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PoUiProvider } from '../pos/PoUi';
import { ToneChip } from '../pos/PoBits';
import { dmy, gbp, mutate, usePoStore } from '../pos/poData';
import { usePoUi } from '../pos/poUiContext';
import { RecordCard } from '../records/RecordParts';
import { RecordList, type RecordCol } from '../records/RecordList';
import {
  SUBS,
  addSub,
  archive,
  deleteSub,
  dmyD,
  rcDays,
  subOf,
  subOpenJobs,
  subToApprove,
  type Sub,
} from './peopleData';
import {
  ContactCards,
  DocList,
  F,
  FChoice,
  FDate,
  FName,
  Grid,
  RecNew,
  RecShell,
  Saved,
  SubHead,
  Two,
} from './RecParts';
import { moreMenu, useRecTab, type RecTab } from './recUtil';

const FNS = ['Works orders', 'Accounts', 'Out of hours'];
type Row = { id: string; name: string; s: Sub };

/** Insurance date, red when expired, amber inside 30 days (rcExp). */
function Exp({ d }: { d: string }) {
  if (!d) return <span className="muted">Not set</span>;
  const n = rcDays(d);
  return (
    <>
      <span className={n < 0 ? 'num red b' : 'num '}>{dmyD(d)}</span>
      {n < 0 ? (
        <small className="red">Expired</small>
      ) : n <= 30 ? (
        <small className="amberT">
          Due in {n} day{n === 1 ? '' : 's'}
        </small>
      ) : null}
    </>
  );
}

const COLS: RecordCol<Row>[] = [
  {
    head: 'Company',
    width: '24%',
    cell: (r) => (
      <>
        <span className="rcav" style={{ background: r.s.c }}>
          {r.s.k}
        </span>
        <b>{r.s.name}</b>
      </>
    ),
    sort: (r) => r.s.name.toLowerCase(),
  },
  { head: 'Trade', width: '20%', cell: (r) => r.s.trade },
  {
    head: 'Contact',
    width: '16%',
    cell: (r) => (
      <>
        {r.s.contact}
        <small className="muted num">{r.s.phone}</small>
      </>
    ),
  },
  { head: 'Insurance until', width: '14%', cell: (r) => <Exp d={r.s.ins} />, sort: (r) => r.s.ins },
  { head: 'Rate', width: '9%', cell: (r) => r.s.rate },
  {
    head: 'Open jobs',
    width: '8%',
    cls: 'num',
    cell: (r) => subOpenJobs(r.s) || <span className="muted">0</span>,
    sort: (r) => subOpenJobs(r.s),
  },
  {
    head: 'Invoices to approve',
    width: '9%',
    cls: 'num',
    cell: (r) => {
      const n = subToApprove(r.s);
      return n ? <b className="num amberT">{n}</b> : <span className="muted">0</span>;
    },
    sort: (r) => subToApprove(r.s),
  },
];

/** Subcontractors (the prototype's rcList for sub). */
export function SubsPage() {
  usePoStore();
  const [adding, setAdding] = useState(false);
  const rows: Row[] = SUBS.map((s) => ({ id: s.k, name: s.name, s }));
  return (
    <PoUiProvider>
      <RecordList
        title="Subcontractors"
        one="subcontractor"
        path="/subcontractors"
        cols={COLS}
        query={{ data: rows, isPending: false, isError: false, error: null }}
        hay={(r) => `${r.s.name} ${r.s.trade} ${r.s.contact} ${r.s.email}`.toLowerCase()}
        emptyHint="Add the subcontractors you send work to."
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <RecNew
          one="subcontractor"
          nameLabel="Company name"
          extra={[{ l: 'Trade', ph: 'Roller shutters' }, { l: 'Email for works orders' }]}
          onClose={() => setAdding(false)}
          onAdd={(n, [trade, email]) => {
            let k = '';
            mutate(() => (k = addSub(n, trade, email)));
            return { go: '/subcontractors/' + k };
          }}
        />
      )}
    </PoUiProvider>
  );
}

/** One subcontractor (rcDetail for sub). */
export function SubPage() {
  return (
    <PoUiProvider>
      <SubRec />
    </PoUiProvider>
  );
}

function SubRec() {
  usePoStore();
  const id = useParams().subId ?? '';
  const ui = usePoUi();
  const navigate = useNavigate();
  const X = subOf(id);
  const tabs: RecTab[] = [
    { key: 'details', label: 'Details', icon: 'build' },
    { key: 'contacts', label: 'Contacts', icon: 'users', count: X?.contacts.length ?? 0 },
    { key: 'jobs', label: 'Jobs', icon: 'jobs', count: X?.jobs.length ?? 0 },
    { key: 'invs', label: 'Invoices', icon: 'inv', count: X?.invs.length ?? 0 },
    { key: 'docs', label: 'Documents', icon: 'doc', count: X?.docs.length ?? 0 },
  ];
  const [tab, setTab] = useRecTab(tabs);
  if (!X) {
    return (
      <>
        <div className="aph2 rcbk">
          <Link className="lnk apback" to="/subcontractors">
            ‹ All subcontractors
          </Link>
        </div>
        <section className="card rcl">
          <div className="empty">
            <b>This subcontractor isn&rsquo;t here any more</b>
          </div>
        </section>
      </>
    );
  }
  const more = moreMenu(
    ui,
    'subcontractor',
    X.name,
    X,
    X.jobs.length > 0,
    () => archive(X),
    () => {
      deleteSub(id);
      navigate('/subcontractors');
    },
  );
  return (
    <RecShell
      back="/subcontractors"
      backLabel="All subcontractors"
      av={{ k: X.k, c: X.c }}
      kind="subcontractor"
      title={X.name}
      sub={X.trade}
      cells={[
        ['Trade', X.trade],
        ['Insurance', rcDays(X.ins) < 0 ? <span className="red">Expired</span> : dmyD(X.ins)],
        ['Rate', X.rate],
        ['Open jobs', subOpenJobs(X)],
      ]}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
      more={more}
    >
      {tab === 'details' && (
        <Two
          a={
            <RecordCard title="Company">
              <Grid>
                <FName
                  key={X.name}
                  l="Company name"
                  value={X.name}
                  onSave={(v) => {
                    mutate(() => (X.name = v));
                    ui.toast('Name saved');
                  }}
                />
                <F o={X} k="trade" l="Trade" full />
                <F o={X} k="vat" l="VAT reg no." />
                <F o={X} k="co" l="Company no." />
                <F o={X} k="web" l="Website" />
                <F o={X} k="phone" l="Phone" num />
                <F o={X} k="email" l="Email" full hint="Works orders go here unless a contact is ticked" />
                <F o={X} k="addr" l="Address" area full rows={2} />
              </Grid>
            </RecordCard>
          }
          b={
            <RecordCard title="Rates and compliance">
              <Grid>
                <F o={X} k="rate" l="Rate" ph="£45/hour" />
                <FChoice
                  o={X}
                  k="terms"
                  l="Payment terms"
                  opts={['7 days', '14 days', '30 days', '30 days end of month']}
                />
                <FDate o={X} k="ins" l="Insurance until" />
                <F o={X} k="cover" l="Cover" />
                <F o={X} k="utr" l="UTR" num />
                <FChoice
                  o={X}
                  k="cis"
                  l="CIS status"
                  opts={['Gross', 'Net, 20% deducted', 'Unverified, 30% deducted', 'Not in CIS']}
                />
              </Grid>
              <SubHead b="Bank details" s="For paying approved invoices." />
              <Grid>
                <F o={X} k="bank" l="Account name" full />
                <F o={X} k="sort" l="Sort code" num ph="00-00-00" />
                <F o={X} k="accno" l="Account no." num ph="8 digits" />
                <F o={X} k="notes" l="Notes" area full ph="Notice needed, out of hours cover, areas covered" />
              </Grid>
            </RecordCard>
          }
          after={<Saved />}
        />
      )}
      {tab === 'contacts' && <ContactCards list={X.contacts} fns={FNS} onName={(v) => (X.contact = v)} />}
      {tab === 'jobs' && <JobsTab X={X} />}
      {tab === 'invs' && <InvsTab X={X} />}
      {tab === 'docs' && (
        <DocList
          list={X.docs}
          hint="Insurance, accreditations and RAMS. Add the expiry date so it flags before it runs out."
          sheet={{ one: 'Subcontractor', name: X.name }}
        />
      )}
    </RecShell>
  );
}

function JobsTab({ X }: { X: Sub }) {
  const navigate = useNavigate();
  const L = X.jobs;
  return (
    <RecordCard title="Jobs" hint={`Every visit booked for ${X.name}.`}>
      {L.length ? (
        <div className="tw">
          <table className="rct">
            <thead>
              <tr>
                <th>Date</th>
                <th>Job</th>
                <th>Client and site</th>
                <th>Works order</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {L.slice(0, 40).map((r, i) => (
                <tr
                  key={i}
                  tabIndex={0}
                  onClick={() => navigate(`/jobs/${r.no}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') navigate(`/jobs/${r.no}`);
                  }}
                >
                  <td className="num">{dmy(r.d)}</td>
                  <td>
                    <b className="num">{r.no}</b> {r.name}
                  </td>
                  <td>
                    {r.cl}
                    <small className="muted">{r.site}</small>
                  </td>
                  <td>
                    <ToneChip
                      l={r.wo || 'Not sent'}
                      tone={r.wo === 'Accepted' ? 'green' : r.wo === 'Sent' ? 'blue' : 'grey'}
                    />
                  </td>
                  <td>
                    <ToneChip
                      l={r.outcome}
                      tone={r.outcome === 'Completed' ? 'green' : r.outcome === 'Booked' ? 'blue' : 'amber'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">Not booked on any jobs yet.</div>
      )}
    </RecordCard>
  );
}

function InvsTab({ X }: { X: Sub }) {
  const ui = usePoUi();
  const L = X.invs;
  const set = (no: string, st: string) => {
    mutate(() => L.forEach((i) => i.no === no && (i.status = st)));
    ui.toast(st === 'Paid' ? `${no} marked as paid` : `${no} approved`);
  };
  return (
    <RecordCard
      title="Invoices"
      hint="Their invoices against each works order. Approve it here and it goes on the job's costs."
    >
      {L.length ? (
        <div className="tw">
          <table className="rct">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Works order</th>
                <th>Job</th>
                <th>Dated</th>
                <th className="r">Works order</th>
                <th className="r">Invoiced</th>
                <th>Status</th>
                <th style={{ width: 120 }} />
              </tr>
            </thead>
            <tbody>
              {L.map((i) => {
                const diff = +(i.amt - i.val).toFixed(2);
                return (
                  <tr key={i.no}>
                    <td>
                      <b className="num">{i.no}</b>
                    </td>
                    <td className="num">{i.woNo}</td>
                    <td>
                      <Link className="lnk num" to={`/jobs/${i.job}`}>
                        {i.job}
                      </Link>{' '}
                      {i.jobName}
                    </td>
                    <td className="num">{dmy(i.d)}</td>
                    <td className="num r">{gbp(i.val)}</td>
                    <td className={diff > 0 ? 'num r red b' : 'num r '}>
                      {gbp(i.amt)}
                      {diff > 0 && <small className="red">+{gbp(diff)}</small>}
                    </td>
                    <td>
                      <ToneChip
                        l={i.status === 'Logged' ? 'To approve' : i.status}
                        tone={i.status === 'Approved' ? 'blue' : i.status === 'Paid' ? 'green' : 'amber'}
                      />
                    </td>
                    <td className="r">
                      {i.status === 'Logged' ? (
                        <button type="button" className="btn sm" onClick={() => set(i.no, 'Approved')}>
                          Approve
                        </button>
                      ) : i.status === 'Approved' ? (
                        <button type="button" className="btn sm" onClick={() => set(i.no, 'Paid')}>
                          Mark paid
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">No invoices from this subcontractor yet.</div>
      )}
    </RecordCard>
  );
}
