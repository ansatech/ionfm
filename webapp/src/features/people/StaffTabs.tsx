import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCurrentUser } from '../../api/auth';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { Dpk } from '../pos/PoForm';
import { ToneChip } from '../pos/PoBits';
import { DAY, NOW, dmy, ymd } from '../pos/poData';
import { poPath } from '../pos/poActions';
import { usePoUi } from '../pos/poUiContext';
import { clean, fieldError, inputProps, tidy } from '../../lib/fieldRules';
import { RecordCard } from '../records/RecordParts';
import {
  useAbsenceMutations,
  useUpdateEngineer,
  useUserMutations,
  type EngineerDetail,
  type EngineerVisit,
  type Kit,
  type NewAbsence,
  type Perm,
  type Qual,
} from './peopleApi';
import {
  ABT,
  LEAVE_CHOICES,
  ROLE_CHOICES,
  YEAR,
  absDays,
  absFull,
  absLab,
  inDays,
  kit as kitOf,
  lvClash,
  lvClashNote,
  perm as permOf,
  quals as qualsOf,
  rcAbs,
  rcDays,
  rowId,
} from './peopleConst';
import { ChoiceF, DateF, FileCell, TextF } from './PeopleParts';
import { Grid, RcPager } from './RecParts';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const day = (d: string) => new Date(d + 'T12:00');

/* ---------- leave ---------- */

/** Visits that clash with time off, as buttons into the job (lvClashRows). */
function ClashRows({ L }: { L: EngineerVisit[] }) {
  const navigate = useNavigate();
  return (
    <div className="lvcl">
      {L.map((v) => {
        const d = day(v.date);
        return (
          <button key={v.id} type="button" className="lvcr" onClick={() => navigate(`/jobs/${v.job.jobNumber}`)}>
            <span className="num">
              {WD[d.getDay()]} {dmy(d)}
            </span>
            <span className="num muted">
              {v.startTime}
              {v.endTime ? ' to ' + v.endTime : ''}
            </span>
            <span className="jk2">
              <b>
                <span className="num">{v.job.jobNumber}</span> {v.job.name}
              </b>
              <small>
                {v.job.client.name}, {v.job.site.name}
              </small>
            </span>
            <span className="lnk">Open job</span>
          </button>
        );
      })}
    </div>
  );
}

type NewLeave = { type: string; from: string; to: string; note: string };

