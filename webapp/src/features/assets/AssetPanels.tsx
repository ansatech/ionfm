import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ConfirmDelete } from '../../components/ui/ConfirmDelete';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PreviewLayer } from '../../components/ui/PreviewLayer';
import { useToast } from '../../components/ui/toastContext';
import { SearchField } from './AssetsPage';
import type { Photo } from './assetText';
import { D, INVOICED_CHIP, dmy, type Asset, type AssetDoc, type AssetJobRow, type Chip } from './assetSample';
import { ME } from '../pos/poData';

const ChipSpan = ({ c }: { c: Chip }) => (
  <span className="och" style={{ background: c.bg, color: c.ink }}>
    <i style={{ background: c.c }} />
    {c.l}
  </span>
);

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

/** Service history: every service with its certificate and photos. */
export function ServiceHistory({ a, onCert }: { a: Asset; onCert: (hi: number) => void }) {
  const navigate = useNavigate();
  const [o, setO] = useState<HSort>({ k: 'date', d: -1 });
  const [pg, setPg] = useState(0);
  const [ticked, setTicked] = useState<number[]>([]);
  const H = a.history;
  const v = (i: number) => {
    const h = H[i];
    return o.k === 'date' ? +D(h.date) : o.k === 'job' ? h.job : o.k === 'eng' ? h.eng : h.result;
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
                    <tr key={hi} className={ticked.includes(hi) ? 'sel' : undefined}>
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
                        {dmy(h.date)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="jlnk num"
                          title={`Open job ${h.job}`}
                          onClick={() => navigate(`/jobs/${h.job}`)}
                        >
                          {h.job}
                        </button>
                      </td>
                      <td>{h.eng}</td>
                      <td>
                        <span className={pass ? 'pfres pass' : 'pfres fail'}>
                          <Icon name={pass ? 'check' : 'alert'} />
                          {pass ? 'Passed' : 'Remedials'}
                        </span>
                      </td>
                      <td className="muted">{h.notes}</td>
                      <td className="r nw">
                        {h.media > 0 && (
                          <span className="aphc">
                            <Icon name="eye" />
                            {h.media}
                          </span>
                        )}
                        <button type="button" className="achip form" onClick={() => onCert(hi)}>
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

/** Jobs for the asset: its real jobs and past services, newest first. */
export function AssetJobs({ a, extra }: { a: Asset; extra: AssetJobRow[] }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [asc, setAsc] = useState(false);
  const [pg, setPg] = useState(0);
  const rows0 = [...extra, ...a.rows];
  const ql = q.trim().toLowerCase();
  const text = (r: AssetJobRow) =>
    r.title !== undefined
      ? `${r.title} ${r.sub ?? ''} ${r.chip?.l ?? ''}`
      : `${a.history[r.hist ?? 0].eng} ${a.history[r.hist ?? 0].result} ${a.history[r.hist ?? 0].notes}`;
  let rows = ql ? rows0.filter((r) => [r.no, text(r), dmy(r.d)].join(' ').toLowerCase().includes(ql)) : rows0;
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
                  if (r.title !== undefined && r.chip) {
                    return (
                      <tr key={'j' + r.no} onClick={() => navigate(`/jobs/${r.no}`)}>
                        <td className="num b">{dmy(r.d)}</td>
                        <td>
                          <b>
                            <span className="num">{r.no}</span> {r.title}
                          </b>
                          <small className="muted">{r.sub}</small>
                        </td>
                        <td>
                          <ChipSpan c={r.chip} />
                        </td>
                        <td className="r wshc">›</td>
                      </tr>
                    );
                  }
                  const h = a.history[r.hist ?? 0];
                  return (
                    <tr key={'h' + r.no} onClick={() => navigate(`/jobs/${h.job}`)}>
                      <td className="num b">{dmy(r.d)}</td>
                      <td>
                        <b>
                          <span className="num">{h.job}</span> {a.freq} service
                        </b>
                        <small className="muted">
                          {h.eng}, {h.result}
                        </small>
                      </td>
                      <td>
                        <ChipSpan c={INVOICED_CHIP} />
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
type Doc = AssetDoc & { src?: string };

/** Documents: manuals, drawings and warranty, each optionally shown to the engineer. */
export function AssetDocs({ a }: { a: Asset }) {
  const toast = useToast();
  const [L, setL] = useState<Doc[]>(a.docs);
  const [names, setNames] = useState<string[]>(a.docs.map((d) => d.name));
  const [prev, setPrev] = useState<Doc | null>(null);
  const [del, setDel] = useState<Doc | null>(null);
  const n = L.filter((d) => d.eng).length;
  const patch = (i: number, p: Partial<Doc>) => setL((x) => x.map((d, j) => (j === i ? { ...d, ...p } : d)));
  const upload = (files: FileList | null) => {
    const fs = [...(files ?? [])];
    if (!fs.length) return;
    Promise.all(
      fs.map(
        (f) =>
          new Promise<Doc>((res) => {
            const r = new FileReader();
            r.onload = () =>
              res({
                name: f.name,
                tag: /manual|o&m/i.test(f.name)
                  ? 'Manual'
                  : /warrant/i.test(f.name)
                    ? 'Warranty'
                    : /draw|diagram|plan/i.test(f.name)
                      ? 'Drawing'
                      : /cert/i.test(f.name)
                        ? 'Certificate'
                        : 'Other',
                at: '2026-11-02',
                by: ME,
                eng: true,
                src: String(r.result),
              });
            r.readAsDataURL(f);
          }),
      ),
    ).then((added) => {
      setL((x) => [...x, ...added]);
      setNames((x) => [...x, ...added.map((d) => d.name)]);
      toast(
        `${added.length} document${added.length > 1 ? 's' : ''} added. Engineers can see ${added.length > 1 ? 'them' : 'it'} in the app`,
      );
    });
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
        <label className="btn sm go">
          <Icon name="plus" />
          Upload
          <input type="file" hidden multiple onChange={(e) => upload(e.target.files)} />
        </label>
      </div>
      {L.length ? (
        <div className="adl">
          {L.map((d, i) => (
            <div key={i} className="adr">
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
                  value={names[i] ?? d.name}
                  onChange={(e) => setNames((x) => x.map((v, j) => (j === i ? e.target.value : v)))}
                  onBlur={() => {
                    const v = (names[i] ?? '').trim();
                    if (!v) return setNames((x) => x.map((s, j) => (j === i ? d.name : s)));
                    if (v === d.name) return;
                    patch(i, { name: v });
                    toast('Renamed');
                  }}
                />
                <small>
                  <select
                    className="adtag"
                    aria-label="Type"
                    value={d.tag}
                    onChange={(e) => {
                      patch(i, { tag: e.target.value });
                      toast('Saved');
                    }}
                  >
                    {ADTAGS.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>{' '}
                  · {dmy(d.at)} · {d.by}
                </small>
              </div>
              <label className="rctg" title="Show to the engineer in the app">
                <input
                  type="checkbox"
                  checked={d.eng}
                  onChange={(e) => {
                    patch(i, { eng: e.target.checked });
                    toast(e.target.checked ? 'Engineers can see this on jobs for the asset' : 'Hidden from engineers');
                  }}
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
                  if (!d.src)
                    return toast(
                      'This one is demo data, so there is no file behind it. Uploaded files download normally',
                      { warn: true },
                    );
                  const l = document.createElement('a');
                  l.href = d.src;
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
          {prev.src && /^data:image/.test(prev.src) ? (
            <img src={prev.src} alt="" />
          ) : (
            <div className="docsempty">
              {prev.name}
              <br />
              <small>No preview for this file in the prototype.</small>
            </div>
          )}
        </PreviewLayer>
      )}
      {del && (
        <ConfirmDelete
          title="Delete document?"
          what={del.name}
          note={del.eng ? 'Engineers will no longer see it on jobs for this asset.' : 'This cannot be undone.'}
          onCancel={() => setDel(null)}
          onConfirm={() => {
            const i = L.indexOf(del);
            setL((x) => x.filter((d) => d !== del));
            setNames((x) => x.filter((_, j) => j !== i));
            setDel(null);
            toast('Deleted');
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
  setPhotos,
  main,
  setMain,
  onOpen,
}: {
  a: Asset;
  photos: Photo[];
  setPhotos: (p: Photo[]) => void;
  main: Photo | null;
  setMain: (p: Photo | null) => void;
  onOpen: (i: number) => void;
}) {
  const toast = useToast();
  const strip = useRef<HTMLDivElement>(null);
  const [del, setDel] = useState<number | null>(null);
  const scroll = (n: number) =>
    strip.current?.scrollBy({ left: n * Math.max(300, strip.current.clientWidth * 0.8), behavior: 'smooth' });
  const upload = (files: FileList | null) => {
    const fs = [...(files ?? [])];
    if (!fs.length) return;
    Promise.all(
      fs.map(
        (f) =>
          new Promise<Photo>((res) => {
            const r = new FileReader();
            r.onload = () =>
              res({
                src: String(r.result),
                kind: /^video/.test(f.type) ? 'video' : 'image',
                job: null,
                at: '2026-11-02',
                by: `Uploaded by ${ME}`,
              });
            r.readAsDataURL(f);
          }),
      ),
    ).then((added) => {
      setPhotos([...added.reverse(), ...photos]);
      if (!main) setMain(added.find((p) => p.kind === 'image') ?? null);
      toast(`${added.length} file${added.length > 1 ? 's' : ''} added to ${a.name} ${a.no}`);
    });
  };
  const download = (m: Photo, i: number) => {
    const l = document.createElement('a');
    l.href = m.src;
    const ext = (/^data:image\/(\w+)/.exec(m.src)?.[1] ?? 'jpg').replace('jpeg', 'jpg');
    l.download = `${a.no} ${m.kind === 'video' ? 'video' : 'photo'} ${i + 1}.${m.kind === 'video' ? 'mp4' : ext}`;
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
        <label className="btn sm go">
          <Icon name="plus" />
          Upload
          <input type="file" hidden multiple accept="image/*,video/*" onChange={(e) => upload(e.target.files)} />
        </label>
      </div>
      {photos.length ? (
        <div className="apstrip" ref={strip}>
          {photos.map((m, i) => {
            const isMain = m === main;
            return (
              <figure key={i} className={isMain ? 'apit main' : 'apit'}>
                <button type="button" className="apim" aria-label={`Open photo ${i + 1}`} onClick={() => onOpen(i)}>
                  {m.kind === 'video' ? (
                    <>
                      <video src={m.src} muted />
                      <span className="apvid">Video</span>
                    </>
                  ) : (
                    <img src={m.src} alt="" />
                  )}
                </button>
                {isMain && <span className="apmainb">Main photo</span>}
                <span className="apacts">
                  {m.kind !== 'video' && !isMain && (
                    <button
                      type="button"
                      className="apset"
                      onClick={() => {
                        setMain(m);
                        toast('Main photo changed. It shows on the asset, the job and in the app');
                      }}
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
                  {m.job ? 'Job ' + m.job : (m.by ?? 'Uploaded')}
                  {m.at ? ', ' + dmy(m.at) : ''}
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
          note={
            photos[del].job
              ? `It was added on job ${photos[del].job}. The copy on that job's report stays.`
              : 'This cannot be undone.'
          }
          onCancel={() => setDel(null)}
          onConfirm={() => {
            const m = photos[del];
            const rest = photos.filter((_, j) => j !== del);
            setPhotos(rest);
            if (m === main) setMain(rest.find((p) => p.kind !== 'video') ?? null);
            setDel(null);
            toast('Deleted');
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
            {m.job ? 'Job ' + m.job : ''}
            {m.at ? ', ' + dmy(m.at) : ''}
          </small>
          <span className="grow" />
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const b = await (await fetch(m.src)).blob();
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

/** "Create quote" / "Quote the remedials": which documents go with the quote (qaAsk). */
export function QuoteAsk({
  a,
  rem,
  onClose,
  onStart,
}: {
  a: Asset;
  rem: boolean;
  onClose: () => void;
  onStart: (certs: number) => void;
}) {
  const h = a.history[0];
  const [cert, setCert] = useState(true);
  return (
    <Modal
      open
      title={rem ? 'Quote the remedials' : 'Create quote'}
      onClose={onClose}
      className="qamodal"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={() => onStart(cert && h ? 1 : 0)}>
            <Icon name="doc" />
            Start quote
          </button>
        </>
      }
    >
      <p className="muted sm" style={{ margin: '0 0 12px' }}>
        {a.name} {a.no}. Anything ticked goes into the quote&apos;s documents, ready to attach to the email.
      </p>
      {h && (
        <label className="qarow">
          <span className="ack">
            <input type="checkbox" checked={cert} onChange={(e) => setCert(e.target.checked)} />
            <span className="bx">
              <Icon name="check" />
            </span>
          </span>
          <span>
            <b>Latest certificate</b>
            <small>
              {h.result === 'Pass' ? 'Passed' : 'Failed'} on {dmy(h.date)}, job {h.job}, {h.eng}
            </small>
          </span>
        </label>
      )}
      <p className="muted sm" style={{ margin: '10px 0 0' }}>
        No job card on file for this asset yet.
      </p>
    </Modal>
  );
}
