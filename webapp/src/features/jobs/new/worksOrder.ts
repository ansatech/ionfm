import { api } from '../../../api/client';
import type { FormJobType } from '../form/jobFormMeta';
import type { NewJobForm } from './newJobStore';

/** What POST /api/jobs/parse-wo read from a works order (WorksOrderService.read). */
export type WoFields = {
  clientName?: string;
  siteName?: string;
  address?: string;
  town?: string;
  postcode?: string;
  orderRef?: string;
  name?: string;
  description?: string;
  notes?: string;
  category?: string;
  type?: FormJobType;
  priority?: number;
  clientPriority?: string;
  responseBy?: string;
  arriveBy?: string;
  completeBy?: string;
  rams?: boolean;
  spendLimit?: number;
  contact?: { name: string; email: string };
  siteContact?: string;
  invoiceNote?: string;
  hours?: string;
};

export type WoDocPdf = { name: string; inboxAttachmentId?: number; dataBase64?: string };

export type WoRead = {
  source: string;
  fields: WoFields;
  found: { key: keyof WoFields; label: string; display: string }[];
  clientId: number | null;
  siteId: number | null;
  clientMatched: string | null;
  siteMatched: string | null;
  newSite: { name: string; address: string; postcode: string; hours: string } | null;
  targetAt: string | null;
  doc: {
    kind: 'pdf' | 'email' | 'text';
    name: string;
    subject?: string;
    from?: string;
    date?: string;
    text?: string;
    pdfs: WoDocPdf[];
    inboxMessageId?: number;
  } | null;
  warnings: string[];
};

/** The document beside the New job form (the prototype's NJ.doc). File bytes are kept in woFiles. */
export type WoDoc = {
  kind: 'pdf' | 'email' | 'text';
  name: string;
  subject?: string;
  from?: string;
  date?: string;
  text?: string;
  /** Each PDF: an Inbox attachment, or a key into woFiles for an uploaded file. */
  pdfs: { name: string; inboxAttachmentId?: number; fileKey?: string }[];
  inboxMessageId?: number;
  /** The "Filled from this document" list. */
  found: { label: string; display: string }[];
  warnings: string[];
  /** Client named on the order but not on file, and a site not on file yet. */
  clientName?: string;
  newSite?: WoRead['newSite'];
  /** Which tab of the viewer is showing. */
  view: number;
};

export const readWorksOrder = (body: {
  file?: { name: string; mimeType?: string; dataBase64: string };
  inboxMessageId?: number;
}) => api.post<WoRead>('/jobs/parse-wo', body);

/* ---------- uploaded file bytes, kept for this tab session ---------- */

const FILE_PREFIX = 'ionfm.newJob.file.';
const files = new Map<string, Blob>();
const urls = new Map<string, string>();

const dataUrlOf = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

function blobOf(dataUrl: string) {
  const [head, b64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
  const bin = atob(b64 ?? '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export const woFiles = {
  /** Keeps a file; small ones are also saved so they survive a reload. */
  async put(key: string, blob: Blob) {
    files.set(key, blob);
    if (blob.size > 3 * 1024 * 1024) return;
    try {
      sessionStorage.setItem(FILE_PREFIX + key, await dataUrlOf(blob));
    } catch {
      // Storage full: the file still shows until the page is reloaded.
    }
  },
  get(key: string): Blob | null {
    const b = files.get(key);
    if (b) return b;
    try {
      const saved = sessionStorage.getItem(FILE_PREFIX + key);
      if (saved) {
        const blob = blobOf(saved);
        files.set(key, blob);
        return blob;
      }
    } catch {
      // Unavailable storage.
    }
    return null;
  },
  /** An object URL for previews, made once per file. */
  url(key: string): string | null {
    const known = urls.get(key);
    if (known) return known;
    const b = woFiles.get(key);
    if (!b) return null;
    const u = URL.createObjectURL(b.type ? b : new Blob([b], { type: 'application/pdf' }));
    urls.set(key, u);
    return u;
  },
  async dataUrl(key: string) {
    const b = woFiles.get(key);
    return b ? dataUrlOf(b) : null;
  },
  /** Forgets every kept file (the form was closed or the document removed). */
  clear() {
    files.clear();
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls.clear();
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k?.startsWith(FILE_PREFIX)) sessionStorage.removeItem(k);
      }
    } catch {
      // Unavailable storage.
    }
  },
  blobOf,
  dataUrlOf,
};

