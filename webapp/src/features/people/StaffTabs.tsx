import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { Dpk } from '../pos/PoForm';
import { ToneChip } from '../pos/PoBits';
import { DAY, NOW, dmy, mutate, ymd } from '../pos/poData';
import { poPath } from '../pos/poActions';
import { usePoUi } from '../pos/poUiContext';
import { RecordCard } from '../records/RecordParts';
import {
  ABSL,
  ABT,
  absDays,
  absFull,
  absLab,
  dmyD,
  inDays,
  lvClash,
  lvClashNote,
  rcAbs,
  rcDays,
  type Abs,
  type Engineer,
  type Kit,
  type Qual,
  type Visit,
} from './peopleData';
import { F, FChoice, FDate, Grid, RcPager, SampleSheet, type Sheet } from './RecParts';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const YEAR = String(NOW.getFullYear());

/* ---------- leave ---------- */

/** Visits that clash with time off, as buttons into the job (lvClashRows). */
function ClashRows({ L }: { L: Visit[] }) {
  const navigate = useNavigate();
  return (
    <div className="lvcl">
      {L.map((v, i) => {
        const d = new Date(v.d);
        return (
          <button key={i} type="button" className="lvcr" onClick={() => navigate(`/jobs/${v.no}`)}>
            <span className="num">
              {WD[d.getDay()]} {dmy(d)}
            </span>
            <span className="num muted">
              {v.start}
              {v.end ? ' to ' + v.end : ''}
            </span>
            <span className="jk2">
              <b>
                <span className="num">{v.no}</span> {v.name}
              </b>
              <small>
                {v.cl}, {v.site}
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

export function LeaveTab({ e }: { e: Engineer }) {
  const ui = usePoUi();
  const X = e.x;
  const [N, setN] = useState<NewLeave | null>(null);
  const [pg, setPg] = useState(0);
  const [ask, setAsk] = useState<Visit[] | null>(null);
  const A = ABSL.map((a, i) => ({ a, i }))
    .filter((o) => o.a.eng === e.k && o.a.date.startsWith(YEAR))
    .sort((p, q) => q.a.date.localeCompare(p.a.date));
  const lv = rcAbs(e.k, 'leave');
  const sk = rcAbs(e.k, 'sick');
  const tr = rcAbs(e.k, 'training');
  const ahead = A.filter((o) => o.a.date >= ymd(NOW)).length;
  const PG = 12;
  const cp = pg < (Math.ceil(A.length / PG) || 1) ? pg : 0;
  const clash = lvClashNote(e);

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
    const a = new Date(N.from + 'T12:00');
    const z = new Date(N.to + 'T12:00');
    if (!(a <= z)) {
      ui.toast('The last day must be on or after the first', true);
      return;
    }
    if (!ok) {
      const cl = lvClash(e, N.from, N.to);
      if (cl.length) {
        setAsk(cl);
        return;
      }
    }
    const ty = (
      { 'Annual leave': 'leave', Sick: 'sick', Training: 'training', Other: 'custom' } as Record<string, string>
    )[N.type];
    let n = 0;
    mutate(() => {
      for (let d = new Date(a); d <= z; d = new Date(+d + DAY)) {
        if (d.getDay() === 0 || d.getDay() === 6) continue;
        const k = ymd(d);
        if (ABSL.some((q) => q.eng === e.k && q.date === k)) continue;
        const o: Abs = { eng: e.k, date: k, type: ty, start: '00:00', end: '24:00', note: N.note };
        if (ty === 'custom') o.label = N.note || 'Other';
        ABSL.push(o);
        n++;
      }
    });
    setN(null);
    setAsk(null);
    ui.toast(
      n
        ? `${n} day${n > 1 ? 's' : ''} of ${N.type.toLowerCase()} added. The schedule is blocked out`
        : 'Those days were already booked',
      !n,
    );
  };

  return (
    <>
      <section className="attn rcattn">
        <div className="alerts">
          {tile(X.allow - lv, 'Leave left', `${lv} taken of ${X.allow} days`, 'rams')}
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
              <FChoice o={N} k="type" l="Type" opts={['Annual leave', 'Sick', 'Training', 'Other']} />
              <FDate o={N} k="from" l="First day" />
              <FDate o={N} k="to" l="Last day" />
              <F o={N} k="note" l="Notes" ph="Optional" />
            </Grid>
            <div className="rcnb">
              <button type="button" className="btn sm" onClick={() => setN(null)}>
                Cancel
              </button>
              <button type="button" className="btn sm go" onClick={() => save(false)}>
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
                  {A.slice(cp * PG, cp * PG + PG).map(({ a }) => {
                    const t = ABT[a.type];
                    const d = new Date(a.date + 'T12:00');
                    return (
                      <tr key={a.date + a.type + a.start}>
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
                        <td className="num">{absFull(a) ? 'All day' : a.start + ' to ' + a.end}</td>
                        <td className="num">{absDays(a)}</td>
                        <td>{a.note}</td>
                        <td className="r">
                          <button
                            type="button"
                            className="circ sm"
                            aria-label="Remove"
                            onClick={() => {
                              mutate(() => ABSL.splice(ABSL.indexOf(a), 1));
                              ui.toast('Removed. The day is free on the schedule again');
                            }}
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

/** Annual leave allowance in days: keeps what is typed. */
function AllowIn({ e }: { e: Engineer }) {
  const [t, setT] = useState(String(e.x.allow));
  return (
    <input
      className="in num"
      value={t}
      inputMode="numeric"
      aria-label="Annual leave allowance in days"
      onChange={(ev) => {
        setT(ev.target.value);
        mutate(() => (e.x.allow = +ev.target.value || 0));
      }}
    />
  );
}

/* ---------- licences and van equipment ---------- */

const cut = (s: string) => (s.length > 25 ? s.slice(0, 24) + '…' : s);

/** The Documents cell on a licence or piece of kit (rcDocCell). */
function DocCell({ q, open, what }: { q: Qual | Kit; open: (n: number) => void; what: string }) {
  const ui = usePoUi();
  const L = q.files;
  const del = (n: number) =>
    ui.confirm({
      title: 'Delete this file?',
      head: L[n].name,
      body: "Are you sure you want to delete it? This can't be undone.",
      btn: 'Delete',
      fn: () => {
        const d = L[n];
        mutate(() => L.splice(n, 1));
        ui.toast(`${d.name} removed`);
      },
    });
  const up = (
    <label className={L.length ? 'circ sm' : 'btn sm'} title="Upload a document">
      <Icon name="plus" />
      {L.length ? '' : 'Upload'}
      <input
        type="file"
        hidden
        multiple
        aria-label={`Upload a document for ${what}`}
        onChange={(ev) => {
          const fs = [...(ev.target.files ?? [])];
          ev.target.value = '';
          if (!fs.length) return;
          mutate(() => fs.forEach((f) => L.push({ name: f.name })));
          ui.toast(fs.length > 1 ? `${fs.length} files added` : `${fs[0].name} added`);
        }}
      />
    </label>
  );
  if (L.length === 1)
    return (
      <div className="rcdc">
        <span className="rcd1">
          <button type="button" className="rcd1n" title={`Open ${L[0].name}`} onClick={() => open(0)}>
            <Icon name="doc" />
            {cut(L[0].name)}
          </button>
          <button
            type="button"
            className="rcd1x"
            title="Delete this file"
            aria-label={`Remove ${L[0].name}`}
            onClick={() => del(0)}
          >
            <Icon name="x" />
          </button>
        </span>
        {up}
      </div>
    );
  return (
    <div className="rcdc">
      {L.length > 0 && (
        <button
          type="button"
          className="btn sm rcdb"
          title={L.map((d) => d.name).join(', ')}
          onClick={(ev) =>
            ui.menu(
              ev.currentTarget,
              L.map((d, n) => ({
                h: (
                  <span className="vfmi rcdmi" style={{ minWidth: 226 }}>
                    <Icon name="doc" />
                    <span className="grow">{d.name}</span>
                    <span
                      className="rcdmx"
                      role="button"
                      title="Delete this file"
                      aria-label={`Delete ${d.name}`}
                      onClick={(x) => {
                        x.stopPropagation();
                        del(n);
                      }}
                    >
                      <Icon name="x" />
                    </span>
                  </span>
                ),
                f: () => open(n),
              })),
            )
          }
        >
          <Icon name="doc" />
          {L.length} files
          <Icon name="chev" />
        </button>
      )}
      {up}
    </div>
  );
}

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

function ShowTick({ o, name }: { o: { show: boolean }; name: string }) {
  const ui = usePoUi();
  return (
    <label className="ack">
      <input
        type="checkbox"
        checked={o.show}
        aria-label={`Show ${name} in the app`}
        onChange={(ev) => {
          const on = ev.target.checked;
          mutate(() => (o.show = on));
          ui.toast(on ? 'Shows in the app' : 'Hidden in the app');
        }}
      />
      <span className="bx">
        <Icon name="check" />
      </span>
    </label>
  );
}

const focusLast = (label: string) =>
  setTimeout(() => {
    const a = document.querySelectorAll<HTMLInputElement>(`.rcct input[aria-label="${label}"]`);
    a[a.length - 1]?.focus();
  }, 30);

export function QualsTab({ e }: { e: Engineer }) {
  const X = e.x;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  return (
    <RecordCard
      title="Licences and qualifications"
      hint="Cards and tickets with their expiry. Ticked ones show in the engineer's app, and go on works documents when a client asks for them."
      action={
        <button
          type="button"
          className="btn sm go"
          onClick={() => {
            mutate(() => X.quals.push({ name: '', no: '', exp: inDays(365), files: [], show: true }));
            focusLast('Qualification');
          }}
        >
          <Icon name="plus" />
          Add qualification
        </button>
      }
    >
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
            {X.quals.map((q, i) => (
              <tr key={i}>
                <td>
                  <input
                    className="in"
                    value={q.name}
                    aria-label="Qualification"
                    onChange={(ev) => mutate(() => (q.name = ev.target.value))}
                  />
                </td>
                <td>
                  <input
                    className="in num"
                    value={q.no}
                    aria-label="Number"
                    onChange={(ev) => mutate(() => (q.no = ev.target.value))}
                  />
                </td>
                <td>
                  <Dpk value={q.exp} onChange={(v) => mutate(() => (q.exp = v))} />
                </td>
                <td>
                  <DueChip d={q.exp} over="Expired" />
                </td>
                <td>
                  <DocCell
                    q={q}
                    what={q.name}
                    open={(n) =>
                      setSheet({
                        name: q.files[n].name,
                        title: 'Certificate',
                        rows: [
                          ['Holder', e.name],
                          ['Qualification', q.name],
                          ['Number', q.no],
                          ['Expires', q.exp ? dmyD(q.exp) : ''],
                        ],
                      })
                    }
                  />
                </td>
                <td className="c">
                  <ShowTick o={q} name={q.name} />
                </td>
                <td className="r">
                  <button
                    type="button"
                    className="circ sm"
                    aria-label={`Remove ${q.name}`}
                    onClick={() => mutate(() => X.quals.splice(i, 1))}
                  >
                    <Icon name="x" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet && <SampleSheet s={sheet} onClose={() => setSheet(null)} />}
    </RecordCard>
  );
}

export function KitTab({ e }: { e: Engineer }) {
  const X = e.x;
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  return (
    <RecordCard
      title="Van equipment"
      hint="What this engineer carries. Untick anything they don't hold. Calibration and inspection dates flag 30 days before they are due."
      action={
        <button
          type="button"
          className="btn sm go"
          onClick={() => {
            mutate(() => X.kit.push({ name: '', due: '', on: true, show: true, po: '', serial: '', files: [] }));
            focusLast('Equipment');
          }}
        >
          <Icon name="plus" />
          Add equipment
        </button>
      }
    >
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
            {X.kit.map((q, i) => (
              <tr key={i} className={q.on ? '' : 'off'}>
                <td className="c">
                  <label className="ack">
                    <input
                      type="checkbox"
                      checked={q.on}
                      aria-label={`Carries ${q.name}`}
                      onChange={(ev) => mutate(() => (q.on = ev.target.checked))}
                    />
                    <span className="bx">
                      <Icon name="check" />
                    </span>
                  </label>
                </td>
                <td>
                  <input
                    className="in"
                    value={q.name}
                    aria-label="Equipment"
                    onChange={(ev) => mutate(() => (q.name = ev.target.value))}
                  />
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
                  <Dpk value={q.due} onChange={(v) => mutate(() => (q.due = v))} />
                </td>
                <td>
                  {!q.on ? null : !q.due ? (
                    <span className="muted">No date needed</span>
                  ) : (
                    <DueChip d={q.due} over="Overdue" />
                  )}
                </td>
                <td>
                  <DocCell
                    q={q}
                    what={q.name}
                    open={(n) =>
                      setSheet({
                        name: q.files[n].name,
                        title: 'Equipment record',
                        rows: [
                          ['Held by', e.name],
                          ['Equipment', q.name],
                          ['Serial', q.serial],
                          ['Calibration or check due', q.due ? dmyD(q.due) : 'No date needed'],
                        ],
                      })
                    }
                  />
                </td>
                <td className="c">
                  <ShowTick o={q} name={q.name} />
                </td>
                <td className="r">
                  <button
                    type="button"
                    className="circ sm"
                    aria-label={`Remove ${q.name}`}
                    onClick={() => mutate(() => X.kit.splice(i, 1))}
                  >
                    <Icon name="x" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet && <SampleSheet s={sheet} onClose={() => setSheet(null)} />}
    </RecordCard>
  );
}

/* ---------- history ---------- */

export function HistoryTab({ e }: { e: Engineer }) {
  const navigate = useNavigate();
  const [pg, setPg] = useState(0);
  const L = e.hist;
  const PG = 15;
  return (
    <RecordCard title="History" hint={`${L.length} visits. Click one to open the job.`}>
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
                {L.slice(pg * PG, pg * PG + PG).map((v, i) => (
                  <tr
                    key={i}
                    tabIndex={0}
                    onClick={() => navigate(`/jobs/${v.no}`)}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter') navigate(`/jobs/${v.no}`);
                    }}
                  >
                    <td className="num">{dmy(v.d)}</td>
                    <td>
                      <b className="num">{v.no}</b> {v.name}
                    </td>
                    <td>
                      {v.cl}
                      <small className="muted">{v.site}</small>
                    </td>
                    <td className="num">
                      {v.arr ? (
                        v.arr + (v.left ? ' to ' + v.left : '')
                      ) : (
                        <span className="muted">
                          {v.start} to {v.end} booked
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
