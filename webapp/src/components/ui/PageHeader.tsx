import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="top">
      <div>
        <h1>{title}</h1>
        {subtitle ? <small className="muted">{subtitle}</small> : null}
      </div>
      {actions ? <div className="topr">{actions}</div> : null}
    </div>
  );
}
