import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Briefcase, FileSpreadsheet, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { TypeBadge } from './ui/Badges';

export function WorkspaceTabs({ actions }: { actions?: React.ReactNode }) {
  const { tabs, closeTab } = useWorkspace();
  const location = useLocation();

  if (tabs.length === 0 && !actions) return null;

  const isQuoteContext = location.pathname === '/quotes';
  const currentUrl = location.pathname + location.search;
  const isRootActive = currentUrl === '/jobs' || currentUrl === '/quotes';

  return (
    <div className="flex items-end gap-1.5 px-1 -mt-1 -mb-1 flex-wrap" role="tablist">
      {tabs.length > 0 && (
        <Link
          to={isQuoteContext ? '/quotes' : '/jobs'}
          className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-[14px] border text-[13px] font-bold whitespace-nowrap transition-colors ${
            isRootActive
              ? 'bg-[#E7EAE4] border-[#D6DAD2] text-[var(--head)]'
              : 'bg-white border-[var(--line)] text-[var(--muted)] hover:text-[var(--head)]'
          }`}
        >
          {isQuoteContext ? (
            <FileSpreadsheet className="w-4 h-4" />
          ) : (
            <Briefcase className="w-4 h-4" />
          )}
          <span>{isQuoteContext ? 'Quotes' : 'Jobs'}</span>
        </Link>
      )}

      {tabs.map((t) => {
        const active = currentUrl === t.path || (t.path.indexOf('?') === -1 && location.pathname === t.path);
        const isNewDot = t.key === 'new-job' || t.key === 'new-quote';
        return (
          <div
            key={t.key}
            role="tab"
            className={`inline-flex items-center gap-2 h-10 pl-3.5 pr-2 rounded-[14px] border text-[13px] font-bold whitespace-nowrap transition-colors ${
              active
                ? isNewDot
                  ? 'bg-[#E7EAE4] border-[#D6DAD2] text-[var(--head)]'
                  : 'bg-[var(--limeSoft)] border-[var(--limeLine)] text-[var(--limeInk)]'
                : 'bg-white border-[var(--line)] text-[var(--muted)] hover:text-[var(--head)]'
            }`}
          >
            <Link to={t.path} className="inline-flex items-center gap-2 max-w-[230px] truncate">
              {isNewDot && <span className="w-2 h-2 rounded-full bg-[var(--lime)] shrink-0" />}
              {t.jobType && <TypeBadge type={t.jobType} />}
              {t.jobNumber !== undefined && (
                <span className="num font-extrabold">
                  {String(t.jobNumber).startsWith('QU-') ? t.jobNumber : `#${t.jobNumber}`}
                </span>
              )}
              <span className="truncate">{t.label}</span>
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                closeTab(t.key);
              }}
              className={`w-6 h-6 rounded-[7px] inline-flex items-center justify-center cursor-pointer transition-colors ${
                active
                  ? 'text-[var(--muted)] hover:text-[var(--head)] hover:bg-black/5'
                  : 'text-[var(--faint)] hover:text-[var(--head)] hover:bg-[var(--soft)]'
              }`}
              title="Close tab"
              aria-label={`Close ${t.label}`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}

      {actions && (
        <div className="ml-auto flex items-center gap-2 flex-wrap">{actions}</div>
      )}
    </div>
  );
}
