/** Quote every cell, doubling embedded quotes, as the prototype's csvSave does. */
const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

/** Build a CSV (CRLF line endings) and download it in the browser. */
export function downloadCsv(filename: string, head: string[], rows: unknown[][]) {
  const text = [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  // BOM so Excel opens UTF-8 (e.g. "£") correctly.
  const blob = new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
