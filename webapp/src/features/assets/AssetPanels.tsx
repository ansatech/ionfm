import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ConfirmDelete } from '../../components/ui/ConfirmDelete';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PreviewLayer } from '../../components/ui/PreviewLayer';
import { useToast } from '../../components/ui/toastContext';
import { STATUS_BY_KEY } from '../jobs/jobMeta';
import { MAX_DOC_BYTES, readAsDataUrl, type RecordDocument } from '../records/documentsApi';
import { SearchField } from './AssetsPage';
import { dmy, photoUrl, type Asset, type AssetHistoryApi, type AssetJobApi, type AssetPhotoApi } from './assetModel';
import { useAssetDocMutations, useAssetDocs, usePhotoMutations, useUpdateAsset } from './assetsApi';

/** A photo or video on the asset. */
export type Photo = { id: number; src: string; name: string; kind: 'image' | 'video'; at: Date; by: string };
export const toPhoto = (assetId: number, p: AssetPhotoApi): Photo => ({
  id: p.id,
  src: photoUrl(assetId, p.id),
  name: p.name,
  kind: p.mimeType?.startsWith('video') ? 'video' : 'image',
  at: new Date(p.createdAt),
  by: `Uploaded by ${p.uploadedBy}`,
});

function Pager({ pg, pages, onPage }: { pg: number; pages: number; onPage: (n: number) => void }) {
  return (
    <div className="wshf">
      <div className="wpg">
        <button
          type="button"
          className="circ xs"
          disabled={!pg}
          aria-label="Previous page"
          onClick={() => onPage(pg - 1)}
        >
          ‹
        </button>
        <span className="num">
          Page {pg + 1} of {pages}
        </span>
        <button
          type="button"
          className="circ xs"
          disabled={pg >= pages - 1}
          aria-label="Next page"
          onClick={() => onPage(pg + 1)}
        >
          ›
        </button>
      </div>
      <span />
    </div>
  );
}

type HSort = { k: 'date' | 'job' | 'eng' | 'result'; d: 1 | -1 };

