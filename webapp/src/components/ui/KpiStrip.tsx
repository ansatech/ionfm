export interface KpiItem {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'danger' | 'warn' | 'good';
  onClick?: () => void;
}

interface KpiStripProps {
  items: readonly KpiItem[];
}

function toneClass(tone?: KpiItem['tone']): string {
  if (tone === 'danger') return ' overdue';
  if (tone === 'warn') return ' rams';
  return '';
}

/** Shared responsive KPI summary tiles strip matching workspace `.alerts` / `.alrt` styling. */
export function KpiStrip({ items }: KpiStripProps) {
  return (
    <section className="attn">
      <div className="alerts">
        {items.map((item) => {
          const isZero = item.value === 0 || item.value === '0';
          const cls = `alrt${toneClass(item.tone)}${isZero ? ' zero' : ''}`;
          const numStyle =
            item.tone === 'good' && !isZero
              ? { background: '#E3F4EA', color: '#1C6B3D' }
              : undefined;

          if (item.onClick) {
            return (
              <button
                key={item.label}
                type="button"
                className={cls}
                onClick={item.onClick}
              >
                <span className="an num" style={numStyle}>
                  {item.value}
                </span>
                <span className="at">
                  <b>{item.label}</b>
                  {item.hint ? <small>{item.hint}</small> : null}
                </span>
              </button>
            );
          }
          return (
            <div key={item.label} className={cls}>
              <span className="an num" style={numStyle}>
                {item.value}
              </span>
              <span className="at">
                <b>{item.label}</b>
                {item.hint ? <small>{item.hint}</small> : null}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
