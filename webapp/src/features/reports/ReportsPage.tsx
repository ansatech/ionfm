import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useCurrentUser } from '../../api/auth';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { downloadCsv } from '../../lib/csv';
import { JOB_TYPES } from '../jobs/jobMeta';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { gbp } from '../pos/poData';
import { useReports, type ReportPeriod } from './reportsApi';

const PERIODS: [ReportPeriod, string][] = [
  ['7', 'Last 7 days'],
  ['30', 'Last 30 days'],
  ['90', 'Last 90 days'],
  ['all', 'All time'],
];

/** "2h 05m" style hours (the prototype's hrs): "3h 20m", "45m". */
const hrs = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h ? `${h}h${mm ? ` ${mm}m` : ''}` : `${mm}m`;
};

function Kpi({ l, v, s }: { l: string; v: ReactNode; s: string }) {
  return (
    <div className="rkpi">
      <small>{l}</small>
      <b className="num">{v}</b>
      <span>{s}</span>
    </div>
  );
}

function Card({ t, p, onCsv, children }: { t: string; p: string; onCsv?: () => void; children: ReactNode }) {
  return (
    <section className="card rxc">
      <div className="njch" style={{ padding: '20px 20px 12px' }}>
        <div>
          <h2>{t}</h2>
          <p>{p}</p>
        </div>
        {onCsv && (
          <button type="button" className="btn sm" onClick={onCsv}>
            <Icon name="down" />
            Export
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

const Empty = () => (
  <tr>
    <td colSpan={9} className="muted" style={{ padding: '18px 20px' }}>
      Nothing in this period.
    </td>
  </tr>
);

/** Open a row with Enter, as the prototype's keyboard handler does. */
const enter = (go: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    go();
  }
};

/** Reports (the prototype's renderReportsPage), from /api/reports/summary. Directors and office only. */
export function ReportsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('per');
  const per: ReportPeriod = raw === '7' || raw === '90' || raw === 'all' ? raw : '30';
  const role = useCurrentUser().data?.role;
  const allowed = role === 'DIRECTOR' || role === 'OFFICE';
  const q = useReports(per, allowed);
  const R = q.data;
  const K = R?.kpis;
  const tmax = Math.max(1, ...(R?.byType ?? []).map((r) => r.count));

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Reports" />
      <div className="draftb">
        <b>Draft</b>
        <span>Reports are not finalised. They will be built last, once ION confirm which reports they want.</span>
      </div>
      {!allowed ? (
        <section className="card rcl">
          <div className="empty">
            <b>Reports are for directors and office staff</b>
          </div>
        </section>
      ) : (
        <>
          <section className="attn">
            <div className="seg" role="group" aria-label="Period">
              {PERIODS.map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  className={per === k ? 'on' : ''}
                  onClick={() => setParams(k === '30' ? {} : { per: k }, { replace: true })}
                >
                  {l}
                </button>
              ))}
            </div>
          </section>
          {q.isError && (
            <div className="draftb">
              <b>Not loaded</b>
              <span>Couldn&rsquo;t load the reports: {q.error.message}</span>
            </div>
          )}
          {!R ? (
            <section className="card rcl">
              <div className="empty">
                <b>{q.isError ? 'No figures' : 'Loading…'}</b>
              </div>
            </section>
          ) : (
            <>
              <div className="rkpis">
                <Kpi l="Jobs completed" v={K!.completed} s={`${K!.logged} logged`} />
                <Kpi
                  l="Completed on target"
                  v={K!.onTargetTotal ? Math.round((K!.onTargetMet / K!.onTargetTotal) * 100) + '%' : 'None'}
                  s={
                    K!.onTargetTotal
                      ? `${K!.onTargetMet} of ${K!.onTargetTotal} with a target`
                      : 'No jobs with a target'
                  }
                />
                <Kpi
                  l="Invoiced"
                  v={gbp(K!.invoicedNet)}
                  s={`${K!.invoiceCount} invoice${K!.invoiceCount === 1 ? '' : 's'}, net`}
                />
                <Kpi l="Outstanding" v={gbp(K!.outstanding)} s={`${K!.overdueCount} overdue`} />
                <Kpi
                  l="Quotes won"
                  v={
                    K!.quotesWon + K!.quotesLost
                      ? Math.round((K!.quotesWon / (K!.quotesWon + K!.quotesLost)) * 100) + '%'
                      : 'None'
                  }
                  s={`${K!.quotesWon} accepted, ${K!.quotesLost} declined`}
                />
              </div>
              <div className="lp2">
                <Card
                  t="By client"
                  p="Jobs and money in the period."
                  onCsv={() =>
                    downloadCsv(
                      'Report by client.csv',
                      ['Client', 'Logged', 'Completed', 'Invoiced net', 'Outstanding'],
                      R.byClient.map((r) => [
                        r.client,
                        r.logged,
                        r.completed,
                        r.invoiced.toFixed(2),
                        r.outstanding.toFixed(2),
                      ]),
                    )
                  }
                >
                  <div className="tw">
                    <table className="jobs lpt rxt">
                      <thead>
                        <tr>
                          <th>Client</th>
                          <th>Logged</th>
                          <th>Completed</th>
                          <th>Invoiced, net</th>
                          <th>Outstanding</th>
                        </tr>
                      </thead>
                      <tbody>
                        {R.byClient.length ? (
                          R.byClient.map((r) => {
                            const go = () => navigate(`/clients/${r.clientId}`);
                            return (
                              <tr key={r.clientId} tabIndex={0} onClick={go} onKeyDown={enter(go)}>
                                <td>
                                  <b>{r.client}</b>
                                </td>
                                <td className="num">{r.logged}</td>
                                <td className="num">{r.completed}</td>
                                <td className="num">{gbp(r.invoiced)}</td>
                                <td className="num">{r.outstanding ? <b>{gbp(r.outstanding)}</b> : gbp(0)}</td>
                              </tr>
                            );
                          })
                        ) : (
                          <Empty />
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
                <Card
                  t="By engineer"
                  p="Visits and hours from the mobile app."
                  onCsv={() =>
                    downloadCsv(
                      'Report by engineer.csv',
                      ['Engineer', 'Visits', 'On site minutes', 'Travel minutes'],
                      R.byEngineer.map((r) => [r.name, r.visits, r.onSiteMins, r.travelMins]),
                    )
                  }
                >
                  <div className="tw">
                    <table className="jobs lpt rxt">
                      <thead>
                        <tr>
                          <th>Engineer</th>
                          <th>Visits</th>
                          <th>On site</th>
                          <th>Travel</th>
                        </tr>
                      </thead>
                      <tbody>
                        {R.byEngineer.length ? (
                          R.byEngineer.map((r) => (
                            <tr key={r.engineerId} className="lpn">
                              <td>
                                <div className="engs">
                                  <span className="av sm" style={{ background: r.colour }}>
                                    {r.code}
                                  </span>
                                  {r.name}
                                </div>
                              </td>
                              <td className="num">{r.visits}</td>
                              <td className="num">{r.onSiteMins ? hrs(r.onSiteMins) : 'None'}</td>
                              <td className="num">{r.travelMins ? hrs(r.travelMins) : 'None'}</td>
                            </tr>
                          ))
                        ) : (
                          <Empty />
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
              <div className="lp2">
                <Card t="Jobs by type" p="Logged in the period.">
                  <div className="rbars">
                    {R.byType.map((r) => (
                      <div key={r.type} className="rbr">
                        <span className={`ttag ${JOB_TYPES[r.type].cls}`} style={{ margin: 0 }}>
                          {JOB_TYPES[r.type].label}
                        </span>
                        <span className="rbar">
                          <i style={{ width: `${(r.count / tmax) * 100}%` }} />
                        </span>
                        <b className="num">{r.count}</b>
                      </div>
                    ))}
                  </div>
                </Card>
                <Card
                  t="PPM by site"
                  p="Assets in date today. Not affected by the period."
                  onCsv={() =>
                    downloadCsv(
                      'PPM by site.csv',
                      ['Site', 'Client', 'Assets', 'Overdue', 'Due in 30 days'],
                      R.ppmBySite.map((r) => [r.site, r.client, r.assets, r.overdue, r.due30]),
                    )
                  }
                >
                  <div className="tw">
                    <table className="jobs lpt rxt">
                      <thead>
                        <tr>
                          <th>Site</th>
                          <th>Assets</th>
                          <th>Overdue</th>
                          <th>Due in 30 days</th>
                          <th>In date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {R.ppmBySite.length ? (
                          R.ppmBySite.map((r) => {
                            const go = () => navigate(`/sites/${r.siteId}`);
                            return (
                              <tr key={r.siteId} tabIndex={0} onClick={go} onKeyDown={enter(go)}>
                                <td className="cl">
                                  <b style={{ maxWidth: 'none' }}>{r.site}</b>
                                  <small>{r.client}</small>
                                </td>
                                <td className="num">{r.assets}</td>
                                <td className="num">
                                  {r.overdue ? (
                                    <b className="lpr" style={{ display: 'inline' }}>
                                      {r.overdue}
                                    </b>
                                  ) : (
                                    0
                                  )}
                                </td>
                                <td className="num">{r.due30}</td>
                                <td className="num">{Math.round(((r.assets - r.overdue) / r.assets) * 100)}%</td>
                              </tr>
                            );
                          })
                        ) : (
                          <Empty />
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
