import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Mail,
  MapPin,
  Plus,
  Truck,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, EmptyState, Modal, SearchInput, TypeBadge } from '../components/ui';
import { api } from '../lib/api';
import { type JobStatus, type JobType, STATUS_META, STATUS_ORDER } from '../lib/constants';
import { ION_LOGO_DATA_URI } from '../lib/logo';

interface VisitReportRow {
  id: number;
  jobId: number;
  engineerId: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  travelStartedAt?: string | null;
  arrivedAt?: string | null;
  leftAt?: string | null;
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
    type: JobType;
    status: JobStatus;
    name: string;
    description?: string | null;
    category: string;
    orderRef?: string | null;
    poNumber?: string | null;
    extraWorksDesc?: string | null;
    createdAt: string;
    client: { id: number; name: string; invoiceEmail?: string | null; phone?: string | null };
    site: {
      id: number;
      name: string;
      address?: string | null;
      postcode?: string | null;
      contactName?: string | null;
      contactPhone?: string | null;
    };
    visits?: {
      id: number;
      date: string;
      startTime: string;
      endTime: string;
      outcome: string;
      workCarriedOut?: string | null;
      engineer: { id: number; code: string; name: string; avatarColor?: string };
    }[];
    jobAssets?: {
      id: number;
      formStatus: string;
      certificateHtml?: string | null;
      asset: { name: string; assetTag: string; category: string };
    }[];
    materials?: { id: number; name: string; qty: number; unitPrice: number }[];
    attachments?: {
      id: number;
      kind: string;
      filename: string;
      mimeType?: string;
      dataUrl: string;
      uploadedBy?: string;
    }[];
  };
}

interface TrackerPingRow {
  id: number;
  event: string;
  lat: number;
  lng: number;
  createdAt: string;
}

