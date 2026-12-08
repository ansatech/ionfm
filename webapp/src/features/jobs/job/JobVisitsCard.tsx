import type { JobVisitDetail } from './jobApi';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Mon 7/12/2026" (the prototype's dslash). */
function dslash(ymd: string) {
  const d = new Date(`${ymd}T12:00:00`);
  return `${DAYS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const hrs = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h ? `${h}h${mm ? ` ${mm}m` : ''}` : `${mm}m`;
};

/** "HH:MM" from either an "HH:MM" string or an ISO time. */
function hhmm(v: string | null): string | null {
  if (!v) return null;
  if (/^\d{1,2}:\d{2}$/.test(v)) return v.padStart(5, '0');
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function VisitRow({ v }: { v: JobVisitDetail }) {
  const past = v.outcome !== 'Booked';
  const start = (past && hhmm(v.arrivedAt)) || v.startTime;
  const end = (past && hhmm(v.leftAt)) || v.endTime;
  const mins = Math.max(0, toMin(end) - toMin(start));
  const e = v.engineer;
  return (
    <div className={past ? 'bkr2 bk3 past' : 'bkr2 bk3'}>
      <span className={e.isSubcontractor ? 'av subav' : 'av'} style={{ background: e.avatarColor }}>
        {e.code}
      </span>
      <div className="bkn">
        <b title={e.name}>{e.name}</b>
        <small>
          {dslash(v.date)}
          {past ? (
            <>
              {' '}
              <span className="bkoc">{v.outcome}</span>
            </>
          ) : e.isSubcontractor ? (
            <>
              {' '}
              <span className="subtag">Sub</span>
            </>
          ) : null}
        </small>
      </div>
      <div className="bktm">
        <div className="bkt">
          <small>{past ? 'Arrived' : 'Start'}</small>
          <b className="num">{start}</b>
        </div>
        <div className="bkt">
          <small>{past ? 'Left' : 'Finish'}</small>
          <b className="num">{end}</b>
        </div>
        <div className="bkt">
          <small>Hours</small>
          <b className="num">{hrs(mins)}</b>
        </div>
      </div>
      {past && v.workCarriedOut && <p className="bknote">{v.workCarriedOut}</p>}
    </div>
  );
}

/**
 * Booked and previous visits (the prototype's schedule card). Booking and
 * changing visits arrive with the Schedule port.
 */
export function JobVisitsCard({ visits }: { visits: JobVisitDetail[] }) {
  const byDate = (a: JobVisitDetail, b: JobVisitDetail) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
  const booked = visits.filter((v) => v.outcome === 'Booked').sort(byDate);
  const past = visits.filter((v) => v.outcome !== 'Booked').sort((a, b) => byDate(b, a));

  return (
    <section className="card njc">
      <div className={visits.length ? 'njch njsch' : 'njch njsch njempty'}>
        <div>
          <h2>Schedule</h2>
        </div>
      </div>
      {!visits.length && (
        <p className="njschp">
          No visits booked yet. <span>Booking from the job page comes with the Schedule.</span>
        </p>
      )}
      {booked.length > 0 && (
        <div className="bkl">
          {booked.map((v) => (
            <VisitRow key={v.id} v={v} />
          ))}
        </div>
      )}
      {past.length > 0 && (
        <>
          <div className="pvhr">
            <small className="pvh">Previous visits</small>
          </div>
          <div className="bkl">
            {past.map((v) => (
              <VisitRow key={v.id} v={v} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
