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