export function LeaveTab({ e }: { e: EngineerDetail }) {
  const ui = usePoUi();
  const { add, remove } = useAbsenceMutations(e.id);
  const [N, setN] = useState<NewLeave | null>(null);
  const [pg, setPg] = useState(0);
  const [ask, setAsk] = useState<EngineerVisit[] | null>(null);
  const A = e.absences.filter((a) => a.date.startsWith(YEAR)).sort((p, q) => q.date.localeCompare(p.date));
  const lv = rcAbs(e, 'LEAVE');
  const sk = rcAbs(e, 'SICK');
  const tr = rcAbs(e, 'TRAINING');
  const ahead = A.filter((a) => a.date >= ymd(NOW)).length;
  const PG = 12;
  const cp = pg < (Math.ceil(A.length / PG) || 1) ? pg : 0;
  const clash = lvClashNote(e, e.visits);

  const tile = (n: number, l: string, s: string, c = '') => (
    <div className={`alrt ${c} ${n ? '' : 'zero'}`}>
      <span className="an num">{n}</span>
      <span className="at">
        <b>{l}</b>
        <small>{s}</small>
      </span>
    </div>
  );

  const save = (ok: boolean) => {
    if (!N) return;
    const a = day(N.from);
    const z = day(N.to);
    if (!N.from || !N.to || !(a <= z)) {
      ui.toast('The last day must be on or after the first', true);
      return;
    }
    if (!ok) {
      const cl = lvClash(e.visits, N.from, N.to);
      if (cl.length) {
        setAsk(cl);
        return;
      }
    }
    const ty = LEAVE_CHOICES.find(([l]) => l === N.type)?.[1] ?? 'LEAVE';
    const list: NewAbsence[] = [];
    for (let d = new Date(a); d <= z; d = new Date(+d + DAY)) {
      if (d.getDay() === 0 || d.getDay() === 6) continue;
      const k = ymd(d);
      if (e.absences.some((q) => q.date === k)) continue;
      list.push({
        date: k,
        type: ty,
        ...(N.note.trim() || ty === 'CUSTOM' ? { note: N.note.trim() || 'Other' } : {}),
      });
    }
    const what = N.type.toLowerCase();
    setAsk(null);
    if (!list.length) {
      setN(null);
      ui.toast('Those days were already booked', true);
      return;
    }
    add.mutate(list, {
      onSuccess: () => {
        setN(null);
        ui.toast(`${list.length} day${list.length > 1 ? 's' : ''} of ${what} added. The schedule is blocked out`);
      },
      onError: (err) => ui.toast(`Couldn't add it: ${err.message}`, true),
    });
  };

  return (
    <>
      <section className="attn rcattn">
        <div className="alerts">
          {tile(e.annualLeaveAllowance - lv, 'Leave left', `${lv} taken of ${e.annualLeaveAllowance} days`, 'rams')}
          {tile(sk, 'Sick days', 'This year', 'late')}
          {tile(tr, 'Training days', 'This year')}
          {tile(ahead, 'Booked ahead', 'Days still to come')}
        </div>
      </section>
      {clash.length > 0 && (
        <section className="card njc rcc lvwarn">
          <div className="njch">
            <div>
              <h2>
                <Icon name="alert" />
                {clash.length} visit{clash.length > 1 ? 's are' : ' is'} booked on a day off
              </h2>
              <p>Reassign or rebook {clash.length > 1 ? 'these' : 'it'}. Click one to open the job.</p>
            </div>
          </div>
          <ClashRows L={clash} />
        </section>
      )}
      <RecordCard
        title="Leave and sickness"
        hint={`${YEAR}. Anything added here blocks the engineer out on the schedule.`}
        action={
          <>
            <span className="rcin">
              <small>Allowance</small>
              <AllowIn e={e} />
              <small>days</small>
            </span>
            <button
              type="button"
              className="btn sm go"
              onClick={() => setN({ type: 'Annual leave', from: ymd(NOW), to: ymd(NOW), note: '' })}
            >
              <Icon name="plus" />
              Add time off
            </button>
          </>
        }
      >
        {N && (
          <div className="rcnew">
            <Grid>
              <ChoiceF
                l="Type"
                value={N.type}
                opts={LEAVE_CHOICES.map(([l]) => l)}
                onSave={(v) => setN({ ...N, type: v })}
              />
              <DateF l="First day" value={N.from} onSave={(v) => setN({ ...N, from: v })} />
              <DateF l="Last day" value={N.to} onSave={(v) => setN({ ...N, to: v })} />
              <label className="rcf ">
                <span>Notes</span>
                <input
                  className="in "
                  value={N.note}
                  placeholder="Optional"
                  onChange={(ev) => setN({ ...N, note: ev.target.value })}
                />
              </label>
            </Grid>
            <div className="rcnb">
              <button type="button" className="btn sm" onClick={() => setN(null)}>
                Cancel
              </button>
              <button type="button" className="btn sm go" disabled={add.isPending} onClick={() => save(false)}>
                <Icon name="check" />
                Save
              </button>
            </div>
          </div>
        )}
        {A.length ? (
          <>
            <div className="tw">
              <table className="rct">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Time</th>
                    <th className="num">Days</th>
                    <th>Notes</th>
                    <th style={{ width: 44 }} />
                  </tr>
                </thead>
                <tbody>
                  {A.slice(cp * PG, cp * PG + PG).map((a) => {
                    const t = ABT[a.type];
                    const d = day(a.date);
                    return (
                      <tr key={a.id}>
                        <td className="num">
                          {WD[d.getDay()]} {dmy(d)}
                        </td>
                        <td>
                          <span
                            className="absp"
                            style={{ '--ac': t.c, '--abg': t.bg, '--ain': t.ink } as React.CSSProperties}
                          >
                            {absLab(a)}
                          </span>
                        </td>
                        <td className="num">{absFull(a) ? 'All day' : a.startTime + ' to ' + a.endTime}</td>
                        <td className="num">{absDays(a)}</td>
                        <td>{a.type === 'CUSTOM' ? '' : a.note}</td>
                        <td className="r">
                          <button
                            type="button"
                            className="circ sm"
                            aria-label="Remove"
                            onClick={() =>
                              remove.mutate(a.id, {
                                onSuccess: () => ui.toast('Removed. The day is free on the schedule again'),
                                onError: (err) => ui.toast(`Couldn't remove it: ${err.message}`, true),
                              })
                            }
                          >
                            <Icon name="x" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <RcPager pg={cp} per={PG} n={A.length} go={setPg} />
          </>
        ) : (
          <div className="docsempty">Nothing booked this year.</div>
        )}
      </RecordCard>
      {ask && (
        <Modal
          open
          title={`${e.name.split(' ')[0]} has ${ask.length} visit${ask.length > 1 ? 's' : ''} booked on these dates`}
          sub="Adding the time off does not move them. Reassign or rebook each one, or they stay on the schedule against a day off."
          onClose={() => setAsk(null)}
          className="lvcm"
          bodyClass="ahb"
          footer={
            <>
              <button type="button" className="btn" onClick={() => setAsk(null)}>
                Cancel
              </button>
              <span className="grow" />
              <button type="button" className="btn go" onClick={() => save(true)}>
                <Icon name="check" />
                Add time off anyway
              </button>
            </>
          }
        >
          <ClashRows L={ask} />
        </Modal>
      )}
    </>
  );
}

/** Annual leave allowance in days: saved when you leave the box. */
function AllowIn({ e }: { e: EngineerDetail }) {
  const ui = usePoUi();
  const upd = useUpdateEngineer(e.id);
  const [t, setT] = useState(String(e.annualLeaveAllowance));
  return (
    <input
      className="in num"
      value={t}
      {...inputProps('integer')}
      aria-label="Annual leave allowance in days"
      onChange={(ev) => setT(clean('integer', ev.target.value))}
      onBlur={() => {
        const n = Math.max(0, Math.round(+t || 0));
        setT(String(n));
        if (n !== e.annualLeaveAllowance)
          upd.mutate(
            { annualLeaveAllowance: n },
            {
              onSuccess: () => ui.toast('Allowance saved'),
              onError: (err) => ui.toast(`Couldn't save: ${err.message}`, true),
            },
          );
      }}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur();
      }}
    />
  );
}

/* ---------- licences and van equipment ---------- */

/** Expiry or due date chip: red, amber inside 30 days, green. */
const DueChip = ({ d, over }: { d: string; over: string }) => {
  const n = rcDays(d);
  return n < 0 ? (
    <ToneChip l={over} tone="red" />
  ) : n <= 30 ? (
    <ToneChip l={`Due in ${n} days`} tone="amber" />
  ) : (
    <ToneChip l="In date" tone="green" />
  );
};

/** A tick box in a table row. */
function Tick({ on, label, onSet }: { on: boolean; label: string; onSet: (v: boolean) => void }) {
  return (
    <label className="ack">
      <input type="checkbox" checked={on} aria-label={label} onChange={(ev) => onSet(ev.target.checked)} />
      <span className="bx">
        <Icon name="check" />
      </span>
    </label>
  );
}

/** A text box in a table row, saved when you leave it. */
function CellIn({
  value,
  label,
  num,
  onSave,
}: {
  value: string;
  label: string;
  num?: boolean;
  onSave: (v: string) => void;
}) {
  const [t, setT] = useState(value);
  return (
    <input
      className={num ? 'in num' : 'in'}
      value={t}
      aria-label={label}
      onChange={(ev) => setT(ev.target.value)}
      onBlur={() => t !== value && onSave(t)}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur();
      }}
    />
  );
}

