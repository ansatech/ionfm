/** Reads a saved email (.eml): the prototype's parseEml, on the server. */

export type ParsedEml = {
  from: string;
  subject: string;
  date: string;
  text: string;
  pdfs: { name: string; bytes: Buffer }[];
};

function decoder(cs: string) {
  try {
    return new TextDecoder(cs);
  } catch {
    return new TextDecoder('utf-8');
  }
}

function qpBytes(s: string): Buffer {
  const out: number[] = [];
  const src = s.replace(/=\r?\n/g, '');
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '=' && /^[0-9A-F]{2}$/i.test(src.substr(i + 1, 2))) {
      out.push(parseInt(src.substr(i + 1, 2), 16));
      i += 2;
    } else out.push(src.charCodeAt(i) & 255);
  }
  return Buffer.from(out);
}

/** =?utf-8?B?...?= and =?utf-8?Q?...?= words in headers. */
export function decodeWords(h?: string) {
  return (h || '').replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_m, cs: string, enc: string, t: string) => {
    try {
      const bytes = enc.toUpperCase() === 'B' ? Buffer.from(t, 'base64') : qpBytes(t.replace(/_/g, ' '));
      return decoder(cs).decode(bytes);
    } catch {
      return t;
    }
  });
}

/** Plain text from HTML: block tags become line breaks, entities are decoded. */
export function htmlToText(html: string) {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h\d|table)>/gi, '\n')
    .replace(/<(td|th)[^>]*>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&pound;/gi, '£')
    .replace(/&#(\d+);/g, (_m, n: string) => String.fromCharCode(+n));
}

/** Drops link targets and squeezes blank lines (the prototype's cleanMail). */
export const cleanMail = (t: string) =>
  String(t || '')
    .replace(/\r\n/g, '\n')
    .replace(/<(?:https?|mailto|tel):[^>]*>/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

export function parseEml(raw: Buffer): ParsedEml {
  const res: ParsedEml & { html: string } = { from: '', subject: '', date: '', text: '', html: '', pdfs: [] };
  const part = (src: string, top: boolean) => {
    const i = src.search(/\r?\n\r?\n/);
    const head = (i < 0 ? src : src.slice(0, i)).replace(/\r?\n[ \t]+/g, ' ');
    const body = i < 0 ? '' : src.slice(i).replace(/^\r?\n\r?\n/, '');
    const H: Record<string, string> = {};
    head.split(/\r?\n/).forEach((l) => {
      const m = /^([\w-]+):\s*(.*)$/.exec(l);
      if (m) H[m[1].toLowerCase()] = m[2];
    });
    if (top) {
      res.from = decodeWords(H.from).replace(/^"([^"]*)"/, '$1');
      res.subject = decodeWords(H.subject);
      res.date = H.date || '';
    }
    const ct = H['content-type'] || 'text/plain';
    const enc = (H['content-transfer-encoding'] || '').toLowerCase();
    const bnd = (/boundary="?([^";]+)"?/i.exec(ct) || [])[1];
    if (/^multipart/i.test(ct) && bnd) {
      body
        .split('--' + bnd)
        .slice(1)
        .forEach((p) => {
          if (!p.startsWith('--')) part(p.replace(/^\r?\n/, ''), false);
        });
      return;
    }
    const name = decodeWords(
      (/name="?([^";]+)"?/i.exec(ct) || /filename="?([^";]+)"?/i.exec(H['content-disposition'] || '') || [])[1] || '',
    );
    const bytes = () =>
      enc === 'base64'
        ? Buffer.from(body.replace(/\s+/g, ''), 'base64')
        : enc === 'quoted-printable'
          ? qpBytes(body)
          : Buffer.from(body, 'latin1');
    if (/pdf/i.test(ct) || /\.pdf$/i.test(name)) {
      res.pdfs.push({ name: name || 'attachment.pdf', bytes: bytes() });
      return;
    }
    if (/^message\/rfc822/i.test(ct)) {
      part(bytes().toString('latin1'), false);
      return;
    }
    if (name || !/^text\//i.test(ct)) return;
    const cs = ((/charset="?([^";\s]+)"?/i.exec(ct) || [])[1] || 'utf-8').toLowerCase();
    const txt = decoder(cs).decode(bytes());
    if (/text\/plain/i.test(ct) && !res.text) res.text = txt;
    else if (/text\/html/i.test(ct) && !res.html) res.html = txt;
  };
  part(raw.toString('latin1'), true);
  if (!res.text && res.html) res.text = htmlToText(res.html);
  res.text = cleanMail(res.text);
  const { html: _html, ...out } = res;
  return out;
}
