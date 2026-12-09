import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { PoUiProvider } from '../pos/PoUi';
import { ENG, mutate, usePoStore } from '../pos/poData';
import { usePoUi } from '../pos/poUiContext';
import { RecordCard } from '../records/RecordParts';
import { RecordList, type RecordCol } from '../records/RecordList';
import {
  ENGS,
  VANSTOCK,
  addEngineer,
  archive,
  deleteEng,
  engDue,
  engOf,
  rcAbs,
  rcDays,
  type Engineer,
} from './peopleData';
import { DocList, F, FChoice, FDate, FName, Grid, RecNew, RecShell, Saved, SubHead, Two } from './RecParts';
import { moreMenu, useRecTab, type RecTab } from './recUtil';
import { HistoryTab, KitTab, LeaveTab, QualsTab } from './StaffTabs';
import { VanStockTab } from './VanStock';

type Row = { id: string; name: string; e: Engineer };

const COLS: RecordCol<Row>[] = [
  {
    head: 'Engineer',
    width: '22%',
    cell: (r) => (
      <>
        <span className="rcav" style={{ background: r.e.c }}>
          {r.e.k}
        </span>
        <b>{r.e.name}</b>
      </>
    ),
    sort: (r) => r.e.name.toLowerCase(),
  },
  { head: 'Position', width: '18%', cell: (r) => r.e.x.pos },
  { head: 'Phone', width: '13%', cell: (r) => <span className="num">{r.e.x.phone}</span> },
  { head: 'Van', width: '10%', cell: (r) => <span className="num">{r.e.x.reg}</span> },
  {
    head: 'Leave taken',
    width: '10%',
    cell: (r) => (
      <span className="num">
        {rcAbs(r.e.k, 'leave')} <span className="muted">of {r.e.x.allow}</span>
      </span>
    ),
    sort: (r) => rcAbs(r.e.k, 'leave'),
  },
  {
    head: 'Sick',
    width: '7%',
    cell: (r) => <span className="num">{rcAbs(r.e.k, 'sick') || <span className="muted">0</span>}</span>,
    sort: (r) => rcAbs(r.e.k, 'sick'),
  },
  {
    head: 'Needs attention',
    width: '20%',
    cell: (r) => {
      const n = engDue(r.e);
      return n.length ? (
        <>
          <span className="rcwarn">{n[0]}</span>
          {n.length > 1 && <small className="muted">and {n.length - 1} more</small>}
        </>
      ) : (
        <span className="muted">Nothing due</span>
      );
    },
    sort: (r) => -engDue(r.e).length,
  },
];

/** Staff (the prototype's rcList for eng). */
export function StaffPage() {
  usePoStore();
  const [adding, setAdding] = useState(false);
  const rows: Row[] = ENGS.map((e) => ({ id: e.k, name: e.name, e }));
  return (
    <PoUiProvider>
      <RecordList
        title="Staff"
        csvName="Engineers"
        one="engineer"
        path="/engineers"
        cols={COLS}
        query={{ data: rows, isPending: false, isError: false, error: null }}
        hay={(r) => `${r.e.name} ${r.e.x.pos} ${r.e.x.reg}`.toLowerCase()}
        emptyHint="Add the engineers who work for you."
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <RecNew
          one="engineer"
          nameLabel="Full name"
          extra={[{ l: 'Position', ph: 'Electrician' }]}
          onClose={() => setAdding(false)}
          onAdd={(n, [pos]) => {
            let k = '';
            mutate(() => (k = addEngineer(n, pos)));
            return { go: '/engineers/' + k };
          }}
        />
      )}
    </PoUiProvider>
  );
}

/** One engineer (rcDetail for eng). */
export function EngineerPage() {
  return (
    <PoUiProvider>
      <EngRec />
    </PoUiProvider>
  );
}

