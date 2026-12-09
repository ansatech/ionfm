import { dmy, gbp } from '../jobs/jobList';
import { docTotals, lineNet, siteLine, type CreditDocData, type InvoiceDocData } from './invoiceDocs';

const FOOT =
  'ION Facilities Management Group Ltd, Unit 16 North Mersey Business Centre, Woodward Road, Kirkby L33 7UY. 0330 043 0316, accounts@ionfm.co.uk';

/** The invoice as the client sees it (the prototype's invDocHtml). */
export function InvoiceDocument({ d }: { d: InvoiceDocData }) {
  const { net, vat } = docTotals(d.lines);
  return (
    <div className="wodoc">
      <div className="wdh">
        <img src="/ion-logo.png" alt="ION Group" />
        <div>
          <b>Invoice {d.invoiceNumber}</b>
          <span>{dmy(d.date)}</span>
        </div>
      </div>
      <div className="wdg">
        <div>
          <small>Bill to</small>
          <b>{d.clientName}</b>
          <span>{d.clientEmail}</span>
        </div>
        <div>
          <small>Site</small>
          <b>{d.site.name}</b>
          <span>{siteLine(d.site)}</span>
        </div>
        <div>
          <small>Job</small>
          <b>Job {d.jobNumber}</b>
          {d.orderRef && <span>Order no. {d.orderRef}</span>}
        </div>
        <div>
          <small>Payment terms</small>
          <b>{d.terms}</b>
          <span>Due {dmy(d.due)}</span>
        </div>
      </div>
      <table className="ct">
        <thead>
          <tr>
            <th>Description</th>
            <th className="r">Qty</th>
            <th className="r">Unit</th>
            <th className="r">Amount</th>
          </tr>
        </thead>
        <tbody>
          {d.lines.map((l) => (
            <tr key={l.key}>
              <td>
                {l.description}
                {l.vatCode === 'drc' ? (
                  <>
                    {' '}
                    <small>(reverse charge)</small>
                  </>
                ) : l.vatCode === 'zero' ? (
                  <>
                    {' '}
                    <small>(no VAT)</small>
                  </>
                ) : null}
              </td>
              <td className="r">
                {l.qty}
                {l.unit ? ' ' + l.unit : ''}
              </td>
              <td className="r">{gbp(l.unitPrice)}</td>
              <td className="r">{gbp(lineNet(l))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Net</td>
            <td className="r">{gbp(net)}</td>
          </tr>
          <tr>
            <td colSpan={3}>VAT</td>
            <td className="r">{gbp(vat)}</td>
          </tr>
          <tr className="tot">
            <td colSpan={3}>Total</td>
            <td className="r">{gbp(net + vat)}</td>
          </tr>
        </tfoot>
      </table>
      {d.lines.some((l) => l.vatCode === 'drc') && (
        <div className="wds">
          <small>VAT</small>
          <p>
            Reverse charge: customer to account to HMRC for the reverse charge output tax on the VAT exclusive price of
            items marked reverse charge.
          </p>
        </div>
      )}
      <div className="wds">
        <small>Payment</small>
        <p>
          ION Facilities Management Group Ltd. Sort code 00-00-00, account 00000000. Please quote {d.invoiceNumber}.
        </p>
      </div>
      <div className="wdf">{FOOT}</div>
    </div>
  );
}

/** The credit note (the prototype's cnDocHtml). */
export function CreditNoteDocument({ c }: { c: CreditDocData }) {
  return (
    <div className="wodoc">
      <div className="wdh">
        <img src="/ion-logo.png" alt="ION Group" />
        <div>
          <b>Credit note {c.creditNumber}</b>
          <span>{dmy(c.date)}</span>
        </div>
      </div>
      <div className="wdg">
        <div>
          <small>Credit to</small>
          <b>{c.clientName}</b>
          <span>{c.clientEmail}</span>
        </div>
        <div>
          <small>Site</small>
          <b>{c.site.name}</b>
          <span>{siteLine(c.site)}</span>
        </div>
        <div>
          <small>Job</small>
          <b>Job {c.jobNumber}</b>
          {c.orderRef && <span>Order no. {c.orderRef}</span>}
        </div>
        <div>
          <small>Against invoice</small>
          <b>{c.invoiceNumber}</b>
          <span>Dated {dmy(c.invoiceDate)}</span>
        </div>
      </div>
      <table className="ct">
        <thead>
          <tr>
            <th>Description</th>
            <th className="r">Qty</th>
            <th className="r">Unit</th>
            <th className="r">Credit</th>
          </tr>
        </thead>
        <tbody>
          {c.lines.map((l, i) => (
            <tr key={i}>
              <td>
                {l.d}
                {l.extra || l.full ? null : (
                  <>
                    {' '}
                    <small>(part credit)</small>
                  </>
                )}
              </td>
              <td className="r">{l.qty != null ? l.qty : ''}</td>
              <td className="r">{l.u != null ? gbp(l.u) : ''}</td>
              <td className="r">−{gbp(l.amt)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Net</td>
            <td className="r">−{gbp(c.net)}</td>
          </tr>
          <tr>
            <td colSpan={3}>VAT</td>
            <td className="r">−{gbp(c.vat)}</td>
          </tr>
          <tr className="tot">
            <td colSpan={3}>Total credit</td>
            <td className="r">−{gbp(c.amount)}</td>
          </tr>
        </tfoot>
      </table>
      {c.why && (
        <div className="wds">
          <small>Reason</small>
          <p>{c.why}</p>
        </div>
      )}
      <div className="wds">
        <small>What this means</small>
        <p>This credit comes off invoice {c.invoiceNumber}. Nothing needs to be paid against this document.</p>
      </div>
      <div className="wdf">{FOOT}</div>
    </div>
  );
}
