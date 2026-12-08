export interface FilterTabItem {
  key: string;
  label: string;
  count?: number;
  dotColor?: string;
}

interface FilterTabsProps {
  tabs: readonly FilterTabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  ariaLabel?: string;
}

/** Pill filter tab strip matching workspace `.tabs` / `.tab` / `.tabm` styling. */
export function FilterTabs({
  tabs,
  activeKey,
  onChange,
  ariaLabel = 'Filter records',
}: FilterTabsProps) {
  return (
    <div className="tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey;
        return (
          <div
            key={tab.key}
            className={`tab${isActive ? ' on' : ''}`}
            role="presentation"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              className="tabm"
              onClick={() => onChange(tab.key)}
            >
              {tab.dotColor ? (
                <span className="sd" style={{ background: tab.dotColor }} />
              ) : null}
              <span>{tab.label}</span>
              {tab.count !== undefined ? (
                <span className="c num">{tab.count}</span>
              ) : null}
            </button>
          </div>
        );
      })}
    </div>
  );
}
