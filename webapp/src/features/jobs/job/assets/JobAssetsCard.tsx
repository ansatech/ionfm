import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../../api/client';
import { Icon } from '../../../../components/ui/Icon';
import { Modal } from '../../../../components/ui/Modal';
import { PreviewLayer } from '../../../../components/ui/PreviewLayer';
import { useToast } from '../../../../components/ui/toastContext';
import { useSite, siteKeys } from '../../../sites/sitesApi';
import { sheetOf } from '../../../jobreports/jobCard';
import { printElement } from '../../../../lib/print';
import { dmy } from '../../jobList';
import { jobKeys } from '../../jobsApi';
import type { JobAssetDetail, JobDetail } from '../jobApi';
import { JobCertificate, certFileName } from './jobCertificate';

const CONDC: Record<string, [string, string, string]> = {
  Good: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  Fair: ['#E39B2D', '#FFF2DD', '#8A5208'],
  Poor: ['#E0703A', '#FDEBDF', '#9A4314'],
  Replace: ['#D64545', '#FCEBEA', '#A92F2F'],
};
function Cond({ c }: { c: string }) {
  const k = CONDC[c] ?? CONDC.Good;
  return (
    <span className="och" style={{ background: k[1], color: k[2] }}>
      <i style={{ background: k[0] }} />
      {c}
    </span>
  );
}

/** "Quarterly" from the service interval in days. */
const interval = (d: number) =>
  ({ 7: 'Weekly', 30: 'Monthly', 31: 'Monthly', 90: 'Quarterly', 91: 'Quarterly', 92: 'Quarterly', 180: '6-monthly', 182: '6-monthly', 183: '6-monthly', 365: 'Annual', 1825: '5-yearly' })[d] ??
  `Every ${d} days`;

