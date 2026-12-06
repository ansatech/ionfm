import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { Avatar, EmptyState } from '../components/ui';
import { api, type Engineer } from '../lib/api';

export function SubcontractorsPage() {
  const [subs, setSubs] = useState<Engineer[]>([]);

  useEffect(() => {
    api<Engineer[]>('/engineers?subcontractors=true').then(setSubs);
  }, []);

  return (
    <Layout title="Subcontractors">
      <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Contractor</th>
              <th className="px-3 py-2.5 font-semibold">Trade</th>
              <th className="px-3 py-2.5 font-semibold">Primary Contact</th>
              <th className="px-3 py-2.5 font-semibold">Email</th>
              <th className="px-3 py-2.5 font-semibold">Phone</th>
              <th className="px-3 py-2.5 font-semibold">Rate</th>
              <th className="px-3 py-2.5 font-semibold">Jobs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line2)]">
            {subs.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState message="No subcontractors recorded" />
                </td>
              </tr>
            ) : (
              subs.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--soft)]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar initials={s.code} color={s.avatarColor} />
                      <span className="font-semibold text-[var(--head)]">{s.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[var(--ink)]">{s.trade || '—'}</td>
                  <td className="px-3 py-3">{s.contactName || '—'}</td>
                  <td className="px-3 py-3 text-[var(--muted)]">{s.email || '—'}</td>
                  <td className="px-3 py-3 num">{s.phone || '—'}</td>
                  <td className="px-3 py-3 num">£{s.hourlyRate}/hr</td>
                  <td className="px-3 py-3 num font-semibold">{s._count?.assignments ?? 0}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
