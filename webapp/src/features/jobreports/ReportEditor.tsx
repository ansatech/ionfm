import { Fragment, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ConfirmDelete } from '../../components/ui/ConfirmDelete';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PreviewLayer } from '../../components/ui/PreviewLayer';
import { useToast } from '../../components/ui/toastContext';
import { pdfDataUrl } from '../../lib/textPdf';
import { useContacts, type RecordContact } from '../clients/clientsApi';
import { STATUSES, STATUS_BY_KEY, SUB_STATUS } from '../jobs/jobMeta';
import { JOB_TYPES } from '../jobs/jobMeta';
import { useUpdateJob, type JobAssetDetail, type JobAttachment, type JobDetail, type JobVisitDetail } from '../jobs/job/jobApi';
import { JobDocPreview } from '../jobs/job/invoice/InvoiceParts';
import { JobCertificate, certFileName, certOf, certPdf } from '../jobs/job/assets/jobCertificate';
import { MailCompose } from '../mail/MailCompose';
import { fileToDataUrl, type EmailPayload, type MailAtt } from '../mail/mailTypes';
import { fnMails, roleWho } from '../mail/roles';
import { useDeleteJobDocument, useUploadJobDocument } from '../jobs/job/docs/docsApi';
import type { JobStatus } from '../../types/api';
import { JobCardDocument } from './JobCardDocument';
import { cardFileName, downloadJobCard, fullDate, isQuote, jobCardDataUrl, realRef, sheetOf, siteLine } from './jobCard';
import {
  cardData,
  initReport,
  isMedia,
  isReportDoc,
  masterVisits,
  servicedAssets,
  type CardContacts,
  type ReportRef,
  type ReportState,
} from './reportModel';
import { useSaveReport } from './reportsApi';

/** Reports being checked, kept while the page is open so switching between them keeps the edits. */
const DRAFTS = new Map<string, ReportState>();

const OUTCOME: Record<string, [string, string, string]> = {
  Booked: ['#3D7CC0', '#E3EEF8', '#24527F'],
  'On site': ['#8EC044', '#EEF6E2', '#3F6614'],
  Completed: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  'Parts required': ['#E39B2D', '#FFF2DD', '#8A5208'],
  'No access': ['#D64545', '#FCEBEA', '#A92F2F'],
};
/** A visit outcome chip (the prototype's ochip). */
export function OutcomeChip({ o }: { o: string }) {
  const c = OUTCOME[o] ?? OUTCOME.Completed;
  return (
    <span className="och" style={{ background: c[1], color: c[2] }}>
      <i style={{ background: c[0] }} />
      {o}
    </span>
  );
}

const phoneOf = (c: RecordContact | null | undefined) => (c ? { name: c.name, phone: c.phone ?? '' } : null);

/** The client and site contacts for the job card. */
function useCardContacts(job: JobDetail) {
  const client = useContacts('client', job.client.id).data ?? [];
  const site = useContacts('site', job.site.id).data ?? [];
  const cc = roleWho(client, 'Job cards').main ?? client[0] ?? null;
  const contacts: CardContacts = { clientContact: phoneOf(cc), siteContact: phoneOf(site[0]) };
  return { client, contacts };
}

type Mail = { master: boolean; fileName: string; pdf: string; card: ReturnType<typeof cardData>; certs: MailAtt[] };

/**
 * One job report to check and send (the prototype's repEditor): works, times, assets, photos and
 * documents on the left, the job card as it will look on the right.
 */
