import { SUPPLIERS, dmy, gbp, poNet, type Po } from './poData';

/** The purchase order itself (poDocHtml). */
export function PoDocument({ p }: { p: Po }) {
  const sp = SUPPLIERS[p.sup];
  const net = poNet(p);
  const j = p.j;
  return (
    <div className="wodoc podoc">
      <div className="wdh">
        <img src="/sig/logo.png" alt="ION Group" />
        <div>
          <b>Purchase order {p.no}</b>
          <span>{dmy(p.d)}</span>
        </div>
      </div>
      <div className="wdg">
        <div>
          <small>Supplier</small>
          <b>{p.sup}</b>
          <span>Account {sp?.acc || ''}</span>
          {sp?.email && <span>{sp.email}</span>}
        </div>
        <div>
          <small>
            {p.type === 'Collection'
              ? 'For collection from'
              : p.type === 'Delivery'
                ? 'Deliver to'
                : p.other || 'Other'}
          </small>
          <b>{p.addr || ''}</b>
        </div>
        {j.gen ? (
          <div>
            <small>For</small>
            <b>{p.gen || 'Not for a job'}</b>
            <span>{p.genNote || 'ION Group'}</span>
          </div>
        ) : (
          <div>
            <small>Job</small>
            <b>Job {j.no}</b>
            <span>
              {j.siteName}
              {j.ref ? `, order no. ${j.ref}` : ''}
            </span>
          </div>
        )}
        <div>
          <small>Raised by</small>
          <b>{p.by}</b>
          <span>ION Group</span>
        </div>
      </div>
      <table className="ct pdt">
        <thead>
          <tr>
            <th>Item</th>
            <th>Code</th>
            <th className="r">Qty</th>
            <th className="r">Unit</th>
            <th className="r">Total</th>
          </tr>
        </thead>
        <tbody>
          {p.items.map((i, n) => (
            <tr key={n}>
              <td>{i.d}</td>
              <td>{i.code || ''}</td>
              <td className="r">{i.qty}</td>
              <td className="r">{gbp(i.cost)}</td>
              <td className="r">{gbp(i.qty * i.cost)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4}>Net</td>
            <td className="r">{gbp(net)}</td>
          </tr>
          <tr>
            <td colSpan={4}>VAT 20%</td>
            <td className="r">{gbp(net * 0.2)}</td>
          </tr>
          <tr className="tot">
            <td colSpan={4}>Total</td>
            <td className="r">{gbp(net * 1.2)}</td>
          </tr>
        </tfoot>
      </table>
      {p.notes && (
        <div className="wds">
          <small>Notes</small>
          <p>{p.notes}</p>
        </div>
      )}
      <div className="wds">
        <small>Please quote {p.no} on your invoice and delivery note.</small>
      </div>
      <div className="wdf">
        ION Facilities Management Group Ltd, North Mersey Business Centre, Woodward Road, Knowsley L33 7UY. 0330 043
        0316, accounts@ionfm.co.uk
      </div>
    </div>
  );
}
