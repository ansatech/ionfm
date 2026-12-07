import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

export type MainTab = 'sched' | 'cli' | 'me';
export type SubScreen =
  | { name: 'none' }
  | { name: 'job'; jobId: number; visitId?: number }
  | { name: 'asset'; jobId: number; assetId: number; visitId?: number }
  | { name: 'form'; jobId: number; assetId: number; visitId?: number }
  | { name: 'mat'; jobId: number; visitId?: number }
  | { name: 'po'; jobId: number; visitId?: number };

export interface LiveClient {
  id: number;
  name: string;
  accountRef?: string | null;
  invoiceEmail?: string | null;
  notes?: string | null;
  _count?: { sites: number; jobs: number };
}

export interface LiveSite {
  id: number;
  clientId: number;
  name: string;
  address?: string | null;
  postcode?: string | null;
  accessNotes?: string | null;
  parkingNotes?: string | null;
  keysLocation?: string | null;
  openingHours?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  client?: { id: number; name: string };
  _count?: { jobs: number };
}

export interface LiveJobAsset {
  id: number;
  jobId: number;
  assetId: number;
  assignedEngineerId?: number | null;
  engineerNote?: string | null;
  formStatus: string;
  condition?: string | null;
  remedialNotes?: string | null;
  formDataJson?: Record<string, unknown> | null;
  certificateHtml?: string | null;
  asset: {
    id: number;
    assetTag: string;
    name: string;
    category: string;
    manufacturer?: string | null;
    model?: string | null;
    serialNumber?: string | null;
    location?: string | null;
    status: string;
    condition?: string | null;
    lastServiceAt?: string | null;
    nextServiceDue?: string | null;
    installDate?: string | null;
    warrantyUntil?: string | null;
  };
}

export interface LiveCostLine {
  id: number;
  kind: string;
  description: string;
  qty: number;
  unitCost: number;
  unitSell: number;
  tbc: boolean;
  stockItemId?: number | null;
}

export interface LiveMaterial {
  id: number;
  name: string;
  qty: number;
  unitPrice: number;
  source: string;
  addedBy: string;
  createdAt: string;
}

export interface LivePurchaseOrderLine {
  id: number;
  description: string;
  code?: string | null;
  qty: number;
  receivedQty: number;
  unitCost: number;
}

export interface LivePurchaseOrder {
  id: number;
  poNumber: string;
  supplier: string;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  status: string;
  deliveryType?: string;
  raisedBy: string;
  createdAt: string;
  lines?: LivePurchaseOrderLine[];
}

export interface LiveAttachment {
  id: number;
  kind: string;
  filename: string;
  mimeType: string;
  dataUrl: string;
  uploadedBy: string;
  createdAt: string;
}

export interface LiveSupplier {
  id: number;
  name: string;
  category?: string | null;
  catalogueJson?: { code?: string; name: string; unitCost: number }[] | null;
}

export interface LiveStockItem {
  id: number;
  sku: string;
  name: string;
  qty: number;
  minQty: number;
  unitCost: number;
  engineerId?: number | null;
}

export interface LiveVisit {
  id: number;
  jobId: number;
  engineerId: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  isReturn: boolean;
  travelStartedAt?: string | null;
  arrivedAt?: string | null;
  leftAt?: string | null;
  travelMins: number;
  onSiteMins: number;
  workCarriedOut?: string | null;
  officeOnlyNote?: string | null;
  partsNeeded?: string | null;
  customerName?: string | null;
  customerPosition?: string | null;
  engineer: { id: number; code: string; name: string; avatarColor: string };
  job?: LiveJob;
}

export interface LiveEngineerProfile {
  id: number;
  code: string;
  name: string;
  trade?: string | null;
  vanReg?: string | null;
  vehicleModel?: string | null;
  poLimit?: number;
  qualsJson?: { name: string; expires?: string }[] | null;
  kitJson?: { name: string; serial?: string; calDue?: string }[] | null;
}

export interface LiveEngineerDoc {
  id: number;
  entityType: string;
  entityId: number;
  ownerLabel: string;
  name: string;
  category: string;
  mimeType?: string | null;
  dataUrl?: string | null;
  expiresAt?: string | null;
}

export interface LiveJob {
  id: number;
  jobNumber: number;
  type: 'CALL' | 'SERVICE' | 'PROJECT' | 'INSTALL' | 'QUOTE';
  name: string;
  description?: string | null;
  category: string;
  orderRef?: string | null;
  priority: number;
  status: string;
  subStatus?: string | null;
  value: number;
  targetAt?: string | null;
  scheduledAt?: string | null;
  completionOutcome?: string | null;
  customerName?: string | null;
  engineerNotes?: string | null;
  officeNotesForEngineer?: string | null;
  engineerNoteImportant?: boolean;
  customerSigned?: boolean;
  engineerSigned?: boolean;
  client: LiveClient;
  site: LiveSite;
  assignments: { id: number; engineer: { id: number; code: string; name: string; avatarColor: string } }[];
  visits?: LiveVisit[];
  jobAssets?: LiveJobAsset[];
  costLines?: LiveCostLine[];
  materials?: LiveMaterial[];
  purchaseOrders?: LivePurchaseOrder[];
  attachments?: LiveAttachment[];
}

