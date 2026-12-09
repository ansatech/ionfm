import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { PAGES } from '../../app/navigation';
import { VanGrid } from '../tracker/VanGrid';
import { DashBars, DashHero, DashLine } from './DashCharts';
import { gbp } from '../pos/poData';
import { ATTN_TEXT, series, useDashboard, type DashSummary, type Period } from './dashboardApi';
import { dLong, g0, n0 } from './dashFormat';

const PERIODS: [Period, string][] = [
  ['day', 'Daily'],
  ['week', 'Weekly'],
  ['month', 'Monthly'],
];

function PeriodSeg({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="seg dseg" role="tablist" aria-label="Period">
      {PERIODS.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          className={value === v ? 'on' : ''}
          onClick={() => onChange(v)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Tile({ n, t, s, cls, to }: { n: number; t: string; s: string; cls?: string; to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" className={`dt0 ${n ? (cls ?? '') : 'z'}`} onClick={() => navigate(to)}>
      <b className="num">{n}</b>
      <span>
        <strong>{t}</strong>
        <small>{s}</small>
      </span>
      <Icon name="chev" />
    </button>
  );
}

function MoneyRow({ l, sub, v, cls, to }: { l: string; sub: string; v: string; cls?: string; to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" className={`dmr dmr2 ${cls ?? ''}`} onClick={() => navigate(to)}>
      <span>
        <strong>{l}</strong>
        <small>{sub}</small>
      </span>
      <b className="num">{v}</b>
      <Icon name="chev" />
    </button>
  );
}

function Card({
  cls,
  title,
  sub,
  aside,
  children,
}: {
  cls: string;
  title: string;
  sub?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`card njc ${cls}`}>
      <div className="njch">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const EMPTY: DashSummary['tiles'] = {
  jobsOverdue: 0,
  ramsOutstanding: 0,
  reportsToReview: 0,
  readyToInvoice: { n: 0, value: 0 },
  outstanding: { n: 0, value: 0 },
  overdue: { n: 0, value: 0 },
  waitingForPo: 0,
  draftQuotes: 0,
  awaitingApproval: { n: 0, value: 0 },
  ppmsAutoLogged: 0,
  assetsOverdue: 0,
  posToReceive: { n: 0, value: 0 },
  posInQuery: 0,
  supplierInvoicesToApprove: 0,
};

/** "£1,234.56", or nothing for someone who can't see money. */
const money = (v: number | null) => (v === null ? '' : gbp(v));

/** The dashboard (the prototype's final renderDash), from /api/dashboard/summary. */
export function DashboardPage() {
  const navigate = useNavigate();
  const [jobsPer, setJobsPer] = useState<Period>('week');
  const [accPer, setAccPer] = useState<Period>('month');
  const [today] = useState(() => dLong(new Date()));
  const q = useDashboard();
  const D = q.data?.tiles ?? EMPTY;
  const showMoney = q.data?.money ?? false;
  const jB = series(jobsPer, q.data?.series.jobsByDay);
  const aB = series(accPer, q.data?.series.invoicedByDay);

  return (
    <>
      <Topbar title="Dashboard" date={today} />
      <div className="draftb">
        <b>Draft</b>
        <span>
          First layout for ION to react to. It will be finalised once they confirm what they want to see here.
        </span>
      </div>
      {q.isError && (
        <div className="draftb">
          <b>Not loaded</b>
          <span>Couldn&rsquo;t load the figures: {q.error.message}</span>
        </div>
      )}
      <div className="dgrid">
        <Card
          cls="dj"
          title="Jobs"
          sub="Jobs logged, and what needs doing."
          aside={<PeriodSeg value={jobsPer} onChange={setJobsPer} />}
        >
          <div className="djw">
            <div className="djc">
              <DashHero B={jB} per={jobsPer} fmt={n0} label="Jobs logged" />
              <DashBars B={jB} fmt={n0} label="Jobs logged" />
            </div>
            <div className="dtl">
              <Tile n={D.jobsOverdue} t="Jobs overdue" s={ATTN_TEXT.overdue} cls="r" to="/jobs?attn=overdue" />
              <Tile n={D.ramsOutstanding} t="RAMS outstanding" s={ATTN_TEXT.rams} cls="a" to="/jobs?attn=rams" />
              <Tile
                n={D.reportsToReview}
                t="Job reports to review"
                s="Check and send to the client"
                to={PAGES.jreports.path}
              />
            </div>
          </div>
        </Card>
        {showMoney && (
        <Card cls="da" title="Accounts" sub="Net of VAT." aside={<PeriodSeg value={accPer} onChange={setAccPer} />}>
          <DashHero B={aB} per={accPer} fmt={g0} money label="Invoiced" />
          <DashLine B={aB} fmt={g0} label="Invoiced" />
          <div className="dmoney">
            <MoneyRow
              l="Jobs ready to invoice"
              sub={`${s(D.readyToInvoice.n, 'job')} complete, not invoiced`}
              v={money(D.readyToInvoice.value)}
              to="/jobs?tab=REQINV"
            />
            <MoneyRow
              l="Outstanding"
              sub={`${s(D.outstanding.n, 'invoice')} sent, not paid`}
              v={money(D.outstanding.value)}
              to="/invoices?tab=sent"
            />
            <MoneyRow
              l="Overdue"
              sub={`${s(D.overdue.n, 'invoice')} past the due date`}
              v={money(D.overdue.value)}
              cls={D.overdue.n ? 'r' : ''}
              to="/invoices?tab=overdue"
            />
            {D.waitingForPo > 0 && (
              <MoneyRow
                l="Waiting for a client PO"
                sub={`${s(D.waitingForPo, 'job')} can’t be invoiced until the PO arrives`}
                v={String(D.waitingForPo)}
                cls="a"
                to="/jobs?tab=REQINV"
              />
            )}
          </div>
        </Card>
        )}
        <Card cls="dq" title="Quotes">
          <div className="dtl">
            <Tile n={D.draftQuotes} t="Draft quotes" s="Not sent yet" to="/quotes?tab=draft" />
            <Tile
              n={D.awaitingApproval.n}
              t="Awaiting approval"
              s={showMoney ? `${money(D.awaitingApproval.value)} sent, no reply yet` : 'Sent, no reply yet'}
              cls="a"
              to="/quotes?tab=sent"
            />
          </div>
        </Card>
        <Card cls="dq" title="Assets">
          <div className="dtl">
            <Tile n={D.ppmsAutoLogged} t="PPMs auto-logged" s={ATTN_TEXT.ppm} to="/jobs?attn=ppm" />
            <Tile
              n={D.assetsOverdue}
              t="Assets overdue a service"
              s="Next service date has passed"
              cls="r"
              to={PAGES.assets.path}
            />
          </div>
        </Card>
        <Card cls="dq" title="Purchase orders">
          <div className="dtl">
            <Tile n={D.posToReceive.n} t="POs to receive" s={showMoney ? `${money(D.posToReceive.value)} on order` : 'On order'} to={PAGES.pos.path} />
            <Tile n={D.posInQuery} t="POs in query" s="Waiting on the supplier" cls="a" to={PAGES.pos.path} />
            <Tile
              n={D.supplierInvoicesToApprove}
              t="Supplier invoices to approve"
              s="Check against the PO, then approve to pay"
              to={PAGES.pos.path}
            />
          </div>
        </Card>
        <section className="card dtrk dv">
          <div className="njch" style={{ padding: '20px 20px 12px' }}>
            <div>
              <h2>Van tracker</h2>
              <p>Last positions from the engineer app. RAM Tracking is not connected yet.</p>
            </div>
            <button type="button" className="btn sm" onClick={() => navigate(PAGES.tracker.path)}>
              <Icon name="van" />
              Open tracker
            </button>
          </div>
          <div id="dTrk">
            <VanGrid />
          </div>
        </section>
      </div>
    </>
  );
}
