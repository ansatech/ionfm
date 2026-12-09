import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { PreviewLayer } from '../../components/ui/PreviewLayer';
import { useContacts } from '../clients/clientsApi';
import { roleWho } from '../mail/roles';
import type { JobDetail, JobVisitDetail } from '../jobs/job/jobApi';
import { JobCardDocument } from './JobCardDocument';
import { cardFileName } from './jobCard';
import { cardData, initReport } from './reportModel';
import type { ReportAsk } from './JobReportsPage';

/**
 * A visit's job card, opened from the job page (the prototype's visitCardOpen), with a button to
 * check it and send it to the client on the Job reports page.
 */
export function VisitJobCard({ job, v, onClose }: { job: JobDetail; v: JobVisitDetail; onClose: () => void }) {
  const navigate = useNavigate();
  const client = useContacts('client', job.client.id).data ?? [];
  const site = useContacts('site', job.site.id).data ?? [];
  const cc = roleWho(client, 'Job cards').main ?? client[0] ?? null;
  const contacts = {
    clientContact: cc ? { name: cc.name, phone: cc.phone ?? '' } : null,
    siteContact: site[0] ? { name: site[0].name, phone: site[0].phone ?? '' } : null,
  };
  const d = cardData(job, [v], initReport(job, [v], v.date), contacts);
  const report: ReportAsk = { jobNumber: job.jobNumber, date: v.date, visitId: v.id };
  return (
    <PreviewLayer title={cardFileName(job, v.date, v.engineer.name).replace(/\.pdf$/, '')} onClose={onClose}>
      <div className="row-r" style={{ marginBottom: 10 }}>
        <span className="grow muted sm">
          {v.reportSentAt ? 'Sent to the client.' : v.reportReviewed ? 'Checked and saved to the documents.' : 'Not checked yet.'}
        </span>
        <button type="button" className="btn sm" onClick={() => navigate('/job-reports', { state: { report } })}>
          <Icon name="edit" />
          {v.arrivedAt || v.workCarriedOut ? 'Check and send' : 'Fill in'}
        </button>
      </div>
      <div className="worev one">
        <JobCardDocument d={d} />
      </div>
    </PreviewLayer>
  );
}
