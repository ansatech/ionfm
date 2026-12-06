import React, { useEffect, useState } from 'react';
import { Plus, Shield, UserCheck } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';

interface EngineerOption {
  id: number;
  code: string;
  name: string;
  userId?: number | null;
}

interface UserRow {
  id: number;
  email: string;
  name: string;
  role: 'DIRECTOR' | 'OFFICE' | 'ENGINEER' | 'SUBCONTRACTOR';
  initials: string;
  avatarColor: string;
  isActive: boolean;
  createdAt: string;
  engineer?: { id: number; code: string; name: string; isSubcontractor: boolean } | null;
  _count?: { sessions: number };
}

const ROLES: UserRow['role'][] = ['DIRECTOR', 'OFFICE', 'ENGINEER', 'SUBCONTRACTOR'];

export function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [engineers, setEngineers] = useState<EngineerOption[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserRow | null>(null);

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<UserRow['role']>('ENGINEER');
  const [formEngineerId, setFormEngineerId] = useState<string>('');
  const [formActive, setFormActive] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [uRes, eRes] = await Promise.all([
        api<UserRow[]>('/users'),
        api<EngineerOption[]>('/engineers'),
      ]);
      setUsers(uRes);
      setEngineers(eRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load users' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openAdd() {
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormRole('ENGINEER');
    setFormEngineerId('');
    setAddOpen(true);
  }

  function openEdit(u: UserRow) {
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPassword('');
    setFormRole(u.role);
    setFormEngineerId(u.engineer ? String(u.engineer.id) : '');
    setFormActive(u.isActive);
    setEditUser(u);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await api('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: formName.trim(),
          email: formEmail.trim(),
          password: formPassword,
          role: formRole,
          engineerId: formEngineerId ? Number(formEngineerId) : undefined,
        }),
      });
      setAddOpen(false);
      setBanner({ type: 'ok', text: `Created user ${formEmail.trim()}` });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create user' });
    } finally {
      setBusy(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editUser) return;
    setBusy(true);
    setBanner(null);
    try {
      await api(`/users/${editUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: formName.trim(),
          role: formRole,
          isActive: formActive,
          engineerId: formEngineerId ? Number(formEngineerId) : null,
          ...(formPassword ? { password: formPassword } : {}),
        }),
      });
      setEditUser(null);
      setBanner({ type: 'ok', text: `Updated ${formName.trim()}` });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to update user' });
    } finally {
      setBusy(false);
    }
  }

  const filtered = users.filter((u) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      u.name.toLowerCase().includes(s) ||
      u.email.toLowerCase().includes(s) ||
      u.role.toLowerCase().includes(s) ||
      (u.engineer?.name.toLowerCase().includes(s) ?? false)
    );
  });

  return (
    <Layout title="Users & Logins">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search users, emails, roles..." />
            <span className="text-xs text-[var(--muted)]">{filtered.length} accounts</span>
          </div>
          <Button onClick={openAdd}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add User</span>
          </Button>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading users...</div>
          ) : filtered.length === 0 ? (
            <EmptyState message="No users found" sub="Create an office or engineer login to get started." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase tracking-wider text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Linked Engineer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Sessions</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {filtered.map((u) => (
                    <tr key={u.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar initials={u.initials} color={u.avatarColor} />
                          <div>
                            <div className="font-semibold text-[var(--head)]">{u.name}</div>
                            <div className="text-[11px] text-[var(--muted)]">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--soft)] text-[var(--head)] border border-[var(--line)]">
                          <Shield className="w-3 h-3 text-[var(--muted)]" />
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {u.engineer ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--limeSoft)] text-[var(--limeInk)] border border-[var(--limeLine)]">
                            <UserCheck className="w-3 h-3" />
                            {u.engineer.code} · {u.engineer.name}
                          </span>
                        ) : (
                          <span className="text-[var(--faint)]">Not linked</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            u.isActive
                              ? 'bg-[#E3F4EA] text-[#1C6B3D]'
                              : 'bg-[var(--redSoft)] text-[var(--redInk)]'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--muted)]">{u._count?.sessions ?? 0} active</td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="secondary" onClick={() => openEdit(u)}>
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal open={addOpen} title="Add User Login" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Full Name</label>
            <input
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="e.g. Callum Reid"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Work Email</label>
            <input
              required
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="callum@iongroup.co.uk"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Initial Password</label>
            <input
              required
              minLength={6}
              type="password"
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="Minimum 6 characters"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Role</label>
              <select
                value={formRole}
                onChange={(e) => setFormRole(e.target.value as UserRow['role'])}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Link Engineer</label>
              <select
                value={formEngineerId}
                onChange={(e) => setFormEngineerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="">None</option>
                {engineers.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.code} · {eng.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Creating...' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editUser)} title={`Edit ${editUser?.email || 'User'}`} onClose={() => setEditUser(null)}>
        <form onSubmit={handleEdit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Full Name</label>
            <input
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Role</label>
              <select
                value={formRole}
                onChange={(e) => setFormRole(e.target.value as UserRow['role'])}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Link Engineer</label>
              <select
                value={formEngineerId}
                onChange={(e) => setFormEngineerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="">None</option>
                {engineers.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.code} · {eng.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Reset Password (optional)</label>
            <input
              minLength={6}
              type="password"
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="Leave blank to keep current password"
            />
          </div>
          <label className="flex items-center gap-2 font-semibold text-[var(--head)] pt-1">
            <input
              type="checkbox"
              checked={formActive}
              onChange={(e) => setFormActive(e.target.checked)}
            />
            <span>Account Active</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
