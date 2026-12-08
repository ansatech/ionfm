import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, TrendingDown, TrendingUp, Truck } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar } from '../components/ui';
import { api, type Engineer } from '../lib/api';
import { formatGBP } from '../lib/constants';

type Period = 'day' | 'week' | 'month';

interface DashboardSummary {
  rev15?: {
    jobsChart: {
      period: Period;
      currentTotal: number;
      previousTotal: number;
      deltaPct: number;
      buckets: { label: string; count: number }[];
    };
    accountsChart: {
      period: Period;
      currentNet: number;
      previousNet: number;
      deltaPct: number;
      buckets: { label: string; net: number }[];
    };
    queues: {
      jobsOverdue: number;
      ramsOutstanding: number;
      reportsToReview: number;
      readyToInvoice: { count: number; sum: number };
      invoicesOutstanding: { count: number; sum: number };
      invoicesOverdue: { count: number; sum: number };
      waitingClientPo: { count: number; sum: number };
      draftQuotes: { count: number; sum: number };
      quotesAwaiting: { count: number; sum: number };
      ppmsAutoLogged: number;
      assetsOverdue: number;
      posToReceive: number;
      posInQuery: number;
      supplierInvoicesToApprove: number;
    };
    vanPings: {
      id: number;
      event: string;
      createdAt: string;
      engineer?: { id: number; code: string; name: string; avatarColor: string; vanReg?: string | null } | null;
      user?: { name: string } | null;
    }[];
  };
}

const PERIOD_NOUN: Record<Period, [string, string]> = {
  day: ['Today', 'yesterday'],
  week: ['This week', 'last week'],
  month: ['This month', 'last month'],
};

const MAP_SPOTS: [number, number][] = [
  [62, 38],
  [30, 52],
  [70, 22],
  [22, 24],
  [52, 26],
  [26, 34],
  [42, 58],
  [58, 78],
];

