import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Eye, FileText, Mail, Plus, X } from 'lucide-react';
import { api, type Job } from '../../lib/api';

interface Contact {
  id: number | string;
  name: string;
  role?: string | null;
  email?: string | null;
  functionsJson?: string[] | null;
  mainForJson?: Record<string, boolean> | null;
}

/* Contact function used for job emails (prototype uses "Job updates"; webapp contacts use "Job reports") */
const FN = 'Job reports';

const SIG = {
  name: 'Lorren King',
  title: 'Business Manager • ION Group',
  phone: '0330 043 0316',
  email: 'lorren@ionfm.co.uk',
  addr1: 'North Mersey Business Centre',
  addr2: 'Woodward Road, Knowsley, L33 7UY',
  web: 'www.ionfm.co.uk',
};

const SIG_TEXT = `\n\n--\n${SIG.name}\n${SIG.title}\nphone: ${SIG.phone}\nemail: ${SIG.email}\n${SIG.addr1}\n${SIG.addr2}\n${SIG.web}`;

const splitList = (v: string) =>
  v
    .split(/[,;]\s*/)
    .map((x) => x.trim())
    .filter(Boolean);

export function EmailClientModal({
  open,
  job,
  onClose,
  onSent,
  mode = 'email',
  quoteNumber,
  isRevised = false,
  quoteDocs = [],
  onPreviewQuote,
}: {
  open: boolean;
  job: Job;
  onClose: () => void;
  onSent: (msg: string) => void;
  mode?: 'email' | 'quote';
  quoteNumber?: string;
  isRevised?: boolean;
  quoteDocs?: { id: number; name: string }[];
  onPreviewQuote?: () => void;
}) {
  const FN = mode === 'quote' ? 'Quotes' : 'Job reports';
  const [to, setTo] = useState('');
  const [ccVal, setCcVal] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [fromEmail, setFromEmail] = useState(SIG.email);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [attachments, setAttachments] = useState<{ id: string; name: string; sub: string; checked: boolean; isQuotePdf?: boolean }[]>([]);
  const [pickDocOpen, setPickDocOpen] = useState(false);
  const upRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  /* ----- load contacts + sender when opened ----- */
  useEffect(() => {
    if (!open) return;
    setErr('');
    setBusy(false);
    let alive = true;
    const site = job.site as Job['site'] & { contactEmail?: string | null };
    const siteContact: Contact | null =
      site.contactName || site.contactEmail
        ? { id: 'site', name: site.contactName || 'Site contact', role: 'Site contact', email: site.contactEmail || null }
        : null;

    Promise.all([
      api<Contact[]>(`/records/client/${job.clientId}/contacts`).catch(() => [] as Contact[]),
      api<Contact[]>(`/records/site/${job.siteId}/contacts`).catch(() => [] as Contact[]),
      api<{ accounts?: { gmailEmail: string; status?: string }[] }>('/gmail/status').catch(() => null),
    ]).then(([cc, sc, gs]) => {
      if (!alive) return;
      const list = [...cc, ...sc, ...(siteContact ? [siteContact] : [])];
      // dedupe by email
      const seen = new Set<string>();
      const uniq = list.filter((c) => {
        const k = (c.email || `#${c.id}`).toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      setContacts(uniq);
      const acc = gs?.accounts?.find((a) => !a.status || a.status === 'CONNECTED') || gs?.accounts?.[0];
      if (acc?.gmailEmail) setFromEmail(acc.gmailEmail);

      const main = cc.find((c) => c.mainForJson?.[FN] && c.email);
      const firstTo = main || null;
      setTo(firstTo?.email || '');
      const greetName = (firstTo?.name || site.contactName || '').split(' ')[0];

      const siteLine = [site.name, site.address, site.postcode].filter(Boolean).join(', ');
      const ref = job.orderRef || job.poNumber || '';
      if (mode === 'quote') {
        const qNo = quoteNumber || `QU-${job.jobNumber}`;
        setCcVal('');
        setSubject(`${isRevised ? 'Revised quote' : 'Quote'} ${qNo}${siteLine ? ` - ${siteLine}` : ''}`);
        setBody(
          `Hi${greetName ? ` ${greetName}` : ''},\n\nPlease see our ${isRevised ? 'revised ' : ''}quote attached${siteLine ? ` for ${siteLine}` : ''}.\n\nIf you would like to proceed please provide a Purchase Order Number.\n\nThanks,\n\nION Group`,
        );
        setAttachments([
          {
            id: 'quote-pdf',
            name: `${qNo}${isRevised ? ' rev 2' : ''}.pdf`,
            sub: 'Quote',
            checked: true,
            isQuotePdf: true,
          },
        ]);
        setPickDocOpen(false);
      } else {
        setSubject([ref, siteLine].filter(Boolean).join(' - ') || `Job ${job.jobNumber}`);
        setBody(`Hi${greetName ? ` ${greetName}` : ''},\n\n\n\nThanks,\n\nION Group`);
        // put the cursor on the empty line under the greeting
        setTimeout(() => {
          const b = bodyRef.current;
          if (!b) return;
          b.focus();
          const p = b.value.indexOf('\n\n') + 2;
          b.setSelectionRange(p, p);
        }, 60);
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);

  /* chips: main contact for job emails, others with that function, then everyone else */
  const chips = useMemo(() => {
    const withEmail = contacts.filter((c) => c.email);
    const main = withEmail.find((c) => c.mainForJson?.[FN]);
    const others = withEmail.filter((c) => c !== main && (c.functionsJson || []).includes(FN));
    const rest = withEmail.filter((c) => c !== main && !others.includes(c));
    return {
      hasMain: Boolean(main),
      list: [
        ...(main ? [{ c: main, tag: `Main for ${FN.toLowerCase()}` }] : []),
        ...others.map((c) => ({ c, tag: `Also ${FN.toLowerCase()}` })),
        ...rest.map((c) => ({ c, tag: c.role || '' })),
      ],
    };
  }, [contacts]);

  const current = splitList(to).map((x) => x.toLowerCase());

  function toggle(email: string) {
    let L = splitList(to);
    const has = L.some((x) => x.toLowerCase() === email.toLowerCase());
    L = has ? L.filter((x) => x.toLowerCase() !== email.toLowerCase()) : [...L, email];
    setTo(L.join(', '));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const recips = splitList(to);
    if (!recips.length || recips.some((r) => !/\S+@\S+\.\S+/.test(r))) {
      setErr('Add a valid email address');
      toRef.current?.focus();
      return;
    }
    if (!subject.trim() || !body.trim()) {
      setErr('Add a subject and a message');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      for (const r of recips) {
        await api('/gmail/send', {
          method: 'POST',
          body: JSON.stringify({ to: r, subject: subject.trim(), body: body + SIG_TEXT }),
        });
      }
      if (mode === 'email') {
        await api(`/jobs/${job.id}/activities`, {
          method: 'POST',
          body: JSON.stringify({ message: `Email sent to ${recips.join(', ')}: ${subject.trim()}` }),
        }).catch(() => null);
      }
      onSent(`${mode === 'quote' ? 'Quote sent' : 'Email sent'} to ${recips.join(', ')}`);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Email could not be sent');
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#20221E]/40 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form className="ecm" role="dialog" aria-modal="true" aria-labelledby="ecmT" onSubmit={send}>
        <div className="ecm-h">
          <h2 id="ecmT">{mode === 'quote' ? 'Send quote' : 'Email client'}</h2>
          <button type="button" className="ecm-x" aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>

        <div className="ecm-b">
          <label className="ecm-f">
            <span>To</span>
            <input ref={toRef} className="ecm-in" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" />
          </label>
          <div className="ecm-roles">
            {chips.list.length === 0 ? (
              <small>No contacts with an email saved for this client.</small>
            ) : (
              <>
                <small>{chips.hasMain ? '' : `No main contact set for ${FN.toLowerCase()}. `}Tap to add or remove</small>
                {chips.list.map(({ c, tag }) => {
                  const on = current.includes((c.email || '').toLowerCase());
                  return (
                    <button
                      key={`${c.id}-${c.email}`}
                      type="button"
                      className={on ? 'on' : ''}
                      title={c.email || ''}
                      onClick={() => toggle(c.email!)}
                    >
                      {on ? <Check /> : <Plus />}
                      {c.name || c.email}
                      {tag && <span>{tag}</span>}
                    </button>
                  );
                })}
              </>
            )}
          </div>

          {mode === 'quote' && (
            <label className="ecm-f">
              <span>Cc</span>
              <input
                className="ecm-in"
                value={ccVal}
                onChange={(e) => setCcVal(e.target.value)}
                placeholder="Optional. Separate addresses with a comma"
              />
            </label>
          )}

          <label className="ecm-f">
            <span>Subject</span>
            <input className="ecm-in" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </label>

          <textarea ref={bodyRef} className="ecm-in ecm-body" rows={mode === 'quote' ? 7 : 9} value={body} onChange={(e) => setBody(e.target.value)} />

          {mode === 'quote' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <b className="text-[13px] text-[var(--head)] mr-auto">Attach documents</b>
                {quoteDocs.length > 0 && (
                  <button type="button" onClick={() => setPickDocOpen((v) => !v)} className="ion-btn ion-btn-sm h-8 px-3">
                    <Plus className="w-3.5 h-3.5" />
                    <span>From this quote</span>
                  </button>
                )}
                <button type="button" onClick={() => upRef.current?.click()} className="ion-btn ion-btn-sm h-8 px-3">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
                <input
                  ref={upRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []).map((f, i) => ({
                      id: `up_${Date.now()}_${i}`,
                      name: f.name,
                      sub: 'Uploaded',
                      checked: true,
                    }));
                    setAttachments((prev) => [...prev, ...files]);
                    e.target.value = '';
                  }}
                />
              </div>

              {pickDocOpen && quoteDocs.length > 0 && (
                <div className="p-2 rounded-xl border border-[var(--line)] bg-[var(--soft)] flex flex-wrap gap-1.5">
                  {quoteDocs.map((qd) => (
                    <button
                      key={qd.id}
                      type="button"
                      onClick={() => {
                        setAttachments((prev) =>
                          prev.some((a) => a.name === qd.name)
                            ? prev
                            : [...prev, { id: `qd_${qd.id}`, name: qd.name, sub: 'Quote doc', checked: true }],
                        );
                        setPickDocOpen(false);
                      }}
                      className="px-2.5 py-1 rounded-full bg-white border border-[var(--line)] text-xs font-semibold cursor-pointer hover:border-[var(--lime)]"
                    >
                      + {qd.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-[12px] border border-[var(--line)] divide-y divide-[var(--line2)] bg-white">
                {attachments.map((att) => (
                  <div key={att.id} className="flex items-center gap-2.5 px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={att.checked}
                      onChange={() =>
                        setAttachments((prev) => prev.map((a) => (a.id === att.id ? { ...a, checked: !a.checked } : a)))
                      }
                      className="w-4 h-4 accent-[var(--limeDeep)] cursor-pointer"
                    />
                    <span className="w-8 h-8 rounded-lg bg-[var(--soft)] flex items-center justify-center text-[var(--muted)] shrink-0">
                      <FileText className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-[var(--head)] truncate">{att.name}</div>
                      <div className="text-[11px] text-[var(--muted)]">{att.sub}</div>
                    </div>
                    {att.isQuotePdf && onPreviewQuote && (
                      <button
                        type="button"
                        onClick={onPreviewQuote}
                        className="w-8 h-8 rounded-full hover:bg-[var(--soft)] flex items-center justify-center text-[var(--head)] cursor-pointer"
                        title="Preview"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onPreviewQuote?.()}
                      className="w-8 h-8 rounded-full hover:bg-[var(--soft)] flex items-center justify-center text-[var(--head)] cursor-pointer"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="w-8 h-8 rounded-full hover:bg-[var(--soft)] flex items-center justify-center text-[var(--muted)] cursor-pointer"
                      title="Remove"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="ecm-sig">
            <img className="siglogo" src="/email-sig/logo.png" alt="ION Group" />
            <div className="sigt">
              <b>{SIG.name}</b>
              <span>{SIG.title}</span>
              <span>
                phone: {SIG.phone}
                <br />
                email: {SIG.email}
              </span>
              <span>
                {SIG.addr1}
                <br />
                {SIG.addr2}
              </span>
              <a href={`https://${SIG.web}`} target="_blank" rel="noreferrer">
                {SIG.web}
              </a>
              <span className="sigs">
                <img src="/email-sig/fb.png" alt="Facebook" />
                <img src="/email-sig/li.png" alt="LinkedIn" />
                <img src="/email-sig/ig.png" alt="Instagram" />
              </span>
            </div>
            <img className="sigban" src="/email-sig/banner.png" alt="ION Group accreditations" />
          </div>

          {err && <div className="ecm-err">{err}</div>}
        </div>

        <div className="ecm-f2">
          <span className="hint">Sends from {fromEmail} and saves a copy to the {mode === 'quote' ? 'quote' : 'job'}.</span>
          <button type="button" className="ecm-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="ecm-btn go" disabled={busy}>
            <Mail />
            {busy ? 'Sending…' : mode === 'quote' ? 'Send quote' : 'Send email'}
          </button>
        </div>
      </form>
    </div>
  );
}
