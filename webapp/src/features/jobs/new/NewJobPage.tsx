import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../../api/client';
import { Dropdown } from '../../../components/ui/Dropdown';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/toastContext';
import { check, clean, firstError, inputProps, tidy } from '../../../lib/fieldRules';
import { Field } from '../form/Field';
import { engineerOptions } from '../form/engineerOptions';
import { ClientSiteFields } from '../form/ClientSiteFields';
import { useCreateJob, useCreateSite, type CreateJobBody } from '../form/formApi';
import {
  CategoryField,
  EngineerNotesField,
  InternalNotesField,
  PriorityButtons,
  RamsField,
  TargetField,
  TypeField,
} from '../form/JobFields';
import { joinCategories } from '../form/jobFormMeta';
import { WorkspaceTabs } from '../job/WorkspaceTabs';
import { useEngineerOptions } from '../jobsApi';
import { targetForPriority, timesWith } from '../jobTiming';
import { linkInboxMessage } from '../../inbox/inboxApi';
import { emptyNewJob, isStarted, newJobStore, useNewJob, type NewJobForm } from './newJobStore';
import { WorksOrderPanel } from './WorksOrderPanel';
import { docFromRead, fileBase64, formFromRead, readWorksOrder, woFiles, type WoDoc } from './worksOrder';

type Missing = Partial<Record<'client' | 'site' | 'description' | 'category' | 'visit', boolean>>;

const MISSING_LABEL: Record<keyof Missing, string> = {
  client: 'client',
  site: 'site',
  description: 'works description',
  category: 'category',
  visit: 'visit date',
};

/** "a", "a and b", "a, b and c" */
const listText = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

function findMissing(f: NewJobForm): Missing {
  return {
    client: f.clientId === null,
    site: f.siteId === null,
    description: !f.description.trim(),
    category: f.type !== 'SERVICE' && f.categories.length === 0,
    visit: f.visit.engineerIds.length > 0 && !f.visit.date,
  };
}

