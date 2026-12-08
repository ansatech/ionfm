import type { RecordContact, RecordEntity } from '../clients/clientsApi';

/** The kinds of email each record type sends, from the prototype's RCFN. */
export const CONTACT_ROLES: Record<RecordEntity, string[]> = {
  client: ['Quotes', 'Job updates', 'Job cards', 'Invoices', 'Statements', 'PPM reminders'],
  site: ['Site access', 'Job cards', 'PPM reminders'],
};
export const roles = (c: RecordContact) => c.functionsJson ?? [];
/** The main contact for a kind of email: the one marked main, else the first ticked (the prototype's rcMainFix). */
export function mainFor(list: RecordContact[], role: string): RecordContact | undefined {
  const on = list.filter((c) => roles(c).includes(role));
  return on.find((c) => c.mainForJson?.[role]) ?? on[0];
}
