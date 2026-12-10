import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/client';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PoUiProvider } from '../pos/PoUi';
import { ToneChip } from '../pos/PoBits';
import { dmy, gbp, ymd, NOW } from '../pos/poData';
import { usePoUi } from '../pos/poUiContext';
import { clean, firstError, inputProps, tidy, type FieldKind } from '../../lib/fieldRules';
import { RecordCard } from '../records/RecordParts';
import { RecordList, type RecordCol } from '../records/RecordList';
import {
  useAddEngineer,
  useDeleteEngineer,
  useEngineer,
  useEngineerList,
  useIsOffice,
  usePeopleContacts,
  usePeopleDocs,
  useRecordId,
  useSubInvoiceMutations,
  useUpdateEngineer,
  type EngineerDetail,
  type EngineerFields,
  type EngineerRow,
} from './peopleApi';
import { dmyD, rcDays } from './peopleConst';
import { ChoiceF, DateF, PeopleContactCards, PeopleDocList, TextF } from './PeopleParts';
import { FName, Grid, RecNew, RecShell, Saved, SubHead, Two } from './RecParts';
import { moreMenu, useRecTab, type RecTab } from './recUtil';
import { Gone } from './Staff';

const FNS = ['Works orders', 'Accounts', 'Out of hours'];
type Row = { id: number; name: string; s: EngineerRow };

/** Insurance date, red when expired, amber inside 30 days (rcExp). */
function Exp({ d }: { d: string | null }) {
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
        <span className="rcav" style={{ background: r.s.avatarColor }}>
          {r.s.code}
        </span>
        <b>{r.s.name}</b>
      </>
    ),
    sort: (r) => r.s.name.toLowerCase(),
  },
  { head: 'Trade', width: '20%', cell: (r) => r.s.trade ?? '' },
  {
    head: 'Contact',
    width: '16%',
    cell: (r) => (
      <>
        {r.s.contactName}
        <small className="muted num">{r.s.phone}</small>
      </>
    ),
  },
  {
    head: 'Insurance until',
    width: '14%',
    cell: (r) => <Exp d={r.s.insuranceDue} />,
    sort: (r) => r.s.insuranceDue ?? '9999',
  },
  { head: 'Rate', width: '9%', cell: (r) => r.s.rateNote ?? '' },
  {
    head: 'Open jobs',
    width: '8%',
    cls: 'num',
    cell: (r) => r.s.openJobs || <span className="muted">0</span>,
    sort: (r) => r.s.openJobs,
  },
  {
    head: 'Invoices to approve',
    width: '9%',
    cls: 'num',
    cell: (r) =>
      r.s.invoicesToApprove ? (
        <b className="num amberT">{r.s.invoicesToApprove}</b>
      ) : (
        <span className="muted">0</span>
      ),
    sort: (r) => r.s.invoicesToApprove,
  },
];

/** Subcontractors (the prototype's rcList for sub). Archived ones are left out. */
export function SubsPage() {
  const [adding, setAdding] = useState(false);
  const q = useEngineerList(true);
  const add = useAddEngineer();
  const rows: Row[] | undefined = q.data?.filter((s) => s.isActive).map((s) => ({ id: s.id, name: s.name, s }));
  return (
    <PoUiProvider>
      <RecordList
        title="Subcontractors"
        one="subcontractor"
        path="/subcontractors"
        cols={COLS}
        query={{ data: rows, isPending: q.isPending, isError: q.isError, error: q.error }}
        hay={(r) => `${r.s.name} ${r.s.trade ?? ''} ${r.s.contactName ?? ''} ${r.s.email ?? ''}`.toLowerCase()}
        emptyHint="Add the subcontractors you send work to."
        onAdd={() => setAdding(true)}
      />
      {adding && <AddSub onClose={() => setAdding(false)} add={add} />}
    </PoUiProvider>
  );
}