/** Service history: every service with its certificate. */
export function ServiceHistory({ H, onCert }: { H: AssetHistoryApi[]; onCert: (jobAssetId: number) => void }) {
  const navigate = useNavigate();
  const [o, setO] = useState<HSort>({ k: 'date', d: -1 });
  const [pg, setPg] = useState(0);
  const [ticked, setTicked] = useState<number[]>([]);
  const v = (i: number) => {
    const h = H[i];
    return o.k === 'date' ? +new Date(h.at) : o.k === 'job' ? h.jobNumber : o.k === 'eng' ? (h.by ?? '') : h.result;
  };
  const order = H.map((_, i) => i).sort((p, q) => {
    const A1 = v(p);
    const B1 = v(q);
    return (A1 < B1 ? -1 : A1 > B1 ? 1 : 0) * o.d;
  });
  const shown = order.slice(pg * 5, pg * 5 + 5);
  const pages = Math.ceil(H.length / 5);
  const sortBtn = (k: HSort['k'], l: string) => (
    <button
      type="button"
      className={o.k === k ? 'srt on' : 'srt '}
      onClick={() => {
        setPg(0);
        setO(o.k === k ? { k, d: o.d > 0 ? -1 : 1 } : { k, d: -1 });
      }}
    >
      {l}
      {o.k === k && <span>{o.d > 0 ? '↑' : '↓'}</span>}
    </button>
  );
  return (
    <section className="card njc">
      <div className="njch">
        <div>
          <h2>Service history</h2>
          <p>Every service with its certificate and photos.</p>
        </div>
      </div>
      {H.length ? (
        <>
          <div className="tw">
            <table className="ct">
              <thead>
                <tr>
                  <th className="lk1">
                    <span className="c-lk">
                      <input
                        type="checkbox"
                        aria-label="Select all"
                        checked={shown.length > 0 && shown.every((i) => ticked.includes(i))}
                        onChange={(e) =>
                          setTicked(
                            e.target.checked
                              ? [...new Set([...ticked, ...shown])]
                              : ticked.filter((i) => !shown.includes(i)),
                          )
                        }
                      />
                    </span>
                    {sortBtn('date', 'Date')}
                  </th>
                  <th>{sortBtn('job', 'Job')}</th>
                  <th>{sortBtn('eng', 'Engineer')}</th>
                  <th>{sortBtn('result', 'Result')}</th>
                  <th>Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((hi) => {
                  const h = H[hi];
                  const pass = h.result === 'Pass';
                  return (
                    <tr key={h.id} className={ticked.includes(hi) ? 'sel' : undefined}>
                      <td className="num lk1">
                        <span className="c-lk">
                          <input
                            type="checkbox"
                            aria-label="Select row"
                            checked={ticked.includes(hi)}
                            onChange={(e) =>
                              setTicked(e.target.checked ? [...ticked, hi] : ticked.filter((x) => x !== hi))
                            }
                          />
                        </span>
                        {dmy(new Date(h.at))}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="jlnk num"
                          title={`Open job ${h.jobNumber}`}
                          onClick={() => navigate(`/jobs/${h.jobNumber}`)}
                        >
                          {h.jobNumber}
                        </button>
                      </td>
                      <td>{h.by}</td>
                      <td>
                        <span className={pass ? 'pfres pass' : 'pfres fail'}>
                          <Icon name={pass ? 'check' : 'alert'} />
                          {pass ? 'Passed' : 'Remedials'}
                        </span>
                      </td>
                      <td className="muted">{h.notes}</td>
                      <td className="r nw">
                        <button type="button" className="achip form" onClick={() => onCert(h.id)}>
                          <Icon name="shield" />
                          Certificate
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {H.length > 5 && <Pager pg={pg} pages={pages} onPage={setPg} />}
        </>
      ) : (
        <div className="docsempty">No services recorded yet.</div>
      )}
    </section>
  );
}

/** Jobs for the asset, newest first. */
export function AssetJobs({ jobs }: { jobs: AssetJobApi[] }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [asc, setAsc] = useState(false);
  const [pg, setPg] = useState(0);
  const rows0 = [...jobs].sort((x, y) => +new Date(y.date) - +new Date(x.date));
  const ql = q.trim().toLowerCase();
  let rows = ql
    ? rows0.filter((r) =>
        [r.jobNumber, r.name, r.description ?? '', STATUS_BY_KEY[r.status]?.label ?? '', dmy(new Date(r.date))]
          .join(' ')
          .toLowerCase()
          .includes(ql),
      )
    : rows0;
  if (asc) rows = rows.slice().reverse();
  const pages = Math.ceil(rows.length / 5);
  const jp = Math.min(pg, Math.max(0, pages - 1));
  return (
    <section className="card njc apjc">
      <div className="njch">
        <div>
          <h2>Jobs</h2>
          <p>
            {rows0.length
              ? `${rows0.length} job${rows0.length > 1 ? 's' : ''} for this asset.`
              : 'No jobs for this asset yet.'}
          </p>
        </div>
        {rows0.length > 1 && (
          <SearchField
            className="apjs"
            value={q}
            onChange={(v) => {
              setQ(v);
              setPg(0);
            }}
          />
        )}
      </div>
      {rows.length ? (
        <>
          <div className="tw">
            <table className="ct shtab apjt">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="srt on" onClick={() => setAsc(!asc)}>
                      Date<span>{asc ? '↑' : '↓'}</span>
                    </button>
                  </th>
                  <th>Job</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.slice(jp * 5, jp * 5 + 5).map((r) => {
                  const c = STATUS_BY_KEY[r.status];
                  return (
                    <tr key={r.jobNumber} onClick={() => navigate(`/jobs/${r.jobNumber}`)}>
                      <td className="num b">{dmy(new Date(r.date))}</td>
                      <td>
                        <b>
                          <span className="num">{r.jobNumber}</span> {r.name}
                        </b>
                        {r.description && <small className="muted">{r.description}</small>}
                      </td>
                      <td>
                        {c && (
                          <span className="och" style={{ background: c.bg, color: c.ink }}>
                            <i style={{ background: c.c }} />
                            {c.label}
                          </span>
                        )}
                      </td>
                      <td className="r wshc">›</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages > 1 && <Pager pg={jp} pages={pages} onPage={setPg} />}
        </>
      ) : ql ? (
        <div className="docsempty">No jobs match.</div>
      ) : null}
    </section>
  );
}

const ADTAGS = ['Manual', 'Drawing', 'Warranty', 'Certificate', 'Risk assessment', 'Other'];
/** The type a file name suggests. */
const tagOf = (name: string) =>
  /manual|o&m/i.test(name)
    ? 'Manual'
    : /warrant/i.test(name)
      ? 'Warranty'
      : /draw|diagram|plan/i.test(name)
        ? 'Drawing'
        : /cert/i.test(name)
          ? 'Certificate'
          : 'Other';

/** Documents: manuals, drawings and warranty, each optionally shown to the engineer. */
export function AssetDocs({ assetId }: { assetId: number }) {
  const toast = useToast();
  const docs = useAssetDocs(assetId);
  const { add, update, remove } = useAssetDocMutations(assetId);
  const L = docs.data ?? [];
  const [names, setNames] = useState<Record<number, string>>({});
  const [prev, setPrev] = useState<RecordDocument | null>(null);
  const [del, setDel] = useState<RecordDocument | null>(null);
  const [uploading, setUploading] = useState(0);
  const n = L.filter((d) => d.visibleToEngineers).length;
  const patch = (
    d: RecordDocument,
    p: { name?: string; category?: string; visibleToEngineers?: boolean },
    msg: string,
  ) =>
    update.mutate(
      { docId: d.id, patch: p },
      {
        onSuccess: () => toast(msg),
        onError: (e) => toast(`Couldn't save: ${(e as Error).message}`, { warn: true }),
      },
    );
  const upload = async (files: File[]) => {
    const big = files.filter((f) => f.size > MAX_DOC_BYTES);
    if (big.length) toast(`${big.map((f) => f.name).join(', ')} is over 10 MB, so it wasn't added`, { warn: true });
    const ok = files.filter((f) => f.size <= MAX_DOC_BYTES);
    if (!ok.length) return;
    setUploading((x) => x + ok.length);
    let added = 0;
    for (const f of ok) {
      try {
        const dataUrl = await readAsDataUrl(f);
        await add.mutateAsync({
          name: f.name,
          mimeType: f.type || undefined,
          dataUrl,
          category: tagOf(f.name),
          visibleToEngineers: true,
        });
        added++;
      } catch (e) {
        toast(`Couldn't add ${f.name}: ${(e as Error).message}`, { warn: true });
      } finally {
        setUploading((x) => x - 1);
      }
    }
    if (added)
      toast(
        `${added} document${added > 1 ? 's' : ''} added. Engineers can see ${added > 1 ? 'them' : 'it'} in the app`,
      );
  };
  return (
    <section className="card njc apdc">
      <div className="njch">
        <div>
          <h2>Documents</h2>
          <p>
            {L.length
              ? `Manuals, drawings and warranty. ${n} of ${L.length} show to the engineer on every job for this asset.`
              : 'Manuals, drawings, warranty. Tick Engineer and it shows in the app on every job for this asset.'}
          </p>
        </div>
        <span className="grow" />
        <label className={uploading ? 'btn sm go dis' : 'btn sm go'}>
          <Icon name="plus" />
          {uploading ? 'Uploading…' : 'Upload'}
          <input
            type="file"
            hidden
            multiple
            disabled={uploading > 0}
            onChange={(e) => {
              const fs = [...(e.target.files ?? [])];
              e.target.value = '';
              void upload(fs);
            }}
          />
        </label>
      </div>
      {docs.isLoading ? (
        <div className="docsempty">Loading documents…</div>
      ) : L.length ? (
        <div className="adl">
          {L.map((d) => (
            <div key={d.id} className="adr">
              <button
                type="button"
                className="dicon xs"
                title="Preview"
                aria-label={`Preview ${d.name}`}
                onClick={() => setPrev(d)}
              >
                <Icon name="doc" />
              </button>
              <div className="adn">
                <input
                  className="adni"
                  aria-label="File name"
                  value={names[d.id] ?? d.name}
                  onChange={(e) => setNames((x) => ({ ...x, [d.id]: e.target.value }))}
                  onBlur={() => {
                    const v = (names[d.id] ?? d.name).trim();
                    setNames(({ [d.id]: _, ...rest }) => rest);
                    if (!v || v === d.name) return;
                    patch(d, { name: v }, 'Renamed');
                  }}
                />
                <small>
                  <select
                    className="adtag"
                    aria-label="Type"
                    value={ADTAGS.includes(d.category) ? d.category : 'Other'}
                    onChange={(e) => patch(d, { category: e.target.value }, 'Saved')}
                  >
                    {ADTAGS.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>{' '}
                  · {dmy(new Date(d.createdAt))} · {d.uploadedBy}
                </small>
              </div>
              <label className="rctg" title="Show to the engineer in the app">
                <input
                  type="checkbox"
                  checked={d.visibleToEngineers}
                  onChange={(e) =>
                    patch(
                      d,
                      { visibleToEngineers: e.target.checked },
                      e.target.checked ? 'Engineers can see this on jobs for the asset' : 'Hidden from engineers',
                    )
                  }
                />
                <i />
                <span>Engineer</span>
              </label>
              <button
                type="button"
                className="circ xs"
                title="Download"
                aria-label={`Download ${d.name}`}
                onClick={() => {
                  if (!d.dataUrl) return toast('There is no file behind this document', { warn: true });
                  const l = document.createElement('a');
                  l.href = d.dataUrl;
                  l.download = d.name;
                  l.click();
                  toast('Downloaded');
                }}
              >
                <Icon name="down" />
              </button>
              <button
                type="button"
                className="circ xs"
                title="Delete"
                aria-label={`Delete ${d.name}`}
                onClick={() => setDel(d)}
              >
                <Icon name="x" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="docsempty">No documents on this asset yet.</div>
      )}
      {prev && (
        <PreviewLayer title={prev.name} onClose={() => setPrev(null)}>
          {prev.dataUrl && /^data:image/.test(prev.dataUrl) ? (
            <img src={prev.dataUrl} alt="" />
          ) : prev.dataUrl && /^data:application\/pdf/.test(prev.dataUrl) ? (
            <iframe title={prev.name} src={prev.dataUrl} style={{ width: '100%', height: '80vh', border: 0 }} />
          ) : (
            <div className="docsempty">
              {prev.name}
              <br />
              <small>No preview for this file. Download it to open it.</small>
            </div>
          )}
        </PreviewLayer>
      )}
      {del && (
        <ConfirmDelete
          title="Delete document?"
          what={del.name}
          note={
            del.visibleToEngineers
              ? 'Engineers will no longer see it on jobs for this asset.'
              : 'This cannot be undone.'
          }
          onCancel={() => setDel(null)}
          onConfirm={() => {
            const d = del;
            setDel(null);
            remove.mutate(d.id, {
              onSuccess: () => toast('Deleted'),
              onError: (e) => toast(`Couldn't delete: ${(e as Error).message}`, { warn: true }),
            });
          }}
        />
      )}
    </section>
  );
}

/** Photos and videos strip: set the main photo, download, delete, upload. */
export function AssetPhotos({
  a,
  photos,
  mainId,
  onOpen,
}: {
  a: Asset;
  photos: Photo[];
  mainId: number | null;
  onOpen: (i: number) => void;
}) {
  const toast = useToast();
  const strip = useRef<HTMLDivElement>(null);
  const { add, remove } = usePhotoMutations(a.id);
  const setMainPhoto = useUpdateAsset(a.id);
  const [del, setDel] = useState<number | null>(null);
  const scroll = (n: number) =>
    strip.current?.scrollBy({ left: n * Math.max(300, strip.current.clientWidth * 0.8), behavior: 'smooth' });
  const upload = async (files: File[]) => {
    const big = files.filter((f) => f.size > MAX_DOC_BYTES);
    if (big.length) toast(`${big.map((f) => f.name).join(', ')} is over 10 MB, so it wasn't added`, { warn: true });
    const ok = files.filter((f) => f.size <= MAX_DOC_BYTES);
    if (!ok.length) return;
    try {
      const body = await Promise.all(
        ok.map(async (f) => ({ name: f.name, mimeType: f.type || undefined, dataUrl: await readAsDataUrl(f) })),
      );
      await add.mutateAsync(body);
      toast(`${ok.length} file${ok.length > 1 ? 's' : ''} added to ${a.name} ${a.no}`);
    } catch (e) {
      toast(`Couldn't add the files: ${(e as Error).message}`, { warn: true });
    }
  };
  const download = (m: Photo, i: number) => {
    const l = document.createElement('a');
    l.href = m.src;
    l.download = m.name || `${a.no} ${m.kind === 'video' ? 'video' : 'photo'} ${i + 1}`;
    l.click();
    toast('Downloaded');
  };
  return (
    <section className="card njc apphc">
      <div className="njch">
        <div>
          <h2>Photos and videos</h2>
          <p>
            {photos.length
              ? `${photos.length} on this asset, newest first. Hover for options.`
              : 'None yet. Engineers add them from the app, or upload here.'}
          </p>
        </div>
        <span className="grow" />
        {photos.length > 4 && (
          <>
            <button type="button" className="circ sm" aria-label="Scroll photos left" onClick={() => scroll(-1)}>
              ‹
            </button>
            <button type="button" className="circ sm" aria-label="Scroll photos right" onClick={() => scroll(1)}>
              ›
            </button>
          </>
        )}
        <label className={add.isPending ? 'btn sm go dis' : 'btn sm go'}>
          <Icon name="plus" />
          {add.isPending ? 'Uploading…' : 'Upload'}
          <input
            type="file"
            hidden
            multiple
            accept="image/*,video/*"
            disabled={add.isPending}
            onChange={(e) => {
              const fs = [...(e.target.files ?? [])];
              e.target.value = '';
              void upload(fs);
            }}
          />
        </label>
      </div>
      {photos.length ? (
        <div className="apstrip" ref={strip}>
          {photos.map((m, i) => {
            const isMain = m.id === mainId;
            return (
              <figure key={m.id} className={isMain ? 'apit main' : 'apit'}>
                <button type="button" className="apim" aria-label={`Open photo ${i + 1}`} onClick={() => onOpen(i)}>
                  {m.kind === 'video' ? (
                    <>
                      <video src={m.src} muted preload="metadata" />
                      <span className="apvid">Video</span>
                    </>
                  ) : (
                    <img src={m.src} alt="" loading="lazy" />
                  )}
                </button>
                {isMain && <span className="apmainb">Main photo</span>}
                <span className="apacts">
                  {m.kind !== 'video' && !isMain && (
                    <button
                      type="button"
                      className="apset"
                      onClick={() =>
                        setMainPhoto.mutate(
                          { mainPhotoId: m.id },
                          {
                            onSuccess: () => toast('Main photo changed. It shows on the asset, the job and in the app'),
                            onError: (e) => toast(`Couldn't change it: ${(e as Error).message}`, { warn: true }),
                          },
                        )
                      }
                    >
                      Set as main
                    </button>
                  )}
                  <button
                    type="button"
                    className="circ xs"
                    title="Download"
                    aria-label={`Download photo ${i + 1}`}
                    onClick={() => download(m, i)}
                  >
                    <Icon name="down" />
                  </button>
                  <button
                    type="button"
                    className="circ xs"
                    title="Delete"
                    aria-label={`Delete photo ${i + 1}`}
                    onClick={() => setDel(i)}
                  >
                    <Icon name="x" />
                  </button>
                </span>
                <figcaption>
                  {m.by}, {dmy(m.at)}
                </figcaption>
              </figure>
            );
          })}
        </div>
      ) : (
        <div className="docsempty">No photos or videos yet.</div>
      )}
      {del !== null && photos[del] && (
        <ConfirmDelete
          title="Delete photo?"
          what={`${photos[del].kind === 'video' ? 'Video' : 'Photo'} ${del + 1} on ${a.name} ${a.no}`}
          note="This cannot be undone."
          onCancel={() => setDel(null)}
          onConfirm={() => {
            const m = photos[del];
            setDel(null);
            remove.mutate(m.id, {
              onSuccess: () => toast('Deleted'),
              onError: (e) => toast(`Couldn't delete: ${(e as Error).message}`, { warn: true }),
            });
          }}
        />
      )}
    </section>
  );
}

/** One photo, large, with previous and next (photoBox). */
export function PhotoBox({
  a,
  photos,
  i,
  onNav,
  onClose,
}: {
  a: Asset;
  photos: Photo[];
  i: number;
  onNav: (i: number) => void;
  onClose: () => void;
}) {
  const m = photos[i];
  if (!m) return null;
  return (
    <Modal
      open
      title={`${a.name} ${a.no} - Photo ${i + 1} of ${photos.length}`}
      onClose={onClose}
      className="prev"
      bodyClass="pvb phbx"
      footer={
        <>
          <small className="muted">
            {m.by}, {dmy(m.at)}
          </small>
          <span className="grow" />
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const b = await (await fetch(m.src, { credentials: 'include' })).blob();
              const ext = (b.type.split('/')[1] || 'jpg').replace('svg+xml', 'svg').replace('jpeg', 'jpg');
              const l = document.createElement('a');
              l.href = URL.createObjectURL(b);
              l.download = `${a.name} ${a.no} - Photo ${i + 1}.${ext}`;
              l.click();
              setTimeout(() => URL.revokeObjectURL(l.href), 0);
            }}
          >
            <Icon name="down" />
            Download
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {i > 0 && (
        <button type="button" className="circ phnav l" aria-label="Previous" onClick={() => onNav(i - 1)}>
          ‹
        </button>
      )}
      {m.kind === 'video' ? <video src={m.src} controls /> : <img src={m.src} alt="" />}
      {i < photos.length - 1 && (
        <button type="button" className="circ phnav r" aria-label="Next" onClick={() => onNav(i + 1)}>
          ›
        </button>
      )}
    </Modal>
  );
}
