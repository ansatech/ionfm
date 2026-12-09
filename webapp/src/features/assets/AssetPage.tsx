import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { QrCode } from '../../components/ui/QrCode';
import { useToast } from '../../components/ui/toastContext';
import { autoLogAt, CondChip } from './AssetBits';
import { startJobFromAssets, startQuoteFromAssets } from './assetActions';
import {
  ATYPES,
  CONDS,
  FREQS,
  assetUrl,
  daysTo,
  dmy,
  freqDays,
  inWarr,
  isOverdue,
  lastFailed,
  toAsset,
  ymd,
  type AssetDetailApi,
  type Cond,
} from './assetModel';
import { AssetDocs, AssetJobs, AssetPhotos, PhotoBox, ServiceHistory, toPhoto } from './AssetPanels';
import { printAssetLabel } from './assetPrint';
import { useAsset, useAssetByTag, useLogPpm, useUpdateAsset } from './assetsApi';
import { CertificateModal } from './CertificateModal';

type Edit = {
  name: string;
  no: string;
  type: string;
  loc: string;
  make: string;
  model: string;
  freq: string;
  desc: string;
  cond: Cond;
  repl: string;
  inst: string;
  warr: string;
};

/** Asset page (the prototype's renderAssetPage). */
export function AssetPage() {
  const { assetId } = useParams();
  const id = Number(assetId);
  const q = useAsset(id);
  if (!Number.isFinite(id) || id <= 0 || (q.error instanceof ApiError && q.error.status === 404))
    return <Navigate to="/assets" replace />;
  if (!q.data) {
    return (
      <>
        <Topbar title="Assets" />
        <div className="empty2">
          {q.isError ? (
            <>
              <b>This asset could not be loaded</b>
              <p>{(q.error as Error).message}</p>
            </>
          ) : (
            <b>Loading the asset…</b>
          )}
        </div>
      </>
    );
  }
  return <AssetView key={id} d={q.data} />;
}

/** The QR label's link, /a/:assetNo: opens the asset with that number. */
export function AssetByTag() {
  const { assetNo = '' } = useParams();
  const q = useAssetByTag(assetNo);
  if (q.data) return <Navigate to={`/assets/${q.data.id}`} replace />;
  if (q.isError) return <Navigate to={`/assets?q=${encodeURIComponent(assetNo)}`} replace />;
  return <Topbar title="Assets" />;
}

