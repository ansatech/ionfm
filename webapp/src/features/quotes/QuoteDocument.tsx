import { forwardRef } from 'react';
import { docTotals, siteLine, type QuoteDocData } from '../invoices/invoiceDocs';
import { gbp } from '../jobs/jobList';
import { QUOTE_VALID_DAYS } from './quoteMeta';

const fullDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The quote as the client sees it (the prototype's qDocHtml). Only billable cost lines are shown. */
export const QuoteDocument = forwardRef<HTMLDivElement, { d: QuoteDocData }>(function QuoteDocument({ d }, ref) {
  const t = docTotals(d.lines);
  const siteAddress = siteLine(d.site);
  return (
    <div className="wodoc rdoc qdoc" ref={ref}>
      <div className="wdh">
        <img src="/sig/logo.png" alt="ION Group" />
        <div>
          <b>Quote QU-{d.jobNumber}</b>
          <span>{fullDate(d.date)}</span>
        </div>
      </div>
      <div className="wdg">
        <div>
          <small>Client</small>
          <b>{d.clientName}</b>
          {d.orderRef && <span>Order no. {d.orderRef}</span>}
        </div>
        <div>
          <small>Site</small>
          <b>{d.site.name}</b>
          <span>{siteAddress}</span>
        </div>
        {d.attention && (
          <div>
            <small>For the attention of</small>
            <b>{d.attention}</b>
          </div>
        )}
        {d.name && (
          <div>
            <small>Quote</small>
            <b>{d.name}</b>
          </div>
        )}
      </div>
      <div className="wds">
        <small>Quoted works</small>
        <p style={{ whiteSpace: 'pre-line' }}>{d.works}</p>
      </div>
      {d.lines.length ? (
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
              {d.lines.map((l) => (
                <tr key={l.key}>
                  <td>{l.description}</td>
                  <td className="r">
                    {+l.qty.toFixed(2)}
                    {l.unit ? ' ' + l.unit : ''}
                  </td>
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
              <span>VAT</span>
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
});
