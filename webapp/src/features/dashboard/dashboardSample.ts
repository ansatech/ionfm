/**
 * The prototype's sample figures for the dashboard (ion-group-jobs.html, renderDash), captured from
 * the prototype as it renders them. Stage 1 shows the prototype's screens; real figures come with the API.
 */

export type Bucket = { full: string; l: string; l2?: string; v: number };
export type Period = 'day' | 'week' | 'month';

export const JOBS_LOGGED: Record<Period, Bucket[]> = {
  day: [
    { full: '20/10/26', l: 'Tu', l2: '20', v: 0 },
    { full: '21/10/26', l: 'We', l2: '21', v: 2 },
    { full: '22/10/26', l: 'Th', l2: '22', v: 0 },
    { full: '23/10/26', l: 'Fr', l2: '23', v: 2 },
    { full: '24/10/26', l: 'Sa', l2: '24', v: 1 },
    { full: '25/10/26', l: 'Su', l2: '25', v: 1 },
    { full: '26/10/26', l: 'Mo', l2: '26', v: 1 },
    { full: '27/10/26', l: 'Tu', l2: '27', v: 7 },
    { full: '28/10/26', l: 'We', l2: '28', v: 1 },
    { full: '29/10/26', l: 'Th', l2: '29', v: 3 },
    { full: '30/10/26', l: 'Fr', l2: '30', v: 4 },
    { full: '31/10/26', l: 'Sa', l2: '31', v: 0 },
    { full: '01/11/26', l: 'Su', l2: '1', v: 4 },
    { full: '02/11/26', l: 'Mo', l2: '2', v: 4 },
  ],
  week: [
    { full: 'Week of 14/09/26', l: '14/09', v: 1 },
    { full: 'Week of 21/09/26', l: '21/09', v: 2 },
    { full: 'Week of 28/09/26', l: '28/09', v: 2 },
    { full: 'Week of 05/10/26', l: '05/10', v: 2 },
    { full: 'Week of 12/10/26', l: '12/10', v: 6 },
    { full: 'Week of 19/10/26', l: '19/10', v: 7 },
    { full: 'Week of 26/10/26', l: '26/10', v: 20 },
    { full: 'Week of 02/11/26', l: '02/11', v: 4 },
  ],
  month: [
    { full: 'Jun 2026', l: 'Jun', v: 0 },
    { full: 'Jul 2026', l: 'Jul', v: 1 },
    { full: 'Aug 2026', l: 'Aug', v: 3 },
    { full: 'Sep 2026', l: 'Sep', v: 5 },
    { full: 'Oct 2026', l: 'Oct', v: 33 },
    { full: 'Nov 2026', l: 'Nov', v: 8 },
  ],
};

export const INVOICED: Record<Period, Bucket[]> = {
  day: [
    { full: '20/10/26', l: 'Tu', l2: '20', v: 0 },
    { full: '21/10/26', l: 'We', l2: '21', v: 0 },
    { full: '22/10/26', l: 'Th', l2: '22', v: 0 },
    { full: '23/10/26', l: 'Fr', l2: '23', v: 0 },
    { full: '24/10/26', l: 'Sa', l2: '24', v: 0 },
    { full: '25/10/26', l: 'Su', l2: '25', v: 0 },
    { full: '26/10/26', l: 'Mo', l2: '26', v: 0 },
    { full: '27/10/26', l: 'Tu', l2: '27', v: 0 },
    { full: '28/10/26', l: 'We', l2: '28', v: 0 },
    { full: '29/10/26', l: 'Th', l2: '29', v: 0 },
    { full: '30/10/26', l: 'Fr', l2: '30', v: 0 },
    { full: '31/10/26', l: 'Sa', l2: '31', v: 0 },
    { full: '01/11/26', l: 'Su', l2: '1', v: 0 },
    { full: '02/11/26', l: 'Mo', l2: '2', v: 0 },
  ],
  week: [
    { full: 'Week of 14/09/26', l: '14/09', v: 411 },
    { full: 'Week of 21/09/26', l: '21/09', v: 406 },
    { full: 'Week of 28/09/26', l: '28/09', v: 693 },
    { full: 'Week of 05/10/26', l: '05/10', v: 561 },
    { full: 'Week of 12/10/26', l: '12/10', v: 5979 },
    { full: 'Week of 19/10/26', l: '19/10', v: 0 },
    { full: 'Week of 26/10/26', l: '26/10', v: 0 },
    { full: 'Week of 02/11/26', l: '02/11', v: 0 },
  ],
  month: [
    { full: 'Jun 2026', l: 'Jun', v: 0 },
    { full: 'Jul 2026', l: 'Jul', v: 0 },
    { full: 'Aug 2026', l: 'Aug', v: 826 },
    { full: 'Sep 2026', l: 'Sep', v: 2324 },
    { full: 'Oct 2026', l: 'Oct', v: 6540 },
    { full: 'Nov 2026', l: 'Nov', v: 0 },
  ],
};
/** The tiles and rows, as the prototype shows them. */
export const DASH = {
  jobsOverdue: 2,
  ramsOutstanding: 1,
  reportsToReview: 18,
  readyToInvoice: { n: 1, value: '£923.90' },
  outstanding: { n: 5, value: '£9,166.74' },
  overdue: { n: 2, value: '£1,319.04' },
  waitingForPo: 2,
  draftQuotes: 1,
  awaitingApproval: { n: 1, value: '£1,140.00' },
  ppmsAutoLogged: 8,
  assetsOverdue: 22,
  posToReceive: { n: 21, value: '£6,587.50' },
  posInQuery: 6,
  supplierInvoicesToApprove: 6,
};

/** "Past their priority deadline…": the prototype's ATTN descriptions. */
export const ATTN_TEXT = {
  overdue: 'Past their priority deadline and not yet complete',
  rams: 'RAMS needed before the engineer can attend',
  ppm: 'Logged 14 days before due, last 7 days',
};
