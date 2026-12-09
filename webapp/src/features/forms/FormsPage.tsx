import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { PreviewLayer } from '../../components/ui/PreviewLayer';
import { lastFailed, toAsset } from '../assets/assetModel';
import { useAssets } from '../assets/assetsApi';
import { buildCert, catOfType, fmBlank } from './buildCert';
import { FormCertificate } from './FormCertificate';
import { CAT2ATYPE, CHECKS, FDEF } from './formDefs';
import { useComplianceForms } from './formsApi';

/** Sheets ION added to the same standard rather than sent over. */
const ADDED = ['Access control', 'Power-operated doors'];
/** Categories with a plain checklist only, left off the list. */
const HIDDEN = ['Fire doors', 'AOVs', 'Industrial doors', 'Part 6 sign-off'];

/** Every category with a certificate, and its title (the prototype's cats). */
const CATS: [string, string][] = [
  ...new Set([
    ...Object.keys(FDEF).filter((c) => FDEF[c] && c !== 'Automatic doors'),
    ...Object.keys(CHECKS).filter((c) => c[0] !== '_' && c !== 'Automatic doors' && !HIDDEN.includes(c)),
  ]),
].map((c) => [c, FDEF[c]?.title ?? `${c} certificate`]);

/** A category's blank certificate (the prototype's data-fmtpl preview). */
function blankCert(c: string) {
  const ty = (CAT2ATYPE[c] ?? [c])[0];
  return buildCert({
    asset: { name: ty, type: ty, no: '', loc: '', next: null },
    job: { no: null, ref: null, client: '', site: '', addr: '', pc: '' },
    // No answers: an empty sheet, so no pass or fail banner.
    form: { res: [], at: new Date(), data: fmBlank() },
  });
}

/** Forms (the prototype's renderForms, latest: the certificate templates). */
export function FormsPage() {
  const navigate = useNavigate();
  const assets = useAssets();
  const forms = useComplianceForms();
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => (assets.data ?? []).map(toAsset), [assets.data]);
  const nf = all.filter(lastFailed).length;
  /** Completed certificates per category: finished sheets on assets, and certificates issued to sites. */
  const done = (c: string) =>
    all.filter((a) => a.cat === c).reduce((n, a) => n + a.formsDone, 0) +
    (forms.data ?? []).filter((f) => catOfType(f.formType) === c).length;
  const own = CATS.filter(([c]) => FDEF[c] && !ADDED.includes(c)).length;
  const added = CATS.filter(([c]) => ADDED.includes(c)).length;
  const stand = CATS.filter(([c]) => !FDEF[c]);
  const cert = open ? blankCert(open) : null;

  return (
    <>
      <Topbar title="Forms" />
      <section className="attn" aria-label="Forms to check">
        <div className="alerts">
          <button
            type="button"
            className={['alrt', 'overdue', !nf && 'zero'].filter(Boolean).join(' ')}
            title="Show these assets"
            onClick={() => navigate('/assets?due=fail')}
          >
            <span className="an num">{assets.isLoading ? '' : nf}</span>
            <span className="at">
              <b>Failed</b>
              <small>Assets that failed their last form</small>
            </span>
          </button>
        </div>
      </section>
      <section className="card">
        <div className="filters">
          <p className="muted sm" style={{ margin: 0 }}>
            Completed certificates are kept on the asset and on the job, not here.
          </p>
        </div>
        <div className="fmnote ok">
          <Icon name="check" />
          <span>
            <b>
              {own} built from ION&apos;s own sheets, plus {added} added to the same standard.
            </b>{' '}
            {stand.length ? `Still stand-ins until ION sends a sheet: ${stand.map(([c]) => c).join(', ')}. ` : ''}
            Select one to see the blank certificate.
          </span>
        </div>
        <div className="fmgrid">
          {CATS.map(([c, t]) => {
            const d = FDEF[c];
            return (
              <button key={c} type="button" className="fmt" onClick={() => setOpen(c)}>
                <span className="dicon">
                  <Icon name="shield" />
                </span>
                <div className="grow">
                  <b>{c}</b>
                  <small>{t}</small>
                </div>
                <span className="fmflags">
                  {d ? (
                    ADDED.includes(c) ? (
                      <span className="flag ok">{(d.std ?? '').split(' and ')[0]}</span>
                    ) : (
                      <span className="flag ok">ION sheet</span>
                    )
                  ) : (
                    <span className="flag amber">Stand-in</span>
                  )}
                  <span className="flag">{done(c)} completed</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
      {open && cert && (
        <PreviewLayer title={`${open}, blank certificate`} onClose={() => setOpen(null)}>
          <div className="worev one">
            <FormCertificate c={cert} asset={{ name: '', no: '', loc: '' }} />
          </div>
        </PreviewLayer>
      )}
    </>
  );
}
