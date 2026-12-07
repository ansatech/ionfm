import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, Printer } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, SearchInput } from '../components/ui';
import { api } from '../lib/api';

interface VisitReportRow {
  id: number;
  jobId: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  travelMins: number;
  onSiteMins: number;
  workCarriedOut?: string | null;
  officeOnlyNote?: string | null;
  customerName?: string | null;
  customerPosition?: string | null;
  customerSigUrl?: string | null;
  engineerSigUrl?: string | null;
  reportReviewed: boolean;
  reportSentAt?: string | null;
  engineer: { id: number; code: string; name: string };
  job: {
    id: number;
    jobNumber: number;
    name: string;
    category: string;
    extraWorksDesc?: string | null;
    client: { id: number; name: string; invoiceEmail?: string | null };
    site: { id: number; name: string; address?: string | null; postcode?: string | null };
    visits?: {
      id: number;
      date: string;
      startTime: string;
      endTime: string;
      outcome: string;
      workCarriedOut?: string | null;
      engineer: { name: string };
    }[];
    jobAssets?: {
      id: number;
      formStatus: string;
      certificateHtml?: string | null;
      asset: { name: string; assetTag: string; category: string };
    }[];
    materials?: { id: number; name: string; qty: number; unitPrice: number }[];
    attachments?: { id: number; kind: string; filename: string; dataUrl: string }[];
  };
}

