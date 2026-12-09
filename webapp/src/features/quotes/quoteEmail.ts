import type { RecordContact } from '../clients/clientsApi';

/** Client contacts who get quotes, the main one first. */
export function quoteContacts(contacts: RecordContact[]) {
  const ticked = contacts.filter((c) => (c.functionsJson ?? []).includes('Quotes'));
  return [...ticked].sort((a, b) => Number(!!b.mainForJson?.Quotes) - Number(!!a.mainForJson?.Quotes));
}

/** Who a quote email goes to: the client's quote contacts, else its invoice email. */
export function quoteRecipients(contacts: RecordContact[], invoiceEmail?: string | null) {
  const emails = quoteContacts(contacts)
    .map((c) => c.email?.trim())
    .filter((e): e is string => !!e);
  return [...new Set(emails.length ? emails : invoiceEmail ? [invoiceEmail] : [])].join(', ');
}

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** "a@x.com, b@y.com" split and checked; null if any address looks wrong or there are none. */
export function parseRecipients(to: string): string[] | null {
  const list = to
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length && list.every((e) => EMAIL.test(e)) ? list : null;
}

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

export const mailtoHref = (to: string[], subject: string, body: string) =>
  `mailto:${to.map(encodeURIComponent).join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Opens the user's email app with the message filled in. */
export function openEmail(href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.rel = 'noopener';
  a.click();
}

/**
 * Prints one element with the page's styles, from a hidden frame, so the browser's
 * "Save as PDF" gives a copy to attach.
 */
export function printElement(el: HTMLElement, title: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((n) => n.outerHTML).join('');
  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${title.replace(/</g, '&lt;')}</title><base href="${location.origin}/">${styles}` +
      `<style>body{background:#fff;margin:0}.wodoc{box-shadow:none!important;border:0!important}@page{margin:14mm}</style>` +
      `</head><body>${el.outerHTML}</body></html>`,
  );
  doc.close();
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  };
  // Wait for the logo so it prints.
  const img = doc.querySelector('img');
  if (img && !img.complete) img.addEventListener('load', go, { once: true });
  else setTimeout(go, 50);
}

/** "Church Alley, L1 3DD": how the prototype's repAddr names a site in emails. */
export const placeOf = (site: { name: string; postcode: string | null }) =>
  [site.name, site.postcode].filter(Boolean).join(', ');