function AddSub({ onClose, add }: { onClose: () => void; add: ReturnType<typeof useAddEngineer> }) {
  return (
    <RecNew
      one="subcontractor"
      nameLabel="Company name"
      extra={[{ l: 'Trade', ph: 'Roller shutters' }, { l: 'Email for works orders', kind: 'email' }]}
      onClose={onClose}
      onAdd={async (name, [trade, email]) => {
        if (email && !/^\S+@\S+\.\S+$/.test(email)) return { err: 'That email doesn’t look right' };
        try {
          const s = await add.mutateAsync({
            name,
            isSubcontractor: true,
            trade: trade || null,
            email: email || null,
            paymentTerms: '30 days',
          });
          // A new subcontractor starts with a main contact and an accounts contact (rcNewGo for sub).
          await api.post(`/records/subcontractor/${s.id}/contacts`, {
            name: '',
            role: 'Main contact',
            ...(email ? { email } : {}),
            functionsJson: ['Works orders', 'Out of hours'],
          });
          await api.post(`/records/subcontractor/${s.id}/contacts`, {
            name: 'Accounts',
            role: 'Accounts',
            functionsJson: ['Accounts'],
          });
          return { go: '/subcontractors/' + s.id };
        } catch (err) {
          return { err: `Couldn't add the subcontractor: ${(err as Error).message}` };
        }
      }}
    />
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
  const { id, waiting } = useRecordId(useParams().subId, true);
  const q = useEngineer(id);
  const X = q.data && q.data.isSubcontractor ? q.data : undefined;
  const contacts = usePeopleContacts('subcontractor', X ? id : 0).data ?? [];
  const docs = usePeopleDocs('subcontractor', X ? id : 0).data ?? [];
  const tabs: RecTab[] = [
    { key: 'details', label: 'Details', icon: 'build' },
    { key: 'contacts', label: 'Contacts', icon: 'users', count: contacts.length },
    { key: 'jobs', label: 'Jobs', icon: 'jobs', count: X?.visits.length ?? 0 },
    { key: 'invs', label: 'Invoices', icon: 'inv', count: X?.subInvoices.length ?? 0 },
    { key: 'docs', label: 'Documents', icon: 'doc', count: docs.length },
  ];
  const [tab, setTab] = useRecTab(tabs);
  if (!X)
    return (
      <Gone
        back="/subcontractors"
        label="All subcontractors"
        what="subcontractor"
        loading={waiting || (id > 0 && q.isPending)}
      />
    );
  return <SubBody X={X} tab={tab} setTab={setTab} tabs={tabs} />;
}

function SubBody({
  X,
  tab,
  setTab,
  tabs,
}: {
  X: EngineerDetail;
  tab: string;
  setTab: (k: string) => void;
  tabs: RecTab[];
}) {
  const ui = usePoUi();
  const navigate = useNavigate();
  const office = useIsOffice();
  const upd = useUpdateEngineer(X.id);
  const del = useDeleteEngineer();
  const set = (patch: Partial<EngineerFields>, msg = 'Saved') =>
    upd.mutate(patch, {
      onSuccess: () => ui.toast(msg),
      onError: (err) => ui.toast(`Couldn't save: ${err.message}`, true),
    });
  const txt = (k: keyof EngineerFields) => (v: string) => set({ [k]: v } as Partial<EngineerFields>);
  const used = X._count.visits + X._count.assignments + X._count.subInvoices > 0;
  const more = moreMenu(
    ui,
    'subcontractor',
    X.name,
    {
      Company: X.name,
      Trade: X.trade ?? '',
      Contact: X.contactName ?? '',
      Phone: X.phone ?? '',
      Email: X.email ?? '',
      'VAT reg no.': X.vatNumber ?? '',
      'Company no.': X.companyNumber ?? '',
      'Insurance until': X.insuranceDue ?? '',
      Rate: X.rateNote ?? '',
    },
    used,
    () =>
      upd.mutate(
        { isActive: false },
        { onSuccess: () => navigate('/subcontractors'), onError: (err) => ui.toast(err.message, true) },
      ),
    () =>
      del.mutate(X.id, {
        onSuccess: () => navigate('/subcontractors'),
        onError: (err) => ui.toast(`Couldn't delete: ${err.message}`, true),
      }),
  );
  return (
    <RecShell
      back="/subcontractors"
      backLabel="All subcontractors"
      av={{ k: X.code, c: X.avatarColor }}
      kind="subcontractor"
      title={X.name}
      sub={X.trade ?? ''}
      cells={[
        ['Trade', X.trade ?? ''],
        [
          'Insurance',
          !X.insuranceDue ? (
            <span className="muted">Not set</span>
          ) : rcDays(X.insuranceDue) < 0 ? (
            <span className="red">Expired</span>
          ) : (
            dmyD(X.insuranceDue)
          ),
        ],
        ['Rate', X.rateNote ?? ''],
        ['Open jobs', X.openJobs],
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
                <FName key={X.name} l="Company name" value={X.name} onSave={(v) => set({ name: v }, 'Name saved')} />
                <TextF l="Trade" value={X.trade} onSave={txt('trade')} full />
                <TextF l="VAT reg no." value={X.vatNumber} onSave={txt('vatNumber')} kind="vatNo" />
                <TextF l="Company no." value={X.companyNumber} onSave={txt('companyNumber')} kind="companyNo" />
                <TextF l="Website" value={X.website} onSave={txt('website')} kind="url" />
                <TextF l="Phone" value={X.phone} onSave={txt('phone')} num kind="phone" />
                <TextF
                  l="Email"
                  value={X.email}
                  onSave={txt('email')}
                  full
                  kind="email"
                  hint="Works orders go here unless a contact is ticked"
                />
                <TextF l="Address" value={X.address} onSave={txt('address')} area full rows={2} />
              </Grid>
            </RecordCard>
          }
          b={
            <RecordCard title="Rates and compliance">
              <Grid>
                <TextF l="Rate" value={X.rateNote} onSave={txt('rateNote')} ph="£45/hour" />
                <ChoiceF
                  l="Payment terms"
                  value={X.paymentTerms}
                  opts={['7 days', '14 days', '30 days', '30 days end of month']}
                  onSave={txt('paymentTerms')}
                />
                <DateF l="Insurance until" value={X.insuranceDue} onSave={txt('insuranceDue')} />
                <TextF l="Cover" value={X.insuranceCover} onSave={txt('insuranceCover')} ph="£5m public liability" />
                <TextF l="UTR" value={X.utr} onSave={txt('utr')} num />
                <ChoiceF
                  l="CIS status"
                  value={X.cisStatus}
                  opts={['Gross', 'Net, 20% deducted', 'Unverified, 30% deducted', 'Not in CIS']}
                  onSave={txt('cisStatus')}
                />
              </Grid>
              {office && (
                <>
                  <SubHead b="Bank details" s="For paying approved invoices." />
                  <Grid>
                    <TextF l="Account name" value={X.bankAccountName} onSave={txt('bankAccountName')} full />
                    <TextF l="Sort code" value={X.bankSortCode} onSave={txt('bankSortCode')} num kind="sortCode" ph="00-00-00" />
                    <TextF l="Account no." value={X.bankAccountNo} onSave={txt('bankAccountNo')} num kind="accountNo" ph="8 digits" />
                    <TextF
                      l="Notes"
                      value={X.notes}
                      onSave={txt('notes')}
                      area
                      full
                      ph="Notice needed, out of hours cover, areas covered"
                    />
                  </Grid>
                </>
              )}
            </RecordCard>
          }
          after={<Saved text="Changes save when you leave a box." />}
        />
      )}
      {tab === 'contacts' && (
        <PeopleContactCards
          type="subcontractor"
          id={X.id}
          fns={FNS}
          onFirstName={(v) => v !== (X.contactName ?? '') && upd.mutate({ contactName: v })}
        />
      )}
      {tab === 'jobs' && <JobsTab X={X} />}
      {tab === 'invs' && <InvsTab X={X} />}
      {tab === 'docs' && (
        <PeopleDocList
          type="subcontractor"
          id={X.id}
          hint="Insurance, accreditations and RAMS. Add the expiry date so it flags before it runs out."
          expiry
        />
      )}
    </RecShell>
  );
}

