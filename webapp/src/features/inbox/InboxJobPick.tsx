import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { JOB_TYPES } from '../jobs/jobMeta';
import type { JobListResponse } from '../jobs/types';
import type { QuoteRow } from '../quotes/quotesApi';

type Pick = { id: number; jobNumber: number; name: string; type: string; quote: boolean; client: string; site: string; ref: string };

/** Choose a job or quote to link an email to (the prototype's jobPick). Archived jobs are left out. */
export function InboxJobPick({ onPick, onClose }: { onPick: (j: Pick) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const data = useQuery({
    queryKey: ['inbox', 'jobPick'],
    queryFn: async ({ signal }): Promise<Pick[]> => {
      const [jobs, quotes] = await Promise.all([
        api.get<JobListResponse>('/jobs', undefined, signal),
        api.get<QuoteRow[]>('/jobs/quotes', undefined, signal),
      ]);
      return [
        ...jobs.items.map((j) => ({
          id: j.id,
          jobNumber: j.jobNumber,
          name: j.name,
          type: j.type,
          quote: false,
          client: j.client.name,
          site: j.site.name,
          ref: j.orderRef ?? '',
        })),
        ...quotes
          .filter((x) => x.quoteStatus !== 'archived')
          .map((x) => ({
            id: x.id,
            jobNumber: x.jobNumber,
            name: x.name,
            type: 'QUOTE',
            quote: true,
            client: x.client.name,
            site: x.site.name,
            ref: x.orderRef ?? '',
          })),
      ];
    },
  });
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (data.data ?? [])
      .filter((j) => !n || `${j.jobNumber} qu-${j.jobNumber} ${j.name} ${j.client} ${j.site} ${j.ref}`.toLowerCase().includes(n))
      .sort((a, b) => b.jobNumber - a.jobNumber)
      .slice(0, 8);
  }, [data.data, q]);

  return (
    <Modal
      open
      title="Link to a job"
      onClose={onClose}
      className="jpkm"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <p className="muted" style={{ margin: '0 0 10px' }}>
        The email is added to the job activity.
      </p>
      <label className="fsearch" style={{ width: '100%' }}>
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search jobs" autoFocus />
      </label>
      <div className="jpkl">
        {data.isPending ? (
          <small className="muted">Loading jobs…</small>
        ) : data.isError ? (
          <small className="muted">Couldn&rsquo;t load the jobs: {data.error.message}</small>
        ) : list.length ? (
          list.map((j) => {
            const t = j.quote ? { label: 'Quote', cls: 'quote' } : (JOB_TYPES[j.type as keyof typeof JOB_TYPES] ?? JOB_TYPES.CALL);
            return (
              <button key={j.id} type="button" className="jpkr" onClick={() => onPick(j)}>
                <div className="jt">
                  <span className={`ttag ${t.cls}`} style={{ margin: 0 }}>
                    {t.label}
                  </span>
                  <b className="num">
                    {j.quote ? 'QU-' : ''}
                    {j.jobNumber}
                  </b>
                  {j.name && <span className="nm">{j.name}</span>}
                </div>
                <small>
                  {j.client}, {j.site}
                </small>
              </button>
            );
          })
        ) : (
          <small className="muted">No jobs match.</small>
        )}
      </div>
    </Modal>
  );
}