function toMins(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function fmtAmPm(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return hhmm;
  const h = Number(m[1]);
  const ap = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 || 12;
  return `${h12}:${m[2]} ${ap}`;
}

interface ReportGroup {
  key: string;
  job: VisitReportRow['job'];
  date: string;
  visits: VisitReportRow[];
  isJoint: boolean;
}

function formatFullUkDate(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  const day = d.getDate();
  const mod = day % 10;
  const suf = day >= 11 && day <= 13 ? 'th' : mod === 1 ? 'st' : mod === 2 ? 'nd' : mod === 3 ? 'rd' : 'th';
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${day}${suf} ${d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;
}

function formatShortDate(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export function JobReportsPage() {
  const [visits, setVisits] = useState<VisitReportRow[]>([]);
  const [queueTab, setQueueTab] = useState<'todo' | 'done'>('todo');
  const [q, setQ] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [splitKeys, setSplitKeys] = useState<Set<string>>(new Set());
  const [cardMode, setCardMode] = useState<'visit' | 'master'>('visit');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  // Editable fields
  const [descText, setDescText] = useState('');
  const [workByVisit, setWorkByVisit] = useState<Record<number, string>>({});
  const [showExtra, setShowExtra] = useState(false);
  const [extraText, setExtraText] = useState('');
  const [travelByVisit, setTravelByVisit] = useState<Record<number, string>>({});
  const [onsiteByVisit, setOnsiteByVisit] = useState<Record<number, string>>({});
  const [timeFields, setTimeFields] = useState<
    Record<number, { trav: string; arr: string; left: string }>
  >({});
  const [incPhotos, setIncPhotos] = useState<Set<number>>(new Set());
  const [incDocs, setIncDocs] = useState<Set<number>>(new Set());
  const [incCerts, setIncCerts] = useState<Set<number>>(new Set());
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [ramVisit, setRamVisit] = useState<VisitReportRow | null>(null);
  const [ramPings, setRamPings] = useState<TrackerPingRow[]>([]);
  const [previewDoc, setPreviewDoc] = useState<{
    filename: string;
    mimeType?: string;
    dataUrl: string;
  } | null>(null);

  const [sendOpen, setSendOpen] = useState(false);
  const [sendTo, setSendTo] = useState('');
  const [sendCc, setSendCc] = useState('');
  const [sendSubj, setSendSubj] = useState('');
  const [sendMsg, setSendMsg] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const rows = await api<VisitReportRow[]>('/jobs/visits/list');
    const finished = (rows || []).filter(
      (v) => !['Booked', 'Travelling', 'On site'].includes(v.outcome),
    );
    setVisits(finished);
  }

  useEffect(() => {
    load().catch((e) => setBanner({ type: 'err', text: e.message }));
  }, []);

  const groups: ReportGroup[] = useMemo(() => {
    const inTab = visits.filter((v) => (queueTab === 'todo' ? !v.reportReviewed : v.reportReviewed));
    const map = new Map<string, ReportGroup>();

    for (const v of inTab) {
      const baseKey = `${v.jobId}|${v.date}`;
      const isSplit = splitKeys.has(baseKey);
      const key = isSplit ? `${baseKey}|${v.id}` : baseKey;
      const existing = map.get(key);
      if (existing) {
        existing.visits.push(v);
        existing.isJoint = existing.visits.length > 1;
      } else {
        map.set(key, {
          key,
          job: v.job,
          date: v.date,
          visits: [v],
          isJoint: false,
        });
      }
    }

    const term = q.trim().toLowerCase();
    return Array.from(map.values()).filter((g) => {
      if (!term) return true;
      const hay = `${g.job.jobNumber} ${g.job.name} ${g.job.client.name} ${g.job.site.name} ${g.visits.map((x) => x.engineer.name).join(' ')} ${g.job.orderRef || ''}`.toLowerCase();
      return hay.includes(term);
    });
  }, [visits, queueTab, splitKeys, q]);

  const active = groups.find((g) => g.key === selectedKey) || groups[0] || null;
  const primaryVisit = active?.visits[0] || null;

  useEffect(() => {
    if (!active) return;
    setDescText(active.job.description || '');
    const wMap: Record<number, string> = {};
    const tMap: Record<number, string> = {};
    const oMap: Record<number, string> = {};
    const tfMap: Record<number, { trav: string; arr: string; left: string }> = {};
    active.visits.forEach((v) => {
      wMap[v.id] = v.workCarriedOut || '';
      tMap[v.id] = String(v.travelMins || 0);
      oMap[v.id] = String(v.onSiteMins || 0);
      tfMap[v.id] = {
        trav: v.travelStartedAt || '',
        arr: v.arrivedAt || v.startTime || '',
        left: v.leftAt || v.endTime || '',
      };
    });
    setWorkByVisit(wMap);
    setTravelByVisit(tMap);
    setOnsiteByVisit(oMap);
    setTimeFields(tfMap);
    setExtraText(active.job.extraWorksDesc || '');
    setShowExtra(Boolean(active.job.extraWorksDesc));
    const allAtts = active.job.attachments || [];
    setIncPhotos(
      new Set(
        allAtts
          .filter((a) => a.kind === 'photo' || a.kind === 'video' || (a.mimeType || '').startsWith('image/') || (a.mimeType || '').startsWith('video/'))
          .map((a) => a.id),
      ),
    );
    setIncDocs(
      new Set(
        allAtts
          .filter((a) => a.kind !== 'photo' && a.kind !== 'video' && !(a.mimeType || '').startsWith('image/') && !(a.mimeType || '').startsWith('video/'))
          .map((a) => a.id),
      ),
    );
    setIncCerts(
      new Set((active.job.jobAssets || []).filter((ja) => Boolean(ja.certificateHtml)).map((ja) => ja.id)),
    );
    setSendTo(active.job.client.invoiceEmail || '');
    setSendSubj(`Job card ${active.job.jobNumber} · ${active.job.name}`);
    setSendMsg(`Please find attached the completed job report for ${active.job.site.name}.`);
  }, [active?.key]);

  async function saveReview(markSent = false) {
    if (!active) return;
    setSaving(true);
    try {
      await Promise.all(
        active.visits.map((v) => {
          const tf = timeFields[v.id];
          const travM = toMins(tf?.trav || '');
          const arrM = toMins(tf?.arr || '');
          const leftM = toMins(tf?.left || '');
          const calcTravel =
            travM !== null && arrM !== null && arrM >= travM
              ? arrM - travM
              : Number(travelByVisit[v.id]) || 0;
          const calcOnsite =
            arrM !== null && leftM !== null && leftM >= arrM
              ? leftM - arrM
              : Number(onsiteByVisit[v.id]) || 0;
          return api(`/jobs/${v.jobId}/visits/${v.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              startTime: tf?.arr || v.startTime,
              endTime: tf?.left || v.endTime,
              workCarriedOut: workByVisit[v.id] ?? v.workCarriedOut ?? '',
              travelMins: calcTravel,
              onSiteMins: calcOnsite,
              reportReviewed: true,
              ...(markSent ? { reportSentAt: new Date().toISOString() } : {}),
            }),
          });
        }),
      );
      await api(`/jobs/${active.job.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          description: descText || null,
          extraWorksDesc: extraText || null,
          reportStatus: markSent ? 'SENT' : 'REVIEWED',
        }),
      });
      if (markSent && sendTo.trim()) {
        await api('/gmail/send', {
          method: 'POST',
          body: JSON.stringify({
            to: sendTo.trim(),
            subject: sendSubj.trim(),
            body: `${sendMsg}\n\n${active.visits.map((v) => `${v.engineer.name}:\n${workByVisit[v.id] || ''}`).join('\n\n')}`,
          }),
        }).catch(() => null);
      }
      setSendOpen(false);
      setBanner({
        type: 'ok',
        text: markSent
          ? `Job report sent for job ${active.job.jobNumber}.`
          : `Job report saved for job ${active.job.jobNumber}.`,
      });
      await load();
    } catch (e) {
      setBanner({ type: 'err', text: e instanceof Error ? e.message : 'Failed to save report' });
    } finally {
      setSaving(false);
    }
  }

  async function updateJobStatus(nextStatus: JobStatus) {
    if (!active) return;
    setStatusMenuOpen(false);
    try {
      await api(`/jobs/${active.job.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setBanner({ type: 'ok', text: `Job ${active.job.jobNumber} status updated to ${STATUS_META[nextStatus].label}` });
      await load();
    } catch (e) {
      setBanner({ type: 'err', text: e instanceof Error ? e.message : 'Failed to update status' });
    }
  }

  async function openRamReplay(v: VisitReportRow) {
    setRamVisit(v);
    try {
      const pings = await api<TrackerPingRow[]>(
        `/tracker/pings?engineerId=${v.engineerId}&date=${v.date}`,
      );
      setRamPings(pings || []);
    } catch {
      setRamPings([]);
    }
  }

  async function uploadReportFiles(files: FileList | null, forceKind?: 'photo' | 'video' | 'doc') {
    if (!files?.length || !active) return;
    setUploadingMedia(true);
    try {
      for (const f of Array.from(files)) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.onerror = () => reject(new Error('Failed to read file'));
          r.readAsDataURL(f);
        });
        const kind =
          forceKind ||
          (f.type.startsWith('image/') || f.type.startsWith('video/') ? 'photo' : 'doc');
        await api(`/jobs/${active.job.id}/attachments`, {
          method: 'POST',
          body: JSON.stringify({
            kind,
            filename: f.name,
            mimeType: f.type || 'application/octet-stream',
            dataUrl,
          }),
        });
      }
      setBanner({ type: 'ok', text: `Uploaded ${files.length} file(s) to job ${active.job.jobNumber}.` });
      await load();
    } catch (e) {
      setBanner({ type: 'err', text: e instanceof Error ? e.message : 'Upload failed' });
    } finally {
      setUploadingMedia(false);
    }
  }

  async function deleteAttachment(attId: number) {
    if (!active) return;
    try {
      await api(`/jobs/${active.job.id}/attachments/${attId}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setBanner({ type: 'err', text: e instanceof Error ? e.message : 'Delete failed' });
    }
  }

  const todoCount = useMemo(() => {
    const keys = new Set(visits.filter((v) => !v.reportReviewed).map((v) => `${v.jobId}|${v.date}`));
    return keys.size;
  }, [visits]);

  const doneCount = useMemo(() => {
    const keys = new Set(visits.filter((v) => v.reportReviewed).map((v) => `${v.jobId}|${v.date}`));
    return keys.size;
  }, [visits]);

  const allVisits = active?.job.visits || active?.visits || [];
  const previewPhotos = (active?.job.attachments || []).filter(
    (a) => a.kind === 'photo' && incPhotos.has(a.id),
  );
  const previewCerts = (active?.job.jobAssets || []).filter(
    (ja) => incCerts.has(ja.id) && ja.certificateHtml,
  );
  const hasAnySig = active ? active.visits.some((v) => v.customerSigUrl || v.engineerSigUrl) : true;
  const noAppNotes = active ? active.visits.every((v) => !v.workCarriedOut?.trim()) : false;
  const baseKey = active ? `${active.job.id}|${active.date}` : '';
  const statusInfo = active ? STATUS_META[active.job.status] || STATUS_META.PROGRESS : STATUS_META.PROGRESS;

  return (
    <Layout title="Job reports">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="grid grid-cols-1 lg:grid-cols-[265px_minmax(0,1fr)] gap-4 items-start">
          {/* Left Queue Rail (To do <count>) */}
          <aside className="ion-card p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="m-0 text-[15px] font-bold text-[var(--head)]">
                  {queueTab === 'todo' ? 'To do' : 'Reviewed'}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--soft)] text-[var(--muted)] text-xs font-bold num">
                  {queueTab === 'todo' ? todoCount : doneCount}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQueueTab(queueTab === 'todo' ? 'done' : 'todo')}
                className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer"
              >
                {queueTab === 'todo' ? `Reviewed (${doneCount})` : `To do (${todoCount})`}
              </button>
            </div>

            <SearchInput value={q} onChange={setQ} placeholder="Search..." className="w-full" />

            <div className="space-y-2 max-h-[700px] overflow-y-auto pr-0.5">
              {groups.length === 0 ? (
                <EmptyState message="All done. Reports appear here when engineers finish a visit." />
              ) : (
                groups.map((g) => {
                  const isSel = active?.key === g.key;
                  const lastV = g.visits[g.visits.length - 1];
                  const isCompleted = lastV.outcome === 'Completed';
                  const missingApp = g.visits.every((v) => !v.workCarriedOut?.trim());
                  const engNames = [...new Set(g.visits.map((v) => v.engineer.name.split(' ')[0]))].join(' and ');

                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setSelectedKey(g.key)}
                      className={`w-full text-left p-3 rounded-[14px] border cursor-pointer transition-colors space-y-1 ${
                        isSel
                          ? 'border-[var(--lime)] bg-[#F7FBF1]'
                          : 'border-[var(--line2)] bg-white hover:border-[var(--line)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="inline-flex items-center gap-1.5">
                          <TypeBadge type={g.job.type || 'CALL'} />
                          <b className="num text-[var(--head)]">{g.job.jobNumber}</b>
                        </span>
                        <span className="text-[var(--muted)] num">{formatShortDate(g.date)}</span>
                      </div>
                      <div className="text-[13px] font-bold text-[var(--head)] truncate">
                        {g.job.site.name}
                      </div>
                      <div className="text-[11.5px] text-[var(--muted)] truncate">
                        {g.job.client.name} · {engNames}
                        {g.isJoint ? ' (joint)' : ''}
                      </div>
                      <div>
                        {missingApp ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--amberSoft)] text-[var(--amberInk)]">
                            <AlertTriangle className="w-3 h-3" />
                            No report from the app
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              isCompleted
                                ? 'bg-[#E3F4EA] text-[#1C6B3D]'
                                : 'bg-[#E3EEF8] text-[#24527F]'
                            }`}
                          >
                            <i
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ background: isCompleted ? '#2E9A5B' : '#3D7CC0' }}
                            />
                            {lastV.outcome}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Workspace */}
          {active && primaryVisit ? (
            <div className="space-y-4 min-w-0">
              {/* Top Summary Header Card (.rphx) */}
              <section className="ion-card p-5 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <TypeBadge type={active.job.type || 'CALL'} />
                    <Link
                      to={`/jobs/${active.job.jobNumber}`}
                      className="font-extrabold text-[var(--head)] underline underline-offset-2 num"
                    >
                      {active.job.jobNumber}
                    </Link>
                    <span className="text-[var(--muted)] font-semibold">{active.job.category}</span>

                    {allVisits.length > 1 && (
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
                    )}
                  </div>

                  <h2 className="m-0 text-[22px] font-extrabold text-[var(--head)] tracking-[-0.3px]">
                    {active.job.name}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--ink)]">
                    <b className="text-[var(--head)]">{active.job.client.name}</b>
                    <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                      <MapPin className="w-3.5 h-3.5" />
                      {active.job.site.name}
                      {active.job.site.address ? `, ${active.job.site.address}` : ''}
                      {active.job.site.postcode ? `, ${active.job.site.postcode}` : ''}
                    </span>
                    {active.job.site.contactName && (
                      <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                        <User className="w-3.5 h-3.5" />
                        {active.job.site.contactName}
                      </span>
                    )}
                    {(active.job.orderRef || active.job.poNumber) && (
                      <span className="text-[var(--muted)]">
                        Order no. <b className="num text-[var(--head)]">{active.job.orderRef || active.job.poNumber}</b>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatFullUkDate(active.date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      {[...new Set(active.visits.map((v) => v.engineer.name))].join(' and ')}
                    </span>
                  </div>

                  {!hasAnySig && (
                    <div className="inline-flex items-center gap-2 mt-1.5 px-3 py-1.5 rounded-xl bg-[var(--amberSoft)] border border-[var(--amberLine)] text-[12px] font-semibold text-[var(--amberInk)]">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {noAppNotes
                          ? 'No signatures or notes from the app for this visit.'
                          : "No signatures from the app for this visit, so they're left off the job card."}
                      </span>
                    </div>
                  )}
                </div>

                <Link to={`/jobs/${active.job.jobNumber}`} className="ion-btn ion-btn-sm">
                  <span>Open job</span>
                </Link>
              </section>

              {/* Editor + Sticky Preview Columns */}
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(440px,1.05fr)] gap-4 items-start">
                {/* Middle Column: Joint Visit Banner, Works & Times */}
                <div className="space-y-4 min-w-0">
                  {active.isJoint && (
                    <div className="flex items-center justify-between gap-3 flex-wrap p-3.5 rounded-[16px] bg-[#EEF4FA] border border-[#C9DCEF] text-[13px] text-[#244D75]">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Users className="w-4 h-4 shrink-0" />
                        <span>
                          <b>Joint visit, one report.</b>{' '}
                          {active.visits.map((v) => v.engineer.name).join(' and ')} were there together.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = new Set(splitKeys);
                          next.add(baseKey);
                          setSplitKeys(next);
                          setSelectedKey(`${baseKey}|${active.visits[0].id}`);
                        }}
                        className="ion-btn ion-btn-sm"
                      >
                        Split into a report per engineer
                      </button>
                    </div>
                  )}

                  {!active.isJoint && splitKeys.has(baseKey) && (
                    <div className="flex items-center justify-between gap-3 p-3 rounded-[16px] bg-[var(--soft)] border border-[var(--line)] text-xs">
                      <span>Split report for {primaryVisit.engineer.name}.</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = new Set(splitKeys);
                          next.delete(baseKey);
                          setSplitKeys(next);
                          setSelectedKey(baseKey);
                        }}
                        className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer"
                      >
                        Combine joint visit
                      </button>
                    </div>
                  )}

                  {/* Works Card */}
                  <section className="ion-card p-5 space-y-4">
                    <h3 className="m-0 text-[18px] font-bold text-[var(--head)]">Works</h3>

                    <div>
                      <label className="block text-[12.5px] font-semibold text-[var(--muted)] mb-1.5">
                        Works description
                      </label>
                      <textarea
                        rows={3}
                        value={descText}
                        onChange={(e) => setDescText(e.target.value)}
                        className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px] leading-relaxed focus:outline-none focus:border-[var(--limeDeep)]"
                      />
                    </div>

                    {!showExtra ? (
                      <div>
                        <button
                          type="button"
                          onClick={() => setShowExtra(true)}
                          className="chipb"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Extra works requested by site</span>
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[12.5px] font-semibold text-[var(--muted)]">
                            Extra works requested by site
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setExtraText('');
                              setShowExtra(false);
                            }}
                            className="text-xs font-semibold text-[var(--muted)] hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={extraText}
                          onChange={(e) => setExtraText(e.target.value)}
                          placeholder="Optional follow-up or remedial works..."
                          className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px]"
                        />
                      </div>
                    )}

                    {/* Per-engineer Work carried out */}
                    <div className="space-y-4 pt-1">
                      {active.visits.map((v) => (
                        <div key={v.id} className="space-y-1.5">
                          <label className="block text-[12.5px] font-semibold text-[var(--muted)]">
                            Work carried out
                          </label>
                          <div className="flex items-center gap-2">
                            <Avatar
                              initials={v.engineer.code}
                              color={v.engineer.avatarColor || '#4E7A1C'}
                              size="sm"
                            />
                            <b className="text-[13.5px] text-[var(--head)]">{v.engineer.name}</b>
                          </div>
                          <textarea
                            rows={4}
                            value={workByVisit[v.id] ?? ''}
                            onChange={(e) =>
                              setWorkByVisit((prev) => ({ ...prev, [v.id]: e.target.value }))
                            }
                            placeholder={`Notes from ${v.engineer.name}…`}
                            className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px] leading-relaxed focus:outline-none focus:border-[var(--limeDeep)]"
                          />
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Times Card (matching prototype) */}
                  <section className="ion-card p-5 space-y-3">
                    <div>
                      <h3 className="m-0 text-[18px] font-bold text-[var(--head)]">Times</h3>
                      <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
                        From the app, checked against the vehicle tracker.
                      </p>
                    </div>
                    {active.visits.map((v) => {
                      const tf = timeFields[v.id] || {
                        trav: v.travelStartedAt || '',
                        arr: v.arrivedAt || v.startTime || '',
                        left: v.leftAt || v.endTime || '',
                      };
                      const hasTimes = Boolean(tf.arr || tf.left);
                      return (
                        <div
                          key={v.id}
                          className="p-4 rounded-[16px] border border-[var(--line)] bg-white space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                initials={v.engineer.code}
                                color={v.engineer.avatarColor || '#4E7A1C'}
                                size="sm"
                              />
                              <b className="text-[14px] text-[var(--head)]">{v.engineer.name}</b>
                            </div>
                            {hasTimes ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E3F4EA] text-[#1C6B3D] text-[12px] font-bold">
                                <Check className="w-3.5 h-3.5" />
                                Matches the tracker
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--amberSoft)] text-[var(--amberInk)] text-[12px] font-bold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                No times recorded
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                                Travel started
                              </label>
                              <input
                                type="time"
                                value={tf.trav}
                                onChange={(e) =>
                                  setTimeFields((prev) => ({
                                    ...prev,
                                    [v.id]: { ...tf, trav: e.target.value },
                                  }))
                                }
                                className="w-full h-10 px-3 rounded-[10px] border border-[var(--line)] bg-white num text-[13px] font-semibold"
                              />
                            </div>
                            <div>
                              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                                Arrived
                              </label>
                              <input
                                type="time"
                                value={tf.arr}
                                onChange={(e) =>
                                  setTimeFields((prev) => ({
                                    ...prev,
                                    [v.id]: { ...tf, arr: e.target.value },
                                  }))
                                }
                                className="w-full h-10 px-3 rounded-[10px] border border-[var(--line)] bg-white num text-[13px] font-semibold"
                              />
                            </div>
                            <div>
                              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                                Left site
                              </label>
                              <input
                                type="time"
                                value={tf.left}
                                onChange={(e) =>
                                  setTimeFields((prev) => ({
                                    ...prev,
                                    [v.id]: { ...tf, left: e.target.value },
                                  }))
                                }
                                className="w-full h-10 px-3 rounded-[10px] border border-[var(--line)] bg-white num text-[13px] font-semibold"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                            <span className="text-[12.5px] text-[var(--muted)]">
                              Tracker{' '}
                              <b className="text-[var(--head)] num ml-1">
                                {tf.arr && tf.left
                                  ? `${fmtAmPm(tf.arr)} to ${fmtAmPm(tf.left)}`
                                  : 'No data'}
                              </b>
                            </span>
                            <button
                              type="button"
                              onClick={() => openRamReplay(v)}
                              className="ion-btn ion-btn-sm"
                            >
                              <Truck className="w-3.5 h-3.5 text-[var(--muted)]" />
                              <span>Replay in RAM Tracking</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </section>

                  {/* Photos and videos Card (matching prototype) */}
                  {(() => {
                    const allAtts = active.job.attachments || [];
                    const media = allAtts.filter(
                      (a) =>
                        a.kind === 'photo' ||
                        a.kind === 'video' ||
                        (a.mimeType || '').startsWith('image/') ||
                        (a.mimeType || '').startsWith('video/'),
                    );
                    const selCount = media.filter((m) => incPhotos.has(m.id)).length;
                    return (
                      <section className="ion-card p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div>
                            <h3 className="m-0 text-[18px] font-bold text-[var(--head)]">
                              Photos and videos
                            </h3>
                            <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
                              {selCount} of {media.length} on the report.
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            {media.length > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setIncPhotos(new Set(media.map((m) => m.id)))}
                                  className="text-xs font-bold text-[var(--head)] underline underline-offset-2 cursor-pointer"
                                >
                                  Select all
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIncPhotos(new Set())}
                                  className="text-xs font-bold text-[var(--head)] underline underline-offset-2 cursor-pointer"
                                >
                                  None
                                </button>
                              </>
                            )}
                            <label className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--limeSoft)] border border-[var(--limeLine)] text-[var(--limeInk)] text-[13px] font-bold cursor-pointer hover:bg-[#E4F1D1]">
                              <Plus className="w-3.5 h-3.5" />
                              <span>{uploadingMedia ? 'Uploading…' : 'Upload'}</span>
                              <input
                                type="file"
                                accept="image/*,video/*"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                  uploadReportFiles(e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        {media.length === 0 ? (
                          <div className="rounded-[14px] border border-dashed border-[var(--line)] bg-[var(--soft)] p-5 text-center text-[13px] text-[var(--muted)]">
                            No photos or videos yet. Upload from here or they arrive from the engineer app.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {media.map((m) => {
                              const on = incPhotos.has(m.id);
                              const isVid =
                                m.kind === 'video' || (m.mimeType || '').startsWith('video/');
                              return (
                                <div
                                  key={m.id}
                                  onClick={() =>
                                    setIncPhotos((prev) => {
                                      const n = new Set(prev);
                                      if (n.has(m.id)) n.delete(m.id);
                                      else n.add(m.id);
                                      return n;
                                    })
                                  }
                                  className={`relative rounded-[14px] overflow-hidden cursor-pointer border-2 transition-all bg-[#4A4E49] aspect-[4/3] ${
                                    on ? 'border-[var(--lime)]' : 'border-transparent opacity-75'
                                  }`}
                                >
                                  {isVid ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-white gap-1 p-2">
                                      <Video className="w-7 h-7" />
                                      <span className="text-[11px] truncate max-w-full">
                                        {m.filename}
                                      </span>
                                    </div>
                                  ) : (
                                    <img
                                      src={m.dataUrl}
                                      alt={m.filename}
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                  <span
                                    className={`absolute top-2 left-2 w-6 h-6 rounded-full flex items-center justify-center text-white text-xs ${
                                      on ? 'bg-[var(--limeDeep)]' : 'bg-black/45'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteAttachment(m.id);
                                    }}
                                    aria-label={`Delete ${m.filename}`}
                                    className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white text-[var(--redInk)] flex items-center justify-center shadow cursor-pointer hover:bg-[var(--redSoft)]"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })()}

                  {/* Documents Card (matching prototype) */}
                  {(() => {
                    const allAtts = active.job.attachments || [];
                    const docs = allAtts.filter(
                      (a) =>
                        a.kind !== 'photo' &&
                        a.kind !== 'video' &&
                        !(a.mimeType || '').startsWith('image/') &&
                        !(a.mimeType || '').startsWith('video/'),
                    );
                    return (
                      <section className="ion-card p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div>
                            <h3 className="m-0 text-[18px] font-bold text-[var(--head)]">
                              Documents
                            </h3>
                            <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
                              Tick the ones to send with the report.
                            </p>
                          </div>
                          <label className="ion-btn ion-btn-sm cursor-pointer">
                            <Plus className="w-3.5 h-3.5" />
                            <span>Upload</span>
                            <input
                              type="file"
                              multiple
                              className="hidden"
                              onChange={(e) => {
                                uploadReportFiles(e.target.files, 'doc');
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>

                        {docs.length === 0 ? (
                          <div className="rounded-[14px] border border-dashed border-[var(--line)] bg-[var(--soft)] p-4 text-center text-[13px] text-[var(--muted)]">
                            No documents attached yet.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {docs.map((d) => {
                              const checked = incDocs.has(d.id);
                              return (
                                <div
                                  key={d.id}
                                  className="flex items-center gap-3 p-3 rounded-[14px] border border-[var(--line2)] bg-white"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setIncDocs((prev) => {
                                        const n = new Set(prev);
                                        if (n.has(d.id)) n.delete(d.id);
                                        else n.add(d.id);
                                        return n;
                                      })
                                    }
                                    className="w-4 h-4 accent-[var(--limeDeep)] cursor-pointer"
                                  />
                                  <span className="w-9 h-9 rounded-[10px] bg-[var(--soft)] text-[var(--head)] flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-[13.5px] font-bold text-[var(--head)] truncate">
                                      {d.filename}
                                    </div>
                                    <div className="text-[12px] text-[var(--muted)]">
                                      {d.uploadedBy ? `Uploaded by ${d.uploadedBy}` : 'From the client email'}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewDoc(d)}
                                    aria-label={`Preview ${d.filename}`}
                                    className="w-9 h-9 rounded-full bg-[var(--soft)] flex items-center justify-center text-[var(--head)] hover:bg-[var(--line2)] cursor-pointer"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <a
                                    href={d.dataUrl}
                                    download={d.filename}
                                    aria-label={`Download ${d.filename}`}
                                    className="w-9 h-9 rounded-full bg-[var(--soft)] flex items-center justify-center text-[var(--head)] hover:bg-[var(--line2)]"
                                  >
                                    <Download className="w-4 h-4" />
                                  </a>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })()}
                </div>

                {/* Right Sticky Column: Job Status + 3 Action Pills + Live A4 Preview */}
                <div className="xl:sticky xl:top-5 space-y-3 min-w-0">
                  {/* Job Status Dropdown */}
                  <div className="relative inline-block">
                    <button
                      type="button"
                      onClick={() => setStatusMenuOpen((v) => !v)}
                      className="inline-flex items-center gap-2 h-10 px-3.5 rounded-[12px] bg-white border border-[var(--line)] text-[13px] font-bold text-[var(--head)] cursor-pointer hover:border-[#C9CDC4]"
                    >
                      <span className="text-[11px] text-[var(--muted)] font-semibold mr-0.5">
                        Job status
                      </span>
                      <i
                        className="w-2 h-2 rounded-full"
                        style={{ background: statusInfo.color }}
                      />
                      <span>{statusInfo.label}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--muted)]" />
                    </button>

                    {statusMenuOpen && (
                      <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-52 bg-white border border-[var(--line)] rounded-[14px] shadow-[0_14px_34px_rgba(40,50,30,0.16)] p-1.5">
                        {STATUS_ORDER.map((st) => {
                          const m = STATUS_META[st];
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateJobStatus(st)}
                              className={`w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-[13px] font-semibold text-left cursor-pointer ${
                                active.job.status === st
                                  ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                                  : 'text-[var(--head)] hover:bg-[var(--soft)]'
                              }`}
                            >
                              <i className="w-2 h-2 rounded-full shrink-0" style={{ background: m.color }} />
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 3 Action Buttons */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="ion-btn w-full"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveReview(false)}
                      className="ion-btn w-full"
                    >
                      <span>{saving ? 'Saving…' : 'Save report'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setSendOpen(true)}
                      className="ion-btn ion-btn-go w-full"
                    >
                      <span>Save and email</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between px-1 text-xs">
                    <b className="text-[var(--head)] text-[14px]">Preview</b>
                    <span className="text-[var(--muted)] num">
                      Job card {active.job.jobNumber} {formatShortDate(active.date).replace(/\//g, '-')}.pdf
                    </span>
                  </div>

                  {/* A4 Job Card Preview (.wodoc) */}
                  <section className="wodoc space-y-5 text-xs">
                    <div className="flex items-start justify-between border-b border-[var(--line2)] pb-4">
                      <img src={ION_LOGO_DATA_URI} alt="ION Group" className="w-24 h-auto" />
                      <div className="text-right">
                        <div className="text-[14px] font-extrabold text-[var(--head)]">
                          {cardMode === 'master'
                            ? `Master job card ${active.job.jobNumber}`
                            : `Job card ${active.job.jobNumber}`}
                        </div>
                        <div className="text-[var(--muted)]">
                          {active.job.type}, {active.job.category}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pb-3 border-b border-[var(--line2)]">
                      <div>
                        <div className="text-[11px] text-[var(--muted)]">Client</div>
                        <div className="font-bold text-[var(--head)]">{active.job.client.name}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--muted)]">Site</div>
                        <div className="font-bold text-[var(--head)]">{active.job.site.name}</div>
                        <div className="text-[var(--muted)]">
                          {[active.job.site.address, active.job.site.postcode].filter(Boolean).join(', ')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--muted)]">Client contact name</div>
                        <div className="font-semibold text-[var(--head)]">
                          {active.job.site.contactName || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--muted)]">Client contact telephone</div>
                        <div className="font-semibold text-[var(--head)]">
                          {active.job.site.contactPhone || active.job.client.phone || '—'}
                        </div>
                      </div>
                      <div className="col-span-2">
                        <div className="text-[11px] text-[var(--muted)]">Client purchase order number</div>
                        <div className="font-semibold text-[var(--head)]">
                          {active.job.poNumber || active.job.orderRef || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 pb-3 border-b border-[var(--line2)]">
                      <div className="text-[11px] font-bold text-[var(--muted)]">Job details</div>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Job name</span>
                          <b className="text-[var(--head)] text-right">{active.job.name}</b>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Job number</span>
                          <b className="text-[var(--head)] num">{active.job.jobNumber}</b>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Category</span>
                          <b className="text-[var(--head)] text-right">{active.job.category}</b>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Date logged</span>
                          <b className="text-[var(--head)] num">
                            {formatShortDate(active.job.createdAt.slice(0, 10))}
                          </b>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-bold text-[var(--muted)] mb-1">Works description</div>
                      <p className="m-0 whitespace-pre-wrap text-[var(--head)] leading-relaxed">
                        {descText || '—'}
                      </p>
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
                        <div className="text-[11px] font-bold text-[var(--muted)]">Work carried out</div>
                        {active.visits.map((v) => (
                          <div key={v.id} className="p-3 rounded-xl bg-[var(--soft)] space-y-1">
                            <div className="flex justify-between font-bold text-[var(--head)]">
                              <span>{v.engineer.name}</span>
                              <span className="num text-[var(--muted)] font-medium">
                                {travelByVisit[v.id] || 0}m travel · {onsiteByVisit[v.id] || 0}m on site
                              </span>
                            </div>
                            <p className="m-0 whitespace-pre-wrap text-[var(--ink)]">
                              {workByVisit[v.id] || 'No summary entered.'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {extraText && (
                      <div className="p-3 rounded-xl bg-[var(--amberSoft)] text-[var(--amberInk)]">
                        <b>Extra works requested by site:</b> {extraText}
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

                    {hasAnySig && (
                      <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[var(--line2)]">
                        <div>
                          <div className="text-[var(--muted)] font-bold mb-1">Customer signature</div>
                          {primaryVisit.customerSigUrl && (
                            <img
                              src={primaryVisit.customerSigUrl}
                              alt="Customer signature"
                              className="h-12 border border-[var(--line2)] rounded bg-white"
                            />
                          )}
                          <div className="mt-1 font-semibold">{primaryVisit.customerName || '—'}</div>
                        </div>
                        <div>
                          <div className="text-[var(--muted)] font-bold mb-1">Engineer signature</div>
                          {primaryVisit.engineerSigUrl && (
                            <img
                              src={primaryVisit.engineerSigUrl}
                              alt="Engineer signature"
                              className="h-12 border border-[var(--line2)] rounded bg-white"
                            />
                          )}
                          <div className="mt-1 font-semibold">{primaryVisit.engineer.name}</div>
                        </div>
                      </div>
                    )}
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

      {/* Send Report Modal */}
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
            <Button onClick={() => saveReview(true)} disabled={saving}>
              <Mail className="w-3.5 h-3.5" />
              <span>{saving ? 'Sending…' : 'Mark & send report'}</span>
            </Button>
          </div>
        </div>
      </Modal>

      {/* RAM Tracking Replay Modal */}
      <Modal
        open={Boolean(ramVisit)}
        onClose={() => setRamVisit(null)}
        title={ramVisit ? `RAM Tracking · ${ramVisit.engineer.name} (${ramVisit.date})` : 'RAM Tracking'}
      >
        <div className="space-y-3 text-xs">
          {ramPings.length === 0 ? (
            <div className="p-4 rounded-[12px] bg-[var(--soft)] text-[var(--muted)]">
              No GPS pings recorded for this engineer on {ramVisit?.date}. You can open RAM Tracking directly to inspect historical vehicle trips.
            </div>
          ) : (
            <div className="divide-y divide-[var(--line2)] border border-[var(--line)] rounded-[12px]">
              {ramPings.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-3 py-2">
                  <div>
                    <b className="text-[var(--head)]">{p.event}</b>
                    <div className="text-[var(--muted)] num">
                      {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                    </div>
                  </div>
                  <span className="num font-semibold text-[var(--head)]">
                    {new Date(p.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setRamVisit(null)}>
              Close
            </Button>
            <a
              href="https://www.ramtracking.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="ion-btn ion-btn-go ion-btn-sm"
            >
              <span>Open RAM Tracking</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.filename || 'Document Preview'}
      >
        {previewDoc && (
          <div className="space-y-3">
            {previewDoc.mimeType?.startsWith('image/') ? (
              <img src={previewDoc.dataUrl} alt={previewDoc.filename} className="w-full rounded-[12px]" />
            ) : (
              <iframe
                src={previewDoc.dataUrl}
                title={previewDoc.filename}
                className="w-full h-[420px] rounded-[12px] border border-[var(--line)]"
              />
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPreviewDoc(null)}>
                Close
              </Button>
              <a
                href={previewDoc.dataUrl}
                download={previewDoc.filename}
                className="ion-btn ion-btn-go ion-btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
