import type { ReactNode } from 'react';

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

export const looksLikeEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v);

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
