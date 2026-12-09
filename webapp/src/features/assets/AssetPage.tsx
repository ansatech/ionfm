import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { QrCode } from '../../components/ui/QrCode';
import { useToast } from '../../components/ui/toastContext';
import { CondChip } from './AssetBits';
import { startJobFromAssets, startQuoteFromAssets } from './assetActions';
import { AssetDocs, AssetJobs, AssetPhotos, PhotoBox, QuoteAsk, ServiceHistory } from './AssetPanels';
import { photosOf, type Photo } from './assetText';
import { printAssetLabel } from './assetPrint';
import { CertificateModal } from './CertificateModal';
import {
  ASSETS,
  ATYPES,
  CONDS,
  D,
  DAY,
  FREQS,
  SAMPLE_NOW,
  assetUrl,
  daysTo,
  dmy,
  findAsset,
  inWarr,
  lastFailed,
  type Asset,
  type AssetJobRow,
  type Cond,
} from './assetSample';

type Edit = Pick<Asset, 'name' | 'no' | 'type' | 'loc' | 'make' | 'model' | 'freq' | 'desc'> & {
  cond: Cond;
  repl: string;
  inst: string;
  warr: string;
};

/** Sample number for a job logged here, following on from the prototype's last job. */
const NEXT_JOB_NO = 1211;

/** Asset page (the prototype's renderAssetPage), for one of its sample assets. */
export function AssetPage() {
  const { assetId } = useParams();
  const base = findAsset(assetId);
  if (!base) return <Navigate to="/assets" replace />;
  return <AssetView key={base.id} base={base} />;
}

