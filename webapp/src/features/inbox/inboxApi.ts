import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../../api/client';
import type { JobStatus, JobType } from '../../types/api';

/** What the Inbox sorts emails into (the prototype's IBK). */
export type InboxKind = 'wo' | 'qreq' | 'qreply' | 'po' | 'sup' | 'query';

/** A job or quote an email is linked to or mentions. */
export type InboxJob = {
  id: number;
  jobNumber: number;
  type: JobType;
  name: string;
  status: JobStatus;
  subStatus: string | null;
  quoteStatus: string | null;
  awaitingPo: boolean;
  orderRef: string | null;
  category: string;
  client: { id: number; name: string };
  site: { id: number; name: string };
};

export type InboxAttachment = { id: number; filename: string; mimeType: string; size: number };

/** GET /api/gmail/inbox (InboxService.list). */
export type InboxMessage = {
  id: number;
  connectionId: number;
  threadId: string | null;
  fromName: string | null;
  fromEmail: string;
  toEmail: string | null;
  subject: string;
  snippet: string | null;
  body: string;
  receivedAt: string;
  isRead: boolean;
  kind: InboxKind | null;
  done: boolean;
  doneAt: string | null;
  jobId: number | null;
  log: string[];
  mailbox: string;
  attachments: InboxAttachment[];
  job: InboxJob | null;
  mentions: InboxJob[];
};

/** GET /api/gmail/inbox/status. */
export type InboxStatus = {
  /** Google sign-in is set up on the server. */
  configured: boolean;
  messageCount: number;
  accounts: {
    id: number;
    gmailEmail: string;
    status: string;
    lastSyncedAt: string | null;
    lastError: string | null;
    messageCount: number;
    connectedBy: string | null;
    mine: boolean;
  }[];
};

export const inboxKeys = {
  all: ['inbox'] as const,
  list: ['inbox', 'list'] as const,
  status: ['inbox', 'status'] as const,
};

export function useInboxStatus() {
  return useQuery({
    queryKey: inboxKeys.status,
    queryFn: ({ signal }) => api.get<InboxStatus>('/gmail/inbox/status', undefined, signal),
  });
}

export function useInbox(enabled: boolean) {
  return useQuery({
    queryKey: inboxKeys.list,
    queryFn: ({ signal }) => api.get<InboxMessage[]>('/gmail/inbox', undefined, signal),
    enabled,
    refetchInterval: 120_000,
  });
}

/** Checks every connected mailbox for new email. */
export function useSyncInbox() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ synced: number; errors: string[] }>('/gmail/inbox/sync'),
    onSettled: () => qc.invalidateQueries({ queryKey: inboxKeys.all }),
  });
}

export function useUpdateInboxMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number; done?: boolean; kind?: InboxKind; isRead?: boolean }) =>
      api.patch<{ id: number; done: boolean; kind: InboxKind; isRead: boolean }>(`/gmail/inbox/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKeys.list }),
  });
}

export type LinkBody = { jobNumber: number; created?: boolean; saveDocs?: boolean; note?: string };

/** Links an email to a job or quote: logged on the job, and the email is marked done. */
export const linkInboxMessage = (id: number, body: LinkBody) =>
  api.post<{ ok: true; job: InboxJob }>(`/gmail/inbox/${id}/link`, body);

export function useLinkInboxMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: LinkBody & { id: number }) => linkInboxMessage(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inboxKeys.list });
      qc.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
}

export const replyToInboxMessage = (id: number, body: { to: string; subject: string; body: string }) =>
  api.post<{ ok: true; from: string }>(`/gmail/inbox/${id}/reply`, body);

export const gmailConnectUrl = () => api.get<{ url: string }>('/gmail/connect-url');

export const disconnectMailbox = (id: number) => api.delete<{ ok: true }>(`/gmail/accounts/${id}`);

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api';

/** An email attachment's file. */
export async function fetchInboxAttachment(id: number, signal?: AbortSignal): Promise<Blob> {
  const res = await fetch(`${API_BASE}/gmail/inbox/attachments/${id}`, { credentials: 'include', signal });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const msg = body && typeof body.message === 'string' ? body.message : `${res.status} ${res.statusText}`;
    throw new ApiError(res.status, msg, body);
  }
  return res.blob();
}

/** An attachment as an object URL, for previews. */
export function useInboxAttachmentUrl(id: number | null | undefined) {
  return useQuery({
    queryKey: ['inbox', 'attachment', id],
    queryFn: async ({ signal }) => URL.createObjectURL(await fetchInboxAttachment(id!, signal)),
    enabled: id != null,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
  });
}