const focusLast = (label: string) =>
  setTimeout(() => {
    const a = document.querySelectorAll<HTMLInputElement>(`.rcct input[aria-label="${label}"]`);
    a[a.length - 1]?.focus();
  }, 120);

/** Save the whole list of licences or kit; the row edit shows at once. */
function useListSave<T>(e: EngineerDetail, field: 'qualsJson' | 'kitJson') {
  const ui = usePoUi();
  const upd = useUpdateEngineer(e.id);
  return (next: T[], msg?: string) =>
    upd.mutate({ [field]: next } as never, {
      onSuccess: () => msg && ui.toast(msg),
      onError: (err) => ui.toast(`Couldn't save: ${err.message}`, true),
    });
}

export function QualsTab({ e }: { e: EngineerDetail }) {
  const L = qualsOf(e);
  const save = useListSave<Qual>(e, 'qualsJson');
  const set = (i: number, patch: Partial<Qual>, msg?: string) =>
    save(
      L.map((q, j) => (j === i ? { ...q, ...patch } : q)),
      msg,
    );
  return (
    <RecordCard
      title="Licences and qualifications"
      hint="Cards and tickets with their expiry. Ticked ones show in the engineer's app, and go on works documents when a client asks for them."
      action={
        <button
          type="button"
          className="btn sm go"
          onClick={() => {
            save([...L, { id: rowId(), name: '', no: '', exp: inDays(365), show: true }]);
            focusLast('Qualification');
          }}
        >
          <Icon name="plus" />
          Add qualification
        </button>
      }
    >
      {L.length ? (
        <div className="tw">
          <table className="rct rcct">
            <thead>
              <tr>
                <th>Qualification</th>
                <th style={{ width: '13%' }}>Number</th>
                <th style={{ width: '15%' }}>Expires</th>
                <th style={{ width: '11%' }} />
                <th style={{ width: '17%' }}>Documents</th>
                <th className="c" style={{ width: '10%' }}>
                  Show in app
                </th>
                <th style={{ width: 58 }} />
              </tr>
            </thead>
            <tbody>
              {L.map((q, i) => (
                <tr key={q.id}>
                  <td>
                    <CellIn value={q.name} label="Qualification" onSave={(v) => set(i, { name: v }, 'Saved')} />
                  </td>
                  <td>
                    <CellIn value={q.no} label="Number" num onSave={(v) => set(i, { no: v }, 'Saved')} />
                  </td>
                  <td>
                    <Dpk value={q.exp} onChange={(v) => set(i, { exp: v }, 'Saved')} />
                  </td>
                  <td>{q.exp ? <DueChip d={q.exp} over="Expired" /> : <span className="muted">No expiry</span>}</td>
                  <td>
                    <FileCell id={e.id} cat={`qual:${q.id}`} what={q.name} />
                  </td>
                  <td className="c">
                    <Tick
                      on={q.show}
                      label={`Show ${q.name} in the app`}
                      onSet={(on) => set(i, { show: on }, on ? 'Shows in the app' : 'Hidden in the app')}
                    />
                  </td>
                  <td className="r">
                    <button
                      type="button"
                      className="circ sm"
                      aria-label={`Remove ${q.name}`}
                      onClick={() => save(L.filter((_, j) => j !== i), `${q.name || 'Qualification'} removed`)}
                    >
                      <Icon name="x" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">No licences or qualifications yet.</div>
      )}
    </RecordCard>
  );
}

export function KitTab({ e }: { e: EngineerDetail }) {
  const L = kitOf(e);
  const navigate = useNavigate();
  const save = useListSave<Kit>(e, 'kitJson');
  const set = (i: number, patch: Partial<Kit>, msg?: string) =>
    save(
      L.map((q, j) => (j === i ? { ...q, ...patch } : q)),
      msg,
    );
  return (
    <RecordCard
      title="Van equipment"
      hint="What this engineer carries. Untick anything they don't hold. Calibration and inspection dates flag 30 days before they are due."
      action={
        <button
          type="button"
          className="btn sm go"
          onClick={() => {
            save([...L, { id: rowId(), name: '', due: '', on: true, show: true, po: '', serial: '' }]);
            focusLast('Equipment');
          }}
        >
          <Icon name="plus" />
          Add equipment
        </button>
      }
    >
      {L.length ? (
        <div className="tw">
          <table className="rct rcct">
            <thead>
              <tr>
                <th className="c" style={{ width: '9%' }}>
                  Carries
                </th>
                <th>Equipment</th>
                <th style={{ width: '18%' }}>Calibration or check due</th>
                <th style={{ width: '13%' }} />
                <th style={{ width: '17%' }}>Documents</th>
                <th className="c" style={{ width: '10%' }}>
                  Show in app
                </th>
                <th style={{ width: 58 }} />
              </tr>
            </thead>
            <tbody>
              {L.map((q, i) => (
                <tr key={q.id} className={q.on ? '' : 'off'}>
                  <td className="c">
                    <Tick on={q.on} label={`Carries ${q.name}`} onSet={(on) => set(i, { on }, 'Saved')} />
                  </td>
                  <td>
                    <CellIn value={q.name} label="Equipment" onSave={(v) => set(i, { name: v }, 'Saved')} />
                    {q.po && (
                      <small className="kitpo">
                        Bought on{' '}
                        <button type="button" className="lnk num" onClick={() => navigate(poPath(q.po))}>
                          {q.po}
                        </button>
                      </small>
                    )}
                  </td>
                  <td>
                    <Dpk value={q.due} onChange={(v) => set(i, { due: v }, 'Saved')} />
                  </td>
                  <td>
                    {!q.on ? null : !q.due ? (
                      <span className="muted">No date needed</span>
                    ) : (
                      <DueChip d={q.due} over="Overdue" />
                    )}
                  </td>
                  <td>
                    <FileCell id={e.id} cat={`kit:${q.id}`} what={q.name} />
                  </td>
                  <td className="c">
                    <Tick
                      on={q.show}
                      label={`Show ${q.name} in the app`}
                      onSet={(on) => set(i, { show: on }, on ? 'Shows in the app' : 'Hidden in the app')}
                    />
                  </td>
                  <td className="r">
                    <button
                      type="button"
                      className="circ sm"
                      aria-label={`Remove ${q.name}`}
                      onClick={() => save(L.filter((_, j) => j !== i), `${q.name || 'Equipment'} removed`)}
                    >
                      <Icon name="x" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">No equipment yet.</div>
      )}
    </RecordCard>
  );
}

/* ---------- history ---------- */

export function HistoryTab({ e }: { e: EngineerDetail }) {
  const navigate = useNavigate();
  const [pg, setPg] = useState(0);
  const L = e.visits;
  const PG = 15;
  return (
    <RecordCard title="History" hint={`${L.length} visit${L.length === 1 ? '' : 's'}. Click one to open the job.`}>
      {L.length ? (
        <>
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Job</th>
                  <th>Client and site</th>
                  <th>On site</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {L.slice(pg * PG, pg * PG + PG).map((v) => (
                  <tr
                    key={v.id}
                    tabIndex={0}
                    onClick={() => navigate(`/jobs/${v.job.jobNumber}`)}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter') navigate(`/jobs/${v.job.jobNumber}`);
                    }}
                  >
                    <td className="num">{dmy(day(v.date))}</td>
                    <td>
                      <b className="num">{v.job.jobNumber}</b> {v.job.name}
                    </td>
                    <td>
                      {v.job.client.name}
                      <small className="muted">{v.job.site.name}</small>
                    </td>
                    <td className="num">
                      {v.arrivedAt ? (
                        v.arrivedAt + (v.leftAt ? ' to ' + v.leftAt : '')
                      ) : (
                        <span className="muted">
                          {v.startTime} to {v.endTime} booked
                        </span>
                      )}
                    </td>
                    <td>
                      <ToneChip
                        l={v.outcome}
                        tone={
                          v.outcome === 'Completed'
                            ? 'green'
                            : v.outcome === 'Booked'
                              ? 'blue'
                              : v.outcome === 'On site'
                                ? 'violet'
                                : 'amber'
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <RcPager pg={pg} per={PG} n={L.length} go={setPg} />
        </>
      ) : (
        <div className="docsempty">No visits yet.</div>
      )}
    </RecordCard>
  );
}

/* ---------- permissions and app access ---------- */

type LoginForm = { mode: 'new' | 'password'; email: string; password: string };

export function PermTab({ e }: { e: EngineerDetail }) {
  const ui = usePoUi();
  const me = useCurrentUser().data;
  const upd = useUpdateEngineer(e.id);
  const users = useUserMutations();
  const [form, setForm] = useState<LoginForm | null>(null);
  const P = permOf(e);
  const U = e.user;
  const roleLabel = P.role || ROLE_CHOICES.find((r) => r.role === U?.role)?.label || 'Engineer';
  const fail = (err: Error) => ui.toast(`Couldn't save: ${err.message}`, true);

  const setP = (patch: Partial<Perm>, msg = 'Permission saved') =>
    upd.mutate({ permissionsJson: { ...P, ...patch } }, { onSuccess: () => ui.toast(msg), onError: fail });

  const setRole = (label: string) => {
    const r = ROLE_CHOICES.find((x) => x.label === label);
    if (!r) return;
    if (U && U.role !== r.role) {
      users.update.mutate(
        { userId: U.id, patch: { role: r.role } },
        { onSuccess: () => setP({ role: label }, 'Role saved'), onError: fail },
      );
    } else setP({ role: label }, 'Role saved');
  };

  const submit = () => {
    if (!form) return;
    if (form.password.length < 6) {
      ui.toast('The password needs at least 6 characters', true);
      return;
    }
    if (form.mode === 'password' && U) {
      users.update.mutate(
        { userId: U.id, patch: { password: form.password } },
        {
          onSuccess: () => {
            setForm(null);
            ui.toast(`New password set. Give it to ${e.name.split(' ')[0]} to sign in`);
          },
          onError: fail,
        },
      );
      return;
    }
    const email = tidy('email', form.email);
    if (!email) {
      ui.toast('Enter the email they will sign in with', true);
      return;
    }
    const bad = fieldError('Login email', 'email', email);
    if (bad) {
      ui.toast(bad, true);
      return;
    }
    users.create.mutate(
      {
        email,
        name: e.name,
        password: form.password,
        role: ROLE_CHOICES.find((r) => r.label === roleLabel)?.role ?? 'ENGINEER',
        engineerId: e.id,
      },
      {
        onSuccess: () => {
          setForm(null);
          ui.toast(`${e.name.split(' ')[0]} can now sign in to the engineer app`);
        },
        onError: fail,
      },
    );
  };

  const row = (k: 'po' | 'values', l: string, s: string, extra?: React.ReactNode) => (
    <div className="rcpr">
      <div className="grow">
        <b>{l}</b>
        <small>{s}</small>
      </div>
      {extra}
      <label className="rctg">
        <input type="checkbox" checked={!!P[k]} aria-label={l} onChange={(ev) => setP({ [k]: ev.target.checked })} />
        <i />
      </label>
    </div>
  );
  const noLimit = P.poNoLimit !== false;
  const office = me?.role === 'DIRECTOR' || me?.role === 'OFFICE';
  return (
    <>
      <div className="rcg2">
        <div>
          <RecordCard title="App access">
            <Grid>
              <ChoiceF
                l="Role"
                value={roleLabel}
                opts={ROLE_CHOICES.filter((r) => r.role !== 'DIRECTOR' || me?.role === 'DIRECTOR' || roleLabel === r.label).map(
                  (r) => r.label,
                )}
                onSave={setRole}
              />
              {U ? (
                <TextF
                  l="Login email"
                  kind="email"
                  value={U.email}
                  onSave={(v) =>
                    users.update.mutate(
                      { userId: U.id, patch: { email: v } },
                      { onSuccess: () => ui.toast('Login email saved'), onError: fail },
                    )
                  }
                />
              ) : (
                <div className="rcf ">
                  <span>Login email</span>
                  <span className="muted" style={{ padding: '9px 0' }}>
                    No login yet
                  </span>
                </div>
              )}
              <div className="rcta full">
                <label className="rctg">
                  <input
                    type="checkbox"
                    checked={!!U?.isActive}
                    disabled={!office}
                    onChange={(ev) => {
                      const on = ev.target.checked;
                      if (!U) {
                        if (on) setForm({ mode: 'new', email: e.email ?? '', password: '' });
                        return;
                      }
                      users.update.mutate(
                        { userId: U.id, patch: { isActive: on } },
                        {
                          onSuccess: () =>
                            ui.toast(on ? 'Can sign in to the engineer app' : 'Can no longer sign in'),
                          onError: fail,
                        },
                      );
                    }}
                  />
                  <i />
                  <span>Can sign in to the engineer app</span>
                </label>
                {U && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => setForm({ mode: 'password', email: U.email, password: '' })}
                  >
                    <Icon name="lock" />
                    Set a new password
                  </button>
                )}
              </div>
            </Grid>
          </RecordCard>
        </div>
        <div>
          <RecordCard title="What they can do in the app">
            {row(
              'po',
              'Raise purchase orders',
              noLimit
                ? 'Order parts from the app. No approval needed.'
                : 'Order parts from the app. Anything over the limit waits for the office to approve.',
              P.po ? (
                <span className="rcpol">
                  <label className="ack rcnl">
                    <input
                      type="checkbox"
                      checked={noLimit}
                      onChange={(ev) => setP({ poNoLimit: ev.target.checked })}
                    />
                    <span className="bx">
                      <Icon name="check" />
                    </span>
                    <span>No approval limit</span>
                  </label>
                  {!noLimit && (
                    <span className="rcin">
                      <small>Approval limit, net</small>
                      <span className="rcpre">
                        <i>£</i>
                        <PoLimitIn e={e} />
                      </span>
                    </span>
                  )}
                </span>
              ) : null,
            )}
            {row('values', 'See job values', 'Show prices and totals on jobs. Off hides all money.')}
          </RecordCard>
        </div>
      </div>
      {form && (
        <Modal
          open
          title={form.mode === 'new' ? `Give ${e.name} a login` : `New password for ${e.name}`}
          sub={
            form.mode === 'new'
              ? 'They sign in to the engineer app with this email and password. Give them the password yourself.'
              : 'Their old password stops working straight away.'
          }
          onClose={() => setForm(null)}
          bodyClass="ahb"
          style={{ maxWidth: 480 }}
          footer={
            <>
              <span className="grow" />
              <button type="button" className="btn" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn go"
                disabled={users.create.isPending || users.update.isPending}
                onClick={submit}
              >
                <Icon name="check" />
                {form.mode === 'new' ? 'Create login' : 'Set password'}
              </button>
            </>
          }
        >
          <div className="rcfg">
            {form.mode === 'new' && (
              <label className="rcf full">
                <span>Login email</span>
                <input
                  className="in"
                  {...inputProps('email')}
                  value={form.email}
                  onChange={(ev) => setForm({ ...form, email: clean('email', ev.target.value) })}
                  autoFocus
                />
              </label>
            )}
            <label className="rcf full">
              <span>
                Password<small>At least 6 characters</small>
              </span>
              <input
                className="in"
                type="text"
                autoComplete="new-password"
                value={form.password}
                onChange={(ev) => setForm({ ...form, password: ev.target.value })}
                autoFocus={form.mode === 'password'}
              />
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}

/** The PO approval limit, saved to the engineer when you leave the box. */
function PoLimitIn({ e }: { e: EngineerDetail }) {
  const ui = usePoUi();
  const upd = useUpdateEngineer(e.id);
  const [t, setT] = useState(String(e.poLimit));
  return (
    <input
      className="in num"
      value={t}
      {...inputProps('money')}
      aria-label="PO limit"
      onChange={(ev) => setT(clean('money', ev.target.value))}
      onBlur={() => {
        const n = Math.max(0, +t || 0);
        if (n !== e.poLimit)
          upd.mutate(
            { poLimit: n, permissionsJson: { ...permOf(e), poLimit: n } },
            { onSuccess: () => ui.toast('Permission saved'), onError: (err) => ui.toast(err.message, true) },
          );
      }}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur();
      }}
    />
  );
}
