import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, ExternalLink, Mail } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, EmptyState, Modal, SearchInput } from '../components/ui';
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
  engineer: { id: number; code: string; name: string; avatarColor?: string };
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
      return `${v.job.jobNumber} ${v.job.name} ${v.job.client.name} ${v.job.site.name} ${v.engineer.name}`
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
        : `Job #${active.job.jobNumber} report saved`,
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

        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-4 items-start">
          {/* Left Queue Rail */}
          <aside className="ion-card p-3 space-y-2.5">
            <div className="seg w-full grid grid-cols-2">
              <button
                type="button"
                onClick={() => setQueueTab('todo')}
                className={queueTab === 'todo' ? 'on justify-center' : 'justify-center'}
              >
                To do ({visits.filter((v) => !v.reportReviewed).length})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab('done')}
                className={queueTab === 'done' ? 'on justify-center' : 'justify-center'}
              >
                Reviewed ({visits.filter((v) => v.reportReviewed).length})
              </button>
            </div>

            <SearchInput value={q} onChange={setQ} placeholder="Search..." className="w-full" />

            <div className="space-y-2 max-h-[680px] overflow-y-auto pr-0.5">
              {filtered.length === 0 ? (
                <EmptyState message="No job reports in this queue" />
              ) : (
                filtered.map((v) => {
                  const isSel = active?.id === v.id;
                  const isCompleted = v.outcome === 'Completed';
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedId(v.id)}
                      className={`w-full text-left p-3 rounded-[14px] border cursor-pointer transition-colors space-y-1 ${
                        isSel
                          ? 'border-[var(--lime)] bg-[#F7FBF1]'
                          : 'border-[var(--line2)] bg-white hover:border-[var(--line)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold text-[10.5px]">
                            Visit
                          </span>
                          <b className="num text-[var(--head)]">{v.job.jobNumber}</b>
                        </span>
                        <span className="text-[var(--muted)] num">{v.date}</span>
                      </div>
                      <div className="text-[12.5px] font-bold text-[var(--head)] truncate">
                        {v.job.site.name}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] truncate">
                        {v.job.client.name} · {v.engineer.name}
                      </div>
                      <div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            isCompleted
                              ? 'bg-[#E3F4EA] text-[#1C6B3D]'
                              : 'bg-[var(--amberSoft)] text-[var(--amberInk)]'
                          }`}
                        >
                          <i
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ background: isCompleted ? '#2E9A5B' : '#E39B2D' }}
                          />
                          {v.outcome}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right 3-Column Workspace */}
          {active ? (
            <div className="space-y-4 min-w-0">
              {/* Top Summary Header Card */}
              <section className="ion-card p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold">
                      {active.job.category}
                    </span>
                    <b className="num text-[var(--head)]">{active.job.jobNumber}</b>
                    <div className="seg ml-2">
                      <button
                        type="button"
                        onClick={() => setCardMode('visit')}
                        className={cardMode === 'visit' ? 'on' : ''}
                      >
                        Visit card
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardMode('master')}
                        className={cardMode === 'master' ? 'on' : ''}
                      >
                        Master card ({allVisits.length})
                      </button>
                    </div>
                  </div>
                  <h2 className="m-0 text-[20px] font-extrabold text-[var(--head)] truncate">
                    {active.job.name}
                  </h2>
                  <p className="m-0 text-xs text-[var(--muted)]">
                    {active.job.client.name} · {active.job.site.name}
                    {active.job.site.postcode ? `, ${active.job.site.postcode}` : ''} · {active.date} ·{' '}
                    {active.engineer.name}
                  </p>
                </div>

                <Link to={`/jobs/${active.job.jobNumber}`} className="ion-btn ion-btn-sm">
                  <span>Open job</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </section>

              {/* Middle Editor + Right Sticky Live A4 Preview */}
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(440px,1.05fr)] gap-4 items-start">
                {/* Middle Column: Works & Times */}
                <div className="space-y-4 min-w-0">
                  <section className="ion-card p-5 space-y-3 text-xs">
                    <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Works</h3>

                    <div className="flex items-center gap-2 pt-1">
                      <Avatar
                        initials={active.engineer.code}
                        color={active.engineer.avatarColor || '#4E7A1C'}
                        size="sm"
                      />
                      <b className="text-[13px] text-[var(--head)]">{active.engineer.name}</b>
                    </div>

                    <div>
                      <label className="block font-bold text-[var(--muted)] mb-1">Work carried out</label>
                      <textarea
                        rows={5}
                        value={workText}
                        onChange={(e) => setWorkText(e.target.value)}
                        className="w-full p-3 rounded-[12px] border border-[var(--line)] text-[13px] leading-relaxed"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[var(--muted)] mb-1">
                        Extra works / recommendations
                      </label>
                      <textarea
                        rows={3}
                        value={extraText}
                        onChange={(e) => setExtraText(e.target.value)}
                        placeholder="Optional follow-up or remedial works..."
                        className="w-full p-3 rounded-[12px] border border-[var(--line)] text-[13px]"
                      />
                    </div>
                  </section>

                  <section className="ion-card p-5 space-y-3 text-xs">
                    <div>
                      <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Times</h3>
                      <p className="m-0 text-[12px] text-[var(--muted)]">
                        Recorded on site ({active.date}, {active.startTime}–{active.endTime})
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-[var(--muted)] mb-1">Travel (mins)</label>
                        <input
                          type="number"
                          value={travelMins}
                          onChange={(e) => setTravelMins(e.target.value)}
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[var(--muted)] mb-1">On site (mins)</label>
                        <input
                          type="number"
                          value={onSiteMins}
                          onChange={(e) => setOnSiteMins(e.target.value)}
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num font-semibold"
                        />
                      </div>
                    </div>
                  </section>
                </div>

                {/* Right Sticky Column: Action Pills + Inline A4 Preview */}
                <div className="xl:sticky xl:top-5 space-y-3 min-w-0">
                  <div className="grid grid-cols-3 gap-2">
                    <Button variant="secondary" onClick={() => window.print()} className="w-full">
                      <Download className="w-3.5 h-3.5" /> Download
                    </Button>
                    <Button variant="secondary" onClick={() => saveReview(false)} className="w-full">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Save report
                    </Button>
                    <Button onClick={() => setSendOpen(true)} className="w-full">
                      <Mail className="w-3.5 h-3.5" /> Save and email
                    </Button>
                  </div>

                  <div className="flex items-center justify-between px-1 text-xs">
                    <b className="text-[var(--head)]">Preview</b>
                    <span className="text-[var(--muted)] num">
                      Job card {active.job.jobNumber} {active.date}.pdf
                    </span>
                  </div>

                  <section className="wodoc space-y-5 text-xs">
                    <div className="flex items-start justify-between border-b-[3px] border-[var(--lime)] pb-4">
                      <div>
                        <img src={ION_LOGO_DATA_URI} alt="ION Group" className="w-28 h-auto mb-1" />
                      </div>
                      <div className="text-right">
                        <div className="text-[13px] font-extrabold text-[var(--head)]">
                          {cardMode === 'master'
                            ? `Master job card ${active.job.jobNumber}`
                            : `Job card ${active.job.jobNumber}`}
                        </div>
                        <div className="text-[var(--muted)]">{active.job.category}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[var(--line2)]">
                      <div>
                        <div className="text-[11px] text-[var(--muted)]">Client</div>
                        <div className="font-bold text-[var(--head)]">{active.job.client.name}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--muted)]">Site</div>
                        <div className="font-bold text-[var(--head)]">
                          {active.job.site.name}
                          {active.job.site.postcode ? `, ${active.job.site.postcode}` : ''}
                        </div>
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
                            <b>Date:</b> {active.date}
                          </span>
                          <span className="num">
                            <b>Travel:</b> {travelMins}m · <b>On site:</b> {onSiteMins}m
                          </span>
                        </div>
                        <div>
                          <div className="font-bold text-[var(--head)] mb-1">Work carried out</div>
                          <p className="whitespace-pre-wrap text-[var(--ink)]">
                            {workText || 'No summary entered.'}
                          </p>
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
                        <div className="font-bold text-[var(--head)] mb-2">
                          Site Photos ({previewPhotos.length})
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {previewPhotos.map((p) => (
                            <img
                              key={p.id}
                              src={p.dataUrl}
                              alt={p.filename}
                              className="w-full h-24 object-cover rounded-lg border border-[var(--line)]"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {previewCerts.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-bold text-[var(--head)]">
                          Attached BS Certificates ({previewCerts.length})
                        </div>
                        {previewCerts.map((c) => (
                          <div
                            key={c.id}
                            className="p-2 rounded-lg bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold"
                          >
                            {c.asset.name} ({c.asset.assetTag}) — Certificate included
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[var(--line2)]">
                      <div>
                        <div className="text-[var(--muted)] font-bold mb-1">Customer signature</div>
                        {active.customerSigUrl ? (
                          <img
                            src={active.customerSigUrl}
                            alt="Customer signature"
                            className="h-12 border border-[var(--line2)] rounded bg-white"
                          />
                        ) : (
                          <div className="h-12 border border-dashed border-[var(--line)] rounded flex items-center justify-center text-[var(--faint)]">
                            Not signed
                          </div>
                        )}
                        <div className="mt-1 font-semibold">{active.customerName || '—'}</div>
                      </div>
                      <div>
                        <div className="text-[var(--muted)] font-bold mb-1">Engineer signature</div>
                        {active.engineerSigUrl ? (
                          <img
                            src={active.engineerSigUrl}
                            alt="Engineer signature"
                            className="h-12 border border-[var(--line2)] rounded bg-white"
                          />
                        ) : (
                          <div className="h-12 border border-dashed border-[var(--line)] rounded flex items-center justify-center text-[var(--faint)]">
                            Not signed
                          </div>
                        )}
                        <div className="mt-1 font-semibold">{active.engineer.name}</div>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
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
