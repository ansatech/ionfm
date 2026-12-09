import { Icon } from '../../components/ui/Icon';
import type { Bucket, Period } from './dashboardSample';

const DPN: Record<Period, [string, string]> = {
  day: ['Today', 'yesterday'],
  week: ['This week', 'last week'],
  month: ['This month', 'last month'],
};

/** The figure for this period against the last (the prototype's dHero). */
export function DashHero({
  B,
  per,
  fmt,
  money,
  label,
}: {
  B: Bucket[];
  per: Period;
  fmt: (v: number) => string;
  money?: boolean;
  label: string;
}) {
  const c = B[B.length - 1].v;
  const d = c - B[B.length - 2].v;
  return (
    <div className="dhero">
      <small>
        {label} · {DPN[per][0]}
      </small>
      <b className="num">{fmt(c)}</b>
      <span className={`dcmp ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}`}>
        {d === 0 ? (
          `Same as ${DPN[per][1]}`
        ) : (
          <>
            <Icon name="chev" />
            {fmt(Math.abs(d))} {d > 0 ? 'more' : money ? 'less' : 'fewer'} than {DPN[per][1]}
          </>
        )}
      </span>
    </div>
  );
}

function Axis({ nice, fmt }: { nice: number; fmt: (v: number) => string }) {
  return (
    <>
      <div className="dchy">
        <span>{fmt(nice)}</span>
        <span>{fmt(nice / 2)}</span>
        <span>{fmt(0)}</span>
      </div>
    </>
  );
}

function XLabels({ B }: { B: Bucket[] }) {
  return (
    <div className="dchx">
      {B.map((b, i) => (
        <small key={b.full} className={i === B.length - 1 ? 'cur' : ''}>
          {b.l}
          {b.l2 && <i>{b.l2}</i>}
        </small>
      ))}
    </div>
  );
}

const Grid = () => (
  <>
    <i className="dgl" style={{ bottom: '100%' }} />
    <i className="dgl" style={{ bottom: '50%' }} />
    <i className="dgl b0" style={{ bottom: 0 }} />
  </>
);

/** Bar chart (the prototype's dBars). */
export function DashBars({ B, fmt, label }: { B: Bucket[]; fmt: (v: number) => string; label: string }) {
  const max = Math.max(1, ...B.map((b) => b.v));
  const nice = max <= 5 ? 5 : max <= 10 ? 10 : Math.ceil(max / 5) * 5;
  return (
    <div className="dch" role="img" aria-label={`${label}: ${B.map((b) => b.full + ' ' + fmt(b.v)).join(', ')}`}>
      <Axis nice={nice} fmt={fmt} />
      <div className="dchp">
        <Grid />
        <div className="dchb">
          {B.map((b, i) => (
            <div key={b.full} className={i === B.length - 1 ? 'dcc cur' : 'dcc'} tabIndex={0}>
              <div className="dcbar" style={{ height: `${b.v ? Math.max(3, (b.v / nice) * 100) : 0}%` }}>
                {i === B.length - 1 && b.v ? <em className="num">{fmt(b.v)}</em> : null}
              </div>
              <div className="dctip">
                <b className="num">{fmt(b.v)}</b>
                <span>{b.full}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <XLabels B={B} />
    </div>
  );
}

/** Line chart (the prototype's dLine). */
export function DashLine({ B, fmt, label }: { B: Bucket[]; fmt: (v: number) => string; label: string }) {
  const empty = !B.some((b) => b.v);
  const max = empty ? 1000 : Math.max(1, ...B.map((b) => b.v));
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  const nice = Math.ceil(max / mag) * mag;
  const n = B.length;
  const X = (i: number) => ((i + 0.5) / n) * 100;
  const Y = (v: number) => 100 - (v / nice) * 100;
  const pts = B.map((b, i) => `${X(i).toFixed(2)},${Y(b.v).toFixed(2)}`).join(' ');
  const at = (v: number) => ((v / nice) * 100).toFixed(2);
  return (
    <div className="dch" role="img" aria-label={`${label}: ${B.map((b) => b.full + ' ' + fmt(b.v)).join(', ')}`}>
      <Axis nice={nice} fmt={fmt} />
      <div className="dchp">
        <Grid />
        <svg className="dln" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={`${X(0).toFixed(2)},100 ${pts} ${X(n - 1).toFixed(2)},100`} />
          <polyline points={pts} />
        </svg>
        {empty && <div className="dnone">Nothing invoiced in this period</div>}
        <div className="dchb ln">
          {B.map((b, i) => (
            <div key={b.full} className={i === n - 1 ? 'dcc cur' : 'dcc'} tabIndex={0}>
              <i className="ddot" style={{ bottom: `${at(b.v)}%` }} />
              <div className="dctip" style={{ bottom: `calc(${at(b.v)}% + 12px)` }}>
                <b className="num">{fmt(b.v)}</b>
                <span>{b.full}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <XLabels B={B} />
    </div>
  );
}
