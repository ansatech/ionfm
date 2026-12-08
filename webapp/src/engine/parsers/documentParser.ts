export interface ParsedEmailDocument {
  from: string;
  subject: string;
  date: string;
  text: string;
  html: string;
  pdfs: { name: string; bytes: Uint8Array }[];
}

interface PdfJsTextItem {
  str: string;
  transform: number[];
}

interface PdfJsViewport {
  width: number;
  height: number;
}

interface PdfJsPage {
  getTextContent: () => Promise<{ items: PdfJsTextItem[] }>;
  getViewport: (options: { scale: number }) => PdfJsViewport;
  render: (options: {
    canvasContext: CanvasRenderingContext2D | null;
    viewport: PdfJsViewport;
  }) => { promise: Promise<void> };
}

interface PdfJsDocument {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
}

interface PdfJsLib {
  getDocument: (source: { data: Uint8Array }) => { promise: Promise<PdfJsDocument> };
}

function getPdfJsLib(): PdfJsLib | undefined {
  return (window as unknown as { pdfjsLib?: PdfJsLib }).pdfjsLib;
}

/** Decodes a base64 string into a Uint8Array. */
export function b64bytes(b64: string): Uint8Array {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

/** Decodes a quoted-printable encoded string using the given charset. */
export function qpDecode(input: string, charset = 'utf-8'): string {
  const bytes: number[] = [];
  const normalized = input.replace(/=\r?\n/g, '');
  for (let i = 0; i < normalized.length; i++) {
    if (normalized[i] === '=' && /^[0-9A-F]{2}$/i.test(normalized.slice(i + 1, i + 3))) {
      bytes.push(parseInt(normalized.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(normalized.charCodeAt(i) & 255);
    }
  }
  let dec: TextDecoder;
  try {
    dec = new TextDecoder(charset);
  } catch {
    dec = new TextDecoder('utf-8');
  }
  return dec.decode(new Uint8Array(bytes));
}

/** Decodes RFC 2047 encoded-word email header tokens. */
export function decodeWords(header: string | undefined): string {
  return (header || '').replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_m, cs: string, enc: string, t: string) => {
    try {
      return enc.toUpperCase() === 'B'
        ? new TextDecoder(cs).decode(b64bytes(t))
        : qpDecode(t.replace(/_/g, ' '));
    } catch {
      return t;
    }
  });
}

/** Strips links and extra whitespace from extracted email body text. */
export const cleanMail = (text: unknown): string =>
  String(text || '')
    .replace(/<(?:https?|mailto|tel):[^>]*>/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

/** Parses a raw `.eml` MIME message into text, HTML, metadata, and PDF attachments. */
export function parseEml(raw: string): ParsedEmailDocument {
  const res: ParsedEmailDocument = { from: '', subject: '', date: '', text: '', html: '', pdfs: [] };

  function part(src: string, top: boolean): void {
    const idx = src.search(/\r?\n\r?\n/);
    const head = src.slice(0, idx).replace(/\r?\n[ \t]+/g, ' ');
    const body = src.slice(idx).replace(/^\r?\n\r?\n/, '');
    const headers: Record<string, string> = {};
    head.split(/\r?\n/).forEach((line) => {
      const m = line.match(/^([\w-]+):\s*(.*)$/);
      if (m) headers[m[1].toLowerCase()] = m[2];
    });

    if (top) {
      res.from = decodeWords(headers.from);
      res.subject = decodeWords(headers.subject);
      res.date = headers.date || '';
    }

    const ct = headers['content-type'] || 'text/plain';
    const enc = (headers['content-transfer-encoding'] || '').toLowerCase();
    const bnd = (ct.match(/boundary="?([^";]+)"?/i) || [])[1];
    if (/^multipart/i.test(ct) && bnd) {
      body
        .split(`--${bnd}`)
        .slice(1)
        .forEach((p) => {
          if (!p.startsWith('--')) part(p.replace(/^\r?\n/, ''), false);
        });
      return;
    }

    const name = decodeWords(
      (ct.match(/name="?([^";]+)"?/i) ||
        (headers['content-disposition'] || '').match(/filename="?([^";]+)"?/i) ||
        [])[1] || '',
    );
    if (/pdf/i.test(ct) || /\.pdf$/i.test(name)) {
      if (enc === 'base64') {
        res.pdfs.push({
          name: name || 'attachment.pdf',
          bytes: b64bytes(body.replace(/\s+/g, '')),
        });
      }
      return;
    }

    const cs = ((ct.match(/charset="?([^";\s]+)"?/i) || [])[1] || 'utf-8').toLowerCase();
    let td: TextDecoder;
    try {
      td = new TextDecoder(cs);
    } catch {
      td = new TextDecoder('utf-8');
    }
    const txt =
      enc === 'base64'
        ? td.decode(b64bytes(body.replace(/\s+/g, '')))
        : enc === 'quoted-printable'
          ? qpDecode(body, cs)
          : body;
    if (/text\/plain/i.test(ct) && !res.text) res.text = txt;
    else if (/text\/html/i.test(ct) && !res.html) res.html = txt;
  }

  part(raw, true);
  if (!res.text && res.html) {
    const doc = new DOMParser().parseFromString(res.html, 'text/html');
    res.text = doc.body.innerText || doc.body.textContent || '';
  }
  res.text = cleanMail(res.text);
  return res;
}

/** Extracts text content from up to the first 3 pages of a PDF using pdf.js. */
export async function pdfTextOf(bytes: Uint8Array): Promise<string> {
  const pdfjsLib = getPdfJsLib();
  if (!pdfjsLib) return '';
  const doc = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
  let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, 3); i++) {
    const pg = await doc.getPage(i);
    const tc = await pg.getTextContent();
    const lines: { y: number; items: { x: number; s: string }[] }[] = [];
    for (const it of tc.items) {
      if (!it.str.trim()) continue;
      const y = Math.round(it.transform[5]);
      let line = lines.find((l) => Math.abs(l.y - y) < 3);
      if (!line) {
        line = { y, items: [] };
        lines.push(line);
      }
      line.items.push({ x: it.transform[4], s: it.str });
    }
    lines.sort((a, b) => b.y - a.y);
    out +=
      lines
        .map((l) =>
          l.items
            .sort((a, b) => a.x - b.x)
            .map((x) => x.s)
            .join('  '),
        )
        .join('\n') + '\n';
  }
  return out;
}

/** Renders up to the first 2 pages of a PDF onto canvases inside the given element. */
export async function renderPdfInto(el: HTMLElement, bytes: Uint8Array): Promise<void> {
  const pdfjsLib = getPdfJsLib();
  if (!pdfjsLib) {
    el.innerHTML = '<div class="pdfload">PDF preview needs an internet connection.</div>';
    return;
  }
  const doc = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
  el.innerHTML = '';
  const w = el.clientWidth - 2;
  for (let i = 1; i <= Math.min(doc.numPages, 2); i++) {
    const pg = await doc.getPage(i);
    const v1 = pg.getViewport({ scale: 1 });
    const sc = (w / v1.width) * (window.devicePixelRatio || 1);
    const vp = pg.getViewport({ scale: sc });
    const c = document.createElement('canvas');
    c.width = vp.width;
    c.height = vp.height;
    c.style.width = '100%';
    el.appendChild(c);
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  }
}
