import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

export type MainTab = 'sched' | 'cli' | 'me';
export type SubScreen =
  | { name: 'none' }
  | { name: 'job'; jobId: number }
  | { name: 'p6'; jobId: number }
  | { name: 'mat'; jobId: number }
  | { name: 'po'; jobId: number };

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
  openingHours?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  client?: { id: number; name: string };
  _count?: { jobs: number };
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

export interface LivePurchaseOrder {
  id: number;
  poNumber: string;
  supplier: string;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  raisedBy: string;
  createdAt: string;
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
}

export interface LiveStockItem {
  id: number;
  sku: string;
  name: string;
  qty: number;
  unitCost: number;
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
  customerSigned?: boolean;
  engineerSigned?: boolean;
  part6CertRef?: string | null;
  part6Notes?: string | null;
  client: LiveClient;
  site: LiveSite;
  assignments: { id: number; engineer: { id: number; code: string; name: string; avatarColor: string } }[];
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

interface AppStateCtx {
  tab: MainTab;
  setTab: (t: MainTab) => void;
  subScreen: SubScreen;
  setSubScreen: (s: SubScreen) => void;
  selectedClientId: number | null;
  setSelectedClientId: (id: number | null) => void;
  jobScope: 'mine' | 'all';
  setJobScope: (scope: 'mine' | 'all') => void;
  jobs: LiveJob[];
  clients: LiveClient[];
  sites: LiveSite[];
  suppliers: LiveSupplier[];
  stockItems: LiveStockItem[];
  clockEntry: ClockEntry | null;
  loadingData: boolean;
  refreshAll: () => Promise<void>;
  clockOn: () => Promise<void>;
  clockOff: () => Promise<void>;
  loadJobDetail: (jobId: number) => Promise<LiveJob>;
  updateJob: (jobId: number, patch: Record<string, unknown>) => Promise<LiveJob>;
  addMaterial: (jobId: number, body: { name: string; qty: number; unitPrice: number; source?: string }) => Promise<void>;
  raisePo: (jobId: number, body: { supplier: string; description: string; qty: number; unitPrice: number }) => Promise<void>;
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
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [jobScope, setJobScope] = useState<'mine' | 'all'>('all');
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [clients, setClients] = useState<LiveClient[]>([]);
  const [sites, setSites] = useState<LiveSite[]>([]);
  const [suppliers, setSuppliers] = useState<LiveSupplier[]>([]);
  const [stockItems, setStockItems] = useState<LiveStockItem[]>([]);
  const [clockEntry, setClockEntry] = useState<ClockEntry | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2400);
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
      const [jobsRes, clientsRes, sitesRes, clockRes, supRes, stockRes] = await Promise.all([
        api<{ items: LiveJob[] }>(jobsPath),
        api<LiveClient[]>('/clients'),
        api<LiveSite[]>('/sites'),
        api<ClockEntry | null>('/clock/today'),
        api<LiveSupplier[]>('/suppliers').catch(() => []),
        api<{ items: LiveStockItem[] }>('/stock').catch(() => ({ items: [] })),
      ]);
      setJobs(jobsRes.items || []);
      setClients(clientsRes || []);
      setSites(sitesRes || []);
      setClockEntry(clockRes || null);
      setSuppliers(supRes || []);
      setStockItems(stockRes.items || []);
    } finally {
      setLoadingData(false);
    }
  }, [user, jobScope]);

  useEffect(() => {
    if (user) {
      refreshAll().catch(() => {});
    } else {
      setJobs([]);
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
    const entry = await api<ClockEntry>('/clock/off', { method: 'POST' });
    setClockEntry(entry);
    sendGpsPing('clock_off');
    showToast('Clocked off');
  }

  async function loadJobDetail(jobId: number) {
    const job = await api<LiveJob>(`/jobs/${jobId}`);
    setJobs((prev) => prev.map((j) => (j.id === job.id ? job : j)));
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

  async function addMaterial(
    jobId: number,
    body: { name: string; qty: number; unitPrice: number; source?: string },
  ) {
    await api(`/jobs/${jobId}/materials`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    await loadJobDetail(jobId);
    showToast(`Added ${body.qty}× ${body.name}`);
  }

  async function raisePo(
    jobId: number,
    body: { supplier: string; description: string; qty: number; unitPrice: number },
  ) {
    const po = await api<LivePurchaseOrder>(`/jobs/${jobId}/purchase-orders`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    await loadJobDetail(jobId);
    showToast(`${po.poNumber} raised with ${po.supplier}`);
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
        selectedClientId,
        setSelectedClientId,
        jobScope,
        setJobScope,
        jobs,
        clients,
        sites,
        suppliers,
        stockItems,
        clockEntry,
        loadingData,
        refreshAll,
        clockOn,
        clockOff,
        loadJobDetail,
        updateJob,
        addMaterial,
        raisePo,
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