const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 864e5);
function Due({ iso }: { iso: string | null }) {
  if (!iso) return <span className="muted">–</span>;
  const d = daysTo(iso);
  return d < 0 ? (
    <span className="duec over">
      {-d} day{d === -1 ? '' : 's'} overdue
    </span>
  ) : d <= 30 ? (
    <span className="duec soon">{d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`}</span>
  ) : (
    <span className="duec">{dmy(iso)}</span>
  );
}

function useJobAssetMutations(job: JobDetail) {
  const qc = useQueryClient();
  const done = () => {
    qc.invalidateQueries({ queryKey: jobKeys.all });
    qc.invalidateQueries({ queryKey: siteKeys.all });
  };
  return {
    sync: useMutation({
      mutationFn: (assetIds: number[]) => api.post(`/jobs/${job.id}/assets`, { assetIds }),
      onSettled: done,
    }),
    note: useMutation({
      mutationFn: ({ assetId, engineerNote }: { assetId: number; engineerNote: string | null }) =>
        api.patch(`/jobs/${job.id}/assets/${assetId}`, { engineerNote }),
      onSettled: done,
    }),
  };
}

/**
 * The assets on the job and their certificates (the prototype's jaTick, assetSummary and the asset
 * picker). The engineer fills in each asset's service sheet in the app; the certificate opens here.
 */
export function JobAssetsCard({ job }: { job: JobDetail }) {
  const toast = useToast();
  const { sync, note } = useJobAssetMutations(job);
  const list = job.jobAssets ?? [];
  const [picking, setPicking] = useState(false);
  const [on, setOn] = useState(false);
  const [aq, setAq] = useState('');
  const [cert, setCert] = useState<JobAssetDetail | null>(null);
  const isQuote = job.type === 'QUOTE';
  const service = job.type === 'SERVICE' || job.quoteFor === 'SERVICE';
  const nm = { CALL: 'call-out', PROJECT: 'project', INSTALL: 'installation' }[job.type as string] ?? 'job';

  const remove = (ja: JobAssetDetail) => {
    if (sheetOf(ja.formStatus).done) return toast('The engineer has filled in this asset, so it stays on the job', { warn: true });
    sync.mutate(
      list.filter((x) => x.id !== ja.id).map((x) => x.assetId),
      {
        onSuccess: () => toast(`${ja.asset.name} taken off the job`),
        onError: (e) => toast(`Couldn't change the assets: ${e.message}`, { warn: true }),
      },
    );
  };

  if (!list.length && !on && !service) {
    return (
      <section className="card njc jatick">
        <div
          className="toggle"
          role="switch"
          aria-checked={false}
          tabIndex={0}
          onClick={() => {
            setOn(true);
            setPicking(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOn(true);
              setPicking(true);
            }
          }}
        >
          <span className="sw" />
          <span>
            <b>This {isQuote ? 'quote' : nm} is for specific assets</b>
            <small>Optional. Links the job to the asset history and shows the engineer which ones.</small>
          </span>
        </div>
      </section>
    );
  }

  const term = aq.trim().toLowerCase();
  const sorted = list
    .slice()
    .sort((a, b) => (a.asset.nextServiceDue ?? '9').localeCompare(b.asset.nextServiceDue ?? '9'));
  const shown = term
    ? sorted.filter((a) =>
        [a.asset.name, a.asset.assetTag, a.asset.category, a.asset.location, a.asset.manufacturer, a.asset.model, a.engineerNote]
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
    : sorted;
  const over = list.filter((a) => a.asset.nextServiceDue && daysTo(a.asset.nextServiceDue) < 0).length;

  return (
    <section className="card njc asum">
      <div className="njch">
        <div>
          <h2>
            Assets on this {isQuote ? 'quote' : 'job'}
            {over > 0 && <span className="ovc"> {over} overdue</span>}
          </h2>
          <p>
            {list.length
              ? `${list.length} asset${list.length > 1 ? 's' : ''}${job.category ? ` in ${job.category}` : ''}. Most overdue first.`
              : 'None yet. Pick the assets the engineer is to service.'}
          </p>
        </div>
        <button type="button" className="btn sm" onClick={() => setPicking(true)}>
          <Icon name="edit" />
          {list.length ? 'Edit assets' : 'Add assets'}
        </button>
      </div>
      {list.length > 3 && (
        <div className="atbar">
          <label className="fsearch asrch2">
            <Icon name="search" />
            <input value={aq} onChange={(e) => setAq(e.target.value)} aria-label="Search assets on this job" />
          </label>
        </div>
      )}
      {list.length > 0 &&
        (shown.length ? (
          <div className="tw">
            <table className="ct astt asumt">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Last</th>
                  <th>Next due</th>
                  <th>Interval</th>
                  <th>Condition</th>
                  <th>Result</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((ja) => {
                  const a = ja.asset;
                  const s = sheetOf(ja.formStatus);
                  const cond = ja.condition ?? a.condition;
                  const overdue = a.nextServiceDue && daysTo(a.nextServiceDue) < 0;
                  return [
                    <tr key={ja.id} className={overdue ? 'over' : undefined}>
                      <td>
                        <div className="anrow3">
                          <Link className="aico" to={`/assets/${a.id}`} title="Open the asset page" aria-label={`Open the ${a.name} asset page`}>
                            <Icon name="asset" />
                          </Link>
                          <div>
                            <Link className="asn2" to={`/assets/${a.id}`} title="Open asset">
                              <b>{a.name}</b>
                            </Link>
                            <small>{a.assetTag}</small>
                          </div>
                        </div>
                      </td>
                      <td>{a.category}</td>
                      <td>{a.location ?? ''}</td>
                      <td className="num">{a.lastServiceAt ? dmy(a.lastServiceAt) : '–'}</td>
                      <td>
                        <Due iso={a.nextServiceDue} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{interval(a.ppmIntervalDays)}</td>
                      <td>{cond ? <Cond c={cond} /> : <span className="muted">–</span>}</td>
                      <td className="nw">
                        {s.done ? (
                          <span className={`pfres ${s.fail ? 'fail' : 'pass'}`}>
                            <Icon name={s.fail ? 'x' : 'check'} />
                            {s.fail ? 'Failed' : 'Passed'}
                          </span>
                        ) : (
                          <span className="muted">Not done</span>
                        )}
                      </td>
                      <td className="r nw">
                        {!isQuote && (
                          <button
                            type="button"
                            className={s.done ? 'achip form' : 'achip form todo'}
                            disabled={!s.done}
                            title={s.done ? 'Open the certificate' : 'The engineer fills this in on the app'}
                            onClick={() => setCert(ja)}
                          >
                            <Icon name="shield" />
                            {s.done ? 'Certificate' : 'Not filled in'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="circ xs"
                          title="Remove from this job"
                          aria-label={`Remove ${a.name} from this job`}
                          onClick={() => remove(ja)}
                        >
                          <Icon name="x" />
                        </button>
                      </td>
                    </tr>,
                    <tr key={`${ja.id}n`} className="atn2">
                      <td colSpan={9}>
                        <input
                          key={ja.engineerNote ?? ''}
                          className="in anote"
                          defaultValue={ja.engineerNote ?? ''}
                          placeholder="Note on this asset for this job, optional"
                          aria-label={`Note on ${a.name}`}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v === (ja.engineerNote ?? '')) return;
                            note.mutate(
                              { assetId: ja.assetId, engineerNote: v || null },
                              { onError: (err) => toast(`Couldn't save the note: ${err.message}`, { warn: true }) },
                            );
                          }}
                        />
                      </td>
                    </tr>,
                  ];
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="docsempty">No assets match that search.</div>
        ))}
      {picking && (
        <AssetPicker
          job={job}
          busy={sync.isPending}
          onClose={() => {
            setPicking(false);
            if (!list.length) setOn(false);
          }}
          onSave={(ids) =>
            sync.mutate(ids, {
              onSuccess: () => {
                setPicking(false);
                toast(ids.length ? `${ids.length} asset${ids.length > 1 ? 's' : ''} on the job` : 'Assets taken off the job');
              },
              onError: (e) => toast(`Couldn't change the assets: ${e.message}`, { warn: true }),
            })
          }
        />
      )}
      {cert && (
        <PreviewLayer title={`${cert.asset.name} certificate`} onClose={() => setCert(null)}>
          <div className="row-r" style={{ marginBottom: 10 }}>
            <span className="grow" />
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                const el = document.querySelector<HTMLElement>('#pvLayer .worev .wodoc');
                if (el) printElement(el, certFileName(job, cert).replace(/\.pdf$/, ''));
              }}
            >
              <Icon name="down" />
              Print or save as PDF
            </button>
          </div>
          <div className="worev one">
            <JobCertificate job={job} ja={cert} />
          </div>
        </PreviewLayer>
      )}
    </section>
  );
}

