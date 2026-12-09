import { useRef } from 'react';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { printElement } from '../../lib/print';
import { buildCert, readFormData } from '../forms/buildCert';
import { FormCertificate } from '../forms/FormCertificate';
import { dmy, type Asset } from './assetModel';
import { useAssetCert, type AssetCertApi } from './assetsApi';

/** The certificate for one finished sheet, from its answers (the prototype's certHtml). */
function certOf(a: Asset, c: AssetCertApi) {
  const j = c.job;
  const fd = readFormData(c.formDataJson);
  // The visit the sheet was finished on: the last one the engineer arrived at.
  const v = [...j.visits].reverse().find((x) => x.arrivedAt) ?? null;
  const vd = v ? dmy(new Date(`${v.date}T12:00:00`)) : '';
  if (v?.customerPosition && fd.data.f.cpos === undefined) fd.data.f.cpos = v.customerPosition;
  return buildCert({
    asset: { name: a.name, type: a.type, no: a.no, loc: a.loc, next: a.next },
    job: {
      no: j.jobNumber,
      ref: j.poNumber || j.orderRef,
      client: j.client.name,
      site: j.site.name,
      addr: j.site.address ?? '',
      pc: j.site.postcode ?? '',
    },
    form: {
      res: fd.res.length ? fd.res : [/fail|remedial/i.test(c.formStatus) ? 'Fail' : 'Pass'],
      data: fd.data,
      cond: c.condition,
      note: c.remedialNotes,
      by: c.completedBy,
      at: new Date(c.completedAt),
      cname: fd.cname ?? v?.customerName ?? null,
      ...(v ? { start: `${vd}, ${v.arrivedAt}`, end: v.leftAt ? `${vd}, ${v.leftAt}` : '' } : {}),
    },
  });
}

/** A service's certificate (webDocPrev), with download. */
export function CertificateModal({ a, jobAssetId, onClose }: { a: Asset; jobAssetId: number; onClose: () => void }) {
  const doc = useRef<HTMLDivElement>(null);
  const q = useAssetCert(a.id, jobAssetId);
  const title = `Certificate ${a.no} - ${a.cat} form.pdf`;
  const c = q.data;
  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      className="prev"
      bodyClass="pvb"
      actions={
        <button
          type="button"
          className="circ sm dlh"
          title="Download"
          aria-label="Download"
          disabled={!c}
          onClick={() => {
            const el = doc.current?.querySelector<HTMLElement>('.wodoc');
            if (el) printElement(el, title.replace(/\.pdf$/, ''));
          }}
        >
          <Icon name="down" />
        </button>
      }
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="worev one" ref={doc}>
        {q.isError ? (
          <div className="pdfload">This certificate could not be loaded.</div>
        ) : !c ? (
          <div className="pdfload">Loading the certificate…</div>
        ) : c.certificateHtml && !c.formDataJson ? (
          // A certificate saved as a finished document: shown as it was issued, scripts off.
          <iframe
            title={title}
            sandbox=""
            srcDoc={c.certificateHtml}
            style={{ width: '100%', minHeight: '70vh', border: 0, background: '#fff' }}
          />
        ) : (
          <FormCertificate c={certOf(a, c)} asset={a} />
        )}
      </div>
    </Modal>
  );
}
