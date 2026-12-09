import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { printElement } from '../../lib/print';
import { PoDocument } from './PoDocument';
import { mutate, type InvFile, type Po } from './poData';

/** poDownload: the purchase order as a PDF, through the browser's Save as PDF. */
export function poDownload(p: Po) {
  const box = document.createElement('div');
  const root = createRoot(box);
  flushSync(() => root.render(<PoDocument p={p} />));
  const el = box.querySelector<HTMLElement>('.wodoc');
  if (el) printElement(el, p.no);
  root.unmount();
}

/** sidDl: download an uploaded document. */
export function fileDownload(f: InvFile) {
  if (!f.url) return;
  const a = document.createElement('a');
  a.href = f.url;
  a.download = f.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** sidRead: an uploaded file as a document the pages can show. It shows straight away from a blob URL; the
    URL is then swapped for a data URL, in the same object, so the file is saved with the invoice. */
export function fileRead(f: File): InvFile {
  const kind = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? 'pdf' : /^image/.test(f.type) ? 'image' : 'other';
  const o: InvFile = { name: f.name, kind, url: URL.createObjectURL(f) };
  const r = new FileReader();
  r.onload = () => mutate(() => (o.url = String(r.result)));
  r.readAsDataURL(f);
  return o;
}
