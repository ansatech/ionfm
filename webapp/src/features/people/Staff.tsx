import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PoUiProvider } from '../pos/PoUi';
import { usePoUi } from '../pos/poUiContext';
import { RecordCard } from '../records/RecordParts';
import { RecordList, type RecordCol } from '../records/RecordList';
import { ensureVan } from './peopleData';
import {
  useAddEngineer,
  useDeleteEngineer,
  useEngineer,
  useEngineerList,
  useIsOffice,
  usePeopleDocs,
  useRecordId,
  useUpdateEngineer,
  type EngineerDetail,
  type EngineerFields,
  type EngineerRow,
} from './peopleApi';
import { engDue, quals, rcAbs, rcDays } from './peopleConst';
import { DateF, PeopleDocList, TextF } from './PeopleParts';
import { FName, Grid, RecNew, RecShell, Saved, SubHead, Two } from './RecParts';
import { moreMenu, useRecTab, type RecTab } from './recUtil';
import { HistoryTab, KitTab, LeaveTab, PermTab, QualsTab } from './StaffTabs';
import { VanStockTab } from './VanStock';

type Row = { id: number; name: string; e: EngineerRow };

const COLS: RecordCol<Row>[] = [
  {
    head: 'Engineer',
    width: '22%',
    cell: (r) => (
      <>
        <span className="rcav" style={{ background: r.e.avatarColor }}>
          {r.e.code}
        </span>
        <b>{r.e.name}</b>
      </>
    ),
    sort: (r) => r.e.name.toLowerCase(),
  },
  { head: 'Position', width: '18%', cell: (r) => r.e.position ?? '' },
  { head: 'Phone', width: '13%', cell: (r) => <span className="num">{r.e.phone}</span> },
  { head: 'Van', width: '10%', cell: (r) => <span className="num">{r.e.vanReg}</span> },
  {
    head: 'Leave taken',
    width: '10%',
    cell: (r) => (
      <span className="num">
        {rcAbs(r.e, 'LEAVE')} <span className="muted">of {r.e.annualLeaveAllowance}</span>
      </span>
    ),
    sort: (r) => rcAbs(r.e, 'LEAVE'),
  },
  {
    head: 'Sick',
    width: '7%',
    cell: (r) => <span className="num">{rcAbs(r.e, 'SICK') || <span className="muted">0</span>}</span>,
    sort: (r) => rcAbs(r.e, 'SICK'),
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

/** Staff (the prototype's rcList for eng). Archived staff are left out. */
export function StaffPage() {
  const [adding, setAdding] = useState(false);
  const q = useEngineerList(false);
  const add = useAddEngineer();
  const rows: Row[] | undefined = q.data?.filter((e) => e.isActive).map((e) => ({ id: e.id, name: e.name, e }));
  return (
    <PoUiProvider>
      <RecordList
        title="Staff"
        csvName="Engineers"
        one="engineer"
        path="/engineers"
        cols={COLS}
        query={{ data: rows, isPending: q.isPending, isError: q.isError, error: q.error }}
        hay={(r) => `${r.e.name} ${r.e.position ?? ''} ${r.e.vanReg ?? ''}`.toLowerCase()}
        emptyHint="Add the engineers who work for you."
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <RecNew
          one="engineer"
          nameLabel="Full name"
          extra={[{ l: 'Position', ph: 'Electrician' }]}
          onClose={() => setAdding(false)}
          onAdd={async (name, [pos]) => {
            try {
              const e = await add.mutateAsync({
                name,
                isSubcontractor: false,
                position: pos || 'Engineer',
                permissionsJson: { po: true, poNoLimit: true, values: false, role: 'Engineer' },
              });
              return { go: '/engineers/' + e.id };
            } catch (err) {
              return { err: `Couldn't add the engineer: ${(err as Error).message}` };
            }
          }}
        />
      )}
    </PoUiProvider>
  );
}

