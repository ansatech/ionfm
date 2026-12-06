export interface GmailAccount {
  id: number;
  gmailEmail: string;
  status: string;
  lastSyncedAt: string | null;
  watchExpiresAt: string | null;
  lastError: string | null;
  messageCount: number;
}

export interface GmailStatus {
  configured: boolean;
  messageCount: number;
  accounts: GmailAccount[];
}

export interface InboxMessage {
  id: number;
  connectionId: number;
  gmailMessageId: string;
  fromName: string | null;
  fromEmail: string;
  subject: string;
  snippet: string | null;
  bodyText: string | null;
  bodyHtml: string | null;
  receivedAt: string;
  isRead: boolean;
  connection?: { id: number; gmailEmail: string };
}