const parseMoney = (s: string) => {
  const n = Number.parseFloat(s.replace(/[,£\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** The prototype's "Filled from the document" mark on a field label. */
const FROM_DOC = (
  <em className="fdoc" title="Filled from the document">
    <Icon name="doc" />
  </em>
);

/** The works order's files and email, saved to the new job's documents. */
async function saveUploadedDocs(jobId: number, doc: WoDoc) {
  const uploads: { filename: string; mimeType: string; dataUrl: string }[] = [];
  if (doc.kind === 'email' && doc.text) {
    const mail = [doc.from && `From: ${doc.from}`, doc.date && `Date: ${doc.date}`, doc.subject && `Subject: ${doc.subject}`, '', doc.text]
      .filter((l) => typeof l === 'string')
      .join('\n');
    const name = (doc.subject || doc.name).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'Email';
    uploads.push({ filename: `${name}.txt`, mimeType: 'text/plain', dataUrl: await woFiles.dataUrlOf(new Blob([mail], { type: 'text/plain' })) });
  }
  for (const p of doc.pdfs) {
    const url = p.fileKey ? await woFiles.dataUrl(p.fileKey) : null;
    if (url) uploads.push({ filename: p.name, mimeType: 'application/pdf', dataUrl: url.replace(/^data:[^;,]*/, 'data:application/pdf') });
  }
  for (const u of uploads) await api.post(`/jobs/${jobId}/attachments`, { kind: 'doc', ...u });
  return uploads.length;
}

/** The prototype's New job page (renderNewJob / njForm / createJob). */
export function NewJobPage() {
  const stored = useNewJob();
  const form = stored ?? emptyNewJob();
  const navigate = useNavigate();
  const toast = useToast();
  const create = useCreateJob();
  const engineers = useEngineerOptions();
  const [tried, setTried] = useState(false);
  const [scanning, setScanning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const createSite = useCreateSite();

  // Visiting the page opens the New job tab.
  useEffect(() => newJobStore.open(), []);

  const started = isStarted(form);
  useEffect(() => {
    if (!started) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [started]);

  const set = (patch: Partial<NewJobForm>) => {
    // A field the user changes is no longer "from the document".
    const changed = Object.keys(patch);
    const filled = form.filled.filter((k) => !changed.includes(k) && !(k === 'category' && changed.includes('categories')));
    newJobStore.update(filled.length === form.filled.length ? patch : { ...patch, filled });
  };
  const isFilled = (k: string) => form.filled.includes(k);
  const docAct = (k: string, hint?: ReactNode) => (isFilled(k) ? FROM_DOC : hint);

  /** Reads an uploaded works order and fills the form in from it (the prototype's ingest). */
  const readFile = async (file: File) => {
    if (file.size > 12 * 1024 * 1024) return toast(`${file.name} is over 12 MB`, { warn: true });
    setScanning(file.name);
    try {
      const r = await readWorksOrder({
        file: { name: file.name, mimeType: file.type || undefined, dataBase64: await fileBase64(file) },
      });
      const doc = await docFromRead(r, file);
      const now = newJobStore.current() ?? form;
      newJobStore.update({ ...formFromRead(r, now, doc), fromInbox: null });
      setTried(false);
      toast(r.found.length ? `${r.found.length} details filled in from ${doc.name}` : `Couldn't find job details in ${doc.name}`);
    } catch (e) {
      toast(`Couldn't read ${file.name}: ${e instanceof Error ? e.message : 'unknown error'}`, { warn: true });
    } finally {
      setScanning(null);
    }
  };

  const removeDoc = () => {
    woFiles.clear();
    set({ woDoc: null, filled: [], fromInbox: null });
  };

  const addSuggestedSite = () => {
    const ns = form.woDoc?.newSite;
    if (!ns || form.clientId === null) return;
    createSite.mutate(
      {
        clientId: form.clientId,
        name: ns.name,
        address: ns.address || undefined,
        postcode: ns.postcode ? (check('postcode', ns.postcode) ? ns.postcode.toUpperCase() : tidy('postcode', ns.postcode)) : undefined,
        openingHours: ns.hours || undefined,
      },
      {
        onSuccess: (site) => {
          set({ siteId: site.id, woDoc: form.woDoc && { ...form.woDoc, newSite: null } });
          toast(`${site.name} added to the client's sites`);
        },
        onError: (e) => toast(`Couldn't add the site: ${e.message}`, { warn: true }),
      },
    );
  };
  const missing = tried ? findMissing(form) : {};

  const isQuote = form.quote;
  const what = isQuote ? 'quote' : 'job';
  const isCall = form.type === 'CALL' && !isQuote;
  const planned = isCall && form.priority === 7;
  const noTarget = planned && !form.planTarget;
  const target = form.target ?? targetForPriority(form.priority);

  const cancel = () => {
    if (started && !window.confirm(`Close the new ${what} and lose what you have filled in?`)) return;
    newJobStore.close();
    navigate(isQuote ? '/quotes' : '/jobs');
  };

  const submit = () => {
    setTried(true);
    const miss = findMissing(form);
    const keys = (Object.keys(miss) as (keyof Missing)[]).filter((k) => miss[k]);
    if (keys.length) {
      toast(`Add the ${listText(keys.map((k) => MISSING_LABEL[k]))} to create the ${what}`, { warn: true });
      return;
    }
    const v = form.visit;
    if (v.engineerIds.length && v.end <= v.start) {
      toast('The visit must finish after it starts', { warn: true });
      return;
    }
    const bad = firstError([['Quoted cost', 'money', form.quoted.replace(/[,£\s]/g, '')]]);
    if (bad) {
      toast(bad, { warn: true });
      return;
    }
    const text = (s: string) => s.trim() || undefined;
    const body: CreateJobBody & { clientPriority?: string } = {
      clientPriority: text(form.clientPriority),
      type: isQuote ? 'QUOTE' : form.type,
      ...(isQuote ? { quoteFor: form.type } : {}),
      name: form.name.trim(),
      category: joinCategories(form.categories),
      clientId: form.clientId!,
      siteId: form.siteId!,
      priority: isQuote ? 7 : form.priority,
      description: form.description.trim(),
      orderRef: text(form.orderRef),
      value: parseMoney(form.quoted),
      targetAt: noTarget || isQuote ? undefined : target,
      noTarget: noTarget || isQuote,
      ramsRequired: !isQuote && form.rams,
      officeNotesForEngineer: text(form.notes),
      engineerNoteImportant: form.engineerNoteImportant && !!form.notes.trim(),
      internalNotes: text(form.internalNotes),
      initialVisit: v.engineerIds.length
        ? { engineerIds: v.engineerIds, date: v.date, startTime: v.start, endTime: v.end }
        : undefined,
    };
    create.mutate(body, {
      onSuccess: async (job) => {
        const label = isQuote ? `Quote QU-${job.jobNumber}` : `Job ${job.jobNumber}`;
        // The works order goes on the job: from the Inbox the server copies the email and its files.
        setSaving(true);
        let docs = '';
        try {
          if (form.fromInbox !== null) {
            await linkInboxMessage(form.fromInbox, { jobNumber: job.jobNumber, created: true, saveDocs: true });
            docs = ', with the email and its files';
          } else if (form.woDoc) {
            const n = await saveUploadedDocs(job.id, form.woDoc);
            if (n) docs = `, with the works order`;
          }
        } catch (e) {
          toast(`${label} created, but the works order wasn't saved to it: ${e instanceof Error ? e.message : ''}`, {
            warn: true,
          });
        }
        setSaving(false);
        newJobStore.close();
        toast(`${label} created${docs}`);
        navigate(`/jobs/${job.jobNumber}`);
      },
      onError: (e) => toast(`Couldn't create the ${what}: ${e.message}`, { warn: true }),
    });
  };

  const actions = (
    <>
      <button type="button" className="btn" onClick={cancel} disabled={create.isPending || saving}>
        Cancel
      </button>
      <button type="button" className="btn go" onClick={submit} disabled={create.isPending || saving || !!scanning}>
        <Icon name="check" />
        {create.isPending || saving ? 'Creating…' : isQuote ? 'Create quote' : 'Create job'}
      </button>
    </>
  );

  return (
    <>
      <WorkspaceTabs activeNew />
      <div className="njhead">
        <div>
          <h1>{isQuote ? 'New quote' : 'New job'}</h1>
          <p>
            {isQuote
              ? 'Upload the client request to fill this in, or type it yourself.'
              : 'Upload the works order to fill this in, or type it yourself.'}
          </p>
        </div>
        <div className="row-r">{actions}</div>
      </div>

      <div className="nj">
        <div className="njl">
          <section className="card njc">
            <h2>Client and site</h2>
            <div className="ng">
              <ClientSiteFields
                clientId={form.clientId}
                siteId={form.siteId}
                onChange={(cs) => set(cs)}
                missingClient={missing.client}
                missingSite={missing.site}
              />
            </div>
            {form.woDoc?.clientName && form.clientId === null && (
              <p className="njsub" style={{ margin: '10px 0 0' }}>
                The document names <b>{form.woDoc.clientName}</b>, which isn&apos;t a client yet. Pick the client, or
                add it with New.
              </p>
            )}
            {form.woDoc?.newSite && form.clientId !== null && form.siteId === null && (
              <div className="newbox" style={{ marginTop: 12 }}>
                <div className="nbh">
                  <b>Site on the document</b>
                  <button type="button" className="linkb" onClick={() => set({ woDoc: { ...form.woDoc!, newSite: null } })}>
                    Dismiss
                  </button>
                </div>
                <p style={{ margin: '0 0 10px' }}>
                  {[form.woDoc.newSite.name, form.woDoc.newSite.address, form.woDoc.newSite.postcode]
                    .filter((x, i, a) => x && a.indexOf(x) === i)
                    .join(', ')}
                </p>
                <button
                  type="button"
                  className="btn sm go savebtn"
                  onClick={addSuggestedSite}
                  disabled={createSite.isPending}
                >
                  <Icon name="plus" />
                  Add this site to the client
                </button>
              </div>
            )}
          </section>

          <section className="card njc">
            <h2>{isQuote ? 'The quote' : 'The job'}</h2>
            <div className="ng">
              <Field label={isQuote ? 'Quote name' : 'Job name'} className={isFilled('name') ? 'filled' : undefined} act={docAct('name')}>
                <input
                  className="in"
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                  aria-label={isQuote ? 'Quote name' : 'Job name'}
                />
              </Field>
              <TypeField
                value={form.type}
                onChange={(type) => set({ type })}
                label={isQuote ? 'Quote type' : 'Job type'}
              />
              {form.type !== 'SERVICE' && (
                <CategoryField
                  value={form.categories}
                  onChange={(categories) => set({ categories })}
                  missing={missing.category}
                />
              )}
              <Field
                label="Client order no."
                hint="PO or WO"
                className={isFilled('orderRef') ? 'filled' : undefined}
                act={docAct('orderRef')}
              >
                <input
                  className="in"
                  value={form.orderRef}
                  onChange={(e) => set({ orderRef: e.target.value })}
                  aria-label="Client order number"
                />
              </Field>
              <Field
                label="Quoted cost"
                hint={isQuote ? 'Optional. Add the detail in Costs later' : 'Optional, if this job was quoted'}
              >
                <label className="money">
                  £
                  <input
                    className="in"
                    {...inputProps('money')}
                    value={form.quoted}
                    onChange={(e) => set({ quoted: clean('money', e.target.value) })}
                    aria-label="Quoted cost"
                  />
                </label>
              </Field>
              <Field
                label={isQuote ? 'Quoted works description' : 'Works description'}
                req
                full
                missing={missing.description}
                className={isFilled('description') ? 'filled' : undefined}
                act={docAct('description')}
              >
                <textarea
                  className="in"
                  rows={3}
                  value={form.description}
                  onChange={(e) => set({ description: e.target.value })}
                  aria-label="Works description"
                />
              </Field>
              <EngineerNotesField
                value={form.notes}
                onChange={(notes) => set({ notes })}
                important={form.engineerNoteImportant}
                onImportant={(engineerNoteImportant) => set({ engineerNoteImportant })}
              />
              <InternalNotesField value={form.internalNotes} onChange={(internalNotes) => set({ internalNotes })} />
            </div>
          </section>

          <section className="card njc" hidden={isQuote}>
            <h2>
              {form.type === 'SERVICE' ? 'Service due' : isCall ? 'Priority and deadlines' : 'Target completion date'}
            </h2>
            {form.type === 'SERVICE' && (
              <p className="njsub" style={{ margin: '-6px 0 14px' }}>
                PPM jobs don&apos;t use a response priority.
              </p>
            )}
            {isCall && (
              // Picking a priority resets the target to that priority's deadline.
              <PriorityButtons value={form.priority} onChange={(priority) => set({ priority, target: null })} />
            )}
            <div className="ng">
              <TargetField
                type={form.type}
                priority={form.priority}
                target={noTarget ? null : target}
                onTarget={(t) => set({ target: t })}
                planTarget={form.planTarget}
                onPlanTarget={(planTarget) => set({ planTarget })}
                hint={
                  form.type === 'SERVICE'
                    ? 'Can be changed'
                    : isCall
                      ? 'Set by priority, can be changed'
                      : 'When the work should be finished'
                }
              />
              <RamsField value={form.rams} onChange={(rams) => set({ rams })} />
            </div>
          </section>

          <section className="card njc">
            <div className="njch njsch">
              <div>
                <h2>Schedule</h2>
              </div>
            </div>
            <p className="njschp">
              {isQuote ? 'Book a site visit to survey the work.' : 'Book engineer(s) to attend.'}{' '}
              <span>Optional, can be booked later from the schedule.</span>
            </p>
            <div className="ng">
              <Field label="Engineers" full>
                <Dropdown
                  multi
                  value={form.visit.engineerIds.map(String)}
                  onChange={(ids) => set({ visit: { ...form.visit, engineerIds: ids.map(Number) } })}
                  options={engineerOptions(engineers.data)}
                  placeholder={engineers.isPending ? 'Loading engineers…' : 'Choose engineers'}
                  search
                  ariaLabel="Engineers"
                />
              </Field>
              {form.visit.engineerIds.length > 0 && (
                <>
                  <Field label="Date" req missing={missing.visit}>
                    <input
                      type="date"
                      className="in"
                      value={form.visit.date}
                      onChange={(e) => set({ visit: { ...form.visit, date: e.target.value } })}
                      aria-label="Visit date"
                    />
                  </Field>
                  <Field label="Time">
                    <div className="two">
                      <Dropdown
                        className="tsel"
                        value={form.visit.start}
                        onChange={(start) => set({ visit: { ...form.visit, start } })}
                        options={timesWith(form.visit.start).map((t) => ({ value: t, label: t }))}
                        ariaLabel="Start time"
                      />
                      <Dropdown
                        className="tsel"
                        value={form.visit.end}
                        onChange={(end) => set({ visit: { ...form.visit, end } })}
                        options={timesWith(form.visit.end).map((t) => ({ value: t, label: t }))}
                        ariaLabel="Finish time"
                      />
                    </div>
                  </Field>
                </>
              )}
            </div>
          </section>

          <div className="njfoot">{actions}</div>
        </div>

        <aside className="njr">
          <WorksOrderPanel
            doc={form.woDoc}
            scanning={scanning}
            isQuote={isQuote}
            onFile={readFile}
            onRemove={removeDoc}
            onView={(view) => form.woDoc && set({ woDoc: { ...form.woDoc, view } })}
          />
        </aside>
      </div>
    </>
  );
}