export function JobReportsPage() {
  const [visits, setVisits] = useState<VisitReportRow[]>([]);
  const [queueTab, setQueueTab] = useState<'todo' | 'done'>('todo');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [cardMode, setCardMode] = useState<'visit' | 'master'>('visit');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Editable fields
  const [workText, setWorkText] = useState('');
  const [extraText, setExtraText] = useState('');
  const [travelMins, setTravelMins] = useState('0');
  const [onSiteMins, setOnSiteMins] = useState('0');
  const [incPhotos, setIncPhotos] = useState<Set<number>>(new Set());
  const [incCerts, setIncCerts] = useState<Set<number>>(new Set());

  async function load() {
    const rows = await api<VisitReportRow[]>('/jobs/visits/list');
    const finished = (rows || []).filter(
      (v) => !['Booked', 'Travelling', 'On site'].includes(v.outcome),
    );
    setVisits(finished);
    if (!selectedId && finished[0]) setSelectedId(finished[0].id);
  }

  useEffect(() => {
    load().catch((e) => setBanner({ type: 'err', text: e.message }));
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return visits.filter((v) => {
      if (queueTab === 'todo' && v.reportReviewed) return false;
      if (queueTab === 'done' && !v.reportReviewed) return false;
      if (!term) return true;
      return `${v.job.jobNumber} ${v.job.name} ${v.job.client.name} ${v.engineer.name}`
        .toLowerCase()
        .includes(term);
    });
  }, [visits, queueTab, q]);

  const active = visits.find((v) => v.id === selectedId) || filtered[0] || null;

  useEffect(() => {
    if (!active) return;
    setWorkText(active.workCarriedOut || '');
    setExtraText(active.job.extraWorksDesc || '');
    setTravelMins(String(active.travelMins || 0));
    setOnSiteMins(String(active.onSiteMins || 0));
    setIncPhotos(new Set((active.job.attachments || []).filter((a) => a.kind === 'photo').map((a) => a.id)));
    setIncCerts(
      new Set((active.job.jobAssets || []).filter((ja) => Boolean(ja.certificateHtml)).map((ja) => ja.id)),
    );
  }, [active?.id]);

  async function saveReview(markSent = false) {
    if (!active) return;
    await api(`/jobs/${active.jobId}/visits/${active.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        workCarriedOut: workText,
        travelMins: Number(travelMins) || 0,
        onSiteMins: Number(onSiteMins) || 0,
        reportReviewed: true,
        ...(markSent ? { reportSentAt: new Date().toISOString() } : {}),
      }),
    });
    await api(`/jobs/${active.jobId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        extraWorksDesc: extraText || null,
        reportStatus: markSent ? 'SENT' : 'REVIEWED',
      }),
    });
    setBanner({
      type: 'ok',
      text: markSent
        ? `Job #${active.job.jobNumber} report marked sent`
        : `Job #${active.job.jobNumber} report marked reviewed`,
    });
    load();
  }

  function buildCardHtml() {
    if (!active) return '';
    const allVisits = active.job.visits || [active];
    const photos = (active.job.attachments || []).filter((a) => a.kind === 'photo' && incPhotos.has(a.id));
    const certs = (active.job.jobAssets || []).filter((ja) => incCerts.has(ja.id) && ja.certificateHtml);

    return `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#2f3133;max-width:780px;margin:0 auto;padding:24px">
      <div style="display:flex;justify-content:space-between;border-bottom:3px solid #8ec044;padding-bottom:12px;margin-bottom:16px">
        <div>
          <div style="font-size:18px;font-weight:800">ION Group · ${cardMode === 'master' ? 'Master Job Card' : 'Engineer Job Report'}</div>
          <div style="font-size:12px;color:#74786f">Job #${active.job.jobNumber} · ${active.job.name}</div>
        </div>
        <div style="text-align:right;font-size:12px">
          <div><strong>Client:</strong> ${active.job.client.name}</div>
          <div><strong>Site:</strong> ${active.job.site.name}</div>
        </div>
      </div>
      ${
        cardMode === 'master'
          ? `<h3>All Visits (${allVisits.length})</h3>
             <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px">
               <thead><tr><th style="text-align:left;padding:6px;border:1px solid #d9ddd6;background:#f5f6f3">Date</th><th style="text-align:left;padding:6px;border:1px solid #d9ddd6;background:#f5f6f3">Engineer</th><th style="text-align:left;padding:6px;border:1px solid #d9ddd6;background:#f5f6f3">Outcome</th><th style="text-align:left;padding:6px;border:1px solid #d9ddd6;background:#f5f6f3">Work Carried Out</th></tr></thead>
               <tbody>${allVisits
                 .map(
                   (v) =>
                     `<tr><td style="padding:6px;border:1px solid #d9ddd6">${v.date} ${v.startTime}</td><td style="padding:6px;border:1px solid #d9ddd6">${v.engineer.name}</td><td style="padding:6px;border:1px solid #d9ddd6">${v.outcome}</td><td style="padding:6px;border:1px solid #d9ddd6">${v.workCarriedOut || ''}</td></tr>`,
                 )
                 .join('')}</tbody>
             </table>`
          : `<p style="font-size:12px"><strong>Engineer:</strong> ${active.engineer.name} · <strong>Date:</strong> ${active.date} · <strong>Travel:</strong> ${travelMins}m · <strong>On site:</strong> ${onSiteMins}m</p>
             <h3>Work Carried Out</h3>
             <p style="font-size:12px;white-space:pre-wrap">${workText || '—'}</p>`
      }
      ${extraText ? `<h3>Recommendations / Extra Works</h3><p style="font-size:12px">${extraText}</p>` : ''}
      ${
        photos.length > 0
          ? `<h3>Site Photos (${photos.length})</h3><div style="display:flex;flex-wrap:wrap;gap:8px">${photos
              .map((p) => `<img src="${p.dataUrl}" style="width:170px;height:120px;object-fit:cover;border:1px solid #d9ddd6"/>`)
              .join('')}</div>`
          : ''
      }
      ${certs.map((c) => `<div style="page-break-before:always">${c.certificateHtml}</div>`).join('')}
    </body></html>`;
  }

  function printCard() {
    const html = buildCardHtml();
    const w = window.open('', '_blank', 'width=880,height=920');
    if (!w) return;
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  }

  return (
    <Layout title="Job Reports">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg bg-white border border-[var(--line)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setQueueTab('todo')}
              className={`px-3.5 py-1.5 rounded-md font-semibold ${
                queueTab === 'todo' ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]' : 'text-[var(--muted)]'
              }`}
            >
              To review ({visits.filter((v) => !v.reportReviewed).length})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab('done')}
              className={`px-3.5 py-1.5 rounded-md font-semibold ${
                queueTab === 'done' ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]' : 'text-[var(--muted)]'
              }`}
            >
              Reviewed / Sent ({visits.filter((v) => v.reportReviewed).length})
            </button>
          </div>
          <SearchInput value={q} onChange={setQ} placeholder="Search job#, client, engineer..." />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Queue */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-[var(--line)] overflow-hidden h-fit">
            {filtered.length === 0 ? (
              <EmptyState message="No visits in this queue" />
            ) : (
              <div className="divide-y divide-[var(--line2)] max-h-[700px] overflow-y-auto">
                {filtered.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={`w-full text-left px-4 py-3 text-xs ${
                      active?.id === v.id ? 'bg-[var(--limeSoft)]' : 'hover:bg-[var(--soft)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--head)]">
                        #{v.job.jobNumber} · {v.date}
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--limeInk)]">{v.outcome}</span>
                    </div>
                    <div className="font-semibold text-[var(--head)] truncate mt-0.5">{v.job.name}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {v.job.client.name} · {v.engineer.name}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Split-Screen Review Editor & Master Job Card */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-[var(--line)] p-5 text-xs space-y-4">
            {!active ? (
              <EmptyState message="Select a visit report to review" />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line2)]">
                  <div>
                    <Link to={`/jobs/${active.job.jobNumber}`} className="text-base font-bold text-[var(--head)] hover:underline">
                      #{active.job.jobNumber} · {active.job.name}
                    </Link>
                    <div className="text-[var(--muted)]">
                      {active.job.client.name} — {active.job.site.name} · Engineer: {active.engineer.name}
                    </div>
                  </div>
                  <div className="inline-flex rounded-lg bg-[var(--soft)] p-0.5 border border-[var(--line)]">
                    <button
                      type="button"
                      onClick={() => setCardMode('visit')}
                      className={`px-2.5 py-1 rounded-md font-semibold ${
                        cardMode === 'visit' ? 'bg-white text-[var(--head)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      Visit Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardMode('master')}
                      className={`px-2.5 py-1 rounded-md font-semibold ${
                        cardMode === 'master' ? 'bg-white text-[var(--head)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      Master Job Card ({active.job.visits?.length || 1} visits)
                    </button>
                  </div>
                </div>

                {active.officeOnlyNote && (
                  <div className="p-3 rounded-lg bg-[var(--soft)] border border-[var(--line)]">
                    <div className="font-bold text-[var(--head)]">Office-only engineer note (excluded from client PDF)</div>
                    <div className="text-[var(--ink)] mt-0.5">{active.officeOnlyNote}</div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--head)] mb-1">Travel mins</label>
                    <input
                      type="number"
                      value={travelMins}
                      onChange={(e) => setTravelMins(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--head)] mb-1">On-site mins</label>
                    <input
                      type="number"
                      value={onSiteMins}
                      onChange={(e) => setOnSiteMins(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--head)] mb-1">Work carried out (client-facing)</label>
                  <textarea
                    rows={3}
                    value={workText}
                    onChange={(e) => setWorkText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[var(--head)] mb-1">Extra works / recommendations</label>
                  <textarea
                    rows={2}
                    value={extraText}
                    onChange={(e) => setExtraText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-[var(--soft)] border border-[var(--line2)] space-y-1.5">
                    <div className="font-bold text-[var(--head)]">Include Photos</div>
                    {(active.job.attachments || [])
                      .filter((a) => a.kind === 'photo')
                      .map((p) => (
                        <label key={p.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={incPhotos.has(p.id)}
                            onChange={() =>
                              setIncPhotos((prev) => {
                                const n = new Set(prev);
                                if (n.has(p.id)) n.delete(p.id);
                                else n.add(p.id);
                                return n;
                              })
                            }
                            className="accent-[var(--lime)]"
                          />
                          <span className="truncate">{p.filename}</span>
                        </label>
                      ))}
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--soft)] border border-[var(--line2)] space-y-1.5">
                    <div className="font-bold text-[var(--head)]">Include Asset Certificates</div>
                    {(active.job.jobAssets || [])
                      .filter((ja) => Boolean(ja.certificateHtml))
                      .map((ja) => (
                        <label key={ja.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={incCerts.has(ja.id)}
                            onChange={() =>
                              setIncCerts((prev) => {
                                const n = new Set(prev);
                                if (n.has(ja.id)) n.delete(ja.id);
                                else n.add(ja.id);
                                return n;
                              })
                            }
                            className="accent-[var(--lime)]"
                          />
                          <span className="truncate">
                            {ja.asset.name} ({ja.formStatus})
                          </span>
                        </label>
                      ))}
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--line2)]">
                  <Button variant="secondary" onClick={printCard}>
                    <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                  </Button>
                  <Button variant="secondary" onClick={() => saveReview(false)}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Save & Mark Reviewed
                  </Button>
                  <Button onClick={() => saveReview(true)}>
                    <Mail className="w-3.5 h-3.5" /> Send to Client
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
