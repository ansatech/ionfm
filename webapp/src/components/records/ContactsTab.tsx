import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { Button, Modal } from '../ui';
import { api } from '../../lib/api';

const FUNCTIONS = ['Quotes', 'Job reports', 'Invoices', 'Statements', 'PPM reminders'] as const;

interface RecordContact {
  id: number;
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  functionsJson?: string[] | null;
  mainForJson?: Record<string, boolean> | null;
}

export function ContactsTab({ entityType, entityId }: { entityType: string; entityId: number }) {
  const [contacts, setContacts] = useState<RecordContact[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RecordContact | null>(null);

  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [funcs, setFuncs] = useState<string[]>([]);
  const [mainFor, setMainFor] = useState<Record<string, boolean>>({});

  const load = useCallback(() => {
    api<RecordContact[]>(`/records/${entityType}/${entityId}/contacts`)
      .then(setContacts)
      .catch(() => setContacts([]));
  }, [entityType, entityId]);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setName('');
    setRole('');
    setEmail('');
    setPhone('');
    setFuncs([]);
    setMainFor({});
    setOpen(true);
  }

  function openEdit(c: RecordContact) {
    setEditing(c);
    setName(c.name);
    setRole(c.role || '');
    setEmail(c.email || '');
    setPhone(c.phone || '');
    setFuncs(c.functionsJson || []);
    setMainFor(c.mainForJson || {});
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      role: role.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      functionsJson: funcs,
      mainForJson: mainFor,
    };
    if (editing) {
      await api(`/records/contacts/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    } else {
      await api(`/records/${entityType}/${entityId}/contacts`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    setOpen(false);
    load();
  }

  async function remove(id: number) {
    await api(`/records/contacts/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold text-[var(--head)]">Contacts & Email Routing ({contacts.length})</div>
        <Button onClick={openNew}>
          <Plus className="w-3.5 h-3.5" /> Add Contact
        </Button>
      </div>

      {contacts.length === 0 ? (
        <div className="p-4 rounded-xl bg-[var(--soft)] text-xs text-[var(--muted)]">
          No contacts added yet. Configure email routing for Quotes, Job reports, and Invoices.
        </div>
      ) : (
        <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl bg-white">
          {contacts.map((c) => (
            <div key={c.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-[var(--head)]">
                  {c.name} {c.role ? <span className="font-normal text-[var(--muted)]">· {c.role}</span> : null}
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  {c.email || 'No email'} {c.phone ? `· ${c.phone}` : ''}
                </div>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {(c.functionsJson || []).map((fn) => (
                    <span
                      key={fn}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        c.mainForJson?.[fn]
                          ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                          : 'bg-[var(--soft)] text-[var(--ink)]'
                      }`}
                    >
                      {c.mainForJson?.[fn] && <Star className="w-2.5 h-2.5 fill-current" />}
                      {fn}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" onClick={() => openEdit(c)}>
                  Edit
                </Button>
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--redInk)] hover:bg-[var(--redSoft)]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} title={editing ? 'Edit Contact' : 'New Contact'} onClose={() => setOpen(false)}>
        <form onSubmit={save} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Role</label>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Facilities Manager"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[var(--soft)] border border-[var(--line2)] space-y-2">
            <div className="font-bold text-[var(--head)]">Email Routing Matrix</div>
            {FUNCTIONS.map((fn) => {
              const inc = funcs.includes(fn);
              const isMain = Boolean(mainFor[fn]);
              return (
                <div key={fn} className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inc}
                      onChange={() => {
                        setFuncs((p) => (p.includes(fn) ? p.filter((x) => x !== fn) : [...p, fn]));
                        if (inc) setMainFor((m) => ({ ...m, [fn]: false }));
                      }}
                      className="accent-[var(--lime)]"
                    />
                    <span>{fn}</span>
                  </label>
                  <button
                    type="button"
                    disabled={!inc}
                    onClick={() => setMainFor((m) => ({ ...m, [fn]: !m[fn] }))}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                      isMain
                        ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                        : 'bg-white text-[var(--muted)] border border-[var(--line)]'
                    } disabled:opacity-40`}
                  >
                    <Star className={`w-3 h-3 ${isMain ? 'fill-current' : ''}`} />
                    Main recipient
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Contact</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
