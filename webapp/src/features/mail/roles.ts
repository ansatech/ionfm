import type { RecordContact } from '../clients/clientsApi';

/**
 * Who gets an email kind (Invoices, Quotes, Statements…) at a client: the main contact,
 * the others ticked for it, then everyone else (the prototype's roleWho).
 */
export function roleWho(contacts: RecordContact[], fn: string) {
  const on = contacts.filter((c) => (c.functionsJson ?? []).includes(fn));
  const main = on.find((c) => c.mainForJson?.[fn]) ?? null;
  return { main, others: on.filter((c) => c !== main), rest: contacts.filter((c) => !on.includes(c)) };
}

/** Email addresses for a kind, else the fallback (the prototype's fnMails). */
export function fnMails(contacts: RecordContact[], fn: string, fallback: (string | null | undefined)[]) {
  const w = roleWho(contacts, fn);
  const emails = [w.main, ...w.others].map((c) => c?.email?.trim()).filter((e): e is string => !!e);
  return [...new Set(emails.length ? emails : fallback.filter((e): e is string => !!e))];
}
