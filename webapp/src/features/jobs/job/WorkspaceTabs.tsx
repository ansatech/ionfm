import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { Icon } from '../../../components/ui/Icon';
import { JOB_TYPES } from '../jobMeta';
import { isStarted, newJobStore, useNewJob } from '../new/newJobStore';
import { openJobsStore, useOpenJobs } from './openJobsStore';

const short = (s: string) => (s.length > 20 ? `${s.slice(0, 19).trim()}…` : s);

/**
 * The bar of open job tabs above the Jobs list and the job page (the
 * prototype's wsTabs). `actions` holds the job page's Save / Cancel buttons.
 */
type Props = {
  activeJob?: number;
  /** The New job tab is the current page. */
  activeNew?: boolean;
  actions?: ReactNode;
};

export function WorkspaceTabs({ activeJob, activeNew, actions }: Props) {
  const jobs = useOpenJobs();
  const newJob = useNewJob();
  const navigate = useNavigate();
  if (!jobs.length && !newJob && !actions) return null;

  const closeNew = () => {
    if (newJob && isStarted(newJob) && !window.confirm('Close the new job and lose what you have filled in?')) return;
    newJobStore.close();
    if (activeNew) navigate('/jobs');
  };

  const close = (jobNumber: number) => {
    const open = jobs.find((j) => j.jobNumber === jobNumber);
    if (open?.draft && !window.confirm(`Job ${jobNumber} has unsaved changes. Close it and lose them?`)) return;
    const left = openJobsStore.close(jobNumber);
    if (jobNumber === activeJob) {
      const next = left.at(-1);
      navigate(next ? `/jobs/${next.jobNumber}` : '/jobs');
    }
  };

  return (
    <div className="wst" role="tablist">
      <NavLink to="/jobs" end className={({ isActive }) => (isActive ? 'wt on' : 'wt')}>
        <Icon name="jobs" />
        Jobs
      </NavLink>
      {jobs.map((j) => {
        const type = j.type === 'QUOTE' ? null : JOB_TYPES[j.type];
        return (
          <div
            key={j.jobNumber}
            className={j.jobNumber === activeJob ? 'wt on' : 'wt'}
            role="tab"
            tabIndex={0}
            aria-selected={j.jobNumber === activeJob}
            onClick={() => navigate(`/jobs/${j.jobNumber}`)}
            onKeyDown={(e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                navigate(`/jobs/${j.jobNumber}`);
              }
            }}
          >
            {type && <span className={`ttag ${type.cls}`}>{type.label}</span>}
            <span className="num">{j.jobNumber}</span>
            {j.name && <span className="wtn">{short(j.name)}</span>}
            {j.draft && <span className="wdot" title="Unsaved changes" />}
            <button
              type="button"
              className="wx"
              aria-label={`Close job ${j.jobNumber}`}
              onClick={(e) => {
                e.stopPropagation();
                close(j.jobNumber);
              }}
            >
              <Icon name="x" />
            </button>
          </div>
        );
      })}
      {newJob && (
        <div
          className={activeNew ? 'wt on' : 'wt'}
          role="tab"
          tabIndex={0}
          aria-selected={!!activeNew}
          onClick={() => navigate('/jobs/new')}
          onKeyDown={(e) => {
            if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              navigate('/jobs/new');
            }
          }}
        >
          <span className="wdot" />
          New job{newJob.name.trim() ? `: ${short(newJob.name.trim())}` : ''}
          <button
            type="button"
            className="wx"
            aria-label="Close the new job"
            onClick={(e) => {
              e.stopPropagation();
              closeNew();
            }}
          >
            <Icon name="x" />
          </button>
        </div>
      )}
      {actions && (
        <>
          <span className="grow" />
          <div className="wsact">{actions}</div>
        </>
      )}
    </div>
  );
}
