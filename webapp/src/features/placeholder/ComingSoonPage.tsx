import { Link } from 'react-router';
import { PAGES, type PageKey } from '../../app/navigation';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';

type ComingSoonProps = { page: PageKey } | { title: string; plan: string[] };

/** Stand-in for a page that hasn't been ported from the prototype yet. */
export function ComingSoonPage(props: ComingSoonProps) {
  const { title, plan, isJobs } =
    'page' in props
      ? { title: PAGES[props.page].label, plan: PAGES[props.page].plan, isJobs: props.page === 'jobs' }
      : { ...props, isJobs: false };
  return (
    <>
      <Topbar title={title} />
      <section className="card">
        <div className="ph">
          <span className="stepchip">
            <Icon name="clock" />
            Not ported yet
          </span>
          <h2>{title} is being moved over from the prototype</h2>
          <p>This page will cover:</p>
          <ul>
            {plan.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {!isJobs && (
            <Link className="btn sm" to={PAGES.jobs.path} style={{ alignSelf: 'flex-start', marginTop: 8 }}>
              Back to jobs
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