/** "This engineer isn't here any more", or Loading while it is fetched. */
export function Gone({ back, label, what, loading }: { back: string; label: string; what: string; loading?: boolean }) {
  return (
    <>
      <div className="aph2 rcbk">
        <Link className="lnk apback" to={back}>
          ‹ {label}
        </Link>
      </div>
      <section className="card rcl">
        <div className="empty">
          <b>{loading ? 'Loading…' : `This ${what} isn’t here any more`}</b>
        </div>
      </section>
    </>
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
  const { id, waiting } = useRecordId(useParams().engId, false);
  const q = useEngineer(id);
  const e = q.data && !q.data.isSubcontractor ? q.data : undefined;
  const docs = usePeopleDocs('engineer', e ? id : 0).data ?? [];
  const tabs: RecTab[] = [
    { key: 'details', label: 'Details', icon: 'user' },
    { key: 'leave', label: 'Leave and sickness', icon: 'cal' },
    { key: 'rates', label: 'Rates', icon: 'inv' },
    { key: 'vehicle', label: 'Vehicle', icon: 'van' },
    { key: 'quals', label: 'Licences', icon: 'shield', count: e ? quals(e).length : 0 },
    { key: 'kit', label: 'Van equipment', icon: 'stock' },
    { key: 'stock', label: 'Van stock', icon: 'doc' },
    { key: 'perm', label: 'Permissions', icon: 'lock' },
    { key: 'history', label: 'History', icon: 'clock' },
    { key: 'docs', label: 'Documents', icon: 'doc', count: docs.filter((d) => d.category === 'doc').length },
  ];
  const [tab, setTab] = useRecTab(tabs);
  if (!e)
    return <Gone back="/engineers" label="All staff" what="engineer" loading={waiting || (id > 0 && q.isPending)} />;
  return <EngBody e={e} tab={tab} setTab={setTab} tabs={tabs} />;
}

function EngBody({
  e,
  tab,
  setTab,
  tabs,
}: {
  e: EngineerDetail;
  tab: string;
  setTab: (k: string) => void;
  tabs: RecTab[];
}) {
  const ui = usePoUi();
  const navigate = useNavigate();
  const office = useIsOffice();
  const upd = useUpdateEngineer(e.id);
  const del = useDeleteEngineer();
  const set = (patch: Partial<EngineerFields>, msg = 'Saved') =>
    upd.mutate(patch, {
      onSuccess: () => ui.toast(msg),
      onError: (err) => ui.toast(`Couldn't save: ${err.message}`, true),
    });
  const txt = (k: keyof EngineerFields) => (v: string) => set({ [k]: v } as Partial<EngineerFields>);
  const numF = (k: keyof EngineerFields) => (v: string) => set({ [k]: +v || 0 } as Partial<EngineerFields>);
  const due = engDue(e);
  const used = e._count.visits + e._count.assignments > 0;
  const more = moreMenu(
    ui,
    'engineer',
    e.name,
    {
      Name: e.name,
      Code: e.code,
      Position: e.position ?? '',
      Email: e.email ?? '',
      Phone: e.phone ?? '',
      Van: e.vanReg ?? '',
      'Date started': e.startDate ?? '',
    },
    used,
    () =>
      upd.mutate(
        { isActive: false },
        { onSuccess: () => navigate('/engineers'), onError: (err) => ui.toast(err.message, true) },
      ),
    () =>
      del.mutate(e.id, {
        onSuccess: () => navigate('/engineers'),
        onError: (err) => ui.toast(`Couldn't delete: ${err.message}`, true),
      }),
  );
  // The van stock tab still keeps its lines by engineer code.
  ensureVan(e.code);
  return (
    <RecShell
      back="/engineers"
      backLabel="All staff"
      av={{ k: e.code, c: e.avatarColor }}
      kind="engineer"
      title={e.name}
      sub={e.position ?? ''}
      cells={[
        ['Position', e.position ?? ''],
        [
          'Van',
          <span key="v" className="num">
            {e.vanReg}
          </span>,
        ],
        [
          'Leave left',
          <span key="l" className="num">
            {e.annualLeaveAllowance - rcAbs(e, 'LEAVE')} days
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
                <FName key={e.name} l="Full name" value={e.name} onSave={(v) => set({ name: v }, 'Name saved')} />
                <TextF l="Position" value={e.position} onSave={txt('position')} />
                <DateF l="Date started" value={e.startDate} onSave={txt('startDate')} />
                <TextF l="Email" value={e.email} onSave={txt('email')} full kind="email" />
                <TextF l="Phone" value={e.phone} onSave={txt('phone')} num kind="phone" />
                {office && <DateF l="Date of birth" value={e.dateOfBirth} onSave={txt('dateOfBirth')} />}
                {office && <TextF l="Home address" value={e.address} onSave={txt('address')} area full rows={2} />}
              </Grid>
              {office && (
                <>
                  <SubHead b="Emergency contact" />
                  <Grid>
                    <TextF l="Name" value={e.emergencyName} onSave={txt('emergencyName')} />
                    <TextF l="Relationship" value={e.emergencyRelation} onSave={txt('emergencyRelation')} />
                    <TextF l="Phone" value={e.emergencyPhone} onSave={txt('emergencyPhone')} num full kind="phone" />
                  </Grid>
                </>
              )}
            </RecordCard>
          }
          b={
            office ? (
              <RecordCard title="Payroll" hint="Directors and office managers only.">
                <Grid>
                  <TextF l="NI number" value={e.niNumber} onSave={txt('niNumber')} num />
                  <TextF l="Payroll no." value={e.payrollNo} onSave={txt('payrollNo')} num ph="Optional" />
                </Grid>
                <SubHead b="Bank details" s="For wages and expenses." />
                <Grid>
                  <TextF l="Account name" value={e.bankAccountName} onSave={txt('bankAccountName')} full />
                  <TextF l="Sort code" value={e.bankSortCode} onSave={txt('bankSortCode')} num kind="sortCode" />
                  <TextF l="Account no." value={e.bankAccountNo} onSave={txt('bankAccountNo')} num kind="accountNo" />
                  <TextF
                    l="Notes"
                    value={e.notes}
                    onSave={txt('notes')}
                    area
                    full
                    ph="Anything the office should know"
                  />
                </Grid>
              </RecordCard>
            ) : null
          }
          after={<Saved text="Changes save when you leave a box." />}
        />
      )}
      {tab === 'leave' && <LeaveTab e={e} />}
      {tab === 'rates' &&
        (office ? (
          <RecordCard title="Pay" hint="What this engineer costs the business. Used for job costs and margin.">
            <Grid cls="r3">
              <TextF l="Cost per hour" value={e.costRate} onSave={numF('costRate')} pre="£" num kind="money" />
              <TextF
                l="Contracted hours a week"
                value={e.contractedHours}
                onSave={numF('contractedHours')}
                num
                numeric
              />
              <TextF
                l="Overtime multiplier"
                value={e.overtimeMultiplier}
                onSave={numF('overtimeMultiplier')}
                num
                numeric
                hint="1.5 is time and a half"
              />
            </Grid>
            <Saved text="Changes save when you leave a box and apply to new time on jobs." />
          </RecordCard>
        ) : (
          <RecordCard title="Pay" hint="Directors and office managers only.">
            <div className="docsempty">Only directors and office managers can see rates.</div>
          </RecordCard>
        ))}
      {tab === 'vehicle' && (
        <Two
          a={
            <RecordCard title="Vehicle">
              <Grid>
                <TextF l="Registration" value={e.vanReg} onSave={(v) => txt('vanReg')(v.toUpperCase())} num />
                <TextF l="Make and model" value={e.vehicleModel} onSave={txt('vehicleModel')} />
                <DateF l="MOT due" value={e.motDue} onSave={txt('motDue')} />
                <DateF l="Service due" value={e.serviceDue} onSave={txt('serviceDue')} />
                <DateF l="Road tax due" value={e.taxDue} onSave={txt('taxDue')} />
                <DateF l="Insurance until" value={e.insuranceDue} onSave={txt('insuranceDue')} />
                <TextF l="Tracker ID" value={e.trackerRef} onSave={txt('trackerRef')} num hint="RAM Tracking" />
                <TextF l="Fuel card" value={e.fuelCard} onSave={txt('fuelCard')} num />
              </Grid>
              <div className="rcfnw">
                {(
                  [
                    ['MOT', e.motDue],
                    ['Service', e.serviceDue],
                    ['Road tax', e.taxDue],
                  ] as const
                ).map(([l, d]) => {
                  const n = rcDays(d);
                  return (
                    <span key={l} className={d && n <= 30 ? 'warn' : ''}>
                      <b>{l}</b>
                      {!d ? 'No date set' : n < 0 ? 'Overdue' : n <= 30 ? `Due in ${n} days` : 'In date'}
                    </span>
                  );
                })}
              </div>
            </RecordCard>
          }
          b={
            <PeopleDocList
              type="engineer"
              id={e.id}
              category="vehicle"
              title="Vehicle documents"
              hint="V5C, MOT, insurance, lease agreement, damage photos."
            />
          }
        />
      )}
      {tab === 'quals' && <QualsTab e={e} />}
      {tab === 'kit' && <KitTab e={e} />}
      {tab === 'stock' && <VanStockTab e={{ k: e.code, name: e.name, c: e.avatarColor }} />}
      {tab === 'perm' && <PermTab e={e} />}
      {tab === 'history' && <HistoryTab e={e} />}
      {tab === 'docs' && (
        <PeopleDocList
          type="engineer"
          id={e.id}
          hint="Contract, licence checks, signed policies. Only ticked documents show in the engineer's app."
          toggle="Engineer can see it"
        />
      )}
    </RecShell>
  );
}
