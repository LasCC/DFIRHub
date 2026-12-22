import type { ReactNode } from "react";

import { InfoHint } from "./InfoHint";

interface PanelProps {
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  footer?: ReactNode;
  headingId: string;
  hint?: { label: string; text: string };
  subtitle?: ReactNode;
  title: ReactNode;
  toolbar?: ReactNode;
}

export const Panel = ({
  actions,
  children,
  className = "",
  footer,
  headingId,
  hint,
  subtitle,
  title,
  toolbar,
}: PanelProps) => (
  <section aria-labelledby={headingId} className={`panel ${className}`.trim()}>
    <header className="panel-header" data-pagefind-ignore>
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <h2 className="panel-title" id={headingId}>
            {title}
          </h2>
          {hint && <InfoHint id={`${headingId}-hint`} {...hint} />}
        </div>
        {subtitle && <p className="panel-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="panel-actions">{actions}</div>}
    </header>
    <div className="panel-card">
      {toolbar && (
        <div className="panel-toolbar" data-pagefind-ignore>
          {toolbar}
        </div>
      )}
      {children}
      {footer && (
        <div className="panel-footer" data-pagefind-ignore>
          {footer}
        </div>
      )}
    </div>
  </section>
);
