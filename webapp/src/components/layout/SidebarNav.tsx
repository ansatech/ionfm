import { Fragment, useMemo, useState } from 'react';
import { OPEN_STATUSES, isQuoteJob } from '../../engine/constants';
import { ICONS } from '../../engine/icons';
import { PAGE_REGISTRY, type PageMeta } from '../../pages';
import type { RouteSlug } from '../../routes/routes';
import { useWorkspace } from '../../store/workspaceStore';

const SECTION_ORDER: readonly { key: PageMeta['section']; heading: string | null }[] = [
  { key: 'core', heading: null },
  { key: 'compliance', heading: 'Compliance' },
  { key: 'purchasing', heading: 'Purchasing' },
  { key: 'money', heading: 'Money' },
  { key: 'people', heading: 'People' },
];

const ROUTE_ICON_KEYS: Record<RouteSlug, keyof typeof ICONS> = {
  dashboard: 'dash',
  inbox: 'inbox',
  jobs: 'jobs',
  jreports: 'form',
  schedule: 'cal',
  quotes: 'quote',
  assets: 'asset',
  forms: 'form',
  pos: 'po',
  suppliers: 'sup',
  stock: 'stock',
  invoices: 'inv',
  reports: 'dash',
  engineers: 'eng',
  subs: 'sup',
  tracker: 'van',
  clients: 'client',
  sites: 'pin',
};

const ALL_PAGES = Object.values(PAGE_REGISTRY);

/** Sidebar navigation driven by PAGE_REGISTRY and live workspace badge counts. */
export function SidebarNav() {
  const { activeRoute, navigate, data } = useWorkspace();
  const [nowTs] = useState(() => Date.now());

  const badges = useMemo<Partial<Record<RouteSlug, number>>>(() => {
    if (!data) return {};
    const inboxUnread = (data.inbox || []).filter((m) => !m.done).length;
    const openJobs = (data.jobs || []).filter(
      (j) => !isQuoteJob(j) && OPEN_STATUSES.includes((j.st || '').toLowerCase()),
    ).length;
    const sentQuotes = (data.jobs || []).filter(
      (j) => isQuoteJob(j) && (j.qst || j.st || '').toLowerCase() === 'sent',
    ).length;
    let overdueAssets = 0;
    Object.values(data.assets || {}).forEach((list) => {
      (list || []).forEach((a) => {
        const dt = a.next instanceof Date ? a.next : a.next ? new Date(a.next) : null;
        if (dt && dt.getTime() < nowTs) overdueAssets += 1;
      });
    });

    return {
      inbox: inboxUnread,
      jobs: openJobs,
      quotes: sentQuotes,
      assets: overdueAssets,
    };
  }, [data, nowTs]);

  return (
    <nav className="nav" aria-label="Workspace sections">
      {SECTION_ORDER.map((section) => {
        const items = ALL_PAGES.filter((p) => p.section === section.key);
        return (
          <Fragment key={section.key}>
            {section.heading ? <div className="navh">{section.heading}</div> : null}
            {items.map((page) => {
              const badge = badges[page.slug] || 0;
              const isActive = activeRoute === page.slug;
              const iconMarkup = ICONS[ROUTE_ICON_KEYS[page.slug]] || '';
              return (
                <button
                  key={page.slug}
                  type="button"
                  className={isActive ? 'on' : undefined}
                  data-tip={`${page.title}${badge ? ` (${badge})` : ''}`}
                  aria-label={page.title}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigate(page.slug)}
                >
                  <svg
                    className="ico"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: iconMarkup }}
                  />
                  <span>{page.title}</span>
                  {badge > 0 ? (
                    <span className={`badge${page.slug === 'inbox' ? ' hot' : ''}`}>
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </Fragment>
        );
      })}
    </nav>
  );
}