function AssetView({ base }: { base: Asset }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [saved, setSaved] = useState<Partial<Asset>>({});
  const a: Asset = { ...base, ...saved };
  const [E, setE] = useState<Edit | null>(null);
  const [missing, setMissing] = useState('');
  const [photos, setPhotos] = useState<Photo[]>(() => photosOf(base));
  const [main, setMain] = useState<Photo | null>(() => photos.find((p) => p.kind !== 'video') ?? null);
  const [box, setBox] = useState<number | null>(null);
  const [ask, setAsk] = useState<{ rem: boolean } | null>(null);
  const [cert, setCert] = useState<number | null>(null);
  const [logged, setLogged] = useState<number | null>(null);
  // Open at the top, as the prototype's openAsset does.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const d = daysTo(a.next);
  const failed = lastFailed(a);
  const lastF = a.history[0];
  const extra: AssetJobRow[] = logged
    ? [
        {
          no: logged,
          d: a.next,
          title: `${a.freq} ${a.cat.toLowerCase()} service`,
          sub: `${a.freq} ${a.cat.toLowerCase()} service, logged early by the office.`,
          chip: { l: 'New', c: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
          open: true,
        },
      ]
    : [];
  const open = [...extra, ...a.rows].filter((r) => r.open);

  const startQuote = (rem: boolean, certs: number) => {
    setAsk(null);
    const r = startQuoteFromAssets([a], rem);
    if (!r) {
      toast('Finish or cancel the new job first', { warn: true });
      return navigate('/jobs/new');
    }
    if (certs) toast(`New quote started with ${certs} document${certs > 1 ? 's' : ''} attached`);
    else toast(r.msg, { warn: r.warn });
    navigate('/jobs/new');
  };
  const createJob = () => {
    toast(startJobFromAssets([a]));
    navigate('/jobs/new');
  };
  const startEdit = () =>
    setE({
      name: a.name,
      no: a.no,
      type: a.type,
      loc: a.loc,
      make: a.make,
      model: a.model,
      freq: a.freq,
      cond: a.cond,
      repl: a.repl,
      inst: a.inst ?? '',
      warr: a.warr ?? '',
      desc: a.desc,
    });
  const saveEdit = () => {
    if (!E) return;
    if (!E.name.trim()) {
      setMissing('name');
      return toast('Add a name', { warn: true });
    }
    if (!E.loc.trim()) {
      setMissing('loc');
      return toast('Add the location', { warn: true });
    }
    setSaved({
      ...saved,
      name: E.name.trim(),
      no: E.no.trim() || a.no,
      type: E.type,
      loc: E.loc.trim(),
      make: E.make.trim(),
      model: E.model.trim(),
      freq: E.freq,
      cond: E.cond,
      desc: E.desc.trim(),
      ...(E.repl ? { repl: E.repl } : {}),
      inst: E.inst || null,
      warr: E.warr || null,
    });
    setE(null);
    setMissing('');
    toast('Asset saved');
  };
  const logNow = () => {
    const as = ASSETS.filter(
      (x) =>
        x.id === a.id ||
        (x.site === a.site && x.cat === a.cat && Math.abs(+D(x.next) - +D(a.next)) <= 14 * DAY && !x.openJob),
    );
    setLogged(NEXT_JOB_NO);
    toast(
      `PPM job ${NEXT_JOB_NO} logged${as.length > 1 ? ` for ${as.length} assets due together` : ''}. It won't auto-log now`,
    );
  };

  const kv = (l: string, v: ReactNode, cls?: string) => (
    <div>
      <small>{l}</small>
      <b className={cls}>{v}</b>
    </div>
  );
  const at = new Date(+D(a.next) - 14 * DAY);
  const od = D(a.next) < SAMPLE_NOW;
  const ppm = !a.covered && !logged && (
    <div className={od ? 'ppmb od' : 'ppmb'}>
      <Icon name="cal" />
      <div className="grow">
        <b>
          {od ? 'Service overdue' : 'Next due'} <span className="num">{dmy(a.next)}</span>
        </b>
        <span>
          {od ? (
            'No job is logged for it yet.'
          ) : at > SAMPLE_NOW ? (
            <>
              Auto-logs <b className="num">{dmy(at)}</b>, 14 days before it is due.
            </>
          ) : (
            'No job is logged for it yet.'
          )}
        </span>
      </div>
      <button type="button" className="btn sm go" onClick={logNow}>
        <Icon name="plus" />
        Log now
      </button>
    </div>
  );

  return (
    <>
      <Topbar title="Assets" />
      <div className="aph2">
        <button type="button" className="lnk apback" onClick={() => navigate('/assets')}>
          ‹ All assets
        </button>
      </div>
      <section className="card apcard">
        <div className="aphd">
          <button
            type="button"
            className="aphimg"
            aria-label="View photo"
            onClick={() => photos.length && setBox(Math.max(0, photos.indexOf(main ?? photos[0])))}
          >
            {main ? <img src={main.src} alt="" /> : <Icon name="asset" />}
            {photos.length > 1 && <span className="aphn">{photos.length}</span>}
          </button>
          <div className="grow">
            <small className="muted">
              {a.client} · {a.siteLabel}
            </small>
            <h1>{a.name}</h1>
            <div className="apchips">
              <span className="num apno">{a.no}</span>
              <span className="muted">
                {a.type}, {a.loc}
              </span>
              <CondChip c={a.cond} />
              {failed && (
                <span className="pfres fail">
                  <Icon name="x" />
                  Last service had remedials
                </span>
              )}
              {a.added === 'app' && (
                <span className="aapp big">
                  <Icon name="alert" />
                  Added in the app. Check the details
                </span>
              )}
              {d < 0 ? (
                <span className="flag red">
                  <Icon name="alert" />
                  {-d} days overdue
                </span>
              ) : d <= 30 ? (
                <span className="flag amber">Due in {d} days</span>
              ) : null}
            </div>
          </div>
          <div className="apact">
            {E ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setE(null);
                    setMissing('');
                  }}
                >
                  Cancel
                </button>
                <button type="button" className="btn go" onClick={saveEdit}>
                  <Icon name="check" />
                  Save
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn" onClick={startEdit}>
                  <Icon name="edit" />
                  Edit
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => (a.history[0] ? setAsk({ rem: false }) : startQuote(false, 0))}
                >
                  <Icon name="doc" />
                  Create quote
                </button>
                <button type="button" className="btn go" onClick={createJob}>
                  <Icon name="plus" />
                  Create job
                </button>
              </>
            )}
          </div>
        </div>
      </section>
      <div className="apg">
        <div className="apl">
          {E ? (
            <EditCard E={E} setE={setE} missing={missing} />
          ) : (
            <section className="card njc apdet">
              <div className="njch">
                <div>
                  <h2>Details</h2>
                </div>
              </div>
              <aside className="apqrin">
                <div>
                  <QrCode text={assetUrl(a)} />
                </div>
                <small>Engineers scan this to open the asset in the app.</small>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => printAssetLabel(a, () => toast('Printing is blocked here'))}
                >
                  <Icon name="doc" />
                  Print label
                </button>
              </aside>
              <div className="apkv">
                {kv('Client', a.client)}
                {kv('Site', a.siteLabel)}
                {kv('Location', a.loc)}
                {kv('Manufacturer', a.make || 'Not recorded')}
                {kv('Model', a.model || 'Not recorded')}
                {kv('Asset type', a.type)}
                {kv('Installed', a.inst ? dmy(a.inst) : 'Not recorded', 'num')}
                {kv(
                  'Warranty',
                  a.warr ? (inWarr(a) ? 'Until ' + dmy(a.warr) : 'Ended ' + dmy(a.warr)) : 'None recorded',
                  'num',
                )}
              </div>
              {inWarr(a) && a.warr && (
                <div className="apwarr">
                  <Icon name="shield" />
                  <div>
                    <b>In warranty until {dmy(a.warr)}</b>
                    <span>Check with {a.make || 'the manufacturer'} before quoting or charging for a repair.</span>
                  </div>
                </div>
              )}
              {a.desc && (
                <div className="apsub">
                  <small>Description</small>
                  <p>{a.desc}</p>
                </div>
              )}
              {a.parts.length > 0 && (
                <div className="apsub">
                  <small>On this asset</small>
                  <div className="apparts">
                    {a.parts.map((p) => (
                      <span key={p.n}>
                        <b className="num">{p.q}</b> {p.n}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
          <section className="card njc">
            <div className="njch">
              <div>
                <h2>Service</h2>
              </div>
            </div>
            {ppm}
            {failed && lastF && (
              <div className="apfail">
                <Icon name="alert" />
                <div className="grow">
                  <b>
                    Failed on {dmy(lastF.date)}, job {lastF.job}
                  </b>
                  <span>{lastF.notes || 'Remedial work needed'}</span>
                </div>
                <button type="button" className="btn sm go" onClick={() => setAsk({ rem: true })}>
                  <Icon name="doc" />
                  Quote the remedials
                </button>
              </div>
            )}
            <div className="apkv">
              {kv('Interval', a.freq)}
              {kv('Last service', dmy(a.last), 'num')}
              {kv('Next due', dmy(a.next), d < 0 ? 'num red' : 'num')}
              {kv('Replacement due', dmy(a.repl), 'num')}
              {kv(
                'Open jobs',
                open.length
                  ? open.map((r, i) => (
                      <span key={r.no}>
                        {i > 0 && ', '}
                        <button type="button" className="lnk" onClick={() => navigate(`/jobs/${r.no}`)}>
                          {r.no}
                        </button>
                      </span>
                    ))
                  : d >= 0 && d <= 30
                    ? d > 14
                      ? 'None yet. Auto-logs ' + dmy(at)
                      : 'None yet'
                    : 'None',
              )}
              {kv('Certificates', a.history.length)}
            </div>
          </section>
        </div>
        <div className="apr">
          {a.notes.length > 0 && (
            <section className="card njc">
              <div className="njch">
                <div>
                  <h2>Notes from jobs</h2>
                </div>
              </div>
              {a.notes.map((x) => (
                <div key={x.no} className="apnote">
                  <button type="button" className="lnk" onClick={() => navigate(`/jobs/${x.no}`)}>
                    Job {x.no}
                  </button>
                  <p>{x.t}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <div className="aphalf">
        <ServiceHistory a={a} onCert={setCert} />
        <AssetJobs a={a} extra={extra} />
      </div>
      <div className="aphalf">
        {!E && (
          <>
            <AssetDocs a={a} />
            <AssetPhotos a={a} photos={photos} setPhotos={setPhotos} main={main} setMain={setMain} onOpen={setBox} />
          </>
        )}
      </div>
      {box !== null && <PhotoBox a={a} photos={photos} i={box} onNav={setBox} onClose={() => setBox(null)} />}
      {ask && <QuoteAsk a={a} rem={ask.rem} onClose={() => setAsk(null)} onStart={(n) => startQuote(ask.rem, n)} />}
      {cert !== null && <CertificateModal a={a} hi={cert} onClose={() => setCert(null)} />}
    </>
  );
}

/** Edit details, in place of the Details card (assetEditCard). */
function EditCard({ E, setE, missing }: { E: Edit; setE: (e: Edit) => void; missing: string }) {
  const inp = (k: 'name' | 'no' | 'loc' | 'make' | 'model' | 'repl' | 'inst' | 'warr', type = 'text') => (
    <input
      className={missing === k ? 'in misserr' : 'in'}
      type={type}
      value={E[k]}
      onChange={(e) => setE({ ...E, [k]: e.target.value })}
    />
  );
  const sel = (k: 'type' | 'freq' | 'cond', opts: string[]) => (
    <select className="in" value={E[k]} onChange={(e) => setE({ ...E, [k]: e.target.value })}>
      {opts.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  const f2 = (l: string, c: ReactNode, wide = false) => (
    <label className={wide ? 'f2 wide' : 'f2'}>
      <span>{l}</span>
      {c}
    </label>
  );
  return (
    <section className="card njc aped">
      <div className="njch">
        <div>
          <h2>Edit details</h2>
          <p>Changes save to the asset everywhere it&apos;s used.</p>
        </div>
      </div>
      <div className="apef">
        {f2('Name', inp('name'))}
        {f2('Asset number', inp('no'))}
        {f2('Asset type', sel('type', ATYPES))}
        {f2('Location', inp('loc'))}
        {f2('Manufacturer', inp('make'))}
        {f2('Model', inp('model'))}
        {f2('Service interval', sel('freq', FREQS))}
        {f2('Condition', sel('cond', CONDS))}
        {f2('Replacement due', inp('repl', 'date'))}
        {f2('Date installed', inp('inst', 'date'))}
        {f2('Warranty expires', inp('warr', 'date'))}
        {f2(
          'Description',
          <textarea className="in" rows={3} value={E.desc} onChange={(e) => setE({ ...E, desc: e.target.value })} />,
          true,
        )}
      </div>
    </section>
  );
}
