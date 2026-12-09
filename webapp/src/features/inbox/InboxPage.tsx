import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '../../api/client';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { PopoverMenu } from '../../components/ui/PopoverMenu';
import { PreviewLayer } from '../../components/ui/PreviewLayer';
import { useToast } from '../../components/ui/toastContext';
import { StatusChip } from '../jobs/components/StatusChip';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { dmy, hm } from '../jobs/jobList';
import { JOB_TYPES } from '../jobs/jobMeta';
import { isStarted, newJobStore } from '../jobs/new/newJobStore';
import { formFromInbox } from '../jobs/new/worksOrder';
import { MailCompose } from '../mail/MailCompose';
import { QUOTE_STATUS, quoteStatusOf } from '../quotes/quoteMeta';
import { AcceptQuoteModal } from '../quotes/QuoteModals';
import { quoteKeys, type QuoteRow } from '../quotes/quotesApi';
import { InboxConnect } from './InboxConnect';
import { InboxJobPick } from './InboxJobPick';
import {
  inboxKeys,
  replyToInboxMessage,
  useInbox,
  useInboxAttachmentUrl,
  useInboxStatus,
  useLinkInboxMessage,
  useSyncInbox,
  useUpdateInboxMessage,
  type InboxAttachment,
  type InboxJob,
  type InboxKind,
  type InboxMessage,
} from './inboxApi';

/** The prototype's CC colours: dot, background, text. */
const CC = {
  grey: ['#9AA19A', '#EFF0EE', '#4C514B'],
  blue: ['#3D7CC0', '#E3EEF8', '#24527F'],
  amber: ['#E39B2D', '#FFF2DD', '#8A5208'],
  green: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  violet: ['#7A62C2', '#F0EBFA', '#5A4596'],
} as const;

/** The prototype's IBK: what kind of email it is. */
const KINDS: Record<InboxKind, { label: string; c: readonly string[] }> = {
  wo: { label: 'Works order', c: CC.blue },
  qreply: { label: 'Quote reply', c: CC.violet },
  po: { label: 'Purchase order', c: CC.green },
  sup: { label: 'Supplier', c: CC.amber },
  query: { label: 'Client query', c: CC.grey },
  qreq: { label: 'Quote request', c: CC.violet },
};
const kindOf = (m: InboxMessage): InboxKind => m.kind ?? 'query';

