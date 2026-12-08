export type JobType = 'call' | 'service' | 'project' | 'install' | 'quote';
export type VisitState = 'booked' | 'travel' | 'onsite' | 'done';
export type JobOutcome =
  | 'Complete'
  | 'End of day'
  | 'Parts required'
  | 'Quote required'
  | 'Follow-up required'
  | 'No access';

export type CheckAnswer = 'Pass' | 'Fail' | 'N/A';
export type AssetCondition = 'Good' | 'Fair' | 'Poor';

export interface Engineer {
  code: string;
  name: string;
  color: string;
  van: string;
  email: string;
  phone: string;
}

export interface Contact {
  name: string;
  role?: string;
  phone?: string;
  email?: string;
  kind: 'Site' | 'Client';
}

export interface JobDoc {
  id: string;
  name: string;
  kind: 'pdf' | 'image' | 'video' | 'form';
  source?: string;
  by?: string;
  at?: string;
  assetId?: string;
  summary?: string;
}

export interface AssetHistoryEntry {
  date: string;
  jobNo: number;
  eng: string;
  result: 'Pass' | 'Pass with remedials' | 'Fail';
  notes?: string;
}

export interface Asset {
  id: string;
  no: string;
  name: string;
  type: string;
  loc: string;
  serial?: string;
  make?: string;
  model?: string;
  freq: string;
  last: string;
  next: string;
  overdueDays: number;
  cond?: string;
  inWarranty?: boolean;
  warrantyUntil?: string;
  notes?: string;
  history: AssetHistoryEntry[];
}

export interface AssetFormResult {
  assetId: string;
  answers: (CheckAnswer | null)[];
  condition: AssetCondition | null;
  note: string;
  mediaCount: number;
  savedAt?: string;
}

export interface MaterialLine {
  id: string;
  kind: 'van' | 'app';
  desc: string;
  qty: number;
  cost: number;
  by: string;
}

export interface PurchaseOrderItem {
  desc: string;
  qty: number;
  cost: number;
}

export interface PurchaseOrder {
  no: string;
  supplier: string;
  type: 'Collection' | 'Delivery';
  items: PurchaseOrderItem[];
  notes: string;
  by: string;
  createdAt: string;
}

export interface Visit {
  id: string;
  eng: string;
  date: string; // YYYY-MM-DD
  start: string;
  end: string;
  trav?: string;
  arr?: string;
  left?: string;
  travelMins?: number;
  outcome: string;
  out2?: JobOutcome;
  ret?: boolean;
  note?: string;
  enote?: string;
  cname?: string;
  csig?: string | null;
  esig?: string | null;
  partsNeeded?: string;
}

export interface Job {
  no: number;
  type: JobType;
  cat: string;
  name: string;
  client: string;
  site: string;
  address: string;
  desc: string;
  engNotes?: string;
  engImp?: boolean;
  st: string;
  contacts: Contact[];
  assets: Asset[];
  docs: JobDoc[];
  mediaCount: number;
  lines: MaterialLine[];
  pos: PurchaseOrder[];
  aforms: Record<string, AssetFormResult>;
  visits: Visit[];
}

export interface VanItem {
  id: string;
  desc: string;
  qty: number;
  cost: number;
}

export interface Supplier {
  name: string;
  acc: string;
  branch: string;
  phone: string;
}

export interface CatalogueItem {
  code: string;
  desc: string;
  cost: number;
  sup?: string;
}

export interface ClientDoc {
  name: string;
  date: string;
}

export interface LicenceItem {
  name: string;
  exp: string;
  status: 'ok' | 'warn' | 'bad';
  files: string[];
}

export interface EquipItem {
  name: string;
  serial: string;
  due: string;
  status: 'ok' | 'warn' | 'bad';
  files: string[];
}
