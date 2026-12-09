import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Dropdown } from '../../../components/ui/Dropdown';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/toastContext';
import { Field } from '../form/Field';
import { engineerOptions } from '../form/engineerOptions';
import { ClientSiteFields } from '../form/ClientSiteFields';
import { useCreateJob, type CreateJobBody } from '../form/formApi';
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
import { emptyNewJob, isStarted, newJobStore, useNewJob, type NewJobForm } from './newJobStore';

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

/** The prototype's New job page (renderNewJob / njForm / createJob). */
export function NewJobPage() {
  const stored = useNewJob();
  const form = stored ?? emptyNewJob();
  const navigate = useNavigate();
  const toast = useToast();
  const create = useCreateJob();
  const engineers = useEngineerOptions();
  const [tried, setTried] = useState(false);

  // Visiting the page opens the New job tab.
  useEffect(() => newJobStore.open(), []);

  const started = isStarted(form);
  useEffect(() => {
    if (!started) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [started]);

  const set = (patch: Partial<NewJobForm>) => newJobStore.update(patch);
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
    const text = (s: string) => s.trim() || undefined;
    const body: CreateJobBody = {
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
      onSuccess: (job) => {
        newJobStore.close();
        toast(isQuote ? `Quote QU-${job.jobNumber} created` : `Job ${job.jobNumber} created`);
        navigate(`/jobs/${job.jobNumber}`);
      },
      onError: (e) => toast(`Couldn't create the ${what}: ${e.message}`, { warn: true }),
    });
  };

  const actions = (
    <>
      <button type="button" className="btn" onClick={cancel} disabled={create.isPending}>
        Cancel
      </button>
      <button type="button" className="btn go" onClick={submit} disabled={create.isPending}>
        <Icon name="check" />
        {create.isPending ? 'Creating…' : isQuote ? 'Create quote' : 'Create job'}
      </button>
    </>
  );

  return (
    <>
      <WorkspaceTabs activeNew />
      <div className="njhead">
        <div>
          <h1>{isQuote ? 'New quote' : 'New job'}</h1>
          <p>{isQuote ? 'Fill in what the client has asked for.' : 'Fill in the works order details.'}</p>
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
          </section>

          <section className="card njc">
            <h2>{isQuote ? 'The quote' : 'The job'}</h2>
            <div className="ng">
              <Field label={isQuote ? 'Quote name' : 'Job name'}>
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
              <Field label="Client order no." hint="PO or WO">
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
                    inputMode="decimal"
                    value={form.quoted}
                    onChange={(e) => set({ quoted: e.target.value })}
                    aria-label="Quoted cost"
                  />
                </label>
              </Field>
              <Field
                label={isQuote ? 'Quoted works description' : 'Works description'}
                req
                full
                missing={missing.description}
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
          <section className="card">
            <div className="ph">
              <span className="stepchip">
                <Icon name="clock" />
                Not ported yet
              </span>
              <h2>Works order</h2>
              <p>
                Uploading a PDF or email works order to fill this form in is being moved over next. For now, type the
                details in.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
