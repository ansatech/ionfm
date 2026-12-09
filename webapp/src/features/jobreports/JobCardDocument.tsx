import { Fragment } from 'react';
import { ampm, fullDate, hrs, toMin, type CardData } from './jobCard';

/** Text with its line breaks kept. */
const Lines = ({ s }: { s: string }) => (
  <>
    {s.split('\n').map((l, i) => (
      <Fragment key={i}>
        {i > 0 && <br />}
        {l}
      </Fragment>
    ))}
  </>
);

/** The job card as the client sees it (the prototype's repDocHtml). */
export function JobCardDocument({ d }: { d: CardData }) {
  return (
    <div className="wodoc rdoc">
      <div className="wdh">
        <img src="/sig/logo.png" alt="ION Group" />
        <div>
          <b>{d.title}</b>
          <span>{d.sub}</span>
        </div>
      </div>
      <div className="wdg">
        <div>
          <small>Client</small>
          <b>{d.client}</b>
        </div>
        <div>
          <small>Site</small>
          <b>{d.site.name}</b>
          <span>{[d.site.address, d.site.postcode].filter(Boolean).join(', ')}</span>
        </div>
        <div>
          <small>Client contact name</small>
          <b>{d.clientContact?.name ?? 'Not set'}</b>
        </div>
        <div>
          <small>Client contact telephone</small>
          <b className="num">{d.clientContact?.phone || '–'}</b>
        </div>
        <div>
          <small>Client purchase order number</small>
          <b className="num">{d.orderRef || '–'}</b>
        </div>
        {d.siteContact && (
          <div>
            <small>Site contact</small>
            <b>{d.siteContact.name}</b>
            <span>{d.siteContact.phone}</span>
          </div>
        )}
      </div>
      <div className="wds rdjd">
        <small>Job details</small>
        <div className="fcg">
          <div>
            <span>Job name</span>
            <b>{d.jobName || '–'}</b>
          </div>
          <div>
            <span>Job number</span>
            <b>{d.jobNo}</b>
          </div>
          <div>
            <span>Category</span>
            <b>{d.category || '–'}</b>
          </div>
          <div>
            <span>Date logged</span>
            <b>{d.logged || '–'}</b>
          </div>
        </div>
      </div>
      <div className="wds">
        <small>{d.descLabel}</small>
        <p>
          <Lines s={d.desc} />
        </p>
      </div>
      {d.extras.map((x, i) => (
        <div key={i} className="wds wdx">
          <small>Extra works requested by site{x.who ? `, ${x.who}` : ''}</small>
          <p>
            <Lines s={x.text} />
          </p>
        </div>
      ))}
      {d.visits.map((v) => (
        <div key={v.id} className="rdv">
          <div className="rdvh">
            <span className="av xs" style={{ background: v.engineer.avatarColor }}>
              {v.engineer.code}
            </span>
            <b>{v.engineer.name}</b>
            <span>{fullDate(v.date)}</span>
          </div>
          <div className="rdt">
            <div>
              <small>Arrived</small>
              <b>{v.arrivedAt ? ampm(v.arrivedAt) : '–'}</b>
            </div>
            <div>
              <small>Left site</small>
              <b>{v.leftAt ? ampm(v.leftAt) : '–'}</b>
            </div>
            <div>
              <small>Time on site</small>
              <b>{v.arrivedAt && v.leftAt ? hrs(Math.max(0, toMin(v.leftAt) - toMin(v.arrivedAt))) : '–'}</b>
            </div>
          </div>
          <div className="wds">
            <small>Work carried out</small>
            <p>{v.notes ? <Lines s={v.notes} /> : <span className="muted">No notes.</span>}</p>
          </div>
          {v.customerName && (
            <div className="rdsig">
              <small>Signed on site by</small>
              <b>{v.customerName}</b>
              {v.customerSigUrl && <img src={v.customerSigUrl} alt="Signature" />}
            </div>
          )}
        </div>
      ))}
      {d.assets.length > 0 && (
        <div className="wds">
          <small>Assets serviced</small>
          <table className="rdat">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Location</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {d.assets.map((a, i) => (
                <tr key={i}>
                  <td>
                    <b>{a.name}</b> {a.tag}
                  </td>
                  <td>{a.loc}</td>
                  <td>
                    <b style={{ color: a.fail ? '#A92F2F' : '#1C6B3D' }}>{a.fail ? 'Fail, remedials needed' : 'Pass'}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 11, margin: '6px 0 0' }}>
            Certificates are attached separately.
          </p>
        </div>
      )}
      {d.photos.length > 0 && (
        <div className="wds">
          <small>Photos</small>
          <div className="rdph">
            {d.photos.map((p, i) => (
              <img key={i} src={p.src} alt="" />
            ))}
          </div>
        </div>
      )}
      {d.videos > 0 && (
        <div className="wds">
          <small>Videos</small>
          <p>
            {d.videos} video{d.videos > 1 ? 's' : ''} sent with this report.
          </p>
        </div>
      )}
      <div className="wft">
        ION Facilities Management Group Ltd, North Mersey Business Centre, Woodward Road, Knowsley L33 7UY. 0330 043
        0316. VAT no. 388825045. Company no. 13456471
      </div>
    </div>
  );
}
