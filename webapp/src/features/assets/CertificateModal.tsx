import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { printElement } from '../../lib/print';
import type { Cert } from '../forms/certModel';
import { FormCertificate } from '../forms/FormCertificate';
import type { Asset } from './assetSample';

/** The prototype's certificates for its sample assets: loaded the first time one is opened. */
let certs: Promise<Record<string, Cert[]>> | null = null;
const loadCerts = () =>
  (certs ??= import('./certSample.json').then((m) => m.default as unknown as Record<string, Cert[]>));

/** A service's certificate (webDocPrev), with download. */
export function CertificateModal({ a, hi, onClose }: { a: Asset; hi: number; onClose: () => void }) {
  const [cert, setCert] = useState<Cert | null>(null);
  const doc = useRef<HTMLDivElement>(null);
  const title = `Certificate ${a.no} - ${a.cat} form.pdf`;
  useEffect(() => {
    let live = true;
    loadCerts().then((all) => live && setCert(all[a.id]?.[hi] ?? null));
    return () => {
      live = false;
    };
  }, [a.id, hi]);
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
        {cert ? <FormCertificate c={cert} asset={a} /> : <div className="pdfload">Loading the certificate…</div>}
      </div>
    </Modal>
  );
}
