import type { ReactNode } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { isOpen } from '../jobList';
import type { JobListItem } from '../types';

/** Small tags under the job number (the prototype's row flags). */
export function JobFlags({ job: j }: { job: JobListItem }) {
  const flags: ReactNode[] = [];
  const open = isOpen(j);

  if (j.autoLogged)
    flags.push(
      <span key="auto" className="flag" title="Logged automatically 14 days before the service was due">
        <Icon name="clock" />
        Auto-logged
      </span>,
    );
  if (j.awaitingPo)
    flags.push(
      <span key="po" className="flag amber">
        <Icon name="po" />
        Awaiting PO
      </span>,
    );
  if (j.extraWorks)
    flags.push(
      <span key="extra" className="flag amber" title={j.extraWorksDesc ?? undefined}>
        <Icon name="alert" />
        Extra works by site
      </span>,
    );
  if (j.returnVisit)
    flags.push(
      <span key="ret" className="flag" style={{ background: '#EEF3FA', color: '#2F5F94' }}>
        Return visit
      </span>,
    );
  if (j.ramsRequired && open)
    flags.push(
      j.ramsSent ? (
        <span key="rams" className="flag ok">
          <Icon name="check" />
          RAMS sent
        </span>
      ) : (
        <span key="rams" className="flag red">
          <Icon name="doc" />
          RAMS needed
        </span>
      ),
    );
  if (j.poNumber && j.status === 'PARTS')
    flags.push(
      <span key="placed" className="flag">
        <Icon name="po" />
        {j.poNumber} placed
      </span>,
    );
  if (j.whatsappGroup)
    flags.push(
      <span key="wa" className="flag wa">
        <Icon name="wa" />
        WhatsApp group
      </span>,
    );
  if (j.fromQuoteNo)
    flags.push(
      <span key="quote" className="flag">
        <Icon name="quote" />
        From QU-{j.fromQuoteNo}
      </span>,
    );
  if (j.invoiceNumber)
    flags.push(
      <span key="inv" className="flag">
        <Icon name="inv" />
        {j.invoiceNumber}
      </span>,
    );

  return flags.length ? <div className="flags">{flags}</div> : null;
}
