import qrcode from 'qrcode-generator';
import { assetUrl, type Asset } from './assetModel';

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

/** Print the asset's QR label from a hidden frame (the prototype's printQR). Returns false if printing is blocked. */
export function printAssetLabel(a: Asset, onBlocked: () => void) {
  const q = qrcode(0, 'M');
  q.addData(assetUrl(a));
  q.make();
  const svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const doc = f.contentDocument;
  if (!doc) return onBlocked();
  doc.open();
  doc.write(
    `<!DOCTYPE html><html><head><style>body{font-family:Inter,Arial,sans-serif;margin:0;padding:16px}.l{width:62mm;border:1px solid #ccc;border-radius:6px;padding:10px;display:flex;gap:10px;align-items:center}.l svg{width:26mm;height:26mm}b{display:block;font-size:12px}span{display:block;font-size:10px;color:#555}</style></head><body><div class="l">${svg}<div><b>${esc(a.name)}</b><span>${esc(a.no)}</span><span>${esc([a.site.name, a.loc].filter(Boolean).join(', '))}</span><span>ION Group 0330 043 0316</span></div></div></body></html>`,
  );
  doc.close();
  setTimeout(() => {
    try {
      f.contentWindow?.focus();
      f.contentWindow?.print();
    } catch {
      onBlocked();
    }
    setTimeout(() => f.remove(), 1500);
  }, 300);
}