/** Tick the site's assets for this job. */
function AssetPicker({
  job,
  busy,
  onClose,
  onSave,
}: {
  job: JobDetail;
  busy: boolean;
  onClose: () => void;
  onSave: (assetIds: number[]) => void;
}) {
  const site = useSite(job.site.id);
  const [ids, setIds] = useState(() => new Set((job.jobAssets ?? []).map((a) => a.assetId)));
  const [q, setQ] = useState('');
  const all = site.data?.assets ?? [];
  const term = q.trim().toLowerCase();
  const list = (term ? all.filter((a) => [a.name, a.assetTag, a.category, a.location].join(' ').toLowerCase().includes(term)) : all)
    .slice()
    .sort((a, b) => (a.nextServiceDue ?? '9').localeCompare(b.nextServiceDue ?? '9'));
  return (
    <Modal
      open
      title="Assets on this job"
      sub={`${job.site.name}: ${all.length} asset${all.length === 1 ? '' : 's'}, soonest service first`}
      onClose={onClose}
      bodyClass="ahb"
      footer={
        <>
          <span className="grow muted sm">{ids.size} ticked</span>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" disabled={busy || site.isPending} onClick={() => onSave([...ids])}>
            <Icon name="check" />
            Save
          </button>
        </>
      }
    >
      {all.length > 5 && (
        <label className="fsearch" style={{ marginBottom: 10 }}>
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the site's assets" autoFocus />
        </label>
      )}
      {site.isPending ? (
        <div className="docsempty">Loading the site&rsquo;s assets…</div>
      ) : site.isError ? (
        <div className="docsempty">Couldn&rsquo;t load the site&rsquo;s assets: {site.error.message}</div>
      ) : !all.length ? (
        <div className="docsempty">
          This site has no assets yet. Add them on the <Link to={`/sites/${job.site.id}`}>site page</Link>.
        </div>
      ) : list.length ? (
        <div className="docs">
          {list.map((a) => (
            <label key={a.id} className="rpar" style={{ cursor: 'pointer' }}>
              <span className="ack">
                <input
                  type="checkbox"
                  checked={ids.has(a.id)}
                  onChange={(e) =>
                    setIds((s) => {
                      const n = new Set(s);
                      if (e.target.checked) n.add(a.id);
                      else n.delete(a.id);
                      return n;
                    })
                  }
                />
                <span className="bx">
                  <Icon name="check" />
                </span>
              </span>
              <span className="grow">
                <b>{a.name}</b>
                <small>
                  {[a.assetTag, a.category, a.location].filter(Boolean).join(' · ')}
                </small>
              </span>
              <Due iso={a.nextServiceDue} />
            </label>
          ))}
        </div>
      ) : (
        <div className="docsempty">No assets match that search.</div>
      )}
    </Modal>
  );
}
