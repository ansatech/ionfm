import type { RecordContact } from '../clients/clientsApi';
import { contactsFor, recipientsFor } from '../../lib/email';

/** Client contacts who get quotes, the main one first. */
export const quoteContacts = (contacts: RecordContact[]) => contactsFor(contacts, 'Quotes');

/** Who a quote email goes to: the client's quote contacts, else its invoice email. */
export const quoteRecipients = (contacts: RecordContact[], invoiceEmail?: string | null) =>
  recipientsFor(contacts, 'Quotes', invoiceEmail);

export function sendEmailText(o: { jobNumber: number; place: string; revised: boolean }) {
  return {
    subject: `${o.revised ? 'Revised quote' : 'Quote'} QU-${o.jobNumber} - ${o.place}`,
    body: `Hi,\n\nPlease see ${o.revised ? 'our revised quote' : 'our quote'} attached for ${o.place}.\n\nIf you would like to proceed please provide a Purchase Order Number.\n\nThanks,\n\nION Group`,
  };
}

export function chaseEmailText(o: { jobNumber: number; place: string; sentOn: string }) {
  return {
    subject: `Quote QU-${o.jobNumber} - ${o.place}`,
    body: `Hi,\n\nJust following up on our quote QU-${o.jobNumber} for ${o.place}, sent on ${o.sentOn}.\n\nIf you would like to go ahead, please send over a Purchase Order Number and we will get it booked in. Let us know if you have any questions.\n\nThanks,\n\nION Group`,
  };
}
