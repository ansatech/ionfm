import type { JobAttachment, JobDetail, JobVisitDetail } from '../jobs/job/jobApi';
import { dmy } from '../jobs/jobList';
import {
  cardTitle,
  cardVisit,
  extrasOf,
  hhmm,
  isQuote,
  realRef,
  sheetOf,
  toMin,
  typeLabel,
  type CardData,
} from './jobCard';

/** Which report: a job's visits on one day, or one engineer's when a joint visit is split. */
export type ReportRef = { key: string; jobNumber: number; date: string; visitIds: number[]; split: boolean };

/** What the office changes on the report before it goes (the prototype's REP entry). */
export type ReportState = {
  desc: string;
  extras: { who: string; text: string }[];
  notes: Record<number, string>;
  times: Record<number, { trav: string; arr: string; left: string }>;
  /** Photos and videos on the report, by attachment id. */
  ph: Set<number>;
  /** Assets on the report, by JobAsset id. */
  as: Set<number>;
  /** Documents to send with it, by attachment id. */
  docs: Set<number>;
};

const SIG_KINDS = ['customer_sig', 'engineer_sig'];
export const isMedia = (d: JobAttachment) =>
  !SIG_KINDS.includes(d.kind) && (d.mimeType.startsWith('image/') || d.mimeType.startsWith('video/'));
/** Documents that can go with a report: not photos, signatures or job cards. */
export const isReportDoc = (d: JobAttachment) =>
  !isMedia(d) && !SIG_KINDS.includes(d.kind) && d.kind !== 'jobcard' && !/^(Master )?[Jj]ob card /.test(d.filename);
/** Assets with a finished service sheet. */
export const servicedAssets = (job: JobDetail) => (job.jobAssets ?? []).filter((a) => sheetOf(a.formStatus).done);

const localYmd = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Travel start: as recorded, else worked back from the travel minutes. */
function travelStart(v: JobVisitDetail) {
  const t = hhmm(v.travelStartedAt);
  const arr = hhmm(v.arrivedAt);
  if (t || !arr || !v.travelMins) return t;
  const m = Math.max(0, toMin(arr) - v.travelMins);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** The prototype's repInit: the report as the engineer left it. */
export function initReport(job: JobDetail, visits: JobVisitDetail[], date: string): ReportState {
  const media = (job.attachments ?? []).filter(isMedia);
  const sameDay = media.filter((d) => localYmd(d.createdAt) === date);
  return {
    desc: (job.returnVisit && job.returnVisitDesc) || job.description || '',
    extras: extrasOf(job),
    notes: Object.fromEntries(visits.map((v) => [v.id, v.workCarriedOut ?? ''])),
    times: Object.fromEntries(
      visits.map((v) => [v.id, { trav: travelStart(v), arr: hhmm(v.arrivedAt), left: hhmm(v.leftAt) }]),
    ),
    ph: new Set((sameDay.length ? sameDay : media).map((d) => d.id)),
    as: new Set(servicedAssets(job).map((a) => a.id)),
    docs: new Set<number>(),
  };
}

/** Contacts as the job card shows them. */
export type CardContacts = { clientContact: CardData['clientContact']; siteContact: CardData['siteContact'] };

/** The job card from the job and the report (the prototype's repDocHtml). */
export function cardData(
  job: JobDetail,
  visits: JobVisitDetail[],
  R: ReportState,
  contacts: CardContacts,
  master = false,
): CardData {
  const site = job.site as { name: string; address?: string | null; postcode?: string | null };
  const media = (job.attachments ?? []).filter((d) => isMedia(d) && R.ph.has(d.id));
  return {
    title: cardTitle(job, master),
    sub: [typeLabel(job), job.category].filter(Boolean).join(', '),
    client: job.client.name,
    site: { name: site.name, address: site.address ?? null, postcode: site.postcode ?? null },
    ...contacts,
    orderRef: realRef(job.orderRef),
    jobName: job.name,
    jobNo: `${isQuote(job) ? 'QU-' : ''}${job.jobNumber}`,
    category: job.category,
    logged: dmy(job.createdAt),
    descLabel: job.returnVisit && job.returnVisitDesc ? 'Return visit' : 'Works description',
    desc: R.desc,
    extras: R.extras.filter((x) => x.text.trim()),
    visits: visits.map((v) =>
      cardVisit(v, R.times[v.id] ? { arr: R.times[v.id].arr, left: R.times[v.id].left, notes: R.notes[v.id] ?? '' } : undefined),
    ),
    assets: servicedAssets(job)
      .filter((a) => R.as.has(a.id))
      .map((a) => ({
        name: a.asset.name,
        tag: a.asset.assetTag,
        loc: a.asset.location ?? '',
        fail: sheetOf(a.formStatus).fail,
      })),
    photos: media.filter((d) => d.mimeType.startsWith('image/')).map((d) => ({ name: d.filename, src: d.dataUrl })),
    videos: media.filter((d) => d.mimeType.startsWith('video/')).length,
  };
}

/** Finished visits by our own engineers with times, for the master job card. */
export const masterVisits = (job: JobDetail) =>
  job.visits
    .filter(
      (v) =>
        !v.engineer.isSubcontractor &&
        !['Booked', 'Travelling', 'On site'].includes(v.outcome) &&
        (v.arrivedAt || v.leftAt || v.workCarriedOut),
    )
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