export function DashboardPage() {
  const [jobsPeriod, setJobsPeriod] = useState<Period>('week');
  const [accPeriod, setAccPeriod] = useState<Period>('month');
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api<DashboardSummary>(`/dashboard/summary?jobsPeriod=${jobsPeriod}&accPeriod=${accPeriod}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [jobsPeriod, accPeriod]);

  useEffect(() => {
    api<Engineer[]>('/engineers')
      .then((list) => setEngineers((list || []).filter((e) => !e.isSubcontractor)))
      .catch(() => {});
  }, []);

  const r15 = data?.rev15;
  const q = r15?.queues;

  // Build van rows merging real engineers + latest vanPings
  const latestPingByEng = new Map<number, NonNullable<DashboardSummary['rev15']>['vanPings'][number]>();
  for (const p of r15?.vanPings || []) {
    if (p.engineer?.id && !latestPingByEng.has(p.engineer.id)) {
      latestPingByEng.set(p.engineer.id, p);
    }
  }

  const vanRows = engineers
    .map((eng, i) => {
      const ping = latestPingByEng.get(eng.id);
      const ev = (ping?.event || '').toLowerCase();
      const state = ev.includes('travel')
        ? 'Moving'
        : ev.includes('arrive') || ev.includes('clock_on')
          ? 'On site'
          : 'Stopped';
      const color = state === 'Moving' ? '#5E9B1F' : state === 'On site' ? '#E39B2D' : '#8A938A';
      const pingMs = ping ? new Date(ping.createdAt).getTime() : 0;
      const minsAgo = pingMs ? Math.max(1, Math.round((Date.now() - pingMs) / 60000)) : null;
      const agoLabel =
        minsAgo === null ? '' : minsAgo < 60 ? `${minsAgo} min ago` : `${Math.round(minsAgo / 60)}h ago`;
      return {
        id: eng.id,
        code: eng.code,
        name: eng.name,
        avatarColor: eng.avatarColor,
        reg: eng.vanReg || `DK${70 + i} ION`,
        state,
        color,
        pingMs,
        agoLabel,
        sub: ping
          ? `${ping.event.replace(/_/g, ' ')} · ${new Date(ping.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
          : 'No live ping today',
      };
    })
    .sort((a, b) => {
      if (b.pingMs !== a.pingMs) return b.pingMs - a.pingMs;
      const rank = (s: string) => (s === 'Moving' ? 0 : s === 'On site' ? 1 : 2);
      return rank(a.state) - rank(b.state);
    })
    .map((row, idx) => ({
      ...row,
      xy: MAP_SPOTS[idx % MAP_SPOTS.length],
    }));

  return (
    <Layout title="Dashboard">
      {error && <AlertBanner type="err" text={error} />}

      {!data || !r15 || !q ? (
        <div className="ion-card p-8 text-sm text-[var(--muted)]">Loading dashboard...</div>
      ) : (
        <div className="grid grid-cols-12 gap-[18px] items-stretch">
          {/* Jobs (7 cols) */}
          <section className="col-span-12 xl:col-span-7 ion-card p-6 flex flex-col">
            <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)] tracking-[-0.3px]">Jobs</h2>
                <p className="m-0 text-[13px] text-[var(--muted)]">Jobs logged, and what needs doing.</p>
              </div>
              <PeriodSwitch value={jobsPeriod} onChange={setJobsPeriod} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-[22px] flex-1">
              <div className="min-w-0 flex flex-col">
                <HeroMetric
                  sub={`Jobs logged · ${PERIOD_NOUN[jobsPeriod][0]}`}
                  value={String(r15.jobsChart.currentTotal)}
                  diff={r15.jobsChart.currentTotal - r15.jobsChart.previousTotal}
                  prevLabel={PERIOD_NOUN[jobsPeriod][1]}
                  fmt={(v) => String(Math.abs(v))}
                />
                <ProtoBarChart buckets={r15.jobsChart.buckets} />
              </div>

              <div className="flex flex-col gap-2.5 justify-start">
                <QueueTile
                  to="/jobs?attn=overdue"
                  n={q.jobsOverdue}
                  title="Jobs overdue"
                  sub="Past their priority deadline"
                  tone={q.jobsOverdue > 0 ? 'red' : 'neutral'}
                />
                <QueueTile
                  to="/jobs?attn=rams"
                  n={q.ramsOutstanding}
                  title="RAMS outstanding"
                  sub="Needed before engineer attends"
                  tone={q.ramsOutstanding > 0 ? 'amber' : 'neutral'}
                />
                <QueueTile
                  to="/job-reports"
                  n={q.reportsToReview}
                  title="Job reports to review"
                  sub="Check and send to the client"
                  tone="neutral"
                />
              </div>
            </div>
          </section>

          {/* Accounts (5 cols) */}
          <section className="col-span-12 xl:col-span-5 ion-card p-6 flex flex-col">
            <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)] tracking-[-0.3px]">Accounts</h2>
                <p className="m-0 text-[13px] text-[var(--muted)]">Net of VAT.</p>
              </div>
              <PeriodSwitch value={accPeriod} onChange={setAccPeriod} />
            </div>

            <HeroMetric
              sub={`Invoiced · ${PERIOD_NOUN[accPeriod][0]}`}
              value={formatGBP(r15.accountsChart.currentNet)}
              diff={r15.accountsChart.currentNet - r15.accountsChart.previousNet}
              prevLabel={PERIOD_NOUN[accPeriod][1]}
              fmt={(v) => formatGBP(Math.abs(v))}
              isMoney
            />

            <div className="mb-3.5">
              <ProtoAreaChart buckets={r15.accountsChart.buckets} />
            </div>

            <div className="divide-y divide-[var(--line2)] mt-auto">
              <AccountRow
                to="/jobs?status=REQINV"
                title="Jobs ready to invoice"
                sub={`${q.readyToInvoice.count} job${q.readyToInvoice.count === 1 ? '' : 's'} complete, not invoiced`}
                val={formatGBP(q.readyToInvoice.sum)}
              />
              <AccountRow
                to="/invoices?status=SENT"
                title="Outstanding"
                sub={`${q.invoicesOutstanding.count} invoice${q.invoicesOutstanding.count === 1 ? '' : 's'} sent, not paid`}
                val={formatGBP(q.invoicesOutstanding.sum)}
              />
              <AccountRow
                to="/invoices?status=OVERDUE"
                title="Overdue"
                sub={`${q.invoicesOverdue.count} invoice${q.invoicesOverdue.count === 1 ? '' : 's'} past due date`}
                val={formatGBP(q.invoicesOverdue.sum)}
                tone={q.invoicesOverdue.count > 0 ? 'red' : 'neutral'}
              />
              {q.waitingClientPo.count > 0 && (
                <AccountRow
                  to="/jobs?status=REQINV"
                  title="Waiting for a client PO"
                  sub={`${q.waitingClientPo.count} job${q.waitingClientPo.count === 1 ? '' : 's'} on hold`}
                  val={String(q.waitingClientPo.count)}
                  tone="amber"
                />
              )}
            </div>
          </section>

          {/* Quotes (4 cols) */}
          <section className="col-span-12 md:col-span-4 ion-card p-6 flex flex-col">
            <h2 className="m-0 mb-3 text-[18px] font-bold text-[var(--head)] tracking-[-0.3px]">Quotes</h2>
            <div className="flex flex-col gap-2.5">
              <QueueTile
                to="/quotes?status=DRAFT"
                n={q.draftQuotes.count}
                title="Draft quotes"
                sub="Not sent yet"
                tone="neutral"
              />
              <QueueTile
                to="/quotes?status=SENT"
                n={q.quotesAwaiting.count}
                title="Awaiting approval"
                sub={`${formatGBP(q.quotesAwaiting.sum)} sent, no reply yet`}
                tone={q.quotesAwaiting.count > 0 ? 'amber' : 'neutral'}
              />
            </div>
          </section>

          {/* Assets (4 cols) */}
          <section className="col-span-12 md:col-span-4 ion-card p-6 flex flex-col">
            <h2 className="m-0 mb-3 text-[18px] font-bold text-[var(--head)] tracking-[-0.3px]">Assets</h2>
            <div className="flex flex-col gap-2.5">
              <QueueTile
                to="/jobs"
                n={q.ppmsAutoLogged}
                title="PPMs auto-logged"
                sub="14 days before service due"
                tone="neutral"
              />
              <QueueTile
                to="/assets"
                n={q.assetsOverdue}
                title="Assets overdue a service"
                sub="Next service date has passed"
                tone={q.assetsOverdue > 0 ? 'red' : 'neutral'}
              />
            </div>
          </section>

          {/* Purchase Orders (4 cols) */}
          <section className="col-span-12 md:col-span-4 ion-card p-6 flex flex-col">
            <h2 className="m-0 mb-3 text-[18px] font-bold text-[var(--head)] tracking-[-0.3px]">
              Purchase orders
            </h2>
            <div className="flex flex-col gap-2.5">
              <QueueTile
                to="/purchase-orders?status=ORDERED"
                n={q.posToReceive}
                title="POs to receive"
                sub="Raised or sent, awaiting delivery"
                tone="neutral"
              />
              <QueueTile
                to="/purchase-orders?status=IN_QUERY"
                n={q.posInQuery}
                title="POs in query"
                sub="Waiting on the supplier"
                tone={q.posInQuery > 0 ? 'amber' : 'neutral'}
              />
              <QueueTile
                to="/purchase-orders"
                n={q.supplierInvoicesToApprove}
                title="Supplier invoices to approve"
                sub="Check against PO, then approve"
                tone="neutral"
              />
            </div>
          </section>

          {/* Full-width Van Tracker (12 cols) */}
          <section className="col-span-12 ion-card overflow-hidden">
            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3 flex-wrap">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)] tracking-[-0.3px]">
                  Van tracker
                </h2>
                <p className="m-0 text-[13px] text-[var(--muted)]">
                  Live engineer GPS pings &amp; RAM Tracking preview.
                </p>
              </div>
              <Link to="/tracker" className="ion-btn ion-btn-sm">
                <Truck className="w-4 h-4" />
                <span>Open tracker</span>
              </Link>
            </div>

            <div className="px-6 pb-6 grid grid-cols-1 lg:grid-cols-[44%_1fr] gap-4">
              <div className="h-[310px] overflow-y-auto rounded-[16px] border border-[var(--line2)] divide-y divide-[var(--line2)] bg-white">
                {vanRows.length === 0 ? (
                  <div className="p-6 text-xs text-[var(--muted)]">No engineers registered yet.</div>
                ) : (
                  vanRows.map((v) => (
                    <div key={v.id} className="flex items-center gap-3 px-4 py-3">
                      <Avatar initials={v.code} color={v.avatarColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-bold text-[var(--head)] truncate">
                          {v.name}{' '}
                          <span className="text-[var(--muted)] font-semibold num">{v.reg}</span>
                        </div>
                        <div className="text-[11.5px] text-[var(--muted)] truncate">{v.sub}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-bold"
                          style={{ background: `${v.color}1f`, color: v.color }}
                        >
                          <i className="w-2 h-2 rounded-full" style={{ background: v.color }} />
                          {v.state}
                        </span>
                        {v.agoLabel && (
                          <small className="block text-[10.5px] text-[var(--muted)] mt-0.5 num">
                            {v.agoLabel}
                          </small>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="relative h-[310px] rounded-[16px] overflow-hidden bg-[#EEF2EA] border border-[var(--line2)]">
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full block"
                  aria-hidden="true"
                >
                  <rect width="100" height="100" fill="#EEF2EA" />
                  <path d="M0 70 C20 60 30 80 55 72 S85 60 100 66 V100 H0Z" fill="#DCE9F2" />
                  <g stroke="#fff" strokeWidth="1.6" fill="none">
                    <path d="M0 30 L100 18" />
                    <path d="M10 0 L34 100" />
                    <path d="M0 55 L100 44" />
                    <path d="M60 0 L72 100" />
                    <path d="M20 20 L90 80" />
                  </g>
                  <g stroke="#F6D98B" strokeWidth="2.2" fill="none">
                    <path d="M0 40 C30 34 60 40 100 30" />
                  </g>
                </svg>

                {vanRows.slice(0, 8).map((v) => (
                  <span
                    key={v.id}
                    title={`${v.name} — ${v.state}`}
                    style={{ left: `${v.xy[0]}%`, top: `${v.xy[1]}%`, background: v.color }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-white text-[11px] font-extrabold flex items-center justify-center ring-2 ring-white shadow-md"
                  >
                    {v.code}
                  </span>
                ))}

                <span className="absolute left-[28%] top-[47%] text-[11px] font-bold text-[#6E756B]">
                  Liverpool
                </span>
                <span className="absolute left-[64%] top-[33%] text-[11px] font-bold text-[#6E756B]">
                  Huyton
                </span>
                <span className="absolute left-[18%] top-[20%] text-[11px] font-bold text-[#6E756B]">
                  Bootle
                </span>
                <span className="absolute left-[56%] top-[84%] text-[11px] font-bold text-[#6E756B]">
                  Speke
                </span>
              </div>
            </div>
          </section>
        </div>
      )}
    </Layout>
  );
}

function PeriodSwitch({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="seg" role="tablist" aria-label="Period">
      {(['day', 'week', 'month'] as const).map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          className={value === p ? 'on' : ''}
        >
          {p === 'day' ? 'Daily' : p === 'week' ? 'Weekly' : 'Monthly'}
        </button>
      ))}
    </div>
  );
}

function HeroMetric({
  sub,
  value,
  diff,
  prevLabel,
  fmt,
  isMoney = false,
}: {
  sub: string;
  value: string;
  diff: number;
  prevLabel: string;
  fmt: (v: number) => string;
  isMoney?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5 mb-3.5">
      <small className="text-[12px] font-semibold text-[var(--muted)]">{sub}</small>
      <b className="text-[40px] leading-[1.05] tracking-[-1px] text-[var(--head)] font-extrabold num">
        {value}
      </b>
      <span className="inline-flex items-center gap-1 text-[12.5px] text-[#5B645B] mt-0.5">
        {diff === 0 ? (
          `Same as ${prevLabel}`
        ) : diff > 0 ? (
          <>
            <TrendingUp className="w-3.5 h-3.5 text-[var(--limeInk)]" />
            <span>
              {fmt(diff)} more than {prevLabel}
            </span>
          </>
        ) : (
          <>
            <TrendingDown className="w-3.5 h-3.5 text-[var(--muted)]" />
            <span>
              {fmt(diff)} {isMoney ? 'less' : 'fewer'} than {prevLabel}
            </span>
          </>
        )}
      </span>
    </div>
  );
}

function ProtoBarChart({ buckets }: { buckets: { label: string; count: number }[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const nice = max <= 5 ? 5 : max <= 10 ? 10 : Math.ceil(max / 5) * 5;

  return (
    <div className="dch flex-1 min-h-[180px]">
      <div className="dchy">
        <span>{nice}</span>
        <span>{Math.round(nice / 2)}</span>
        <span>0</span>
      </div>
      <div className="dchp">
        <i className="dgl" style={{ bottom: '100%' }} />
        <i className="dgl" style={{ bottom: '50%' }} />
        <i className="dgl b0" style={{ bottom: 0 }} />
        <div className="absolute inset-0 flex items-end gap-1">
          {buckets.map((b, i) => {
            const cur = i === buckets.length - 1;
            const hPct = b.count ? Math.max(4, Math.round((b.count / nice) * 100)) : 0;
            return (
              <div
                key={`${b.label}-${i}`}
                title={`${b.label}: ${b.count}`}
                className="flex-1 h-full flex items-end justify-center group relative"
              >
                <div
                  className={`w-[70%] max-w-[34px] rounded-t-[4px] transition-colors relative ${
                    cur
                      ? 'bg-[var(--lime)] group-hover:bg-[#7DB03A]'
                      : 'bg-[#C9DFA6] group-hover:bg-[#7DB03A]'
                  }`}
                  style={{ height: `${hPct}%` }}
                >
                  {cur && b.count > 0 && (
                    <em className="not-italic text-[12px] font-bold text-[var(--head)] num absolute bottom-[calc(100%+4px)] left-1/2 -translate-x-1/2">
                      {b.count}
                    </em>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="col-start-2 flex gap-1">
        {buckets.map((b, i) => {
          const cur = i === buckets.length - 1;
          return (
            <small
              key={`${b.label}-${i}`}
              className={`flex-1 text-center text-[11px] truncate ${
                cur ? 'text-[var(--head)] font-bold' : 'text-[var(--muted)]'
              }`}
            >
              {b.label}
            </small>
          );
        })}
      </div>
    </div>
  );
}

function ProtoAreaChart({ buckets }: { buckets: { label: string; net: number }[] }) {
  const empty = !buckets.some((b) => b.net > 0);
  const max = empty ? 1000 : Math.max(1, ...buckets.map((b) => b.net));
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  const nice = Math.ceil(max / mag) * mag;
  const n = Math.max(1, buckets.length);
  const xPos = (i: number) => ((i + 0.5) / n) * 100;
  const yPos = (v: number) => 100 - (v / nice) * 100;
  const pts = buckets.map((b, i) => `${xPos(i).toFixed(2)},${yPos(b.net).toFixed(2)}`).join(' ');

  return (
    <div className="dch" style={{ gridTemplateRows: '120px auto' }}>
      <div className="dchy">
        <span>£{nice.toLocaleString('en-GB')}</span>
        <span>£{Math.round(nice / 2).toLocaleString('en-GB')}</span>
        <span>£0</span>
      </div>
      <div className="dchp">
        <i className="dgl" style={{ bottom: '100%' }} />
        <i className="dgl" style={{ bottom: '50%' }} />
        <i className="dgl b0" style={{ bottom: 0 }} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
          {buckets.length > 0 && (
            <>
              <polygon
                points={`${xPos(0).toFixed(2)},100 ${pts} ${xPos(n - 1).toFixed(2)},100`}
                fill="#8EC044"
                opacity="0.12"
              />
              <polyline
                points={pts}
                fill="none"
                stroke="#8EC044"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
        {empty && (
          <div className="absolute inset-0 grid place-items-center text-[12.5px] text-[var(--muted)]">
            Nothing invoiced in this period
          </div>
        )}
        <div className="absolute inset-0 flex items-stretch">
          {buckets.map((b, i) => {
            const cur = i === n - 1;
            return (
              <div
                key={`${b.label}-${i}`}
                title={`${b.label}: ${formatGBP(b.net)}`}
                className="flex-1 relative"
              >
                <i
                  className={`absolute left-1/2 rounded-full ring-2 ring-white ${
                    cur
                      ? 'w-[11px] h-[11px] -ml-[5.5px] -mb-[5.5px] bg-[#6FA22F]'
                      : 'w-[9px] h-[9px] -ml-[4.5px] -mb-[4.5px] bg-[var(--lime)]'
                  }`}
                  style={{ bottom: `${((b.net / nice) * 100).toFixed(2)}%` }}
                />
              </div>
            );
          })}
        </div>
      </div>
      <div className="col-start-2 flex gap-1">
        {buckets.map((b, i) => (
          <small
            key={`${b.label}-${i}`}
            className={`flex-1 text-center text-[11px] truncate ${
              i === n - 1 ? 'text-[var(--head)] font-bold' : 'text-[var(--muted)]'
            }`}
          >
            {b.label}
          </small>
        ))}
      </div>
    </div>
  );
}

function QueueTile({
  to,
  n,
  title,
  sub,
  tone,
}: {
  to: string;
  n: number;
  title: string;
  sub: string;
  tone: 'red' | 'amber' | 'neutral';
}) {
  const boxCls =
    n === 0
      ? 'bg-[var(--soft)] text-[var(--muted)]'
      : tone === 'red'
        ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
        : tone === 'amber'
          ? 'bg-[var(--amberSoft)] text-[var(--amberInk)]'
          : 'bg-[var(--limeSoft)] text-[var(--limeInk)]';
  return (
    <Link
      to={to}
      className={`border border-[var(--line2)] hover:border-[var(--line)] bg-white rounded-[14px] px-3.5 py-3 flex items-center gap-3 w-full transition-colors ${
        n === 0 ? 'opacity-70' : ''
      }`}
    >
      <span
        className={`min-w-[40px] h-9 px-2 rounded-[10px] text-[15px] font-extrabold flex items-center justify-center shrink-0 num ${boxCls}`}
      >
        {n}
      </span>
      <span className="flex-1 min-w-0 leading-tight">
        <strong className="block text-[13.5px] font-bold text-[var(--head)] truncate">{title}</strong>
        <small className="block text-[12px] text-[var(--muted)] truncate mt-0.5">{sub}</small>
      </span>
      <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
    </Link>
  );
}

function AccountRow({
  to,
  title,
  sub,
  val,
  tone = 'neutral',
}: {
  to: string;
  title: string;
  sub: string;
  val: string;
  tone?: 'red' | 'amber' | 'neutral';
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 py-2.5 hover:bg-[var(--soft)]/60 -mx-2 px-2 rounded-xl transition-colors"
    >
      <div className="flex-1 min-w-0">
        <div className="text-[13.5px] font-semibold text-[var(--head)]">{title}</div>
        <div className="text-[12px] text-[var(--muted)]">{sub}</div>
      </div>
      <b
        className={`text-[14px] font-extrabold num ${
          tone === 'red'
            ? 'text-[var(--redInk)]'
            : tone === 'amber'
              ? 'text-[var(--amberInk)]'
              : 'text-[var(--head)]'
        }`}
      >
        {val}
      </b>
      <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />
    </Link>
  );
}
