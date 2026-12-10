import type { ReactNode } from 'react';
import { check, fieldError, tidy } from '../../lib/fieldRules';

/** What the API sends (EmailDto). */
export type EmailPayload = {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  attachments?: { name: string; dataUrl: string }[];
  jobAttachmentIds?: number[];
};

/** An attachment in the compose window: a file made here, a job document, or one the user added. */
export type MailAtt = {
  name: string;
  dataUrl?: string;
  jobAttachmentId?: number;
  /** Shown when the eye is pressed. */
  preview?: () => ReactNode;
};

/** "a@x.com, b@y.com" split on commas and semicolons. */
export const splitEmails = (v: string) =>
  v
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);

export const looksLikeEmail = (v: string) => !!v.trim() && !check('email', v);

/** "To must be a valid email address…" for the first bad address in a list, or null. */
export const emailListError = (label: string, v: string) => {
  for (const part of splitEmails(v)) {
    const m = fieldError(splitEmails(v).length > 1 ? `${label} (${part})` : label, 'email', part);
    if (m) return m;
  }
  return null;
};

/** The addresses in a list, each in its standard form. */
export const tidyEmails = (v: string) => splitEmails(v).map((s) => tidy('email', s));

export function toPayload(o: {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  atts: MailAtt[];
}): EmailPayload {
  return {
    to: o.to,
    ...(o.cc?.length ? { cc: o.cc } : {}),
    ...(o.bcc?.length ? { bcc: o.bcc } : {}),
    subject: o.subject,
    body: o.body,
    attachments: o.atts.filter((a) => a.dataUrl).map((a) => ({ name: a.name, dataUrl: a.dataUrl! })),
    jobAttachmentIds: o.atts.filter((a) => a.jobAttachmentId).map((a) => a.jobAttachmentId!),
  };
}

/** A file the user picked, as a data URL. */
export const fileToDataUrl = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });
