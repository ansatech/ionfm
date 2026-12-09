import { Fragment, type ReactNode } from 'react';
import { photoSrc } from '../assets/assetSample';
import { sigSrc, type Cert, type CertCell, type FormCert, type OldCert } from './certModel';

const None = ({ t = 'Not recorded' }: { t?: string }) => <span className="fcn">{t}</span>;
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
const rc = (r: string) => (r === 'Pass' || r === 'Yes' ? 'p' : r === 'Fail' ? 'f' : 'n');
const Res = ({ r }: { r: string }) => <i className={`fcr ${rc(r)}`}>{r}</i>;
const cell = (c: CertCell): ReactNode => (c && typeof c === 'object' ? <Res r={c.r} /> : c ? <Lines s={c} /> : '');

/** A service certificate document (the prototype's formCert, or certHtmlOld). */
export function FormCertificate({ c, asset }: { c: Cert; asset: { name: string; no: string; loc: string } }) {
  return c.old ? <OldCertificate c={c} asset={asset} /> : <NewCertificate c={c} />;
}

function NewCertificate({ c }: { c: FormCert }) {
  return (
    <div className="wodoc fcert f2">
      <div className="wdh">
        <img src="/sig/logo.png" alt="ION Group" />
        <div>
          <b>{c.title}</b>
          <span>{c.when}</span>
          {c.po !== undefined && (
            <span className="f2po">Customer PO no. {c.po ? c.po : <i className="fcn">None</i>}</span>
          )}
        </div>
        <div className="f2c">
          Tel: 0330 043 0316
          <br />
          Email: info@ionfm.co.uk
          <br />
          Unit 16 North Mersey Business Centre
          <br />
          Woodward Road, Knowsley, L33 7UY
        </div>
      </div>
      <div className="wds">
        <small>Customer details</small>
        <div className="fcg">
          <div>
            <span>Customer</span>
            <b>{c.cust}</b>
          </div>
          <div>
            <span>Site</span>
            <b>{c.site}</b>
          </div>
          <div>
            <span>Address</span>
            <b>{c.addr || <None />}</b>
          </div>
          <div>
            <span>Postcode</span>
            <b>{c.pc || <None />}</b>
          </div>
          <div>
            <span>{c.formLabel}</span>
            <b>{c.asset}</b>
          </div>
          <div>
            <span>Location</span>
            <b>{c.loc || <None />}</b>
          </div>
          <div>
            <span>Date of service</span>
            <b>{c.date}</b>
          </div>
          {c.std && (
            <div>
              <span>Standard</span>
              <b>{c.std}</b>
            </div>
          )}
        </div>
      </div>
      {c.res && (
        <div className={c.res.fail ? 'fcres f' : 'fcres p'}>
          <b>{c.res.fail ? 'Failed' : 'Passed'}</b>
          {c.res.cond && <span>Condition: {c.res.cond}</span>}
        </div>
      )}
      {c.body.map((s, i) => {
        if (s.k === 'f')
          return (
            <div key={i} className="wds">
              <small>{s.h}</small>
              <div className={s.c3 ? 'fcg c3' : 'fcg '}>
                {s.fields.map((f, j) => (
                  <div key={j} className={f.w ? 'fcw' : ''}>
                    <span>{f.l}</span>
                    <b>{f.v ? <Lines s={f.v} /> : <None />}</b>
                  </div>
                ))}
              </div>
            </div>
          );
        if (s.k === 't')
          return (
            <div key={i} className="wds">
              <small>{s.l}</small>
              {s.rows.length ? (
                <table className="fct">
                  <thead>
                    <tr>
                      {s.cols.map((h, j) => (
                        <th key={j}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((x, k) => (
                          <td key={k}>{cell(x)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="fcn">None recorded.</p>
              )}
            </div>
          );
        if (s.k === 'x')
          return (
            <div key={i} className="wds">
              <small>{s.l}</small>
              <p>{s.v ? <Lines s={s.v} /> : <None t="None" />}</p>
            </div>
          );
        return (
          <div key={i} className="wds">
            <small>{s.h}</small>
            <table className="fct">
              <thead>
                <tr>
                  {s.heads.map((h, j) => (
                    <th key={j}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.rows.map((r, j) => (
                  <Fragment key={j}>
                    {r.g && (
                      <tr className="fcgr">
                        <td colSpan={4}>{r.g}</td>
                      </tr>
                    )}
                    <tr>
                      <td>{r.t}</td>
                      {r.cl !== null && <td>{r.cl}</td>}
                      <td>
                        <Res r={r.r} />
                      </td>
                      {r.cm !== null && <td>{r.cm}</td>}
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      {c.note && (
        <div className="wds">
          <small>Remedials and notes</small>
          <p>
            <Lines s={c.note} />
          </p>
        </div>
      )}
      {c.imB.length > 0 && (
        <div className="wds">
          <small>Before images</small>
          <div className="fcph">
            {c.imB.map((m, i) => (
              <img key={i} src={photoSrc(m)} alt="" />
            ))}
          </div>
        </div>
      )}
      {c.imA.length > 0 && (
        <div className="wds">
          <small>{c.imB.length ? 'After images' : 'Images'}</small>
          <div className="fcph">
            {c.imA.map((m, i) => (
              <img key={i} src={photoSrc(m)} alt="" />
            ))}
          </div>
        </div>
      )}
      <div className="fcso">
        <small className="fcsoh">Sign off</small>
        {c.decl && <p>{c.decl}</p>}
        {c.accept && <p>{c.accept}</p>}
        <div className="fcg">
          <div>
            <span>Team member full name</span>
            <b>{c.by || <None />}</b>
          </div>
          {!c.nocust && (
            <div>
              <span>Customer on site print name</span>
              <b>{c.cname || <None t="Awaiting sign-off" />}</b>
            </div>
          )}
          {c.cpos != null && (
            <div>
              <span>Customer position on site</span>
              <b>{c.cpos || <None />}</b>
            </div>
          )}
          <div>
            <span>Start date and time</span>
            <b>{c.st}</b>
          </div>
          <div>
            <span>End date and time</span>
            <b>{c.en || <None />}</b>
          </div>
          {c.next && (
            <div>
              <span>Next service date</span>
              <b>{c.next}</b>
            </div>
          )}
        </div>
        <div className="fcsig">
          {!c.nocust && (
            <div>
              <small>Customer signature</small>
              {c.cname ? <img src={sigSrc(c.cname)} alt="Customer signature" /> : <i />}
              <span>{c.cname || ''}</span>
            </div>
          )}
          <div>
            <small>Engineer signature</small>
            {c.by ? <img src={sigSrc(c.by)} alt="Engineer signature" /> : <i />}
            <span>{c.by || ''}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function OldCertificate({ c, asset }: { c: OldCert; asset: { name: string; no: string; loc: string } }) {
  return (
    <div className="wodoc">
      <div className="wdh">
        <img src="/sig/logo.png" alt="ION Group" />
        <div>
          <b>{c.cat} certificate</b>
          <span>{c.date}</span>
        </div>
      </div>
      <div className="wdg">
        <div>
          <small>Asset</small>
          <b>{asset.name}</b>
          <span>
            {asset.no}, {asset.loc}
          </span>
        </div>
        <div>
          <small>Job {c.job}</small>
          <b>{c.eng}</b>
          <span>Inspected {c.date}</span>
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '12px 0 4px',
          padding: '10px 14px',
          borderRadius: 10,
          background: c.fail ? '#FDECEC' : '#E3F4EA',
          color: c.fail ? '#A92F2F' : '#1C6B3D',
        }}
      >
        <b style={{ fontSize: 15 }}>{c.fail ? 'FAIL' : 'PASS'}</b>
        <span style={{ fontSize: 12, fontWeight: 600 }}>
          {c.fail ? 'Remedial work required, see notes' : 'All checks passed'}
        </span>
      </div>
      <table className="ct">
        <tbody>
          {c.checks.map((t, i) => (
            <tr key={i}>
              <td>{t}</td>
              <td className="r">
                <b style={{ color: '#1C6B3D' }}>
                  {c.fail && i === 1 ? <span style={{ color: '#A92F2F' }}>Fail</span> : 'Pass'}
                </b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {c.notes && (
        <div className="wds">
          <small>Remedials and notes</small>
          <p>{c.notes}</p>
        </div>
      )}
    </div>
  );
}
