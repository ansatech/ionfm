export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
  initials: string;
  avatarColor: string;
  engineerId?: number | null;
}

export interface Engineer {
  id: number;
  code: string;
  name: string;
  avatarColor: string;
  vanReg?: string | null;
  email?: string | null;
  phone?: string | null;
  trade?: string | null;
  position?: string | null;
  qualsJson?: unknown;
  kitJson?: unknown;
  userId?: number | null;
}

export interface Client {
  id: number;
  name: string;
  phone?: string | null;
}

export interface Site {
  id: number;
  name: string;
  address?: string | null;
  postcode?: string | null;
  accessNotes?: string | null;
  parkingNotes?: string | null;
  keysLocation?: string | null;
  inductionRequired?: boolean;
  openingHours?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
}

export interface Attachment {
  id: number;
  jobId: number;
  kind: string;
  filename: string;
  mimeType: string;
  dataUrl: string;
  uploadedBy: string;
  createdAt: string;
}

export interface CostLine {
  id: number;
  kind: string;
  description: string;
  qty: number;
  unitCost: number;
  engineerId?: number | null;
  tbc?: boolean;
  addedBy?: string | null;
  createdAt: string;
}

export interface PoLine {
  id: number;
  description: string;
  code?: string | null;
  qty: number;
  receivedQty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: number;
  poNumber: string;
  supplier: string;
  description: string;
  total: number;
  raisedBy: string;
  status: string;
  deliveryType: string;
  notes?: string | null;
  queryReason?: string | null;
  fromApp: boolean;
  createdAt: string;
  lines: PoLine[];
}

export interface SiteAsset {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  manufacturer?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  location?: string | null;
  status?: string | null;
  condition?: string | null;
  warrantyUntil?: string | null;
  installDate?: string | null;
  ppmIntervalDays?: number | null;
  lastServiceAt?: string | null;
  nextServiceDue?: string | null;
}

export interface JobAsset {
  id: number;
  jobId: number;
  assetId: number;
  assignedEngineerId?: number | null;
  engineerNote?: string | null;
  formStatus: string; // TODO, DONE, REMEDIALS
  condition?: string | null;
  remedialNotes?: string | null;
  formDataJson?: { answers?: (string | null)[]; res?: (string | null)[]; data?: { cmt?: string } } | null;
  completedBy?: string | null;
  completedAt?: string | null;
  asset: SiteAsset;
}

export interface Job {
  id: number;
  jobNumber: number;
  type: string;
  name: string;
  description?: string | null;
  category: string;
  status: string;
  priority?: number;
  orderRef?: string | null;
  officeNotesForEngineer?: string | null;
  engineerNoteImportant?: boolean;
  returnVisitDesc?: string | null;
  extraWorks?: boolean;
  extraWorksDesc?: string | null;
  extraWorksBy?: string | null;
  client: Client;
  site: Site;
  attachments?: Attachment[];
  costLines?: CostLine[];
  purchaseOrders?: PurchaseOrder[];
  jobAssets?: JobAsset[];
}

export interface Visit {
  id: number;
  jobId: number;
  engineerId: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  isReturn: boolean;
  scheduleNote?: string | null;
  travelStartedAt?: string | null;
  arrivedAt?: string | null;
  leftAt?: string | null;
  workCarriedOut?: string | null;
  officeOnlyNote?: string | null;
  partsNeeded?: string | null;
  customerName?: string | null;
  customerSigUrl?: string | null;
  engineerSigUrl?: string | null;
  job: Job;
  engineer?: { id: number; code: string; name: string; avatarColor: string };
}

export interface Schedule {
  date: string;
  engineer: Engineer | null;
  clock: { on?: string; off?: string };
  visits: Visit[];
}

export interface ClockEntry {
  id: number;
  date: string;
  clockedOnAt: string;
  clockedOffAt?: string | null;
}

export interface StockItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  qty: number;
  unitCost: number;
}

export interface Supplier {
  id: number;
  name: string;
  phone?: string | null;
  catalogueJson?: unknown;
}

export interface MeInfo {
  engineer: Engineer | null;
  vanStock: StockItem[];
  suppliers: Supplier[];
}

export interface ClientDocs {
  id: number;
  name: string;
  docs: { id: number; name: string; date: string }[];
}

export interface RecordDocument {
  id: number;
  name: string;
  category: string;
  mimeType?: string | null;
  dataUrl?: string | null;
  visibleToEngineers: boolean;
  createdAt: string;
}

export interface JobListItem {
  id: number;
  jobNumber: number;
  type: string;
  name: string;
  description?: string | null;
  category: string;
  status: string;
  siteId: number;
  clientId: number;
  site: { id: number; name: string };
  visits: (Omit<Visit, 'job'> & { engineer?: { id: number; name: string } })[];
}
