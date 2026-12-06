import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { Layout } from '../components/Layout';

export function ModulePlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Layout title={title}>
      <div className="bg-white rounded-xl border border-[var(--line)] p-8 max-w-2xl space-y-4">
        <span className="inline-block px-2.5 py-1 rounded-full bg-[var(--limeSoft)] text-[var(--limeInk)] text-xs font-semibold">
          Phase 2 Module
        </span>
        <h2 className="text-xl font-bold text-[var(--head)]">{title}</h2>
        <p className="text-sm text-[var(--ink)]">{description}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href="/prototype"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--lime)] hover:bg-[var(--limeDeep)] text-white text-xs font-semibold"
          >
            <span>Preview in HTML Prototype</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <Link
            to="/jobs"
            className="px-4 py-2 rounded-lg border border-[var(--line)] text-xs font-semibold text-[var(--head)]"
          >
            Back to Jobs
          </Link>
        </div>
      </div>
    </Layout>
  );
}