function EngRec() {
  usePoStore();
  const id = useParams().engId ?? '';
  const ui = usePoUi();
  const navigate = useNavigate();
  const e = engOf(id);
  const tabs: RecTab[] = [
    { key: 'details', label: 'Details', icon: 'user' },
    { key: 'leave', label: 'Leave and sickness', icon: 'cal' },
    { key: 'rates', label: 'Rates', icon: 'inv' },
    { key: 'vehicle', label: 'Vehicle', icon: 'van' },
    { key: 'quals', label: 'Licences', icon: 'shield', count: e?.x.quals.length ?? 0 },
    { key: 'kit', label: 'Van equipment', icon: 'stock' },
    ...(e && VANSTOCK[id] ? [{ key: 'stock', label: 'Van stock', icon: 'doc' } as RecTab] : []),
    { key: 'perm', label: 'Permissions', icon: 'lock' },
    { key: 'history', label: 'History', icon: 'clock' },
    { key: 'docs', label: 'Documents', icon: 'doc', count: e?.x.docs.length ?? 0 },
  ];
  const [tab, setTab] = useRecTab(tabs);
  if (!e) {
    return (
      <>
        <div className="aph2 rcbk">
          <Link className="lnk apback" to="/engineers">
            ‹ All staff
          </Link>
        </div>
        <section className="card rcl">
          <div className="empty">
            <b>This engineer isn&rsquo;t here any more</b>
          </div>
        </section>
      </>
    );
  }
  const X = e.x;
  const due = engDue(e);
  const more = moreMenu(
    ui,
    'engineer',
    e.name,
    X,
    e.hist.length > 0,
    () => archive(X),
    () => {
      deleteEng(id);
      navigate('/engineers');
    },
  );
  return (
    <RecShell
      back="/engineers"
      backLabel="All staff"
      av={{ k: e.k, c: e.c }}
      kind="engineer"
      title={e.name}
      sub={X.pos}
      cells={[
        ['Position', X.pos],
        [
          'Van',
          <span key="v" className="num">
            {X.reg}
          </span>,
        ],
        [
          'Leave left',
          <span key="l" className="num">
            {X.allow - rcAbs(id, 'leave')} days
          </span>,
        ],
        [
          'Due soon',
          <span key="d" className={due.length ? 'amberT' : ''}>
            {due.length}
          </span>,
        ],
      ]}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
      more={more}
      bodyClass={tab === 'stock' ? 'rcb rcvs' : 'rcb'}
    >
      {tab === 'details' && (
        <Two
          a={
            <RecordCard title="Personal">
              <Grid>
                <FName
                  key={e.name}
                  l="Full name"
                  value={e.name}
                  onSave={(v) => {
                    mutate(() => {
                      e.name = v;
                      const g = ENG.find((q) => q.k === id);
                      if (g) g.name = v;
                    });
                    ui.toast('Name saved');
                  }}
                />
                <F o={X} k="pos" l="Position" />
                <FDate o={X} k="start" l="Date started" />
                <F o={X} k="email" l="Email" full />
                <F o={X} k="phone" l="Phone" num />
                <FDate o={X} k="dob" l="Date of birth" />
                <F o={X} k="addr" l="Home address" area full rows={2} />
              </Grid>
              <SubHead b="Emergency contact" />
              <Grid>
                <F o={X} k="ecName" l="Name" />
                <F o={X} k="ecRel" l="Relationship" />
                <F o={X} k="ecPhone" l="Phone" num full />
              </Grid>
            </RecordCard>
          }
          b={
            <RecordCard title="Payroll" hint="Directors and office managers only.">
              <Grid>
                <F o={X} k="ni" l="NI number" num />
                <F o={X} k="payno" l="Payroll no." num ph="Optional" />
              </Grid>
              <SubHead b="Bank details" s="For wages and expenses." />
              <Grid>
                <F o={X} k="bank" l="Account name" full />
                <F o={X} k="sort" l="Sort code" num />
                <F o={X} k="accno" l="Account no." num />
                <F o={X} k="notes" l="Notes" area full ph="Anything the office should know" />
              </Grid>
            </RecordCard>
          }
          after={<Saved />}
        />
      )}
      {tab === 'leave' && <LeaveTab e={e} />}
      {tab === 'rates' && (
        <RecordCard title="Pay" hint="What this engineer costs the business. Used for job costs and margin.">
          <Grid cls="r3">
            <F o={X} k="cost" l="Cost per hour" pre="£" num />
            <F o={X} k="hours" l="Contracted hours a week" num />
            <F o={X} k="ot" l="Overtime multiplier" num hint="1.5 is time and a half" />
          </Grid>
          <Saved text="Changes save as you type and apply to new time on jobs." />
        </RecordCard>
      )}
      {tab === 'vehicle' && (
        <Two
          a={
            <RecordCard title="Vehicle">
              <Grid>
                <F o={X} k="reg" l="Registration" num />
                <F o={X} k="veh" l="Make and model" />
                <FDate o={X} k="mot" l="MOT due" />
                <FDate o={X} k="svc" l="Service due" />
                <FDate o={X} k="tax" l="Road tax due" />
                <FDate o={X} k="ins" l="Insurance until" />
                <F o={X} k="tracker" l="Tracker ID" num hint="RAM Tracking" />
                <F o={X} k="fuel" l="Fuel card" num />
              </Grid>
              <div className="rcfnw">
                {(
                  [
                    ['MOT', X.mot],
                    ['Service', X.svc],
                    ['Road tax', X.tax],
                  ] as const
                ).map(([l, d]) => {
                  const n = rcDays(d);
                  return (
                    <span key={l} className={n <= 30 ? 'warn' : ''}>
                      <b>{l}</b>
                      {n < 0 ? 'Overdue' : n <= 30 ? `Due in ${n} days` : 'In date'}
                    </span>
                  );
                })}
              </div>
            </RecordCard>
          }
          b={
            <DocList
              list={X.vdocs}
              title="Vehicle documents"
              hint="V5C, MOT, insurance, lease agreement, damage photos."
              sheet={{ one: 'Engineer', name: e.name }}
              kept="Vehicle documents"
            />
          }
        />
      )}
      {tab === 'quals' && <QualsTab e={e} />}
      {tab === 'kit' && <KitTab e={e} />}
      {tab === 'stock' && <VanStockTab e={e} />}
      {tab === 'perm' && <PermTab e={e} />}
      {tab === 'history' && <HistoryTab e={e} />}
      {tab === 'docs' && (
        <DocList
          list={X.docs}
          hint="Contract, licence checks, signed policies. Only ticked documents show in the engineer's app."
          toggle="Engineer can see it"
          sheet={{ one: 'Engineer', name: e.name }}
        />
      )}
    </RecShell>
  );
}

