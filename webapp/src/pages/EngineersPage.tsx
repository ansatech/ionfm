import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, EmptyState, Modal } from '../components/ui';
import { api, type Engineer } from '../lib/api';

export function EngineersPage() {
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [absEngId, setAbsEngId] = useState<number | null>(null);
  const [absDate, setAbsDate] = useState('');
  const [absType, setAbsType] = useState<'LEAVE' | 'SICK' | 'TRAINING' | 'CUSTOM'>('LEAVE');
  const [absNote, setAbsNote] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [trade, setTrade] = useState('');
  const [vanReg, setVanReg] = useState('');
  const [hourlyRate, setHourlyRate] = useState('45');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setEngineers(await api<Engineer[]>('/engineers?subcontractors=false'));
  }

  useEffect(() => {
    load();
  }, []);

  async function addAbsence(e: React.FormEvent) {
    e.preventDefault();
    if (!absEngId) return;
    await api(`/engineers/${absEngId}/absences`, {
      method: 'POST',
      body: JSON.stringify({ date: absDate, type: absType, note: absNote || undefined }),
    });
    setAbsEngId(null);
    setAbsDate('');
    setAbsNote('');
    load();
  }

  async function createEngineer(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/engineers', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          isSubcontractor: false,
          trade: trade.trim() || undefined,
          vanReg: vanReg.trim() || undefined,
          hourlyRate: Number(hourlyRate) || 45,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      setAddOpen(false);
      setCode('');
      setName('');
      setTrade('');
      setVanReg('');
      setHourlyRate('45');
      setEmail('');
      setPhone('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create engineer');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout title="Engineers">
      <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--line2)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[var(--head)]">In-House Engineers</h2>
            <p className="text-xs text-[var(--muted)]">
              Click an engineer row to view or record leave, sick days, and training.
            </p>
          </div>
          <Button size="md" onClick={() => { setError(''); setAddOpen(true); }}>
            <Plus className="w-4 h-4" />
            <span>Add Engineer</span>
          </Button>
        </div>

        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Engineer</th>
              <th className="px-3 py-2.5 font-semibold">Trade</th>
              <th className="px-3 py-2.5 font-semibold">Van Reg</th>
              <th className="px-3 py-2.5 font-semibold">Rate</th>
              <th className="px-3 py-2.5 font-semibold">Annual Leave</th>
              <th className="px-3 py-2.5 font-semibold">Assigned Jobs</th>
              <th className="px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line2)]">
            {engineers.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <EmptyState message="No engineers recorded" />
                </td>
              </tr>
            ) : (
              engineers.map((eng) => {
                const isOpen = openId === eng.id;
                const leaveCount = (eng.absences || []).filter((a) => a.type === 'LEAVE').length;
                return (
                  <React.Fragment key={eng.id}>
                    <tr
                      onClick={() => setOpenId(isOpen ? null : eng.id)}
                      className="hover:bg-[var(--soft)] cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar initials={eng.code} color={eng.avatarColor} />
                          <div>
                            <div className="font-semibold text-[var(--head)]">{eng.name}</div>
                            <div className="text-[11px] text-[var(--muted)]">{eng.phone || eng.email || ''}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[var(--ink)]">{eng.trade || '—'}</td>
                      <td className="px-3 py-3 num font-medium">{eng.vanReg || '—'}</td>
                      <td className="px-3 py-3 num">£{eng.hourlyRate}/hr</td>
                      <td className="px-3 py-3 num">
                        {leaveCount} <span className="text-[var(--muted)]">of {eng.annualLeaveAllowance}</span>
                      </td>
                      <td className="px-3 py-3 num font-semibold">{eng._count?.assignments ?? 0}</td>
                      <td className="px-3 py-3 text-right text-[var(--muted)]">
                        {isOpen ? <ChevronDown className="w-4 h-4 inline" /> : <ChevronRight className="w-4 h-4 inline" />}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-[var(--soft)]">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-semibold text-[var(--head)]">Recorded Absences</span>
                            <Button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAbsEngId(eng.id);
                              }}
                            >
                              <Plus className="w-3 h-3" />
                              Add absence
                            </Button>
                          </div>
                          {(eng.absences || []).length === 0 ? (
                            <div className="text-[var(--muted)]">No absences recorded.</div>
                          ) : (
                            <div className="space-y-1.5">
                              {(eng.absences || []).map((a) => (
                                <div key={a.id} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[var(--line2)]">
                                  <div className="flex items-center gap-3">
                                    <span className="num font-semibold">{a.date}</span>
                                    <span className="px-2 py-0.5 rounded bg-[var(--soft)] font-medium">{a.type}</span>
                                    <span className="text-[var(--muted)]">{a.note || ''}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Modal open={absEngId !== null} title="Record Absence" maxWidth="max-w-sm" onClose={() => setAbsEngId(null)}>
        <form onSubmit={addAbsence} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Date</label>
            <input type="date" required value={absDate} onChange={(e) => setAbsDate(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Type</label>
            <select value={absType} onChange={(e) => setAbsType(e.target.value as typeof absType)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]">
              <option value="LEAVE">Annual Leave</option>
              <option value="SICK">Sick</option>
              <option value="TRAINING">Training</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Note</label>
            <input value={absNote} onChange={(e) => setAbsNote(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAbsEngId(null)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>

      <Modal open={addOpen} title="Add Engineer" onClose={() => setAddOpen(false)}>
        <form onSubmit={createEngineer} className="space-y-3 text-xs">
          {error && <AlertBanner type="err" text={error} />}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Code</label>
              <input
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. QA"
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] uppercase"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-[var(--head)] mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. QA Engineer"
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Trade</label>
              <input
                value={trade}
                onChange={(e) => setTrade(e.target.value)}
                placeholder="Fire & Security"
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Van Reg</label>
              <input
                value={vanReg}
                onChange={(e) => setVanReg(e.target.value)}
                placeholder="YM24 ION"
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Hourly Rate (£)</label>
              <input
                type="number"
                step="0.01"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-[var(--head)] mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Engineer'}</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
