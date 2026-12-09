import { forwardRef } from 'react';
import type { RecordContact } from '../clients/clientsApi';
import { previewLines, totalsOf } from '../jobs/job/invoice/invoiceMath';
import type { JobDetail } from '../jobs/job/jobApi';
import { gbp } from '../jobs/jobList';
import { QUOTE_VALID_DAYS } from './quoteMeta';
import { quoteContacts } from './quoteEmail';

const fullDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The quote as the client sees it (the prototype's qDocHtml). Only billable cost lines are shown. */
export const QuoteDocument = forwardRef<HTMLDivElement, { job: JobDetail; contacts: RecordContact[]; date: Date }>(
  function QuoteDocument({ job, contacts, date }, ref) {
    const lines = previewLines(job.costLines ?? [], false);
    const t = totalsOf(lines);
    const attention = quoteContacts(contacts)[0];
    const siteAddress = [job.site.address, job.site.postcode].filter(Boolean).join(', ');
    const orderRef = job.orderRef && job.orderRef !== 'None' ? job.orderRef : null;
    return (
      <div className="wodoc rdoc qdoc" ref={ref}>
        <div className="wdh">
          <img src="/ion-logo.png" alt="ION Group" />
          <div>
            <b>
              Quote QU-{job.jobNumber}
              {job.quoteRevision > 1 ? ` rev ${job.quoteRevision}` : ''}
            </b>
            <span>{fullDate(date)}</span>
          </div>
        </div>
        <div className="wdg">
          <div>
            <small>Client</small>
            <b>{job.client.name}</b>
            {orderRef && <span>Order no. {orderRef}</span>}
          </div>
          <div>
            <small>Site</small>
            <b>{job.site.name}</b>
            {siteAddress && <span>{siteAddress}</span>}
          </div>
          {attention && (
            <div>
              <small>For the attention of</small>
              <b>{attention.name}</b>
            </div>
          )}
          {job.name && (
            <div>
              <small>Quote</small>
              <b>{job.name}</b>
            </div>
          )}
        </div>
        <div className="wds">
          <small>Quoted works</small>
          <p>{job.description || 'No description yet.'}</p>
        </div>
        {lines.length ? (
          <>
            <table className="qdt">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="r">Qty</th>
                  <th className="r">Price</th>
                  <th className="r">Total</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.key}>
                    <td>{l.description}</td>
                    <td className="r">{+l.qty.toFixed(2)}</td>
                    <td className="r">{gbp(l.unitPrice)}</td>
                    <td className="r">{gbp(l.qty * l.unitPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="qdtot">
              <div>
                <span>Net</span>
                <b>{gbp(t.net)}</b>
              </div>
              <div>
                <span>VAT{t.hasDrc ? ' (reverse charge where marked)' : ''}</span>
                <b>{gbp(t.vat)}</b>
              </div>
              <div className="t">
                <span>Total</span>
                <b>{gbp(t.total)}</b>
              </div>
            </div>
          </>
        ) : (
          <p className="muted">No prices on this quote yet.</p>
        )}
        <p className="qdfoot">
          This quote is valid for {QUOTE_VALID_DAYS} days. If you would like to proceed, please provide a purchase order
          number.
        </p>
      </div>
    );
  },
);
