import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useNow } from '../../hooks/useNow';
import type { ClientInvoice, ClientJob, ClientQuote } from '../clients/clientsApi';
import { dmy, gbp } from '../jobs/jobList';
import { JOB_TYPES, STATUS_BY_KEY, SUB_STATUS } from '../jobs/jobMeta';

const IV_STATUS: Record<string, string> = { DRAFT: 'Draft', SENT: 'Sent', PAID: 'Paid', VOID: 'Void' };

/** Latest jobs, quotes and invoices for a client or site (the prototype's rcHist). */
export function HistoryCard({
  what,
  jobs,
  quotes,
  invoices,
}: {
  what: 'client' | 'site';
  jobs: ClientJob[];
  quotes: ClientQuote[];
  invoices: ClientInvoice[];
}) {
  const c = { jobs, quotes, invoices };
  const navigate = useNavigate();
  const [view, setView] = useState<'jobs' | 'quotes' | 'inv'>('jobs');
  const now = useNow(60_000).getTime();
  const seg = (k: typeof view, label: string, n: number) => (
    <button type="button" className={view === k ? 'on' : undefined} onClick={() => setView(k)}>
      {label}
      <span className="c num">{n}</span>
    </button>
  );
  return (
    <section className="card njc rcc">
      <div className="njch rccath">
        <div>
          <h2>History</h2>
          <p>The latest work for this {what}. Click a job to open it.</p>
        </div>
        <span className="grow" />
        <div className="seg">
          {seg('jobs', 'Jobs', c.jobs.length)}
          {seg('quotes', 'Quotes', c.quotes.length)}
          {seg('inv', 'Invoices', c.invoices.length)}
        </div>
      </div>
      {view === 'jobs' &&
        (c.jobs.length ? (
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Order no.</th>
                  <th>Site</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="r">Value</th>
                </tr>
              </thead>
              <tbody>
                {c.jobs.map((j) => {
                  const sub = j.subStatus ? SUB_STATUS[j.subStatus] : undefined;
                  const st = STATUS_BY_KEY[j.status];
                  const pill = sub ?? { a: st?.label ?? j.status, c: st?.c, bg: st?.bg, ink: st?.ink };
                  return (
                    <tr
                      key={j.id}
                      tabIndex={0}
                      data-job={j.jobNumber}
                      onClick={() => navigate(`/jobs/${j.jobNumber}`)}
                      onKeyDown={(e) => e.key === 'Enter' && navigate(`/jobs/${j.jobNumber}`)}
                    >
                      <td>
                        <b className="num">{j.jobNumber}</b> {j.name}
                        <small className="muted">{j.type === 'QUOTE' ? 'Quote' : JOB_TYPES[j.type].label}</small>
                      </td>
                      <td>{j.orderRef ?? ''}</td>
                      <td>{j.site.name}</td>
                      <td>
                        <span className="dtst" style={{ background: pill.bg, color: pill.ink }}>
                          <i style={{ background: pill.c }} />
                          {pill.a}
                        </span>
                      </td>
                      <td className="num">{dmy(j.createdAt)}</td>
                      <td className="num r">
                        {j.value ? <b>{gbp(j.value)}</b> : <span className="muted">Not priced</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="docsempty">No jobs yet.</div>
        ))}
      {view === 'quotes' &&
        (c.quotes.length ? (
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th>Quote</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="r">Value</th>
                </tr>
              </thead>
              <tbody>
                {c.quotes.map((qt) => (
                  <tr key={qt.id}>
                    <td>
                      <b className="num">{qt.quoteNumber}</b>
                    </td>
                    <td>{qt.title}</td>
                    <td>{qt.status.charAt(0) + qt.status.slice(1).toLowerCase()}</td>
                    <td className="num">{dmy(qt.createdAt)}</td>
                    <td className="num r">
                      <b>{gbp(qt.total)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="docsempty">No quotes yet.</div>
        ))}
      {view === 'inv' &&
        (c.invoices.length ? (
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Status</th>
                  <th>Sent</th>
                  <th>Due</th>
                  <th className="r">Total</th>
                </tr>
              </thead>
              <tbody>
                {c.invoices.map((iv) => {
                  const overdue = iv.status === 'SENT' && iv.dueDate && Date.parse(iv.dueDate) < now;
                  return (
                    <tr key={iv.id}>
                      <td>
                        <b className="num">{iv.invoiceNumber}</b>
                      </td>
                      <td>{overdue ? <span className="red b">Overdue</span> : (IV_STATUS[iv.status] ?? iv.status)}</td>
                      <td className="num">{iv.sentAt ? dmy(iv.sentAt) : <span className="muted">Not sent</span>}</td>
                      <td className={overdue ? 'num red b' : 'num'}>{iv.dueDate ? dmy(iv.dueDate) : ''}</td>
                      <td className="num r">
                        <b>{gbp(iv.total)}</b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="docsempty">No invoices yet.</div>
        ))}
    </section>
  );
}
