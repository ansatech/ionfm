import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, Printer } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { ION_LOGO_DATA_URI } from '../lib/logo';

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

  const [workText, setWorkText] = useState('');
  const [extraText, setExtraText] = useState('');
  const [travelMins, setTravelMins] = useState('0');
  const [onSiteMins, setOnSiteMins] = useState('0');
  const [incPhotos, setIncPhotos] = useState<Set<number>>(new Set());
  const [incCerts, setIncCerts] = useState<Set<number>>(new Set());

  // Send modal with Cc + attachments
  const [sendOpen, setSendOpen] = useState(false);
  const [sendTo, setSendTo] = useState('');
  const [sendCc, setSendCc] = useState('');
  const [sendSubj, setSendSubj] = useState('');
  const [sendMsg, setSendMsg] = useState('');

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
    setSendTo(active.job.client.invoiceEmail || '');
    setSendSubj(`Job #${active.job.jobNumber} · ${active.job.name} — Service Report`);
    setSendMsg(`Please find attached the completed job report for ${active.job.site.name}.`);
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
    setSendOpen(false);
    setBanner({
      type: 'ok',
      text: markSent
        ? `Job #${active.job.jobNumber} report sent`
        : `Job #${active.job.jobNumber} report marked reviewed`,
    });
    load();
  }

  const allVisits = active?.job.visits || (active ? [active] : []);
  const previewPhotos = (active?.job.attachments || []).filter(
    (a) => a.kind === 'photo' && incPhotos.has(a.id),
  );
  const previewCerts = (active?.job.jobAssets || []).filter(
    (ja) => incCerts.has(ja.id) && ja.certificateHtml,
  );

  return (
    <Layout title="Job reports">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
          {/* Left Queue */}
          <aside className="ion-card overflow-hidden">
            <div className="p-4 border-b border-[var(--line2)] space-y-3">
              <div className="seg w-full grid grid-cols-2">
                <button
                  type="button"
                  onClick={() => setQueueTab('todo')}
                  className={queueTab === 'todo' ? 'on justify-center' : 'justify-center'}
                >
                  To review ({visits.filter((v) => !v.reportReviewed).length})
                </button>
                <button
                  type="button"
                  onClick={() => setQueueTab('done')}
                  className={queueTab === 'done' ? 'on justify-center' : 'justify-center'}
                >
                  Reviewed ({visits.filter((v) => v.reportReviewed).length})
                </button>
              </div>
              <SearchInput value={q} onChange={setQ} placeholder="Search reports..." className="w-full" />
            </div>

            <div className="divide-y divide-[var(--line2)] max-h-[650px] overflow-y-auto">
              {filtered.length === 0 ? (
                <EmptyState message="No job reports in this queue" />
              ) : (
                filtered.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={`w-full text-left px-4 py-3.5 cursor-pointer transition-colors ${
                      active?.id === v.id ? 'bg-[var(--limeSoft)]' : 'hover:bg-[var(--soft)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b className="num text-[13px] text-[var(--head)]">#{v.job.jobNumber}</b>
                      <span className="text-[11px] font-bold text-[var(--muted)]">{v.date}</span>
                    </div>
                    <div className="text-[13px] font-bold text-[var(--head)] truncate">{v.job.name}</div>
                    <div className="text-xs text-[var(--muted)] truncate">
                      {v.job.client.name} · {v.engineer.name}
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* Right: Controls + Inline Live A4 Job Card Preview */}
          {active ? (
            <div className="space-y-4">
              <section className="ion-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="seg">
                    <button
                      type="button"
                      onClick={() => setCardMode('visit')}
                      className={cardMode === 'visit' ? 'on' : ''}
                    >
                      Visit Job Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardMode('master')}
                      className={cardMode === 'master' ? 'on' : ''}
                    >
                      Master Job Card ({allVisits.length} visits)
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => window.print()}>
                      <Printer className="w-3.5 h-3.5" /> Print / PDF
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => saveReview(false)}>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Save review
                    </Button>
                    <Button size="sm" onClick={() => setSendOpen(true)}>
                      <Mail className="w-3.5 h-3.5" /> Send to client
                    </Button>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Work carried out</label>
                    <textarea
                      rows={3}
                      value={workText}
                      onChange={(e) => setWorkText(e.target.value)}
                      className="w-full p-2.5 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div className="space-y-2">
                    <div>
                      <label className="block font-bold text-[var(--head)] mb-1">
                        Recommendations / extra works
                      </label>
                      <textarea
                        rows={2}
                        value={extraText}
                        onChange={(e) => setExtraText(e.target.value)}
                        className="w-full p-2.5 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-[var(--muted)] mb-0.5">Travel (mins)</label>
                        <input
                          type="number"
                          value={travelMins}
                          onChange={(e) => setTravelMins(e.target.value)}
                          className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] num"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[var(--muted)] mb-0.5">On site (mins)</label>
                        <input
                          type="number"
                          value={onSiteMins}
                          onChange={(e) => setOnSiteMins(e.target.value)}
                          className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] num"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Inline A4 Document Preview (.wodoc) */}
              <section className="wodoc space-y-5 text-xs">
                <div className="flex items-start justify-between border-b-[3px] border-[var(--lime)] pb-4">
                  <div className="space-y-1">
                    <img src={ION_LOGO_DATA_URI} alt="ION Group" className="w-28 h-auto mb-1" />
                    <div className="text-lg font-extrabold text-[var(--head)]">
                      {cardMode === 'master' ? 'Master Job Card' : 'Engineer Service Report'}
                    </div>
                    <div className="text-[var(--muted)]">
                      Job{' '}
                      <Link to={`/jobs/${active.job.jobNumber}`} className="font-bold text-[var(--head)] underline">
                        #{active.job.jobNumber}
                      </Link>{' '}
                      · {active.job.name}
                    </div>
                  </div>
                  <div className="text-right space-y-0.5">
                    <div>
                      <b>Client:</b> {active.job.client.name}
                    </div>
                    <div>
                      <b>Site:</b> {active.job.site.name}
                    </div>
                    {active.job.site.postcode && <div className="num">{active.job.site.postcode}</div>}
                  </div>
                </div>

                {cardMode === 'master' ? (
                  <div>
                    <h4 className="font-bold text-[var(--head)] mb-2">All Visits ({allVisits.length})</h4>
                    <table className="w-full border-collapse border border-[var(--line)] text-xs">
                      <thead className="bg-[var(--soft)]">
                        <tr>
                          <th className="p-2 border border-[var(--line)] text-left">Date</th>
                          <th className="p-2 border border-[var(--line)] text-left">Engineer</th>
                          <th className="p-2 border border-[var(--line)] text-left">Outcome</th>
                          <th className="p-2 border border-[var(--line)] text-left">Work carried out</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allVisits.map((v) => (
                          <tr key={v.id}>
                            <td className="p-2 border border-[var(--line)] num">
                              {v.date} {v.startTime}
                            </td>
                            <td className="p-2 border border-[var(--line)]">{v.engineer.name}</td>
                            <td className="p-2 border border-[var(--line)]">{v.outcome}</td>
                            <td className="p-2 border border-[var(--line)]">{v.workCarriedOut || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-4 p-3 rounded-xl bg-[var(--soft)]">
                      <span>
                        <b>Engineer:</b> {active.engineer.name}
                      </span>
                      <span>
                        <b>Date:</b> {active.date} ({active.startTime}–{active.endTime})
                      </span>
                      <span>
                        <b>Outcome:</b> {active.outcome}
                      </span>
                      <span className="num">
                        <b>Travel:</b> {travelMins}m · <b>On site:</b> {onSiteMins}m
                      </span>
                    </div>
                    <div>
                      <h4 className="font-bold text-[var(--head)] mb-1">Work carried out</h4>
                      <p className="whitespace-pre-wrap text-[var(--ink)]">{workText || 'No summary entered.'}</p>
                    </div>
                  </div>
                )}

                {extraText && (
                  <div className="p-3 rounded-xl bg-[var(--amberSoft)] text-[var(--amberInk)]">
                    <b>Recommendations / extra works:</b> {extraText}
                  </div>
                )}

                {previewPhotos.length > 0 && (
                  <div>
                    <h4 className="font-bold text-[var(--head)] mb-2">Site Photos ({previewPhotos.length})</h4>
                    <div className="grid grid-cols-3 gap-2">
                      {previewPhotos.map((p) => (
                        <img
                          key={p.id}
                          src={p.dataUrl}
                          alt={p.filename}
                          className="w-full h-28 object-cover rounded-lg border border-[var(--line)]"
                        />
                      ))}
                    </div>
                  </div>
                )}

                {previewCerts.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-bold text-[var(--head)]">Attached BS Certificates ({previewCerts.length})</h4>
                    {previewCerts.map((c) => (
                      <div key={c.id} className="p-2.5 rounded-lg bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold">
                        {c.asset.name} ({c.asset.assetTag}) — Certificate included
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[var(--line2)]">
                  <div>
                    <div className="text-[var(--muted)] font-bold mb-1">Customer signature</div>
                    {active.customerSigUrl ? (
                      <img src={active.customerSigUrl} alt="Customer signature" className="h-14 border border-[var(--line2)] rounded bg-white" />
                    ) : (
                      <div className="h-14 border border-dashed border-[var(--line)] rounded flex items-center justify-center text-[var(--faint)]">
                        Not signed
                      </div>
                    )}
                    <div className="mt-1 font-semibold">{active.customerName || '—'}</div>
                  </div>
                  <div>
                    <div className="text-[var(--muted)] font-bold mb-1">Engineer signature</div>
                    {active.engineerSigUrl ? (
                      <img src={active.engineerSigUrl} alt="Engineer signature" className="h-14 border border-[var(--line2)] rounded bg-white" />
                    ) : (
                      <div className="h-14 border border-dashed border-[var(--line)] rounded flex items-center justify-center text-[var(--faint)]">
                        Not signed
                      </div>
                    )}
                    <div className="mt-1 font-semibold">{active.engineer.name}</div>
                  </div>
                </div>
              </section>
            </div>
          ) : (
            <section className="ion-card p-10">
              <EmptyState message="Select a visit report from the left queue" />
            </section>
          )}
        </div>
      </div>

      {/* Send Report Modal with Cc & Attachment Checkboxes */}
      <Modal open={sendOpen} onClose={() => setSendOpen(false)} title="Send job report to client">
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">To</label>
            <input
              value={sendTo}
              onChange={(e) => setSendTo(e.target.value)}
              placeholder="client@company.co.uk"
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Cc</label>
            <input
              value={sendCc}
              onChange={(e) => setSendCc(e.target.value)}
              placeholder="site.manager@company.co.uk"
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Subject</label>
            <input
              value={sendSubj}
              onChange={(e) => setSendSubj(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Message</label>
            <textarea
              rows={3}
              value={sendMsg}
              onChange={(e) => setSendMsg(e.target.value)}
              className="w-full p-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          {active && (active.job.attachments || []).length > 0 && (
            <div className="p-3 rounded-[12px] bg-[var(--soft)] space-y-1.5">
              <div className="font-bold text-[var(--head)]">Include photos</div>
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
                    />
                    <span>{p.filename}</span>
                  </label>
                ))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSendOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => saveReview(true)}>Mark &amp; send report</Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
}