/** A file as base64, for parse-wo. */
export async function fileBase64(f: Blob) {
  const url = await dataUrlOf(f);
  return url.slice(url.indexOf(',') + 1);
}

const lines = (...l: (string | false | null | undefined)[]) => l.filter(Boolean).join('\n');
const gbp = (n: number) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0 });

/**
 * The form filled in from what was read (the prototype's applyRead). Replaces what the form had,
 * keeping whether it is a job or a quote. `filled` marks the fields that came from the document.
 */
export function formFromRead(r: WoRead, base: NewJobForm, doc: WoDoc): Partial<NewJobForm> {
  const f = r.fields;
  const filled: string[] = [];
  const put = <T,>(key: string, v: T | undefined | null): T | undefined => {
    if (v === undefined || v === null || v === '') return undefined;
    filled.push(key);
    return v;
  };
  const isCall = (f.type ?? 'CALL') === 'CALL';
  const office = lines(
    f.clientName && !r.clientId && `Client on the order: ${f.clientName}`,
    f.clientPriority && `Client priority: ${f.clientPriority}`,
    f.spendLimit != null && `Spend limit: ${gbp(f.spendLimit)}`,
    f.contact && `Client contact: ${[f.contact.name, f.contact.email].filter((x, i, a) => x && a.indexOf(x) === i).join(', ')}`,
    f.invoiceNote,
  );
  const engineer = lines(
    f.notes,
    f.siteContact && `Site contact: ${f.siteContact}`,
    f.hours && `Site hours ${f.hours}.`,
  );
  return {
    clientId: r.clientId,
    siteId: r.siteId,
    name: put('name', f.name) ?? '',
    type: put('type', f.type) ?? base.type,
    categories: f.category ? [put('category', f.category)!] : [],
    orderRef: put('orderRef', f.orderRef) ?? '',
    description: put('description', f.description) ?? '',
    notes: put('notes', engineer) ?? '',
    internalNotes: put('internalNotes', office) ?? '',
    clientPriority: f.clientPriority ?? '',
    priority: base.quote ? base.priority : isCall && f.priority ? (put('priority', f.priority) as number) : 3,
    target: !base.quote && r.targetAt ? (put('target', r.targetAt) as string) : null,
    rams: put('rams', f.rams) ?? false,
    filled,
    woDoc: doc,
  };
}

/** The panel's document from what parse-wo returned. Uploaded PDFs are kept in woFiles. */
export async function docFromRead(r: WoRead, upload?: File): Promise<WoDoc> {
  woFiles.clear();
  const d = r.doc;
  const stamp = Date.now().toString(36);
  const pdfs: WoDoc['pdfs'] = [];
  for (const [i, p] of (d?.pdfs ?? []).entries()) {
    if (p.inboxAttachmentId != null) pdfs.push({ name: p.name, inboxAttachmentId: p.inboxAttachmentId });
    else {
      const fileKey = `${stamp}-${i}`;
      const blob = p.dataBase64 ? blobOf(`data:application/pdf;base64,${p.dataBase64}`) : upload;
      if (blob) await woFiles.put(fileKey, blob);
      pdfs.push({ name: p.name, fileKey });
    }
  }
  return {
    kind: d?.kind ?? 'text',
    name: d?.name ?? upload?.name ?? 'Document',
    subject: d?.subject,
    from: d?.from,
    date: d?.date,
    text: d?.text,
    pdfs,
    inboxMessageId: d?.inboxMessageId,
    found: r.found.map((f) => ({ label: f.label, display: f.display })),
    warnings: r.warnings,
    clientName: !r.clientId ? r.fields.clientName : undefined,
    newSite: r.newSite,
    // An email with PDFs opens on the first PDF.
    view: d && d.pdfs.length && d.text ? 1 : 0,
  };
}

/** Reads an email in the Inbox and returns the New job form filled in from it. */
export async function formFromInbox(messageId: number, base: NewJobForm) {
  const r = await readWorksOrder({ inboxMessageId: messageId });
  const doc = await docFromRead(r);
  return { patch: { ...formFromRead(r, base, doc), fromInbox: messageId }, found: r.found.length };
}
