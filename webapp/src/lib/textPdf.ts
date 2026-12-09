/**
 * A one-page A4 PDF of text, lines and boxes, in Helvetica: the prototype's textPdf and pdfStr.
 * Points from the bottom-left corner (595 × 842).
 */

/** Text as a PDF string: plain quotes and dashes, £ as \243, anything else non-ASCII dropped. */
export const pdfStr = (t: unknown) =>
  String(t)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/×/g, 'x')
    .replace(/•/g, '-')
    .replace(/[\\()]/g, (m) => '\\' + m)
    .replace(/£/g, '\\243')
    .replace(/[^\x20-\x7E\\]/g, '');

/** Text at x, y; `bold` uses Helvetica-Bold. */
export type TextFn = (x: number, y: number, t: string, size?: number, bold?: boolean) => void;

export function textPdf(draw: (T: TextFn, R: TextFn, ops: string[]) => void): string {
  const ops: string[] = [];
  const T: TextFn = (x, y, t, sz = 10, b = false) =>
    ops.push(`BT /${b ? 'F2' : 'F1'} ${sz} Tf ${x} ${y} Td (${pdfStr(t)}) Tj ET`);
  // Right-aligned at x, by the prototype's width estimate.
  const R: TextFn = (x, y, t, sz = 10, b = false) => {
    const w =
      pdfStr(t)
        .replace(/\\243/g, '#')
        .replace(/\\(.)/g, '$1').length *
      sz *
      (b ? 0.56 : 0.52);
    T(x - w, y, t, sz, b);
  };
  draw(T, R, ops);
  const content = ops.join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];
  let out = '%PDF-1.4\n';
  const off: number[] = [];
  objs.forEach((o, i) => {
    off.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xr = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
  return out;
}

/** The PDF (all ASCII) as a data URL, for attaching to an email. */
export const pdfDataUrl = (pdf: string) => `data:application/pdf;base64,${btoa(pdf)}`;

/** Saves the PDF in the browser's downloads (the prototype's saveFile). */
export function downloadPdf(name: string, pdf: string) {
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Words onto lines of at most `max` characters. */
export function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      if (line && (line + ' ' + w).length > max) {
        out.push(line);
        line = w;
      } else line = line ? `${line} ${w}` : w;
    }
    out.push(line);
  }
  return out;
}
