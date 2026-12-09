import type { QuoteFor } from '../../quotes/quotesApi';
import type { JobDetail, JobPatch } from './jobApi';

/**
 * The editable part of a job while it is open. Changes stay here until the
 * user saves, as in the prototype (Save / Save and finish / Cancel).
 */
export type JobDraft = {
  name: string;
  type: JobDetail['type'];
  /** Quotes only: the kind of job the work becomes. */
  quoteFor: QuoteFor;
  category: string;
  clientId: number;
  /** Null after the client changes, until a site of that client is chosen. */
  siteId: number | null;
  status: JobDetail['status'];
  subStatus: string | null;
  priority: number;
  targetAt: string | null;
  noTarget: boolean;
  orderRef: string;
  description: string;
  ramsRequired: boolean;
  ramsSent: boolean;
  returnVisit: boolean;
  returnVisitDesc: string;
  extraWorks: boolean;
  extraWorksDesc: string;
  extraWorksBy: string;
  officeNotesForEngineer: string;
  engineerNoteImportant: boolean;
  internalNotes: string;
};

export function draftFromJob(j: JobDetail): JobDraft {
  return {
    name: j.name,
    type: j.type,
    quoteFor: j.quoteFor ?? 'CALL',
    category: j.category,
    clientId: j.client.id,
    siteId: j.site.id,
    status: j.status,
    subStatus: j.subStatus,
    priority: j.priority,
    targetAt: j.targetAt,
    noTarget: j.noTarget,
    orderRef: j.orderRef ?? '',
    description: j.description ?? '',
    ramsRequired: j.ramsRequired,
    ramsSent: j.ramsSent,
    returnVisit: j.returnVisit,
    returnVisitDesc: j.returnVisitDesc ?? '',
    extraWorks: j.extraWorks,
    extraWorksDesc: j.extraWorksDesc ?? '',
    extraWorksBy: j.extraWorksBy ?? '',
    officeNotesForEngineer: j.officeNotesForEngineer ?? '',
    engineerNoteImportant: j.engineerNoteImportant,
    internalNotes: j.internalNotes ?? '',
  };
}

const sameTime = (a: string | null, b: string | null) =>
  a === b || (a !== null && b !== null && new Date(a).getTime() === new Date(b).getTime());

/** Only the fields that differ from the saved job, ready for PATCH. Empty text is sent as null. */
export function draftChanges(j: JobDetail, d: JobDraft): JobPatch {
  const saved = draftFromJob(j);
  const patch: JobPatch = {};
  const text = (v: string) => (v.trim() ? v : null);

  if (d.status !== saved.status || d.subStatus !== saved.subStatus) {
    // The API only changes subStatus when it is sent, so always send both.
    patch.status = d.status;
    patch.subStatus = d.subStatus;
  }
  if (d.name.trim() !== saved.name.trim()) patch.name = d.name.trim();
  if (d.type !== saved.type) patch.type = d.type;
  if (j.type === 'QUOTE' && d.quoteFor !== saved.quoteFor) patch.quoteFor = d.quoteFor;
  if (d.category !== saved.category) patch.category = d.category;
  // The API checks the site belongs to the client, so send both together.
  if ((d.clientId !== saved.clientId || d.siteId !== saved.siteId) && d.siteId !== null) {
    patch.clientId = d.clientId;
    patch.siteId = d.siteId;
  }
  if (d.priority !== saved.priority) patch.priority = d.priority;
  if (!sameTime(d.targetAt, saved.targetAt)) patch.targetAt = d.targetAt;
  if (d.noTarget !== saved.noTarget) patch.noTarget = d.noTarget;

  const textFields = [
    'orderRef',
    'description',
    'returnVisitDesc',
    'extraWorksDesc',
    'extraWorksBy',
    'officeNotesForEngineer',
    'internalNotes',
  ] as const;
  for (const k of textFields) if (d[k] !== saved[k]) patch[k] = text(d[k]);

  const flags = ['ramsRequired', 'ramsSent', 'returnVisit', 'extraWorks', 'engineerNoteImportant'] as const;
  for (const k of flags) if (d[k] !== saved[k]) patch[k] = d[k];

  return patch;
}

export const hasChanges = (j: JobDetail, d: JobDraft) =>
  Object.keys(draftChanges(j, d)).length > 0 || d.siteId === null;

/**
 * The job's draft, or a fresh one from the saved job. A draft kept by an older
 * build may lack newer fields; those take the saved values.
 */
export const currentDraft = (j: JobDetail, d: Partial<JobDraft> | undefined): JobDraft => ({
  ...draftFromJob(j),
  ...d,
});