function Chip({ kind }: { kind: InboxKind }) {
  const k = KINDS[kind];
  return (
    <span className="och" style={{ background: k.c[1], color: k.c[2] }}>
      <i style={{ background: k.c[0] }} />
      {k.label}
    </span>
  );
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const when = (iso: string) => (sameDay(new Date(iso), new Date()) ? hm(iso) : dmy(iso));
const fromOf = (m: InboxMessage) => m.fromName || m.fromEmail;
const isQuote = (j: InboxJob) => j.type === 'QUOTE';
const jobNo = (j: InboxJob) => `${isQuote(j) ? 'QU-' : ''}${j.jobNumber}`;
const jobWord = (j: { type: string; jobNumber: number }) => (j.type === 'QUOTE' ? `quote QU-${j.jobNumber}` : `job ${j.jobNumber}`);

/** "PO 77120" from a purchase order email. */
function poNumberOf(m: InboxMessage): string | null {
  const t = `${m.subject}\n${m.body}`;
  const r = /\b(?:P\.?O\.?|purchase order)\s*(?:no\.?|number|ref(?:erence)?|#)?(?:\s+is)?\s*[:#-]?\s*([A-Z]{0,4}[-/]?\d[A-Z0-9/-]{2,})/i.exec(t);
  if (!r) return null;
  return /^po/i.test(r[1]) ? r[1].toUpperCase() : `PO ${r[1]}`;
}

/** A linked or mentioned job, as the prototype's vlr row. */
function JobRow({ job, label, onOpen }: { job: InboxJob; label: string; onOpen: () => void }) {
  const t = isQuote(job) ? { label: 'Quote', cls: 'quote' } : (JOB_TYPES[job.type as keyof typeof JOB_TYPES] ?? JOB_TYPES.CALL);
  const q = isQuote(job) ? QUOTE_STATUS[quoteStatusOf({ quoteStatus: job.quoteStatus as QuoteRow['quoteStatus'] })] : null;
  return (
    <button type="button" className="vlr" onClick={onOpen}>
      <span className="grow">
        <small>{label}</small>
      </span>
      <div className="jt">
        <span className={`ttag ${t.cls}`} style={{ margin: 0 }}>
          {t.label}
        </span>
        <b className="num">{jobNo(job)}</b>
        {job.name && <span className="nm">{job.name}</span>}
      </div>
      {q ? (
        <span className="och" style={{ background: q.bg, color: q.ink }}>
          <i style={{ background: q.c }} />
          {q.label}
        </span>
      ) : (
        <StatusChip status={job.status} />
      )}
    </button>
  );
}

/** A PDF or picture from an email, in the side preview. */
function AttachmentPreview({ att, onClose }: { att: InboxAttachment; onClose: () => void }) {
  const url = useInboxAttachmentUrl(att.id);
  const isImg = /^image\//.test(att.mimeType);
  return (
    <PreviewLayer title={att.filename} onClose={onClose}>
      {url.data ? (
        isImg ? (
          <img src={url.data} alt={att.filename} style={{ maxWidth: '100%' }} />
        ) : (
          <iframe src={url.data} title={att.filename} style={{ width: '100%', height: '78vh', border: 0 }} />
        )
      ) : (
        <div className="pdfload">{url.isError ? `Could not open it: ${url.error.message}` : 'Opening…'}</div>
      )}
    </PreviewLayer>
  );
}

const PREVIEWABLE = (a: InboxAttachment) => /pdf|^image\//i.test(a.mimeType) || /\.(pdf|png|jpe?g|gif|webp)$/i.test(a.filename);

/** The shared ION inbox (the prototype's renderInbox and ibAct). */
export function InboxPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = useInboxStatus();
  const connected = (status.data?.accounts.length ?? 0) > 0;
  const inbox = useInbox(connected);
  const sync = useSyncInbox();
  const update = useUpdateInboxMessage();
  const link = useLinkInboxMessage();

  const tab = params.get('tab') === 'done' ? 'done' : 'todo';
  const query = params.get('q') ?? '';
  const selId = Number(params.get('sel')) || null;
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const [busy, setBusy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | 'reply' | 'link' | 'accept'>(null);
  const [preview, setPreview] = useState<InboxAttachment | null>(null);
  const [kindMenu, setKindMenu] = useState(false);
  const kindRef = useRef<HTMLButtonElement>(null);

  // Back from Google: say how it went, then check the new mailbox for email.
  useEffect(() => {
    const g = params.get('gmail');
    if (!g) return;
    if (g === 'connected') {
      toast(`${params.get('email') ?? 'Gmail'} connected`);
      qc.invalidateQueries({ queryKey: inboxKeys.all });
    } else toast(`Gmail was not connected: ${params.get('reason') ?? 'unknown error'}`, { warn: true });
    set({ gmail: null, email: null, reason: null });
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opening the page checks the mailboxes for new email.
  const synced = useRef(false);
  useEffect(() => {
    if (!connected || synced.current) return;
    synced.current = true;
    sync.mutate(undefined, {
      onSuccess: (r) => {
        if (r.errors.length) toast(`Couldn't check for new email: ${r.errors[0]}`, { warn: true });
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  const all = useMemo(() => inbox.data ?? [], [inbox.data]);
  const needle = query.trim().toLowerCase();
  const list = all.filter(
    (m) =>
      (tab === 'todo' ? !m.done : m.done) &&
      (!needle || `${fromOf(m)} ${m.fromEmail} ${m.subject} ${m.body}`.toLowerCase().includes(needle)),
  );
  const m = list.find((x) => x.id === selId) ?? list[0] ?? null;

  // Selecting an unread email marks it read.
  useEffect(() => {
    if (m && !m.isRead) update.mutate({ id: m.id, isRead: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.id]);

  if (status.isPending) {
    return (
      <>
        <WorkspaceTabs />
        <Topbar title="Inbox" />
        <section className="card">
          <div className="empty">
            <b>Loading the inbox…</b>
          </div>
        </section>
      </>
    );
  }
  if (status.isError) {
    return (
      <>
        <WorkspaceTabs />
        <Topbar title="Inbox" />
        <section className="card">
          <div className="empty">
            <b>Couldn&rsquo;t load the inbox</b>
            <p>{status.error.message}</p>
          </div>
        </section>
      </>
    );
  }
  if (!connected) {
    return (
      <>
        <WorkspaceTabs />
        <Topbar title="Inbox" />
        <InboxConnect configured={status.data.configured} />
      </>
    );
  }

  const linked = m?.job ?? null;
  const mentionQuote = m?.mentions.find(isQuote) ?? (linked && isQuote(linked) ? linked : null);
  const mentionJob = m?.mentions.find((j) => !isQuote(j)) ?? (linked && !isQuote(linked) ? linked : null);
  const kind = m ? kindOf(m) : 'query';
  const po = m && kind === 'po' ? poNumberOf(m) : null;
  const quoteRow = mentionQuote
    ? qc.getQueryData<QuoteRow[]>(quoteKeys.list)?.find((q) => q.jobNumber === mentionQuote.jobNumber)
    : undefined;

  /** Create job / Create quote: the New job form filled in from the email and its PDFs. */
  const createFrom = async (want: 'job' | 'quote') => {
    if (!m) return;
    const cur = newJobStore.current();
    if (cur && isStarted(cur)) {
      toast(`Finish or cancel the new ${cur.quote ? 'quote' : 'job'} first`, { warn: true });
      navigate('/jobs/new');
      return;
    }
    setBusy(want);
    try {
      newJobStore.close();
      if (want === 'quote') newJobStore.openQuote();
      else newJobStore.openJob();
      const { patch, found } = await formFromInbox(m.id, newJobStore.current()!);
      newJobStore.update(patch);
      navigate('/jobs/new');
      toast(
        found
          ? `${found} details filled in from the email. Check them before you create the ${want}`
          : `Couldn't find ${want} details in the email. Fill it in from the email beside the form`,
      );
    } catch (e) {
      toast(`Couldn't read the email: ${e instanceof Error ? e.message : ''}`, { warn: true });
    } finally {
      setBusy(null);
    }
  };

  const toggleDone = () => {
    if (!m) return;
    update.mutate(
      { id: m.id, done: !m.done },
      {
        onSuccess: () => {
          set({ sel: null });
          toast(m.done ? 'Moved back to To do' : 'Marked as done');
        },
        onError: (e) => toast(e.message, { warn: true }),
      },
    );
  };

  /** "Add PO 77120 to job 1234": the job's order number, and Awaiting purchase order cleared. */
  const addPo = async () => {
    if (!m || !po || !mentionJob) return;
    setBusy('po');
    try {
      await api.patch(`/jobs/${mentionJob.id}`, { orderRef: po, awaitingPo: false });
      await link.mutateAsync({ id: m.id, jobNumber: mentionJob.jobNumber, note: `${po} added to job ${mentionJob.jobNumber}` });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      toast(`${po} added to job ${mentionJob.jobNumber}`);
    } catch (e) {
      toast(`Couldn't add the order number: ${e instanceof Error ? e.message : ''}`, { warn: true });
    } finally {
      setBusy(null);
    }
  };

  const openAccept = async () => {
    if (!mentionQuote) return;
    if (!quoteRow) await qc.fetchQuery({ queryKey: quoteKeys.list, queryFn: () => api.get<QuoteRow[]>('/jobs/quotes') });
    setDialog('accept');
  };
  const afterAccept = async () => {
    setDialog(null);
    if (!m || !mentionQuote) return;
    const rows = await qc.fetchQuery({
      queryKey: quoteKeys.list,
      queryFn: () => api.get<QuoteRow[]>('/jobs/quotes'),
      staleTime: 0,
    });
    const q = rows.find((r) => r.jobNumber === mentionQuote.jobNumber);
    if (q && quoteStatusOf(q) === 'accepted' && mentionQuote.quoteStatus !== 'accepted') {
      link.mutate({ id: m.id, jobNumber: q.jobNumber, note: `Quote QU-${q.jobNumber} accepted` });
    }
  };

  const primary = !m || m.done ? null : kind === 'wo' ? (
    <button type="button" className="btn go" onClick={() => createFrom('job')} disabled={!!busy}>
      <Icon name="plus" />
      {busy === 'job' ? 'Reading the email…' : 'Create job'}
    </button>
  ) : kind === 'qreq' ? (
    <button type="button" className="btn go" onClick={() => createFrom('quote')} disabled={!!busy}>
      <Icon name="quote" />
      {busy === 'quote' ? 'Reading the email…' : 'Create quote'}
    </button>
  ) : kind === 'qreply' && mentionQuote && mentionQuote.quoteStatus !== 'accepted' ? (
    <button type="button" className="btn go" onClick={openAccept}>
      <Icon name="check" />
      Accept quote, create job
    </button>
  ) : kind === 'po' && mentionJob && po ? (
    <button type="button" className="btn go" onClick={addPo} disabled={!!busy}>
      <Icon name="check" />
      Add {po} to job {mentionJob.jobNumber}
    </button>
  ) : null;

  const tabButton = (k: 'todo' | 'done', label: string, n: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === k}
      className={tab === k ? 'tab on' : 'tab'}
      onClick={() => set({ tab: k === 'todo' ? null : k, sel: null })}
    >
      {label}
      <span className="c num">{n}</span>
    </button>
  );

  const accounts = status.data.accounts;
  const problem = accounts.find((a) => a.status !== 'CONNECTED' || a.lastError);

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Inbox">
        <button
          type="button"
          className="btn"
          onClick={() =>
            sync.mutate(undefined, {
              onSuccess: (r) =>
                r.errors.length
                  ? toast(`Couldn't check for new email: ${r.errors[0]}`, { warn: true })
                  : toast(r.synced ? 'Inbox up to date' : 'No new email'),
              onError: (e) => toast(e.message, { warn: true }),
            })
          }
          disabled={sync.isPending}
          title={accounts.map((a) => `${a.gmailEmail}${a.lastSyncedAt ? `, checked ${dmy(a.lastSyncedAt)} ${hm(a.lastSyncedAt)}` : ''}`).join('\n')}
        >
          <Icon name="swap" />
          {sync.isPending ? 'Checking…' : 'Check for new email'}
        </button>
      </Topbar>
      {problem && (
        <div className="fmnote" style={{ marginBottom: 14 }}>
          <Icon name="alert" />
          <span>
            <b>{problem.gmailEmail}</b>{' '}
            {problem.status !== 'CONNECTED' ? 'needs connecting again.' : `couldn't be checked: ${problem.lastError}`}{' '}
            <InboxConnect inline configured={status.data.configured} />
          </span>
        </div>
      )}
      <div className="ibx">
        <section className="card ibl">
          <div className="tabs" role="tablist">
            {tabButton('todo', 'To do', all.filter((x) => !x.done).length)}
            {tabButton('done', 'Done', all.filter((x) => x.done).length)}
          </div>
          <div className="filters">
            <label className="fsearch">
              <Icon name="search" />
              <input value={query} onChange={(e) => set({ q: e.target.value, sel: null })} aria-label="Search the inbox" />
            </label>
          </div>
          <div className="ibrs">
            {inbox.isPending ? (
              <p className="muted ibe">Loading email…</p>
            ) : inbox.isError ? (
              <p className="muted ibe">Couldn&rsquo;t load the email: {inbox.error.message}</p>
            ) : list.length ? (
              list.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  className={['ibr', m && x.id === m.id && 'on', !x.isRead && !x.done && 'un'].filter(Boolean).join(' ')}
                  onClick={() => set({ sel: String(x.id) })}
                >
                  <span className="ibt">
                    <b>{fromOf(x)}</b>
                    <small>{when(x.receivedAt)}</small>
                  </span>
                  <span className="ibs">{x.subject}</span>
                  <span className="ibk">
                    <Chip kind={kindOf(x)} />
                    {x.attachments.length > 0 && (
                      <span className="flag">
                        <Icon name="doc" />
                        {x.attachments.length}
                      </span>
                    )}
                    {x.job && (
                      <span className="flag ok">
                        <Icon name="check" />
                        {isQuote(x.job) ? 'QU-' : 'Job '}
                        {x.job.jobNumber}
                      </span>
                    )}
                  </span>
                </button>
              ))
            ) : (
              <p className="muted ibe">
                {needle
                  ? 'No email matches the search.'
                  : tab === 'todo'
                    ? 'Nothing to do. The inbox is clear.'
                    : 'Nothing marked done yet.'}
              </p>
            )}
          </div>
        </section>

        <section className="card njc ibv">
          {m ? (
            <>
              <div className="ibh">
                <div className="grow">
                  <h2>{m.subject}</h2>
                  <p>
                    <b>{fromOf(m)}</b> <span className="muted">{m.fromEmail}</span>
                  </p>
                  <p className="muted">
                    {dmy(m.receivedAt)} {hm(m.receivedAt)}, to {m.mailbox}
                  </p>
                </div>
                <button
                  ref={kindRef}
                  type="button"
                  className="linkb"
                  style={{ padding: 0, border: 0, background: 'none' }}
                  title="Change what kind of email this is"
                  onClick={() => setKindMenu((o) => !o)}
                >
                  <Chip kind={kind} />
                </button>
                <PopoverMenu
                  anchorRef={kindRef}
                  open={kindMenu}
                  onClose={() => setKindMenu(false)}
                  fit
                  items={(Object.keys(KINDS) as InboxKind[]).map((k) => ({
                    key: k,
                    content: <Chip kind={k} />,
                    onSelect: () => {
                      setKindMenu(false);
                      if (k !== kind) update.mutate({ id: m.id, kind: k });
                    },
                  }))}
                />
              </div>

              {(linked || m.mentions.length > 0) && (
                <div className="iblink">
                  {linked && (
                    <JobRow
                      job={linked}
                      label={isQuote(linked) ? 'Linked quote' : 'Linked job'}
                      onOpen={() => navigate(`/jobs/${linked.jobNumber}`)}
                    />
                  )}
                  {m.mentions.map((j) => (
                    <JobRow
                      key={j.id}
                      job={j}
                      label={isQuote(j) ? 'Quote in the email' : 'Job in the email'}
                      onOpen={() => navigate(`/jobs/${j.jobNumber}`)}
                    />
                  ))}
                </div>
              )}

              <div className="ibb" style={{ whiteSpace: 'pre-wrap' }}>
                {m.body || m.snippet || '(No message text)'}
              </div>

              {m.attachments.length > 0 && (
                <div className="rpatt">
                  {m.attachments.map((a) => (
                    <span key={a.id} className="pcatt rpa">
                      <button
                        type="button"
                        className="rpav"
                        style={{ border: 0, background: 'none', font: 'inherit', cursor: 'pointer' }}
                        onClick={() =>
                          PREVIEWABLE(a)
                            ? setPreview(a)
                            : window.open(`${import.meta.env.VITE_API_BASE ?? '/api'}/gmail/inbox/attachments/${a.id}`, '_blank')
                        }
                      >
                        <Icon name="doc" />
                        {a.filename}
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {m.log.length > 0 && (
                <div className="iblog">
                  {m.log.map((l, i) => (
                    <small key={i}>
                      <Icon name="check" />
                      {l}
                    </small>
                  ))}
                </div>
              )}

              <div className="iba">
                {primary}
                <button type="button" className="btn" onClick={() => setDialog('reply')}>
                  <Icon name="mail" />
                  Reply
                </button>
                <button type="button" className="btn" onClick={() => setDialog('link')}>
                  <Icon name="jobs" />
                  Link to a job
                </button>
                {kind !== 'wo' && !m.done && (
                  <button type="button" className="btn" onClick={() => createFrom('job')} disabled={!!busy}>
                    <Icon name="plus" />
                    {busy === 'job' ? 'Reading the email…' : 'Create job'}
                  </button>
                )}
                {kind !== 'qreq' && !m.done && (
                  <button type="button" className="btn" onClick={() => createFrom('quote')} disabled={!!busy}>
                    <Icon name="quote" />
                    {busy === 'quote' ? 'Reading the email…' : 'Create quote'}
                  </button>
                )}
                <span className="grow" />
                <button type="button" className="btn" onClick={toggleDone} disabled={update.isPending}>
                  <Icon name={m.done ? 'up' : 'check'} />
                  {m.done ? 'Move back to To do' : 'Mark as done'}
                </button>
              </div>
            </>
          ) : (
            <div className="empty">
              <b>{all.length ? 'No email selected' : 'No email yet'}</b>
              <p>
                {all.length
                  ? 'Select an email on the left.'
                  : `Email sent to ${accounts.map((a) => a.gmailEmail).join(', ')} shows here.`}
              </p>
            </div>
          )}
        </section>
      </div>

      {m && dialog === 'reply' && (
        <MailCompose
          title="Reply"
          to={m.fromEmail}
          keepTo
          subject={/^re:/i.test(m.subject) ? m.subject : `RE: ${m.subject}`}
          body={'Hi,\n\n\n\nThanks,\n\nION Group'}
          atts={[]}
          upload={false}
          from={m.mailbox}
          saves={m.job ? `and logs it on ${jobWord(m.job)}.` : 'in the same thread.'}
          sendLabel="Send reply"
          onSend={async (email) => {
            const r = await replyToInboxMessage(m.id, { to: email.to.join(', '), subject: email.subject, body: email.body });
            qc.invalidateQueries({ queryKey: inboxKeys.list });
            toast(`Reply sent from ${r.from}`);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {m && dialog === 'link' && (
        <InboxJobPick
          onClose={() => setDialog(null)}
          onPick={(j) =>
            link.mutate(
              { id: m.id, jobNumber: j.jobNumber },
              {
                onSuccess: () => {
                  setDialog(null);
                  toast(`Linked to ${jobWord(j)}`);
                },
                onError: (e) => toast(`Couldn't link the email: ${e.message}`, { warn: true }),
              },
            )
          }
        />
      )}
      {dialog === 'accept' && mentionQuote && (
        <AcceptQuoteModal
          quote={{
            jobNumber: mentionQuote.jobNumber,
            name: mentionQuote.name,
            orderRef: poNumberOf(m!) ?? quoteRow?.orderRef ?? mentionQuote.orderRef,
            value: quoteRow?.quoteValue ?? 0,
            convertedJobNo:
              qc.getQueryData<QuoteRow[]>(quoteKeys.list)?.find((q) => q.jobNumber === mentionQuote.jobNumber)
                ?.convertedJobNo ?? null,
          }}
          onClose={afterAccept}
        />
      )}
      {preview && <AttachmentPreview att={preview} onClose={() => setPreview(null)} />}
    </>
  );
}
