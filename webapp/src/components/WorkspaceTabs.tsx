import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export function WorkspaceTabs() {
  const { tabs, closeTab } = useWorkspace();
  const location = useLocation();

  if (tabs.length === 0) return null;

  return (
    <div className="bg-[var(--soft)] border-b border-[var(--line)] px-4 lg:px-6 flex items-center gap-1.5 overflow-x-auto h-9 shrink-0">
      {tabs.map((t) => {
        const active = location.pathname === t.path;
        return (
          <div
            key={t.key}
            className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors shrink-0 ${
              active
                ? 'bg-white text-[var(--head)] border-[var(--line)] font-semibold shadow-2xs'
                : 'bg-transparent text-[var(--muted)] border-transparent hover:bg-white/60 hover:text-[var(--head)]'
            }`}
          >
            <Link to={t.path} className="max-w-[190px] truncate">
              {t.label}
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                closeTab(t.key);
              }}
              className="p-0.5 rounded hover:bg-[var(--soft)] text-[var(--faint)] hover:text-[var(--head)]"
              title="Close tab"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
