import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../../api/client';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/toastContext';
import { useNow } from '../../../hooks/useNow';
import { useJob, useUpdateJob } from './jobApi';
import { useClientSites, useClients } from '../form/formApi';
import { currentDraft, draftChanges, hasChanges, type JobDraft } from './jobDraft';
import { JobDetailsEdit } from './JobDetailsEdit';
import { JobCostsCard } from './costs/JobCostsCard';
import { JobPurchaseOrders } from './po/JobPurchaseOrders';
import { QuoteActions } from '../../quotes/QuoteActions';
import type { InvoiceGo } from '../../invoices/InvoicesPage';
import { jobInvoiceOf } from './invoice/invoiceApi';
import { JobInvoiceTab } from './invoice/JobInvoiceTab';
import { JobActivityPanel } from './JobActivityPanel';
import { JobHeader } from './JobHeader';
import { JobVisitsCard } from './JobVisitsCard';
import { JobAssetsCard } from './assets/JobAssetsCard';
import { JobDocsCard } from './docs/JobDocsCard';
import { JobWorksCard } from './JobWorksCard';
import { openJobsStore, useOpenJobs } from './openJobsStore';
import { WorkspaceTabs } from './WorkspaceTabs';

type Tab = 'job' | 'costs' | 'po' | 'invoice';
const TABS: Tab[] = ['job', 'costs', 'po', 'invoice'];
const INVOICE_GO: InvoiceGo[] = ['pay', 'cn', 'resend'];

/** A tab asked for by whoever opened the page, e.g. the Invoices list: navigate(path, { state: { tab } }). */
const askedTab = (state: unknown): Tab | null => {
  const t = (state as { tab?: unknown } | null)?.tab;
  return TABS.includes(t as Tab) ? (t as Tab) : null;
};

