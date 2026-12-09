import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { JOB_TYPES } from '../jobs/jobMeta';
import { dmy } from '../jobs/jobList';
import { useJob } from '../jobs/job/jobApi';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { siteLine } from './jobCard';
import { OutcomeChip, ReportEditor } from './ReportEditor';
import type { ReportRef } from './reportModel';
import { useReportQueue, type QueueGroup } from './reportsApi';

/** Opened from a job's visit: navigate('/job-reports', { state: { report: { jobNumber, date, visitId } } }). */
export type ReportAsk = { jobNumber: number; date: string; visitId: number };
const askOf = (state: unknown): ReportAsk | null => {
  const r = (state as { report?: ReportAsk } | null)?.report;
  return r && Number.isInteger(r.jobNumber) && Number.isInteger(r.visitId) && typeof r.date === 'string' ? r : null;
};

type Row = ReportRef & { g: QueueGroup };

/** Joint visits split into one report per engineer when asked (the prototype's rpSplit). */
const splitSet = new Set<string>();

/**
 * Job reports (the prototype's renderReports): engineer visit reports to check and send to the
 * client. Finished visits from the engineer app wait here, one report per job per day.
 */
export function JobReportsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const queue = useReportQueue();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [split, setSplit] = useState(() => new Set(splitSet));
  const [banner, setBanner] = useState<{ no: number; sent: boolean; to?: string } | null>(null);
  const ask = askOf(location.state);

  const rows: Row[] = useMemo(
    () =>
      (queue.data?.items ?? []).flatMap((g): Row[] => {
        const open = g.visits.filter((v) => !v.reportReviewed && !v.reportSentAt);
        const base = { jobNumber: g.job.jobNumber, date: g.date, g };
        if (g.visits.length > 1 && split.has(g.key)) {
          return open.map((v) => ({ ...base, key: `${g.key}|${v.id}`, visitIds: [v.id], split: true }));
        }
        return [{ ...base, key: g.key, visitIds: g.visits.map((v) => v.id), split: false }];
      }),
    [queue.data, split],
  );
  const term = q.trim().toLowerCase();
  const list = term
    ? rows.filter((r) =>
        [
          r.g.job.jobNumber,
          r.g.job.client.name,
          siteLine(r.g.job.site),
          r.g.visits.map((v) => v.engineer.name).join(' '),
          r.g.job.orderRef ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
    : rows;
  const cur = rows.find((r) => r.key === sel) ?? list[0] ?? rows[0] ?? null;

  const changeSplit = (base: string, on: boolean, nextSel: string) => {
    if (on) splitSet.add(base);
    else splitSet.delete(base);
    setSplit(new Set(splitSet));
    setSel(nextSel);
  };

  const saved = (r: { jobNumber: number }) => (res: { sent: boolean; to?: string }) => {
    if (ask) {
      if (res.sent) {
        toast(`Job report emailed to ${res.to} and saved to the job documents`);
        navigate(`/jobs/${r.jobNumber}`);
      } else setBanner({ no: r.jobNumber, sent: false });
      return;
    }
    setBanner({ no: r.jobNumber, sent: res.sent, to: res.to });
    setSel(null);
    window.scrollTo(0, 0);
  };

  const row = (r: Row) => {
    const g = r.g;
    const vs = g.visits.filter((v) => r.visitIds.includes(v.id));
    const last = vs[vs.length - 1];
    const q2 = g.job.type === 'QUOTE';
    return (
      <button
        key={r.key}
        type="button"
        className={r.key === cur?.key ? 'rpr on' : 'rpr'}
        onClick={() => {
          setSel(r.key);
          setBanner(null);
          window.scrollTo(0, 0);
        }}
      >
        <div className="rprh">
          <span className={`ttag ${q2 ? 'quote' : JOB_TYPES[g.job.type as Exclude<typeof g.job.type, 'QUOTE'>].cls}`}>
            {q2 ? 'Quote' : JOB_TYPES[g.job.type as Exclude<typeof g.job.type, 'QUOTE'>].label}
          </span>
          <b className="num">{g.job.jobNumber}</b>
          <span className="grow" />
          <small className="num">{dmy(`${g.date}T12:00:00`)}</small>
        </div>
        <b className="rprt">{g.job.site.name}</b>
        <small>
          {g.job.client.name} · {[...new Set(vs.map((v) => v.engineer.name.split(' ')[0]))].join(' and ')}
          {vs.length > 1 ? ' (joint)' : ''}
        </small>
        <div className="rprf">
          {last && !last.arrivedAt && !last.workCarriedOut ? (
            <span className="rptag warn">
              <Icon name="alert" />
              No report from the app
            </span>
          ) : (
            last && <OutcomeChip o={last.outcome} />
          )}
        </div>
      </button>
    );
  };

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Job reports" />
      {banner && (
        <div className="rpban">
          <Icon name="check" />
          <span className="grow">
            <b>
              Job report {banner.sent ? 'sent' : 'saved'} for job {banner.no}.
            </b>{' '}
            {banner.sent
              ? `Emailed to ${banner.to}. Sending is switched off for now, so the email is recorded on the job.${rows.length ? " Here's the next one." : ''}`
              : 'Saved to the job documents.'}
          </span>
          <Link className="btn sm" to={`/jobs/${banner.no}`}>
            Open job {banner.no}
          </Link>
          <button type="button" className="circ sm" aria-label="Dismiss" onClick={() => setBanner(null)}>
            <Icon name="x" />
          </button>
        </div>
      )}
      {ask ? (
        <div className="rpsolo">
          <div className="aph2">
            <Link className="lnk apback" to={`/jobs/${ask.jobNumber}`}>
              ‹ Back to job {ask.jobNumber}
            </Link>
          </div>
          <SoloReport ask={ask} split={split} changeSplit={changeSplit} onSaved={saved({ jobNumber: ask.jobNumber })} />
        </div>
      ) : (
        <div className="rpg">
          <aside className="card rpq">
            <div className="rpqh">
              <b>To do</b>
              <span className="c num">{rows.length}</span>
            </div>
            <label className="fsearch">
              <Icon name="search" />
              <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search reports" />
            </label>
            <div className="rpl">
              {queue.isPending ? (
                <div className="docsempty sm">Loading…</div>
              ) : queue.isError ? (
                <div className="docsempty sm">Couldn&rsquo;t load the reports: {queue.error.message}</div>
              ) : list.length ? (
                list.map(row)
              ) : (
                <div className="docsempty sm">
                  {rows.length ? 'No matches.' : 'All done. Reports appear here when engineers finish a visit.'}
                </div>
              )}
            </div>
          </aside>
          <div className="rpm">
            {cur ? (
              <QueuedReport
                key={cur.key}
                rf={cur}
                jointCount={cur.g.visits.length}
                onSplit={() => changeSplit(cur.g.key, true, `${cur.g.key}|${cur.visitIds[0]}`)}
                onJoin={() => changeSplit(cur.g.key, false, cur.g.key)}
                onSaved={saved(cur)}
              />
            ) : (
              <section className="card">
                <div className="docsempty">
                  {queue.isPending ? 'Loading…' : 'Nothing to review. Reports appear here when engineers finish a visit.'}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Loads the job for a report, then the editor. */
function QueuedReport(p: {
  rf: ReportRef;
  jointCount: number;
  onSplit: () => void;
  onJoin: () => void;
  onSaved: (r: { sent: boolean; to?: string }) => void;
}) {
  const job = useJob(p.rf.jobNumber);
  if (job.isPending) {
    return (
      <section className="card">
        <div className="docsempty">Loading job {p.rf.jobNumber}…</div>
      </section>
    );
  }
  if (job.isError) {
    return (
      <section className="card">
        <div className="docsempty">Couldn&rsquo;t load job {p.rf.jobNumber}: {job.error.message}</div>
      </section>
    );
  }
  return <ReportEditor key={p.rf.key} job={job.data} {...p} />;
}

/** A report opened from a job's visit, whether or not it is still in the queue. */
function SoloReport({
  ask,
  split,
  changeSplit,
  onSaved,
}: {
  ask: ReportAsk;
  split: Set<string>;
  changeSplit: (base: string, on: boolean, nextSel: string) => void;
  onSaved: (r: { sent: boolean; to?: string }) => void;
}) {
  const job = useJob(ask.jobNumber);
  if (job.isPending || job.isError) {
    return (
      <section className="card">
        <div className="docsempty">
          {job.isPending ? `Loading job ${ask.jobNumber}…` : `Couldn't load job ${ask.jobNumber}: ${job.error.message}`}
        </div>
      </section>
    );
  }
  const base = `${ask.jobNumber}|${ask.date}`;
  // Our own engineers' finished visits that day make one joint report, unless it was split.
  const sameDay = job.data.visits.filter(
    (v) => v.date === ask.date && !v.engineer.isSubcontractor && !['Booked', 'Travelling', 'On site'].includes(v.outcome),
  );
  const joint = sameDay.length > 1 && !split.has(base) && sameDay.some((v) => v.id === ask.visitId);
  const rf: ReportRef = joint
    ? { key: base, jobNumber: ask.jobNumber, date: ask.date, visitIds: sameDay.map((v) => v.id), split: false }
    : { key: `${base}|${ask.visitId}`, jobNumber: ask.jobNumber, date: ask.date, visitIds: [ask.visitId], split: sameDay.length > 1 };
  return (
    <ReportEditor
      key={rf.key}
      job={job.data}
      rf={rf}
      jointCount={sameDay.length}
      onSplit={() => changeSplit(base, true, `${base}|${ask.visitId}`)}
      onJoin={() => changeSplit(base, false, base)}
      onSaved={onSaved}
    />
  );
}
