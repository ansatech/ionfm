import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import type { JobDetail } from '../jobs/job/jobApi';
import { AcceptQuoteModal, ChaseQuoteModal, QuotePreviewModal, SendQuoteModal } from './QuoteModals';
import { pillDataOf, quoteValueOf } from './quoteMeta';

/**
 * The buttons on a quote's page (the prototype's jpa for quotes): the job made from it, Chase,
 * Convert to job, Preview and Send. Sending and converting use the saved quote, so unsaved
 * changes must be saved first.
 */
export function QuoteActions({ job, dirty, onCosts }: { job: JobDetail; dirty: boolean; onCosts: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [dialog, setDialog] = useState<'preview' | 'send' | 'chase' | 'accept' | null>(null);
  const status = job.quoteStatus ?? 'draft';
  const open = (d: typeof dialog) => {
    if (dirty) return toast('Save your changes first', { warn: true });
    if (d === 'send' && !quoteValueOf(job)) {
      toast('Add a price before sending. Use the quoted cost, or add lines in Costs', { warn: true });
      onCosts();
      return;
    }
    setDialog(d);
  };
  return (
    <>
      {job.convertedJobNo ? (
        <button type="button" className="btn" onClick={() => navigate(`/jobs/${job.convertedJobNo}`)}>
          <Icon name="jobs" />
          Job {job.convertedJobNo}
        </button>
      ) : null}
      {status === 'sent' && (
        <button type="button" className="btn" onClick={() => open('chase')}>
          <Icon name="mail" />
          Chase
        </button>
      )}
      {!job.convertedJobNo && status !== 'declined' && (
        <button type="button" className="btn" onClick={() => open('accept')}>
          <Icon name="check" />
          Convert to job
        </button>
      )}
      <button type="button" className="btn" onClick={() => open('preview')}>
        <Icon name="eye" />
        Preview
      </button>
      {!job.convertedJobNo && (
        <button type="button" className="btn go" onClick={() => open('send')}>
          <Icon name="mail" />
          {job.quoteSentAt ? 'Send revised quote' : 'Send quote'}
        </button>
      )}
      {dialog === 'preview' && <QuotePreviewModal job={job} onClose={() => setDialog(null)} />}
      {dialog === 'send' && <SendQuoteModal job={job} onClose={() => setDialog(null)} />}
      {dialog === 'chase' && <ChaseQuoteModal jobNumber={job.jobNumber} onClose={() => setDialog(null)} />}
      {dialog === 'accept' && <AcceptQuoteModal quote={pillDataOf(job)} onClose={() => setDialog(null)} />}
    </>
  );
}