export function JobPage() {
  const { jobNumber: param } = useParams();
  const jobNumber = Number(param);
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(30_000).getTime();
  const { data: job, isPending, isError, error, refetch } = useJob(jobNumber);
  const currentInvoice = jobInvoiceOf(job);
  const update = useUpdateJob();
  const open = useOpenJobs().find((j) => j.jobNumber === jobNumber);
  const location = useLocation();
  const [tab, setTab] = useState<Tab>(() => askedTab(location.state) ?? 'job');
  // Each navigation that asks for a tab opens it, even when this page is already showing.
  const [seenKey, setSeenKey] = useState(location.key);
  if (seenKey !== location.key) {
    setSeenKey(location.key);
    const asked = askedTab(location.state);
    if (asked) setTab(asked);
  }
  // Opened from an Invoices list menu: record a payment, raise a credit note or resend.
  const askedGo = (location.state as { go?: unknown } | null)?.go;
  const invoiceGo = INVOICE_GO.includes(askedGo as InvoiceGo) ? { what: askedGo as InvoiceGo, key: location.key } : null;
  // Which job's details form is open; switching tabs closes it.
  const [editingJob, setEditingJob] = useState<number | null>(null);
  const editing = editingJob === jobNumber;

  // Opening a job adds it to the workspace tabs.
  useEffect(() => {
    if (job) openJobsStore.open({ jobNumber: job.jobNumber, type: job.type, name: job.name });
  }, [job]);

  const draft: JobDraft | undefined = job ? currentDraft(job, open?.draft) : undefined;
  const dirty = Boolean(job && draft && hasChanges(job, draft));

  // Names for a client or site picked in the draft but not saved yet.
  const clients = useClients();
  const sites = useClientSites(draft && job && draft.clientId !== job.client.id ? draft.clientId : null);

  // Warn before leaving the site with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (
    !Number.isInteger(jobNumber) ||
    jobNumber <= 0 ||
    (isError && error instanceof ApiError && error.status === 404)
  ) {
    return <JobProblem title={`Job ${param} not found`} text="It may have been deleted, or the link is wrong." />;
  }
  if (isError) {
    return (
      <JobProblem title="Couldn't load the job" text={error.message}>
        <button type="button" className="btn sm" onClick={() => refetch()}>
          Try again
        </button>
      </JobProblem>
    );
  }
  if (isPending || !job || !draft) {
    return (
      <>
        <WorkspaceTabs activeJob={jobNumber} />
        <section className="card">
          <div className="empty" aria-busy="true">
            <b>Loading job {jobNumber}…</b>
          </div>
        </section>
      </>
    );
  }

  const isQuote = job.type === 'QUOTE';
  /** "Job 1201" or "Quote QU-1201". */
  const what = isQuote ? `Quote QU-${job.jobNumber}` : `Job ${job.jobNumber}`;

  const change = (patch: Partial<JobDraft>) => {
    const next = { ...draft, ...patch };
    openJobsStore.setDraft(job.jobNumber, hasChanges(job, next) ? next : undefined);
  };

  const closeTab = () => {
    const left = openJobsStore.close(job.jobNumber);
    const next = left.at(-1);
    navigate(next ? `/jobs/${next.jobNumber}` : isQuote ? '/quotes' : '/jobs');
  };

  const save = (finish: boolean) => {
    if (draft.siteId === null) {
      setEditingJob(job.jobNumber);
      toast(`Choose a site for the ${isQuote ? 'quote' : 'job'} before saving`, { warn: true });
      return;
    }
    const patch = draftChanges(job, draft);
    if (!Object.keys(patch).length) {
      if (finish) closeTab();
      else toast('No changes to save');
      return;
    }
    update.mutate(
      { id: job.id, patch },
      {
        onSuccess: () => {
          openJobsStore.setDraft(job.jobNumber, undefined);
          if (finish) {
            toast(`${what} saved`);
            closeTab();
          } else toast('Changes saved');
        },
        onError: (err) => toast(`Couldn't save: ${err.message}`, { warn: true }),
      },
    );
  };

  const cancel = () => {
    toast(dirty ? `${what} closed without saving` : `${what} closed`);
    closeTab();
  };

  const clientName =
    draft.clientId === job.client.id
      ? job.client.name
      : (clients.data?.find((c) => c.id === draft.clientId)?.name ?? '');
  const site =
    draft.siteId === job.site.id
      ? job.site
      : draft.siteId === null
        ? null
        : (sites.data?.find((x) => x.id === draft.siteId) ?? null);

  const actions = (
    <>
      <button type="button" className="btn" onClick={cancel} disabled={update.isPending}>
        Cancel
      </button>
      <button
        type="button"
        className={dirty ? 'btn jsave dirty' : 'btn jsave'}
        onClick={() => save(false)}
        disabled={update.isPending}
      >
        <Icon name="check" />
        Save
      </button>
      <button type="button" className="btn go" onClick={() => save(true)} disabled={update.isPending}>
        {isQuote ? 'Save and close' : 'Save and finish'}
      </button>
    </>
  );

  const openPos = (job.purchaseOrders ?? []).filter((p) => p.status !== 'CANCELLED').length;
  const tabButton = (key: Tab, icon: 'jobs' | 'inv' | 'po', label: string, extra?: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      className={tab === key ? 'on' : undefined}
      onClick={() => setTab(key)}
    >
      <Icon name={icon} />
      {label}
      {extra && <span className="c">{extra}</span>}
    </button>
  );

  return (
    <>
      <WorkspaceTabs activeJob={job.jobNumber} actions={actions} />
      <section className={editing ? 'jph card editing' : 'jph card'}>
        {editing ? (
          <JobDetailsEdit draft={draft} change={change} onDone={() => setEditingJob(null)} />
        ) : (
          <JobHeader
            job={job}
            draft={draft}
            change={change}
            now={now}
            clientName={clientName}
            site={site}
            onEdit={() => setEditingJob(job.jobNumber)}
            quoteActions={
              isQuote ? <QuoteActions job={job} dirty={dirty} onCosts={() => setTab('costs')} /> : undefined
            }
          />
        )}
        <nav className="jtabs jnav" role="tablist">
          {tabButton('job', 'jobs', 'Job')}
          {tabButton('costs', 'inv', 'Costs')}
          {tabButton('po', 'po', 'Purchase orders', openPos ? String(openPos) : undefined)}
          {!isQuote && (currentInvoice || tab === 'invoice') && tabButton('invoice', 'inv', 'Invoice')}
        </nav>
      </section>
      <div className="jlay">
        <div className="jmain">
          {tab === 'job' ? (
            <>
              <JobWorksCard draft={draft} change={change} />
              <JobAssetsCard job={job} />
              <div className="j2 jhalf">
                <div className="jsch">
                  <JobVisitsCard job={job} />
                </div>
                <div className="jcolB">
                  <JobDocsCard job={job} />
                </div>
              </div>
            </>
          ) : tab === 'costs' ? (
            <JobCostsCard
              jobId={job.id}
              lines={job.costLines ?? []}
              poNumbers={Object.fromEntries((job.purchaseOrders ?? []).map((p) => [p.id, p.poNumber]))}
              onInvoice={isQuote ? undefined : () => setTab('invoice')}
              quote={isQuote}
            />
          ) : tab === 'invoice' ? (
            <JobInvoiceTab
              job={job}
              go={invoiceGo}
              onGoDone={() => navigate(location.pathname, { replace: true, state: { tab: 'invoice' } })}
            />
          ) : (
            <JobPurchaseOrders job={job} />
          )}
        </div>
        <aside className="jside2">
          <JobActivityPanel jobId={job.id} activities={job.activities} />
        </aside>
      </div>
    </>
  );
}

function JobProblem({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <>
      <WorkspaceTabs />
      <section className="card">
        <div className="empty" role="alert">
          <b>{title}</b>
          <p>{text}</p>
          {children ?? (
            <Link className="btn sm" to="/jobs">
              Back to jobs
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
