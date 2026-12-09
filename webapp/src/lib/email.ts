import type { RecordContact } from '../features/clients/clientsApi';

/** Client contacts ticked for a role (Quotes, Invoices…), the main one first. */
export function contactsFor(contacts: RecordContact[], role: string) {
  const ticked = contacts.filter((c) => (c.functionsJson ?? []).includes(role));
  return [...ticked].sort((a, b) => Number(!!b.mainForJson?.[role]) - Number(!!a.mainForJson?.[role]));
}

/** Who an email goes to: the client's contacts for the role, else the fallback address. */
export function recipientsFor(contacts: RecordContact[], role: string, fallback?: string | null) {
  const emails = contactsFor(contacts, role)
    .map((c) => c.email?.trim())
    .filter((e): e is string => !!e);
  return [...new Set(emails.length ? emails : fallback ? [fallback] : [])].join(', ');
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
