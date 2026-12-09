import { CATEGORY_GROUPS } from '../jobs/form/jobFormMeta';
import { newJobStore } from '../jobs/new/newJobStore';
import { dmy, inWarr, lastFailed, type Asset } from './assetModel';

const JOB_CATS = CATEGORY_GROUPS.flatMap(([, l]) => l);
/** The job categories for some assets, as the New job form offers them. */
const catsOf = (as: Asset[]) => [...new Set(as.map((x) => x.cat))].filter((c) => JOB_CATS.includes(c));

/**
 * Start a new job for assets on one site, filled in as the prototype's jobFromAsset(s) does, with the
 * assets' client and site. Returns the message to show.
 */
export function startJobFromAssets(as: Asset[]): string {
  const a = as[0];
  const cats = [...new Set(as.map((x) => x.cat))];
  newJobStore.close();
  newJobStore.openJob();
  newJobStore.update({
    clientId: a.client.id,
    siteId: a.site.id,
    type: 'SERVICE',
    categories: catsOf(as),
    ...(as.length === 1
      ? {
          name: `${a.freq} ${a.cat.toLowerCase()} service`,
          description: `${a.freq} service of ${a.name} (${a.no})${a.loc ? `, ${a.loc}` : ''}.`,
        }
      : {
          name: `${cats.join(' and ')} service`,
          description: `Service of ${as.length} assets: ${as.map((x) => `${x.name} (${x.no})`).join(', ')}.`,
        }),
  });
  return as.length === 1 ? `New job started for ${a.name} ${a.no}` : `New job started for ${as.length} assets`;
}

/**
 * Start a new quote for assets on one site (quoteFromAssets). Returns the message to show, or null when
 * a job form with something in it is open, which the user must finish first.
 */
export function startQuoteFromAssets(as: Asset[], rem: boolean): { msg: string; warn: boolean } | null {
  if (!newJobStore.openQuote()) return null;
  const a = as[0];
  const cats = [...new Set(as.map((x) => x.cat))];
  const fails = as.filter(lastFailed).map((x) => ({ x, f: x.lastResult! }));
  const lines = (rem && fails.length ? fails : as.map((x) => ({ x, f: undefined }))).map(
    (o) =>
      `${o.x.name} (${o.x.no})${o.x.loc ? `, ${o.x.loc}` : ''}${
        o.f ? ': ' + (o.f.notes || 'remedial work needed') + ` Found on job ${o.f.job}, ${dmy(o.f.at)}.` : ''
      }`,
  );
  newJobStore.update({
    clientId: a.client.id,
    siteId: a.site.id,
    categories: catsOf(as),
    name: rem ? `${cats.join(' and ')} remedials` : `${cats.join(' and ')} ${as.length > 1 ? 'works' : 'quote'}`,
    description:
      (rem ? 'Remedial works following the last service:\n' : 'Works to quote:\n') +
      lines.map((l) => '• ' + l).join('\n'),
  });
  const w = as.filter(inWarr);
  return w.length
    ? {
        msg: `${w.map((x) => x.name + ' ' + x.no).join(', ')} ${w.length > 1 ? 'are' : 'is'} still in warranty. Check with the manufacturer before quoting`,
        warn: true,
      }
    : { msg: `New quote started for ${as.length > 1 ? as.length + ' assets' : a.name + ' ' + a.no}`, warn: false };
}