export function ReportEditor({
  job,
  rf,
  jointCount,
  onSplit,
  onJoin,
  onSaved,
}: {
  job: JobDetail;
  rf: ReportRef;
  /** How many of our engineers have a report that day. */
  jointCount: number;
  onSplit: () => void;
  onJoin: () => void;
  onSaved: (r: { sent: boolean; to?: string }) => void;
}) {
  const toast = useToast();
  const save = useSaveReport();
  const updateJob = useUpdateJob();
  const addDoc = useUploadJobDocument(job.id);
  const delDoc = useDeleteJobDocument(job.id);
  const { client: clientContacts, contacts } = useCardContacts(job);
  const visits = rf.visitIds
    .map((id) => job.visits.find((v) => v.id === id))
    .filter((v): v is JobVisitDetail => !!v);
  const [R, setR0] = useState<ReportState>(() => DRAFTS.get(rf.key) ?? initReport(job, visits, rf.date));
  const setR = (f: (r: ReportState) => ReportState) =>
    setR0((r) => {
      const next = f(r);
      DRAFTS.set(rf.key, next);
      return next;
    });
  const [stOpen, setStOpen] = useState(false);
  const [view, setView] = useState<JobAttachment | null>(null);
  const [cert, setCert] = useState<JobAssetDetail | null>(null);
  const [del, setDel] = useState<JobAttachment | null>(null);
  const [master, setMaster] = useState(false);
  const [mail, setMail] = useState<Mail | null>(null);
  const [busy, setBusy] = useState(false);
  const phRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);

  const q = isQuote(job);
  const site = job.site as { id: number; name: string; address?: string | null; postcode?: string | null };
  const media = (job.attachments ?? []).filter(isMedia);
  const docs = (job.attachments ?? []).filter(isReportDoc);
  const assets = servicedAssets(job);
  const allMaster = masterVisits(job);
  const days = new Set(allMaster.map((v) => v.date)).size;
  const fileName = cardFileName(job, rf.date, rf.split ? visits[0]?.engineer.name : undefined);
  const card = cardData(job, visits, R, contacts);
  const noSigs = visits.every((v) => !v.customerSigUrl);
  const cc = roleWho(clientContacts, 'Job cards').main ?? clientContacts[0] ?? null;
  const st = STATUS_BY_KEY[job.status];
  const sub = job.subStatus ? SUB_STATUS[job.subStatus] : undefined;
  const ref = realRef(job.orderRef);

  const toggle = (k: 'ph' | 'as' | 'docs', id: number, on: boolean) =>
    setR((r) => {
      const s = new Set(r[k]);
      if (on) s.add(id);
      else s.delete(id);
      return { ...r, [k]: s };
    });

  /** The visits' checked times and notes, as the API takes them. */
  const visitPatch = () =>
    visits.map((v) => {
      const t = R.times[v.id] ?? { trav: '', arr: '', left: '' };
      return {
        id: v.id,
        ...(t.trav ? { travelStartedAt: t.trav } : {}),
        ...(t.arr ? { arrivedAt: t.arr } : {}),
        ...(t.left ? { leftAt: t.left } : {}),
        workCarriedOut: R.notes[v.id] ?? '',
      };
    });
  const timesOk = () => {
    for (const v of visits) {
      const t = R.times[v.id];
      if (t?.arr && t.left && t.left < t.arr) {
        toast(`${v.engineer.name} can't leave before arriving`, { warn: true });
        return false;
      }
    }
    return true;
  };

  /** The certificates of the assets on the report, to attach. */
  const certAtts = (): MailAtt[] =>
    assets
      .filter((a) => R.as.has(a.id))
      .map((a) => ({
        name: certFileName(job, a),
        dataUrl: pdfDataUrl(certPdf(certOf(job, a))),
        preview: () => <JobCertificate job={job} ja={a} />,
      }));

  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong', { warn: true });
    } finally {
      setBusy(false);
    }
  };

  const doSave = () =>
    run(async () => {
      if (!timesOk()) return;
      const pdf = await jobCardDataUrl(card);
      await save.mutateAsync({ jobId: job.id, visits: visitPatch(), fileName, reportKey: rf.key, pdfDataUrl: pdf });
      DRAFTS.delete(rf.key);
      toast(`${fileName} saved to the job documents`);
      onSaved({ sent: false });
    });

  const openMail = (isMaster: boolean) =>
    run(async () => {
      if (!isMaster && !timesOk()) return;
      const c = isMaster ? cardData(job, allMaster, R, contacts, true) : card;
      const name = isMaster ? cardFileName(job, rf.date, undefined, true) : fileName;
      setMail({ master: isMaster, fileName: name, pdf: await jobCardDataUrl(c), card: c, certs: certAtts() });
    });

  const send = async (email: EmailPayload, m: Mail) => {
    // The job card goes up once, as the report; the email records its name.
    const rest = { ...email, attachments: (email.attachments ?? []).filter((a) => a.name !== m.fileName) };
    await save.mutateAsync({
      jobId: job.id,
      visits: m.master ? allMaster.map((v) => ({ id: v.id })) : visitPatch(),
      fileName: m.fileName,
      reportKey: m.master ? `${job.jobNumber}|master` : rf.key,
      pdfDataUrl: m.pdf,
      master: m.master,
      email: rest,
    });
    const to = email.to.join(', ');
    if (m.master) {
      toast(`Master job card emailed to ${to} and saved to the job documents`);
      return;
    }
    DRAFTS.delete(rf.key);
    onSaved({ sent: true, to });
  };

  const saveMaster = () =>
    run(async () => {
      const c = cardData(job, allMaster, R, contacts, true);
      const name = cardFileName(job, rf.date, undefined, true);
      await save.mutateAsync({
        jobId: job.id,
        visits: allMaster.map((v) => ({ id: v.id })),
        fileName: name,
        reportKey: `${job.jobNumber}|master`,
        pdfDataUrl: await jobCardDataUrl(c),
        master: true,
      });
      toast(`${name} saved to the job documents`);
    });

  const upload = (files: FileList | null, kind: 'ph' | 'doc') =>
    run(async () => {
      if (!files?.length) return;
      let n = 0;
      for (const f of [...files]) {
        if (f.size > 10 * 1024 * 1024) {
          toast(`${f.name} is over 10 MB`, { warn: true });
          continue;
        }
        const saved = await addDoc.mutateAsync({
          filename: f.name,
          mimeType: f.type || 'application/octet-stream',
          dataUrl: await fileToDataUrl(f),
          kind: kind === 'ph' ? 'photo' : 'doc',
        });
        toggle(kind === 'ph' ? 'ph' : 'docs', saved.id, true);
        n++;
      }
      if (n) toast(`${n} file${n > 1 ? 's' : ''} added${kind === 'ph' ? ' and ticked for the report' : ', ticked to send'}`);
    });

  const setStatus = (status: JobStatus, subStatus: string | null) => {
    setStOpen(false);
    updateJob.mutate(
      { id: job.id, patch: { status, subStatus } },
      {
        onSuccess: () => toast(`Job ${job.jobNumber} is now ${subStatus ?? STATUS_BY_KEY[status].label}`),
        onError: (e) => toast(`Couldn't change the status: ${e.message}`, { warn: true }),
      },
    );
  };

  const typeCls = q ? 'quote' : JOB_TYPES[job.type as Exclude<typeof job.type, 'QUOTE'>].cls;
  const card2 = (title: string, sub: ReactNode, body: ReactNode, extra?: ReactNode, cls = 'card njc') => (
    <section className={cls}>
      <div className="njch">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {extra}
      </div>
      {body}
    </section>
  );

  return (
    <>
      <section className="card rphx">
        <div className="rphd">
          <div className="grow">
            <div className="rphm">
              <span className={`ttag ${typeCls}`}>{q ? 'Quote' : JOB_TYPES[job.type as Exclude<typeof job.type, 'QUOTE'>].label}</span>
              <Link className="rpno num" to={`/jobs/${job.jobNumber}`} title={q ? 'Open the quote' : 'Open the job'}>
                {q ? 'QU-' : ''}
                {job.jobNumber}
              </Link>
              <span className="muted">{job.category}</span>
            </div>
            <h1>{job.name || job.category}</h1>
            <div className="rphi">
              <span>
                <b>{job.client.name}</b>
              </span>
              <Link className="jsitel" to={`/sites/${site.id}`}>
                <Icon name="pin" />
                {siteLine(site)}
              </Link>
              {ref && (
                <span>
                  Order no. <b className="num">{ref}</b>
                </span>
              )}
              {cc && (
                <span>
                  <Icon name="user" />
                  {cc.name}
                  {cc.email ? ` · ${cc.email}` : ''}
                </span>
              )}
            </div>
            <div className="rphi">
              <span>
                <Icon name="cal" />
                {fullDate(rf.date)}
              </span>
              <span>
                <Icon name="user" />
                {[...new Set(visits.map((v) => v.engineer.name))].join(' and ')}
              </span>
            </div>
            {noSigs && (
              <div className="rpns">
                <Icon name="alert" />
                <span>No signatures from the app for this visit, so they&rsquo;re left off the job card.</span>
              </div>
            )}
          </div>
          <div className="rpha">
            <Link className="btn" to={`/jobs/${job.jobNumber}`}>
              {q ? 'Open quote' : 'Open job'}
            </Link>
          </div>
        </div>
      </section>
      <div className="rpg2">
        <div className="rpe">
          {visits.length > 1 ? (
            <div className="rpjb">
              <Icon name="user" />
              <span>
                <b>Joint visit, one report.</b> {visits.map((v) => v.engineer.name).join(' and ')} were there together.
              </span>
              <button type="button" className="btn sm" onClick={onSplit}>
                Split into a report per engineer
              </button>
            </div>
          ) : rf.split && jointCount > 1 ? (
            <div className="rpjb">
              <Icon name="user" />
              <span>
                <b>One of {jointCount} engineers that day.</b> Each has their own report.
              </span>
              <button type="button" className="btn sm" onClick={onJoin}>
                Make it one joint report
              </button>
            </div>
          ) : null}
          {card2(
            'Works',
            null,
            <>
              <label className="rpf">
                <span>{job.returnVisit && job.returnVisitDesc ? 'Return visit description' : 'Works description'}</span>
                <textarea className="in" rows={3} value={R.desc} onChange={(e) => setR((r) => ({ ...r, desc: e.target.value }))} />
              </label>
              <div className="rpxs">
                {R.extras.map((x, i) => (
                  <div key={i} className="rpxb">
                    <div className="rpxh">
                      <Icon name="alert" />
                      <b>Extra works requested by site</b>
                      <input
                        className="in"
                        value={x.who}
                        placeholder="Who asked"
                        aria-label="Who asked"
                        onChange={(e) =>
                          setR((r) => ({ ...r, extras: r.extras.map((y, k) => (k === i ? { ...y, who: e.target.value } : y)) }))
                        }
                      />
                      <button
                        type="button"
                        className="circ sm"
                        aria-label="Remove these extra works"
                        onClick={() => setR((r) => ({ ...r, extras: r.extras.filter((_, k) => k !== i) }))}
                      >
                        <Icon name="x" />
                      </button>
                    </div>
                    <textarea
                      className="in"
                      rows={2}
                      placeholder="What they asked for"
                      value={x.text}
                      onChange={(e) =>
                        setR((r) => ({ ...r, extras: r.extras.map((y, k) => (k === i ? { ...y, text: e.target.value } : y)) }))
                      }
                    />
                  </div>
                ))}
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setR((r) => ({ ...r, extras: [...r.extras, { who: '', text: '' }] }))}
                >
                  <Icon name="plus" />
                  Extra works requested by site
                </button>
              </div>
              {visits.map((v) => (
                <label key={v.id} className="rpf">
                  <span>Work carried out</span>
                  <span className="rpfe">
                    <i className="av xs" style={{ background: v.engineer.avatarColor }}>
                      {v.engineer.code}
                    </i>
                    {v.engineer.name}
                  </span>
                  <textarea
                    className="in"
                    rows={4}
                    value={R.notes[v.id] ?? ''}
                    onChange={(e) => setR((r) => ({ ...r, notes: { ...r.notes, [v.id]: e.target.value } }))}
                  />
                </label>
              ))}
            </>,
          )}
          {card2(
            'Times',
            'From the app. Check them before the report goes.',
            visits.map((v) => {
              const t = R.times[v.id] ?? { trav: '', arr: '', left: '' };
              const set = (k: 'trav' | 'arr' | 'left', val: string) =>
                setR((r) => ({ ...r, times: { ...r.times, [v.id]: { ...t, [k]: val } } }));
              return (
                <div key={v.id} className="rptm">
                  <div className="rptmh">
                    <span className="av sm" style={{ background: v.engineer.avatarColor }}>
                      {v.engineer.code}
                    </span>
                    <b>{v.engineer.name}</b>
                    {!t.arr ? (
                      <span className="ckc warn">
                        <Icon name="alert" />
                        No times recorded, add them
                      </span>
                    ) : !v.arrivedAt ? (
                      <span className="ckc warn">
                        <Icon name="alert" />
                        Didn&rsquo;t sign in, times added by the office
                      </span>
                    ) : null}
                  </div>
                  <div className="rptg">
                    <label>
                      <span>Travel started</span>
                      <input type="time" className="in" value={t.trav} onChange={(e) => set('trav', e.target.value)} />
                    </label>
                    <label>
                      <span>Arrived</span>
                      <input type="time" className="in" value={t.arr} onChange={(e) => set('arr', e.target.value)} />
                    </label>
                    <label>
                      <span>Left site</span>
                      <input type="time" className="in" value={t.left} onChange={(e) => set('left', e.target.value)} />
                    </label>
                  </div>
                </div>
              );
            }),
          )}
          {assets.length > 0 &&
            card2(
              'Assets serviced',
              `${assets.filter((a) => R.as.has(a.id)).length} of ${assets.length} on the report.`,
              assets.map((a) => {
                const fail = sheetOf(a.formStatus).fail;
                return (
                  <div key={a.id} className="rpar">
                    <label className="ack">
                      <input type="checkbox" checked={R.as.has(a.id)} onChange={(e) => toggle('as', a.id, e.target.checked)} />
                      <span className="bx">
                        <Icon name="check" />
                      </span>
                    </label>
                    <div className="grow">
                      <b>{a.asset.name}</b>
                      <small>
                        {a.asset.assetTag}
                        {a.asset.location ? ` · ${a.asset.location}` : ''}
                      </small>
                    </div>
                    <span className={`pfres ${fail ? 'fail' : 'pass'}`}>
                      <Icon name={fail ? 'x' : 'check'} />
                      {fail ? 'Failed' : 'Passed'}
                    </span>
                    <button type="button" className="btn sm" onClick={() => setCert(a)}>
                      <Icon name="eye" />
                      Certificate
                    </button>
                  </div>
                );
              }),
            )}
          {card2(
            'Photos and videos',
            `${media.filter((d) => R.ph.has(d.id)).length} of ${media.length} on the report.`,
            media.length ? (
              <div className="rpph">
                {media.map((d) => {
                  const on = R.ph.has(d.id);
                  return (
                    <div key={d.id} className={on ? 'rpp on' : 'rpp'}>
                      <button type="button" className="rppi" aria-label={`Preview ${d.filename}`} onClick={() => setView(d)}>
                        {d.mimeType.startsWith('video/') ? <video src={d.dataUrl} muted /> : <img src={d.dataUrl} alt="" />}
                      </button>
                      <label className="ack rppc">
                        <input type="checkbox" checked={on} onChange={(e) => toggle('ph', d.id, e.target.checked)} />
                        <span className="bx">
                          <Icon name="check" />
                        </span>
                      </label>
                      <button type="button" className="rppx" aria-label={`Delete ${d.filename}`} onClick={() => setDel(d)}>
                        <Icon name="x" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="docsempty sm">No photos or videos on this job yet.</div>
            ),
            <div className="rpphb">
              {media.length > 0 && (
                <>
                  <button type="button" className="lnk" onClick={() => setR((r) => ({ ...r, ph: new Set(media.map((d) => d.id)) }))}>
                    Select all
                  </button>
                  <button type="button" className="lnk" onClick={() => setR((r) => ({ ...r, ph: new Set() }))}>
                    None
                  </button>
                </>
              )}
              <button type="button" className="btn sm" onClick={() => phRef.current?.click()} disabled={busy}>
                <Icon name="plus" />
                Upload
              </button>
              <input
                ref={phRef}
                type="file"
                accept="image/*,video/*"
                multiple
                hidden
                onChange={(e) => {
                  upload(e.target.files, 'ph');
                  e.target.value = '';
                }}
              />
            </div>,
            'card njc rpcard',
          )}
          {card2(
            'Documents',
            'Tick the ones to send with the report.',
            docs.length ? (
              docs.map((d) => (
                <div key={d.id} className="rpdr">
                  <label className="ack">
                    <input type="checkbox" checked={R.docs.has(d.id)} onChange={(e) => toggle('docs', d.id, e.target.checked)} />
                    <span className="bx">
                      <Icon name="check" />
                    </span>
                  </label>
                  <span className="dicon xs">
                    <Icon name={d.kind === 'sap' ? 'shield' : 'doc'} />
                  </span>
                  <div className="grow">
                    <b>{d.filename}</b>
                    <small>{d.uploadedBy}</small>
                  </div>
                  <button type="button" className="circ sm" aria-label={`Preview ${d.filename}`} onClick={() => setView(d)}>
                    <Icon name="eye" />
                  </button>
                </div>
              ))
            ) : (
              <div className="docsempty sm">No documents.</div>
            ),
            <div className="rpphb">
              <button type="button" className="btn sm" onClick={() => docRef.current?.click()} disabled={busy}>
                <Icon name="plus" />
                Upload
              </button>
              <input
                ref={docRef}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  upload(e.target.files, 'doc');
                  e.target.value = '';
                }}
              />
            </div>,
            'card njc rpcard',
          )}
        </div>
        <div className="rpv">
          <div className="rpbar">
            <div className="rpstw">
              <button type="button" className="rpstb" aria-haspopup="listbox" onClick={() => setStOpen((o) => !o)}>
                <i style={{ background: (sub ?? st).c }} />
                <span>
                  <small>Job status</small>
                  <b>{job.subStatus ?? st.label}</b>
                </span>
                <Icon name="chev" />
              </button>
              {stOpen && (
                <div className="rpstp" role="listbox">
                  {STATUSES.map((s0) => (
                    <Fragment key={s0.key}>
                      <button
                        type="button"
                        className={job.status === s0.key && !job.subStatus ? 'on' : undefined}
                        role="option"
                        aria-selected={job.status === s0.key && !job.subStatus}
                        onClick={() => setStatus(s0.key, null)}
                      >
                        <i style={{ background: s0.c }} />
                        {s0.label}
                        {job.status === s0.key && !job.subStatus && <Icon name="check" />}
                      </button>
                      {(s0.subs ?? []).map((su) => {
                        const on = job.status === s0.key && job.subStatus === su;
                        return (
                          <button
                            key={su}
                            type="button"
                            className={on ? 'sub on' : 'sub'}
                            role="option"
                            aria-selected={on}
                            onClick={() => setStatus(s0.key, su)}
                          >
                            <i style={{ background: SUB_STATUS[su]?.c ?? s0.c }} />
                            {su}
                            {on && <Icon name="check" />}
                          </button>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              )}
            </div>
            <span className="grow" />
            <span className="rpbb">
              <button
                type="button"
                className="btn"
                title="Download the job card"
                disabled={busy}
                onClick={() => run(() => downloadJobCard(fileName, card))}
              >
                <Icon name="down" />
                Download
              </button>
              {days > 1 && (
                <button type="button" className="btn" onClick={() => setMaster(true)}>
                  Master job card
                </button>
              )}
              <button type="button" className="btn" onClick={doSave} disabled={busy}>
                Save report
              </button>
              <button type="button" className="btn go" onClick={() => openMail(false)} disabled={busy}>
                Save and email
              </button>
            </span>
          </div>
          <div className="rpvh">
            <b>Preview</b>
            <small>{fileName}</small>
          </div>
          <div className="rpvd">
            <JobCardDocument d={card} />
          </div>
        </div>
      </div>

      {view &&
        (view.mimeType.startsWith('video/') ? (
          <PreviewLayer title={view.filename} onClose={() => setView(null)}>
            <video src={view.dataUrl} controls style={{ width: '100%', borderRadius: 12 }} />
          </PreviewLayer>
        ) : (
          <JobDocPreview doc={view} onClose={() => setView(null)} />
        ))}
      {cert && (
        <PreviewLayer title={`${cert.asset.name} certificate`} onClose={() => setCert(null)}>
          <div className="worev one">
            <JobCertificate job={job} ja={cert} />
          </div>
        </PreviewLayer>
      )}
      {del && (
        <ConfirmDelete
          title={`Delete ${del.filename}?`}
          what="It comes off the job completely."
          note="To keep it on the job but leave it off the report, untick it instead."
          onCancel={() => setDel(null)}
          onConfirm={() => {
            const d = del;
            setDel(null);
            delDoc.mutate(d.id, {
              onSuccess: () => {
                toggle('ph', d.id, false);
                toast('Deleted');
              },
              onError: (e) => toast(`Couldn't delete it: ${e.message}`, { warn: true }),
            });
          }}
        />
      )}
      {master && (
        <Modal
          open
          title={`Master job card ${job.jobNumber}`}
          sub={`${allMaster.length} visits over ${days} days, laid out as one job card`}
          className="wom"
          onClose={() => setMaster(false)}
          footer={
            <>
              <span className="grow" />
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => run(() => downloadJobCard(cardFileName(job, rf.date, undefined, true), cardData(job, allMaster, R, contacts, true)))}
              >
                <Icon name="down" />
                Download
              </button>
              <button type="button" className="btn" disabled={busy} onClick={saveMaster}>
                Save to job
              </button>
              <button
                type="button"
                className="btn go"
                disabled={busy}
                onClick={() => {
                  setMaster(false);
                  openMail(true);
                }}
              >
                <Icon name="mail" />
                Email
              </button>
            </>
          }
        >
          <div className="worev one">
            <JobCardDocument d={cardData(job, allMaster, R, contacts, true)} />
          </div>
        </Modal>
      )}
      {mail && (
        <MailCompose
          title={mail.master ? 'Email master job card' : 'Email job report'}
          to={fnMails(clientContacts, 'Job cards', [job.client.invoiceEmail]).join(', ')}
          contacts={clientContacts}
          fn="Job cards"
          subject={`${ref ? ref + ' - ' : ''}${q ? 'Site visit report' : 'Job card'} for ${siteLine(site)}`}
          body={`Hi,\n\nPlease see ${q ? 'our site visit report' : 'job card'} attached for ${siteLine(site)}.\n\nThanks,\n\nION Group`}
          atts={[
            { name: mail.fileName, dataUrl: mail.pdf, preview: () => <JobCardDocument d={mail.card} /> },
            ...mail.certs,
            ...[...docs, ...media.filter((d) => d.mimeType.startsWith('video/'))]
              .filter((d) => R.docs.has(d.id) || (d.mimeType.startsWith('video/') && R.ph.has(d.id)))
              .map((d) => ({ name: d.filename, jobAttachmentId: d.id })),
          ]}
          saves="and saves a copy to the job."
          upload
          missTo="Add the client email"
          onSend={(email) => send(email, mail)}
          onClose={() => setMail(null)}
        />
      )}
    </>
  );
}