export interface ClockEntry {
  id: number;
  date: string;
  clockedOnAt: string;
  clockedOffAt?: string | null;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface AppStateCtx {
  tab: MainTab;
  setTab: (t: MainTab) => void;
  subScreen: SubScreen;
  setSubScreen: (s: SubScreen) => void;
  selectedDate: string;
  setSelectedDate: (iso: string) => void;
  shiftDate: (deltaDays: number) => void;
  selectedClientId: number | null;
  setSelectedClientId: (id: number | null) => void;
  jobScope: 'mine' | 'all';
  setJobScope: (scope: 'mine' | 'all') => void;
  jobs: LiveJob[];
  visits: LiveVisit[];
  clients: LiveClient[];
  sites: LiveSite[];
  suppliers: LiveSupplier[];
  stockItems: LiveStockItem[];
  engineerProfile: LiveEngineerProfile | null;
  engineerDocs: LiveEngineerDoc[];
  clockEntry: ClockEntry | null;
  loadingData: boolean;
  refreshAll: () => Promise<void>;
  clockOn: () => Promise<void>;
  clockOff: () => Promise<void>;
  loadJobDetail: (jobId: number) => Promise<LiveJob>;
  updateJob: (jobId: number, patch: Record<string, unknown>) => Promise<LiveJob>;
  updateVisit: (jobId: number, visitId: number, patch: Record<string, unknown>) => Promise<LiveVisit>;
  updateJobAsset: (jobId: number, assetId: number, patch: Record<string, unknown>) => Promise<void>;
  addCostLine: (jobId: number, body: Record<string, unknown>) => Promise<void>;
  raisePo: (jobId: number, body: Record<string, unknown>) => Promise<void>;
  receivePo: (poId: number, jobId: number, lines: { lineId: number; receivedQty: number }[]) => Promise<void>;
  uploadAttachment: (
    jobId: number,
    body: { kind: string; filename: string; mimeType: string; dataUrl: string },
  ) => Promise<void>;
  sendGpsPing: (event: string, jobId?: number) => void;
  toast: string | null;
  showToast: (msg: string) => void;
}

const AppStateContext = createContext<AppStateCtx | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [tab, setTab] = useState<MainTab>('sched');
  const [subScreen, setSubScreen] = useState<SubScreen>({ name: 'none' });
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIso());
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [jobScope, setJobScope] = useState<'mine' | 'all'>('all');
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [visits, setVisits] = useState<LiveVisit[]>([]);
  const [clients, setClients] = useState<LiveClient[]>([]);
  const [sites, setSites] = useState<LiveSite[]>([]);
  const [suppliers, setSuppliers] = useState<LiveSupplier[]>([]);
  const [stockItems, setStockItems] = useState<LiveStockItem[]>([]);
  const [engineerProfile, setEngineerProfile] = useState<LiveEngineerProfile | null>(null);
  const [engineerDocs, setEngineerDocs] = useState<LiveEngineerDoc[]>([]);
  const [clockEntry, setClockEntry] = useState<ClockEntry | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }

  function shiftDate(deltaDays: number) {
    const d = new Date(`${selectedDate}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    setSelectedDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    );
  }

  useEffect(() => {
    if (user?.role === 'ENGINEER' && user?.engineerId) {
      setJobScope('mine');
    } else {
      setJobScope('all');
    }
  }, [user?.id, user?.role, user?.engineerId]);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const jobsPath =
        jobScope === 'mine' && user.engineerId
          ? `/jobs?engineerId=${user.engineerId}`
          : '/jobs';
      const visitsPath =
        jobScope === 'mine' && user.engineerId
          ? `/jobs/visits/list?date=${selectedDate}&engineerId=${user.engineerId}`
          : `/jobs/visits/list?date=${selectedDate}`;
      const stockPath =
        user.engineerId ? `/stock?engineerId=${user.engineerId}` : '/stock';

      const [jobsRes, visitsRes, clientsRes, sitesRes, clockRes, supRes, stockRes, docsRes, engRes] =
        await Promise.all([
          api<{ items: LiveJob[] }>(jobsPath),
          api<LiveVisit[]>(visitsPath).catch(() => []),
          api<LiveClient[]>('/clients'),
          api<LiveSite[]>('/sites'),
          api<ClockEntry | null>('/clock/today'),
          api<LiveSupplier[]>('/suppliers').catch(() => []),
          api<{ items: LiveStockItem[] }>(stockPath).catch(() => ({ items: [] })),
          api<LiveEngineerDoc[]>('/records/engineer-docs').catch(() => []),
          user.engineerId
            ? api<LiveEngineerProfile>(`/engineers/${user.engineerId}`).catch(() => null)
            : Promise.resolve(null),
        ]);
      setJobs(jobsRes.items || []);
      setVisits(visitsRes || []);
      setClients(clientsRes || []);
      setSites(sitesRes || []);
      setClockEntry(clockRes || null);
      setSuppliers(supRes || []);
      setStockItems(stockRes.items || []);
      setEngineerDocs(docsRes || []);
      setEngineerProfile(engRes);
    } finally {
      setLoadingData(false);
    }
  }, [user, jobScope, selectedDate]);

  useEffect(() => {
    if (user) {
      refreshAll().catch(() => {});
    } else {
      setJobs([]);
      setVisits([]);
      setClients([]);
      setSites([]);
      setClockEntry(null);
      setSubScreen({ name: 'none' });
    }
  }, [user, refreshAll]);

  function sendGpsPing(event: string, jobId?: number) {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        api('/tracker/pings', {
          method: 'POST',
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            event,
            jobId,
            engineerId: user?.engineerId ?? undefined,
          }),
        }).catch(() => {});
      },
      () => {},
      { timeout: 5000 },
    );
  }

  async function clockOn() {
    const entry = await api<ClockEntry>('/clock/on', { method: 'POST' });
    setClockEntry(entry);
    sendGpsPing('clock_on');
    showToast('Clocked on');
  }

  async function clockOff() {
    const activeVisit = visits.find(
      (v) => v.outcome === 'Travelling' || v.outcome === 'On site',
    );
    if (activeVisit) {
      showToast(`Finish active visit on #${activeVisit.job?.jobNumber || activeVisit.jobId} before clocking off`);
      return;
    }
    const entry = await api<ClockEntry>('/clock/off', { method: 'POST' });
    setClockEntry(entry);
    sendGpsPing('clock_off');
    showToast('Clocked off');
  }

  async function loadJobDetail(jobId: number) {
    const job = await api<LiveJob>(`/jobs/${jobId}`);
    setJobs((prev) => {
      const exists = prev.some((j) => j.id === job.id);
      return exists ? prev.map((j) => (j.id === job.id ? job : j)) : [job, ...prev];
    });
    return job;
  }

  async function updateJob(jobId: number, patch: Record<string, unknown>) {
    const updated = await api<LiveJob>(`/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
    return updated;
  }

  async function updateVisit(jobId: number, visitId: number, patch: Record<string, unknown>) {
    const updated = await api<LiveVisit>(`/jobs/${jobId}/visits/${visitId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await Promise.all([loadJobDetail(jobId), refreshAll()]);
    return updated;
  }

  async function updateJobAsset(jobId: number, assetId: number, patch: Record<string, unknown>) {
    await api(`/jobs/${jobId}/assets/${assetId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await loadJobDetail(jobId);
  }

  async function addCostLine(jobId: number, body: Record<string, unknown>) {
    await api(`/jobs/${jobId}/cost-lines`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    await Promise.all([loadJobDetail(jobId), refreshAll()]);
    showToast(`Added ${String(body.description || 'material')}`);
  }

  async function raisePo(jobId: number, body: Record<string, unknown>) {
    const po = await api<LivePurchaseOrder>(`/jobs/${jobId}/purchase-orders`, {
      method: 'POST',
      body: JSON.stringify({ ...body, fromApp: true }),
    });
    await loadJobDetail(jobId);
    showToast(`${po.poNumber} raised with ${po.supplier}`);
  }

  async function receivePo(
    poId: number,
    jobId: number,
    lines: { lineId: number; receivedQty: number }[],
  ) {
    await api(`/purchase-orders/${poId}/receive`, {
      method: 'POST',
      body: JSON.stringify({ lines }),
    });
    await loadJobDetail(jobId);
    showToast('PO receipt updated');
  }

  async function uploadAttachment(
    jobId: number,
    body: { kind: string; filename: string; mimeType: string; dataUrl: string },
  ) {
    await api(`/jobs/${jobId}/attachments`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    await loadJobDetail(jobId);
  }

  return (
    <AppStateContext.Provider
      value={{
        tab,
        setTab,
        subScreen,
        setSubScreen,
        selectedDate,
        setSelectedDate,
        shiftDate,
        selectedClientId,
        setSelectedClientId,
        jobScope,
        setJobScope,
        jobs,
        visits,
        clients,
        sites,
        suppliers,
        stockItems,
        engineerProfile,
        engineerDocs,
        clockEntry,
        loadingData,
        refreshAll,
        clockOn,
        clockOff,
        loadJobDetail,
        updateJob,
        updateVisit,
        updateJobAsset,
        addCostLine,
        raisePo,
        receivePo,
        uploadAttachment,
        sendGpsPing,
        toast,
        showToast,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be inside AppStateProvider');
  return ctx;
}