function AssetView({ d }: { d: AssetDetailApi }) {
  const navigate = useNavigate();
  const toast = useToast();
  const a = useMemo(() => toAsset(d), [d]);
  const save = useUpdateAsset(a.id);
  const logPpm = useLogPpm();
  const [E, setE] = useState<Edit | null>(null);
  const [missing, setMissing] = useState('');
  const photos = useMemo(() => d.photos.map((p) => toPhoto(a.id, p)), [d.photos, a.id]);
  const main = photos.find((p) => p.id === d.mainPhotoId) ?? null;
  const [box, setBox] = useState<number | null>(null);
  const [cert, setCert] = useState<number | null>(null);
  // Open at the top, as the prototype's openAsset does.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const dd = a.next ? daysTo(a.next) : null;
  const failed = lastFailed(a);
  const lastF = a.lastResult;
  const open = d.jobs.filter((j) => ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'].includes(j.status));

  const startQuote = (rem: boolean) => {
    const r = startQuoteFromAssets([a], rem);
    if (!r) {
      toast('Finish or cancel the new job first', { warn: true });
      return navigate('/jobs/new');
    }
    toast(r.msg, { warn: r.warn });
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
      repl: ymd(a.repl),
      inst: ymd(a.inst),
      warr: ymd(a.warr),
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
    save.mutate(
      {
        name: E.name.trim(),
        ...(E.no.trim() ? { assetTag: E.no.trim() } : {}),
        category: E.type,
        location: E.loc.trim(),
        manufacturer: E.make.trim() || null,
        model: E.model.trim() || null,
        ppmIntervalDays: freqDays(E.freq),
        condition: E.cond,
        description: E.desc.trim() || null,
        replaceBy: E.repl || null,
        installDate: E.inst || null,
        warrantyUntil: E.warr || null,
      },
      {
        onSuccess: () => {
          setE(null);
          setMissing('');
          toast('Asset saved');
        },
        onError: (e) => toast(`Couldn't save: ${(e as Error).message}`, { warn: true }),
      },
    );
  };
  const logNow = () =>
    logPpm.mutate(a.id, {
      onSuccess: (r) =>
        toast(
          `PPM job ${r.jobNumber} logged${r.assets > 1 ? ` for ${r.assets} assets due together` : ''}. It won't auto-log now`,
        ),
      onError: (e) => toast((e as Error).message, { warn: true }),
    });

  const kv = (l: string, v: ReactNode, cls?: string) => (
    <div>
      <small>{l}</small>
      <b className={cls}>{v}</b>
    </div>
  );
  const at = autoLogAt(a);
  const od = isOverdue(a);
  const ppm = a.next && !a.openJob && (
    <div className={od ? 'ppmb od' : 'ppmb'}>
      <Icon name="cal" />
      <div className="grow">
        <b>
          {od ? 'Service overdue' : 'Next due'} <span className="num">{dmy(a.next)}</span>
        </b>
        <span>
          {od ? (
            'No job is logged for it yet.'
          ) : at && at > new Date() ? (
            <>
              Auto-logs <b className="num">{dmy(at)}</b>, 14 days before it is due.
            </>
          ) : (
            'No job is logged for it yet.'
          )}
        </span>
      </div>
      <button type="button" className="btn sm go" onClick={logNow} disabled={logPpm.isPending}>
        <Icon name="plus" />
        {logPpm.isPending ? 'Logging…' : 'Log now'}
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
            onClick={() => photos.length && setBox(Math.max(0, main ? photos.indexOf(main) : 0))}
          >
            {main ? <img src={main.src} alt="" /> : <Icon name="asset" />}
            {photos.length > 1 && <span className="aphn">{photos.length}</span>}
          </button>
          <div className="grow">
            <small className="muted">
              {a.client.name} · {a.site.name}
            </small>
            <h1>{a.name}</h1>
            <div className="apchips">
              <span className="num apno">{a.no}</span>
              <span className="muted">
                {a.type}
                {a.loc ? `, ${a.loc}` : ''}
              </span>
              <CondChip c={a.cond} />
              {failed && (
                <span className="pfres fail">
                  <Icon name="x" />
                  Last service had remedials
                </span>
              )}
              {dd === null ? null : dd < 0 ? (
                <span className="flag red">
                  <Icon name="alert" />
                  {-dd} days overdue
                </span>
              ) : dd <= 30 ? (
                <span className="flag amber">Due in {dd} days</span>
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
                <button type="button" className="btn go" onClick={saveEdit} disabled={save.isPending}>
                  <Icon name="check" />
                  {save.isPending ? 'Saving…' : 'Save'}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn" onClick={startEdit}>
                  <Icon name="edit" />
                  Edit
                </button>
                <button type="button" className="btn" onClick={() => startQuote(false)}>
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
                {kv('Client', a.client.name)}
                {kv('Site', a.site.name)}
                {kv('Location', a.loc || 'Not recorded')}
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
                    {a.parts.map((p, i) => (
                      <span key={i}>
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
                    Failed on {dmy(lastF.at)}, job {lastF.job}
                  </b>
                  <span>{lastF.notes || 'Remedial work needed'}</span>
                </div>
                <button type="button" className="btn sm go" onClick={() => startQuote(true)}>
                  <Icon name="doc" />
                  Quote the remedials
                </button>
              </div>
            )}
            <div className="apkv">
              {kv('Interval', a.freq)}
              {kv('Last service', a.last ? dmy(a.last) : 'None yet', 'num')}
              {kv('Next due', a.next ? dmy(a.next) : 'Not set', dd !== null && dd < 0 ? 'num red' : 'num')}
              {kv('Replacement due', a.repl ? dmy(a.repl) : 'Not set', 'num')}
              {kv(
                'Open jobs',
                open.length ? (
                  open.map((r, i) => (
                    <span key={r.jobNumber}>
                      {i > 0 && ', '}
                      <button type="button" className="lnk" onClick={() => navigate(`/jobs/${r.jobNumber}`)}>
                        {r.jobNumber}
                      </button>
                    </span>
                  ))
                ) : a.openJob ? (
                  <button type="button" className="lnk" onClick={() => navigate(`/jobs/${a.openJob!.no}`)}>
                    {a.openJob.no}
                  </button>
                ) : dd !== null && dd >= 0 && dd <= 30 ? (
                  dd > 14 ? (
                    'None yet. Auto-logs ' + dmy(at)
                  ) : (
                    'None yet'
                  )
                ) : (
                  'None'
                ),
              )}
              {kv('Certificates', d.history.length)}
            </div>
          </section>
        </div>
        <div className="apr">
          {d.notes.length > 0 && (
            <section className="card njc">
              <div className="njch">
                <div>
                  <h2>Notes from jobs</h2>
                </div>
              </div>
              {d.notes.map((x) => (
                <div key={x.jobNumber} className="apnote">
                  <button type="button" className="lnk" onClick={() => navigate(`/jobs/${x.jobNumber}`)}>
                    Job {x.jobNumber}
                  </button>
                  <p>{x.text}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <div className="aphalf">
        <ServiceHistory H={d.history} onCert={setCert} />
        <AssetJobs jobs={d.jobs} />
      </div>
      <div className="aphalf">
        {!E && (
          <>
            <AssetDocs assetId={a.id} />
            <AssetPhotos a={a} photos={photos} mainId={main?.id ?? null} onOpen={setBox} />
          </>
        )}
      </div>
      {box !== null && <PhotoBox a={a} photos={photos} i={box} onNav={setBox} onClose={() => setBox(null)} />}
      {cert !== null && <CertificateModal a={a} jobAssetId={cert} onClose={() => setCert(null)} />}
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
      {(opts.includes(E[k]) ? opts : [E[k], ...opts]).map((o) => (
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
