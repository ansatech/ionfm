import { useEffect, useRef } from 'react';
import { useToast } from '../../../../components/ui/toastContext';
import type { InvoiceGo } from '../../../invoices/InvoicesPage';
import type { JobDetail } from '../jobApi';
import { useCreateInvoiceFromJob, useJobInvoice } from './invoiceApi';
import { InvoiceDraft } from './InvoiceDraft';
import { buildLines, docJobOf, mockJobOf } from './invoiceMath';
import { InvoiceSent } from './InvoiceSent';

/**
 * The job page's Invoice tab (the prototype's jpInvoice2): the draft made from the costs, then the
 * sent invoice. Opening the tab starts the draft, as the prototype's invInit does.
 * `go` is set when the page was opened from an Invoices list menu.
 */
export function JobInvoiceTab({
  job,
  go,
  onGoDone,
}: {
  job: JobDetail;
  go: { what: InvoiceGo; key: string } | null;
  onGoDone: () => void;
}) {
  const toast = useToast();
  const inv = useJobInvoice(job.id);
  const create = useCreateInvoiceFromJob();
  const asked = useRef(false);

  useEffect(() => {
    if (inv || asked.current) return;
    asked.current = true;
    create.mutate({ job: mockJobOf(job), lines: buildLines(job.costLines ?? [], 'item', null) }, {
      onError: (e) => toast(`Couldn't start the invoice: ${e.message}`, { warn: true }),
    });
  }, [inv, create, toast, job]);

  if (!inv) {
    return (
      <section className="card njc">
        <p className="muted" style={{ padding: 12 }}>
          {create.isError ? "Couldn't start the invoice." : 'Starting the invoice…'}
        </p>
      </section>
    );
  }
  const docJob = docJobOf(job);
  if (inv.status === 'DRAFT') return <InvoiceDraft key={inv.id} job={job} docJob={docJob} inv={inv} />;
  return (
    <InvoiceSent
      key={`${inv.id}:${go?.key ?? ''}`}
      job={job}
      docJob={docJob}
      inv={inv}
      go={go?.what}
      onGoDone={onGoDone}
    />
  );
}