/** Every visit booked for the subcontractor, with the works order from their invoice when there is one. */
function JobsTab({ X }: { X: EngineerDetail }) {
  const navigate = useNavigate();
  const L = X.visits;
  const wo = new Map(X.subInvoices.filter((i) => i.job && i.worksOrderNo).map((i) => [i.job!.id, i.worksOrderNo!]));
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
              {L.slice(0, 40).map((r) => (
                <tr
                  key={r.id}
                  tabIndex={0}
                  onClick={() => navigate(`/jobs/${r.job.jobNumber}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') navigate(`/jobs/${r.job.jobNumber}`);
                  }}
                >
                  <td className="num">{dmy(new Date(r.date + 'T12:00'))}</td>
                  <td>
                    <b className="num">{r.job.jobNumber}</b> {r.job.name}
                  </td>
                  <td>
                    {r.job.client.name}
                    <small className="muted">{r.job.site.name}</small>
                  </td>
                  <td>
                    {wo.get(r.job.id) ? (
                      <span className="num">{wo.get(r.job.id)}</span>
                    ) : (
                      <span className="muted">None logged</span>
                    )}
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

type InvForm = { no: string; job: string; wo: string; woVal: string; amt: string; d: string };

function InvsTab({ X }: { X: EngineerDetail }) {
  const ui = usePoUi();
  const office = useIsOffice();
  const { add, setStatus } = useSubInvoiceMutations(X.id);
  const [form, setForm] = useState<InvForm | null>(null);
  const L = X.subInvoices;
  const set = (invId: number, no: string, st: 'Approved' | 'Paid') =>
    setStatus.mutate(
      { invId, status: st },
      {
        onSuccess: () => ui.toast(st === 'Paid' ? `${no} marked as paid` : `${no} approved`),
        onError: (err) => ui.toast(`Couldn't save: ${err.message}`, true),
      },
    );
  const submit = () => {
    if (!form) return;
    const amount = Number(form.amt);
    if (!form.no.trim()) return ui.toast('Enter their invoice number', true);
    const bad = firstError([
      ['Job number', 'integer', form.job],
      ['Works order value', 'money', form.woVal],
      ['Amount invoiced', 'money', form.amt],
    ]);
    if (bad) return ui.toast(bad, true);
    if (!Number.isFinite(amount) || amount <= 0) return ui.toast('Enter the amount invoiced', true);
    if (form.job && !/^\d+$/.test(form.job.trim())) return ui.toast('The job is its number, such as 1193', true);
    add.mutate(
      {
        invoiceNumber: form.no.trim(),
        amount,
        ...(form.job.trim() ? { jobNumber: Number(form.job.trim()) } : {}),
        ...(form.wo.trim() ? { worksOrderNo: form.wo.trim() } : {}),
        ...(form.woVal ? { worksOrderValue: Number(tidy('money', form.woVal)) || 0 } : {}),
        ...(form.d ? { issuedAt: form.d } : {}),
      },
      {
        onSuccess: () => {
          setForm(null);
          ui.toast(`${form.no.trim()} logged`);
        },
        onError: (err) => ui.toast(`Couldn't log it: ${err.message}`, true),
      },
    );
  };
  const field = (k: keyof InvForm, l: string, ph?: string, kind?: FieldKind) => (
    <label className="rcf ">
      <span>{l}</span>
      <input
        className={kind ? 'in num' : 'in '}
        value={form![k]}
        placeholder={ph}
        {...inputProps(kind)}
        onChange={(e) => setForm({ ...form!, [k]: clean(kind, e.target.value) })}
      />
    </label>
  );
  return (
    <RecordCard
      title="Invoices"
      hint="Their invoices against each works order. Approve it here and it goes on the job's costs."
      action={
        office ? (
          <button
            type="button"
            className="btn sm go"
            onClick={() => setForm({ no: '', job: '', wo: '', woVal: '', amt: '', d: ymd(NOW) })}
          >
            <Icon name="plus" />
            Log invoice
          </button>
        ) : undefined
      }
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
                const diff = i.worksOrderValue ? +(i.amount - i.worksOrderValue).toFixed(2) : 0;
                return (
                  <tr key={i.id}>
                    <td>
                      <b className="num">{i.invoiceNumber}</b>
                    </td>
                    <td className="num">{i.worksOrderNo}</td>
                    <td>
                      {i.job ? (
                        <>
                          <Link className="lnk num" to={`/jobs/${i.job.jobNumber}`}>
                            {i.job.jobNumber}
                          </Link>{' '}
                          {i.job.name}
                        </>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td className="num">{dmy(i.issuedAt)}</td>
                    <td className="num r">{i.worksOrderValue ? gbp(i.worksOrderValue) : ''}</td>
                    <td className={diff > 0 ? 'num r red b' : 'num r '}>
                      {gbp(i.amount)}
                      {diff > 0 && <small className="red">+{gbp(diff)}</small>}
                    </td>
                    <td>
                      <ToneChip
                        l={i.status === 'Logged' ? 'To approve' : i.status}
                        tone={i.status === 'Approved' ? 'blue' : i.status === 'Paid' ? 'green' : 'amber'}
                      />
                    </td>
                    <td className="r">
                      {!office ? null : i.status === 'Logged' ? (
                        <button type="button" className="btn sm" onClick={() => set(i.id, i.invoiceNumber, 'Approved')}>
                          Approve
                        </button>
                      ) : i.status === 'Approved' ? (
                        <button type="button" className="btn sm" onClick={() => set(i.id, i.invoiceNumber, 'Paid')}>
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
      {form && (
        <Modal
          open
          title={`Log an invoice from ${X.name}`}
          onClose={() => setForm(null)}
          bodyClass="ahb"
          style={{ maxWidth: 560 }}
          footer={
            <>
              <span className="grow" />
              <button type="button" className="btn" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button type="button" className="btn go" disabled={add.isPending} onClick={submit}>
                <Icon name="check" />
                Log invoice
              </button>
            </>
          }
        >
          <div className="rcfg">
            {field('no', 'Their invoice number')}
            <DateF l="Dated" value={form.d} onSave={(v) => setForm({ ...form, d: v })} />
            {field('job', 'Job number', 'Optional', 'integer')}
            {field('wo', 'Works order', 'WO1193-1')}
            {field('woVal', 'Works order value, net', '£', 'money')}
            {field('amt', 'Amount invoiced, net', '£', 'money')}
          </div>
        </Modal>
      )}
    </RecordCard>
  );
}