function PermTab({ e }: { e: Engineer }) {
  const ui = usePoUi();
  const X = e.x;
  const P = X.perm;
  const setP = (k: string, v: boolean) => {
    mutate(() => (P[k] = v));
    ui.toast('Permission saved');
  };
  const row = (k: string, l: string, s: string, extra?: React.ReactNode) => (
    <div className="rcpr">
      <div className="grow">
        <b>{l}</b>
        <small>{s}</small>
      </div>
      {extra}
      <label className="rctg">
        <input type="checkbox" checked={!!P[k]} aria-label={l} onChange={(ev) => setP(k, ev.target.checked)} />
        <i />
      </label>
    </div>
  );
  return (
    <Two
      a={
        <RecordCard title="App access">
          <Grid>
            <FChoice o={X} k="role" l="Role" opts={['Engineer', 'Lead engineer', 'Office', 'Director']} />
            <F o={X} k="email" l="Login email" />
            <div className="rcta full">
              <label className="rctg">
                <input
                  type="checkbox"
                  checked={X.login}
                  onChange={(ev) => mutate(() => (X.login = ev.target.checked))}
                />
                <i />
                <span>Can sign in to the engineer app</span>
              </label>
              <button
                type="button"
                className="btn sm"
                onClick={() => ui.toast('Logged as sent. Sending is switched off in this prototype')}
              >
                <Icon name="mail" />
                Send password reset
              </button>
            </div>
          </Grid>
        </RecordCard>
      }
      b={
        <RecordCard title="What they can do in the app">
          {row(
            'po',
            'Raise purchase orders',
            P.poNoLimit !== false
              ? 'Order parts from the app. No approval needed.'
              : 'Order parts from the app. Anything over the limit waits for the office to approve.',
            P.po ? (
              <span className="rcpol">
                <label className="ack rcnl">
                  <input
                    type="checkbox"
                    checked={P.poNoLimit !== false}
                    onChange={(ev) => setP('poNoLimit', ev.target.checked)}
                  />
                  <span className="bx">
                    <Icon name="check" />
                  </span>
                  <span>No approval limit</span>
                </label>
                {P.poNoLimit === false && (
                  <span className="rcin">
                    <small>Approval limit, net</small>
                    <span className="rcpre">
                      <i>£</i>
                      <input
                        className="in num"
                        value={P.poLimit}
                        inputMode="numeric"
                        aria-label="PO limit"
                        onChange={(ev) => mutate(() => (P.poLimit = +ev.target.value || 0))}
                      />
                    </span>
                  </span>
                )}
              </span>
            ) : null,
          )}
          {row('values', 'See job values', 'Show prices and totals on jobs. Off hides all money.')}
        </RecordCard>
      }
    />
  );
}
