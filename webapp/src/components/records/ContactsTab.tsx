import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Avatar, Button } from '../ui';
import { api } from '../../lib/api';

const FUNCTIONS_BY_TYPE: Record<string, readonly string[]> = {
  subcontractor: ['Works orders', 'Accounts', 'Out of hours'],
  supplier: ['Orders', 'Accounts', 'Returns', 'Technical'],
  default: ['Quotes', 'Job reports', 'Invoices', 'Statements', 'PPM reminders'],
};

interface RecordContact {
  id: number;
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  functionsJson?: string[] | null;
  mainForJson?: Record<string, boolean> | null;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ContactsTab({ entityType, entityId }: { entityType: string; entityId: number }) {
  const [contacts, setContacts] = useState<RecordContact[]>([]);
  const funcsList = FUNCTIONS_BY_TYPE[entityType] || FUNCTIONS_BY_TYPE.default;

  const load = useCallback(() => {
    api<RecordContact[]>(`/records/${entityType}/${entityId}/contacts`)
      .then(setContacts)
      .catch(() => setContacts([]));
  }, [entityType, entityId]);

  useEffect(() => {
    load();
  }, [load]);

  async function addInlineContact() {
    const created = await api<RecordContact>(`/records/${entityType}/${entityId}/contacts`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'New contact',
        role: null,
        email: null,
        phone: null,
        functionsJson: [],
        mainForJson: {},
      }),
    });
    setContacts((prev) => [...prev, created]);
  }

  async function patchContact(c: RecordContact, override?: Partial<RecordContact>) {
    const merged = { ...c, ...override };
    await api(`/records/contacts/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: merged.name.trim() || 'Contact',
        role: merged.role?.trim() || null,
        email: merged.email?.trim() || null,
        phone: merged.phone?.trim() || null,
        functionsJson: merged.functionsJson || [],
        mainForJson: merged.mainForJson || {},
      }),
    });
    load();
  }

  async function remove(id: number) {
    await api(`/records/contacts/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Contacts</h3>
        <Button onClick={addInlineContact}>
          <Plus className="w-3.5 h-3.5" /> Add contact
        </Button>
      </div>

      {contacts.length === 0 ? (
        <div className="py-8 text-center text-[var(--muted)]">
          No contacts added yet. Click &ldquo;Add contact&rdquo; to configure email routing.
        </div>
      ) : (
        <div className="space-y-2.5">
          {contacts.map((c) => {
            const activeFuncs = c.functionsJson || [];
            return (
              <div
                key={c.id}
                className="p-4 rounded-[14px] border border-[var(--line2)] bg-white space-y-2.5"
              >
                <div className="grid grid-cols-[36px_1.1fr_1fr_1.3fr_0.9fr_32px] gap-2.5 items-center">
                  <Avatar initials={initialsOf(c.name)} color="#3B3E3B" size="sm" />
                  <input
                    value={c.name}
                    placeholder="Name"
                    onChange={(e) =>
                      setContacts((prev) =>
                        prev.map((r) => (r.id === c.id ? { ...r, name: e.target.value } : r)),
                      )
                    }
                    onBlur={() => patchContact(c)}
                    className="h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px] text-[var(--head)]"
                  />
                  <input
                    value={c.role || ''}
                    placeholder="Role"
                    onChange={(e) =>
                      setContacts((prev) =>
                        prev.map((r) => (r.id === c.id ? { ...r, role: e.target.value } : r)),
                      )
                    }
                    onBlur={() => patchContact(c)}
                    className="h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px] text-[var(--head)]"
                  />
                  <input
                    value={c.email || ''}
                    placeholder="Email"
                    onChange={(e) =>
                      setContacts((prev) =>
                        prev.map((r) => (r.id === c.id ? { ...r, email: e.target.value } : r)),
                      )
                    }
                    onBlur={() => patchContact(c)}
                    className="h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px] text-[var(--head)]"
                  />
                  <input
                    value={c.phone || ''}
                    placeholder="Phone"
                    onChange={(e) =>
                      setContacts((prev) =>
                        prev.map((r) => (r.id === c.id ? { ...r, phone: e.target.value } : r)),
                      )
                    }
                    onBlur={() => patchContact(c)}
                    className="h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px] text-[var(--head)] num"
                  />
                  <button
                    type="button"
                    onClick={() => remove(c.id)}
                    title="Remove contact"
                    className="w-8 h-8 rounded-full bg-[var(--soft)] hover:bg-[#FCEBEA] hover:text-[#A92F2F] inline-flex items-center justify-center text-[var(--muted)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="pl-[46px] flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-[var(--muted)] mr-1">Gets</span>
                  {funcsList.map((fn) => {
                    const on = activeFuncs.includes(fn);
                    return (
                      <button
                        key={fn}
                        type="button"
                        onClick={() => {
                          const next = on ? activeFuncs.filter((x) => x !== fn) : [...activeFuncs, fn];
                          setContacts((prev) =>
                            prev.map((r) => (r.id === c.id ? { ...r, functionsJson: next } : r)),
                          );
                          patchContact(c, { functionsJson: next });
                        }}
                        className={`h-7 px-3 rounded-full border text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          on
                            ? 'bg-[var(--limeSoft)] border-[var(--limeLine)] text-[var(--limeInk)]'
                            : 'bg-white border-[var(--line)] text-[var(--muted)] hover:text-[var(--head)]'
                        }`}
                      >
                        {on && <Check className="w-3 h-3" />}
                        <span>{fn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
