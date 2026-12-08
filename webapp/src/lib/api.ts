import type { JobStatus, JobType } from './constants';

const TOKEN_KEY = 'ionfm_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));
    setToken(null);
    if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
      window.location.href = '/login';
    }
    throw new Error(body.message || 'Unauthorized');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Request failed (${res.status})`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
  initials: string;
  avatarColor: string;
}

export interface Client {
  id: number;
  name: string;
  accountRef?: string | null;
  invoiceEmail?: string | null;
  cisApplicable: boolean;
  paymentTermsDays: number;
  notes?: string | null;
  _count?: { sites: number; jobs: number };
}

export interface Site {
  id: number;
  clientId: number;
  name: string;
  address?: string | null;
  postcode?: string | null;
  accessNotes?: string | null;
  openingHours?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  client?: { id: number; name: string };
  _count?: { jobs: number };
  jobs?: Job[];
}

export interface EngineerAbsence {
  id: number;
  engineerId: number;
  date: string;
  type: 'LEAVE' | 'SICK' | 'TRAINING' | 'CUSTOM';
  startTime?: string | null;
  endTime?: string | null;
  note?: string | null;
}

export interface Engineer {
  id: number;
  code: string;
  name: string;
  isSubcontractor: boolean;
  avatarColor: string;
  trade?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  hourlyRate: number;
  vanReg?: string | null;
  annualLeaveAllowance: number;
  isActive: boolean;
  absences?: EngineerAbsence[];
  _count?: { assignments: number };
}

export interface JobActivity {
  id: number;
  jobId: number;
  actorName: string;
  kind: string;
  message: string;
  createdAt: string;
}

export interface JobVisit {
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
  customerSigUrl?: string | null;
  engineerSigUrl?: string | null;
  reportReviewed: boolean;
  reportSentAt?: string | null;
  engineer: Engineer;
}

export interface JobAssetItem {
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
  completedBy?: string | null;
  completedAt?: string | null;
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
  };
  assignedEngineer?: { id: number; code: string; name: string; avatarColor: string } | null;
}

export interface JobCostLine {
  id: number;
  jobId: number;
  sortOrder: number;
  kind: string;
  description: string;
  qty: number;
  unitCost: number;
  markupPct: number;
  unitSell: number;
  vatCode: string;
  stockItemId?: number | null;
  engineerId?: number | null;
  tbc: boolean;
  addedBy?: string | null;
}

export interface Job {
  id: number;
  jobNumber: number;
  type: JobType;
  name: string;
  description?: string | null;
  category: string;
  clientId: number;
  siteId: number;
  orderRef?: string | null;
  priority: number;
  clientPriority?: string | null;
  status: JobStatus;
  subStatus?: string | null;
  value: number;
  targetAt?: string | null;
  scheduledAt?: string | null;
  completedAt?: string | null;
  autoLogged: boolean;
  awaitingPo: boolean;
  ramsRequired: boolean;
  ramsSent: boolean;
  extraWorks: boolean;
  returnVisit: boolean;
  whatsappGroup: boolean;
  poNumber?: string | null;
  invoiceNumber?: string | null;
  fromQuoteNo?: number | null;
  officeNotesForEngineer?: string | null;
  engineerNoteImportant?: boolean;
  internalNotes?: string | null;
  returnVisitDesc?: string | null;
  extraWorksDesc?: string | null;
  extraWorksBy?: string | null;
  noTarget?: boolean;
  reportStatus?: string;
  reportSentTo?: string | null;
  reportSentAt?: string | null;
  createdAt: string;
  updatedAt: string;
  client: { id: number; name: string };
  site: {
    id: number;
    name: string;
    postcode?: string | null;
    address?: string | null;
    accessNotes?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
  };
  assignments: { id: number; engineerId: number; engineer: Engineer }[];
  visits?: JobVisit[];
  jobAssets?: JobAssetItem[];
  costLines?: JobCostLine[];
  activities?: JobActivity[];
  materials?: { id: number; name: string; qty: number; unitPrice: number; source: string; addedBy: string }[];
  purchaseOrders?: {
    id: number;
    poNumber: string;
    supplier: string;
    description: string;
    qty: number;
    unitPrice: number;
    total: number;
    status: string;
    deliveryType?: string;
    raisedBy?: string;
    notes?: string | null;
    fromApp?: boolean;
    createdAt?: string;
    lines?: { id: number; description: string; code?: string | null; qty: number; receivedQty: number; unitCost: number }[];
  }[];
  attachments?: {
    id: number;
    kind: string;
    filename: string;
    mimeType: string;
    dataUrl: string;
    uploadedBy: string;
    createdAt: string;
  }[];
}
