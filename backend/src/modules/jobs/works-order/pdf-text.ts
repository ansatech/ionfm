import { inflateSync, constants as zc } from 'zlib';

/**
 * Pulls the text out of a PDF, line by line, top to bottom (the prototype's pdfTextOf, which used
 * pdf.js in the browser). Works for PDFs made by software: works orders, purchase orders and emails
 * printed to PDF. Scanned pages are pictures with no text, so they come back empty.
 *
 * It reads plain and object-stream objects, Flate / ASCIIHex / ASCII85 streams, ToUnicode maps and
 * simple font encodings, and follows form XObjects. Encrypted PDFs are not read.
 */

type Ref = { ref: number };
type PdfName = { name: string };
type Val = number | string | boolean | null | Ref | PdfName | Val[] | Dict | Op;
type Dict = { dict: Record<string, Val> };
type Op = { op: string };

const isRef = (v: unknown): v is Ref => !!v && typeof v === 'object' && 'ref' in v;
const isName = (v: unknown): v is PdfName => !!v && typeof v === 'object' && 'name' in v;
const isDict = (v: unknown): v is Dict => !!v && typeof v === 'object' && 'dict' in v;
const isOp = (v: unknown): v is Op => !!v && typeof v === 'object' && 'op' in v;

/** A PDF string is kept as its raw bytes (one char per byte, latin1). */
const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set('()<>[]{}/%'.split('').map((c) => c.charCodeAt(0)));

class Lexer {
  pos = 0;
  constructor(
    private readonly b: Buffer,
    private readonly end = b.length,
  ) {}

  private skip() {
    const b = this.b;
    while (this.pos < this.end) {
      const c = b[this.pos];
      if (WS.has(c)) this.pos++;
      else if (c === 37 /* % */) {
        while (this.pos < this.end && b[this.pos] !== 10 && b[this.pos] !== 13) this.pos++;
      } else break;
    }
  }

  /** The next value; operators come back as { op }. Returns undefined at the end. */
  next(): Val | undefined {
    this.skip();
    const b = this.b;
    if (this.pos >= this.end) return undefined;
    const c = b[this.pos];
    if (c === 40 /* ( */) return this.literal();
    if (c === 60 /* < */) {
      if (b[this.pos + 1] === 60) {
        this.pos += 2;
        return this.dict();
      }
      return this.hex();
    }
    if (c === 62 /* > */ && b[this.pos + 1] === 62) {
      this.pos += 2;
      return { op: '>>' };
    }
    if (c === 91 /* [ */) {
      this.pos++;
      const arr: Val[] = [];
      for (;;) {
        const v = this.next();
        if (v === undefined || (isOp(v) && v.op === ']')) break;
        arr.push(v);
      }
      return arr;
    }
    if (c === 93 /* ] */) {
      this.pos++;
      return { op: ']' };
    }
    if (c === 47 /* / */) {
      this.pos++;
      const s = this.pos;
      while (this.pos < this.end && !WS.has(b[this.pos]) && !DELIM.has(b[this.pos])) this.pos++;
      const raw = b.toString('latin1', s, this.pos);
      return { name: raw.replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) };
    }
    // A number, a keyword or an operator.
    const s = this.pos;
    while (this.pos < this.end && !WS.has(b[this.pos]) && !DELIM.has(b[this.pos])) this.pos++;
    if (this.pos === s) {
      this.pos++;
      return { op: String.fromCharCode(c) };
    }
    const word = b.toString('latin1', s, this.pos);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) {
      // "12 0 R" is a reference.
      const save = this.pos;
      if (/^\d+$/.test(word)) {
        const m = /^\s+(\d+)\s+R(?![A-Za-z])/.exec(b.toString('latin1', this.pos, Math.min(this.end, this.pos + 24)));
        if (m) {
          this.pos += m[0].length;
          return { ref: Number(word) };
        }
      }
      this.pos = save;
      return Number(word);
    }
    if (word === 'true') return true;
    if (word === 'false') return false;
    if (word === 'null') return null;
    return { op: word };
  }

  private dict(): Dict {
    const d: Record<string, Val> = {};
    for (;;) {
      const k = this.next();
      if (k === undefined || (isOp(k) && k.op === '>>')) break;
      if (!isName(k)) continue;
      const v = this.next();
      if (v === undefined) break;
      if (isOp(v) && v.op === '>>') break;
      d[k.name] = v;
    }
    return { dict: d };
  }

  private literal(): string {
    const b = this.b;
    this.pos++;
    let depth = 1;
    let out = '';
    while (this.pos < this.end) {
      const c = b[this.pos++];
      if (c === 92 /* \ */) {
        const n = b[this.pos++];
        if (n === 110) out += '\n';
        else if (n === 114) out += '\r';
        else if (n === 116) out += '\t';
        else if (n === 98) out += '\b';
        else if (n === 102) out += '\f';
        else if (n === 13) {
          if (b[this.pos] === 10) this.pos++;
        } else if (n === 10) {
          // Line continuation.
        } else if (n >= 48 && n <= 55) {
          let oct = String.fromCharCode(n);
          for (let i = 0; i < 2 && b[this.pos] >= 48 && b[this.pos] <= 55; i++) oct += String.fromCharCode(b[this.pos++]);
          out += String.fromCharCode(parseInt(oct, 8) & 255);
        } else out += String.fromCharCode(n);
      } else if (c === 40) {
        depth++;
        out += '(';
      } else if (c === 41) {
        if (--depth === 0) break;
        out += ')';
      } else out += String.fromCharCode(c);
    }
    return out;
  }

  private hex(): string {
    const b = this.b;
    this.pos++;
    let h = '';
    while (this.pos < this.end && b[this.pos] !== 62) {
      const ch = String.fromCharCode(b[this.pos++]);
      if (/[0-9a-f]/i.test(ch)) h += ch;
    }
    this.pos++;
    if (h.length % 2) h += '0';
    let out = '';
    for (let i = 0; i < h.length; i += 2) out += String.fromCharCode(parseInt(h.slice(i, i + 2), 16));
    return out;
  }
}

type PdfObj = { val: Val; stream?: Buffer };

function ascii85(buf: Buffer): Buffer {
  const s = buf.toString('latin1').replace(/\s+/g, '').replace(/^<~/, '').replace(/~>.*$/, '');
  const out: number[] = [];
  let tuple: number[] = [];
  for (const ch of s) {
    if (ch === 'z' && tuple.length === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    tuple.push(ch.charCodeAt(0) - 33);
    if (tuple.length === 5) {
      let n = 0;
      for (const t of tuple) n = n * 85 + t;
      out.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
      tuple = [];
    }
  }
  if (tuple.length) {
    const k = tuple.length;
    while (tuple.length < 5) tuple.push(84);
    let n = 0;
    for (const t of tuple) n = n * 85 + t;
    const bytes = [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    out.push(...bytes.slice(0, k - 1));
  }
  return Buffer.from(out);
}

function inflate(buf: Buffer): Buffer {
  try {
    return inflateSync(buf);
  } catch {
    // Truncated or slightly damaged streams: keep what inflates.
    return inflateSync(buf, { finishFlush: zc.Z_SYNC_FLUSH });
  }
}

/** PNG predictors (used by object and xref streams). */
function unpredict(buf: Buffer, parms: Dict | undefined): Buffer {
  const p = parms?.dict;
  const pred = typeof p?.Predictor === 'number' ? p.Predictor : 1;
  if (pred < 10) return buf;
  const cols = typeof p?.Columns === 'number' ? p.Columns : 1;
  const colors = typeof p?.Colors === 'number' ? p.Colors : 1;
  const bpc = typeof p?.BitsPerComponent === 'number' ? p.BitsPerComponent : 8;
  const bpp = Math.max(1, Math.ceil((colors * bpc) / 8));
  const row = Math.ceil((cols * colors * bpc) / 8);
  const out = Buffer.alloc(Math.floor(buf.length / (row + 1)) * row);
  let prev = Buffer.alloc(row);
  for (let r = 0, i = 0; i + row < buf.length + 1 && r * row < out.length; r++) {
    const type = buf[i++];
    const cur = Buffer.from(buf.subarray(i, i + row));
    i += row;
    for (let x = 0; x < row; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const up = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      if (type === 1) cur[x] = (cur[x] + a) & 255;
      else if (type === 2) cur[x] = (cur[x] + up) & 255;
      else if (type === 3) cur[x] = (cur[x] + ((a + up) >> 1)) & 255;
      else if (type === 4) {
        const pa = Math.abs(up - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + up - 2 * c);
        cur[x] = (cur[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c)) & 255;
      }
    }
    cur.copy(out, r * row);
    prev = cur;
  }
  return out;
}

class Pdf {
  readonly objs = new Map<number, PdfObj>();
  encrypted = false;

  constructor(private readonly b: Buffer) {
    this.scan();
  }

  private scan() {
    const b = this.b;
    const text = b.toString('latin1');
    this.encrypted = /\/Encrypt\s+\d+\s+\d+\s+R/.test(text) || /\/Encrypt\s*<</.test(text);
    const re = /(\d+)\s+(\d+)\s+obj\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const num = Number(m[1]);
      const lx = new Lexer(b);
      lx.pos = m.index + m[0].length;
      const val = lx.next();
      if (val === undefined) continue;
      let stream: Buffer | undefined;
      // A stream follows its dictionary.
      const after = text.slice(lx.pos, lx.pos + 20);
      const sm = /^\s*stream\r?\n/.exec(after);
      if (sm && isDict(val)) {
        const start = lx.pos + sm[0].length;
        let len: Val | undefined = val.dict.Length;
        if (isRef(len)) len = this.lengthFromRef(text, len.ref);
        let end = typeof len === 'number' ? start + len : -1;
        if (end < 0 || end > b.length || !/^\s*endstream/.test(text.slice(end, end + 30))) {
          end = text.indexOf('endstream', start);
          if (end < 0) end = b.length;
          // Drop the end-of-line before "endstream".
          if (b[end - 1] === 10) end--;
          if (b[end - 1] === 13) end--;
        }
        stream = b.subarray(start, end);
        re.lastIndex = end;
      }
      // Later objects with the same number (incremental updates) replace earlier ones.
      this.objs.set(num, { val, stream });
    }
    // Objects packed inside object streams.
    for (const o of [...this.objs.values()]) {
      if (!o.stream || !isDict(o.val)) continue;
      const t = o.val.dict.Type;
      if (!isName(t) || t.name !== 'ObjStm') continue;
      try {
        const data = this.decode(o);
        const n = Number(o.val.dict.N) || 0;
        const first = Number(o.val.dict.First) || 0;
        const head = new Lexer(data, first);
        const pairs: [number, number][] = [];
        for (let i = 0; i < n; i++) {
          const num = head.next();
          const off = head.next();
          if (typeof num !== 'number' || typeof off !== 'number') break;
          pairs.push([num, off]);
        }
        for (const [num, off] of pairs) {
          if (this.objs.has(num)) continue;
          const lx = new Lexer(data);
          lx.pos = first + off;
          const val = lx.next();
          if (val !== undefined) this.objs.set(num, { val });
        }
      } catch {
        // Skip a damaged object stream.
      }
    }
  }

  private lengthFromRef(text: string, num: number): number | undefined {
    const m = new RegExp(`(?:^|\\s)${num}\\s+0\\s+obj\\s*(\\d+)`).exec(text);
    return m ? Number(m[1]) : undefined;
  }

  get(v: Val | undefined): Val | undefined {
    let x = v;
    for (let i = 0; i < 10 && isRef(x); i++) x = this.objs.get(x.ref)?.val;
    return x;
  }

  dictOf(v: Val | undefined): Record<string, Val> | undefined {
    const d = this.get(v);
    return isDict(d) ? d.dict : undefined;
  }

  decode(o: PdfObj): Buffer {
    if (!o.stream || !isDict(o.val)) return Buffer.alloc(0);
    const d = o.val.dict;
    const f = this.get(d.Filter);
    const filters = (Array.isArray(f) ? f : f ? [f] : []).map((x) => (isName(x) ? x.name : ''));
    const p = this.get(d.DecodeParms);
    const parms = (Array.isArray(p) ? p : [p]).map((x) => this.get(x));
    let data: Buffer = o.stream;
    filters.forEach((name, i) => {
      if (name === 'FlateDecode' || name === 'Fl') data = unpredict(inflate(data), isDict(parms[i]) ? parms[i] as Dict : undefined);
      else if (name === 'ASCIIHexDecode' || name === 'AHx')
        data = Buffer.from(data.toString('latin1').replace(/[^0-9a-f]/gi, ''), 'hex');
      else if (name === 'ASCII85Decode' || name === 'A85') data = ascii85(data);
      else throw new Error(`Unsupported filter ${name}`);
    });
    return data;
  }

  streamOf(v: Val | undefined): Buffer {
    let x = v;
    for (let i = 0; i < 10 && isRef(x); i++) {
      const o = this.objs.get(x.ref);
      if (!o) return Buffer.alloc(0);
      if (o.stream) return this.decode(o);
      x = o.val;
    }
    return Buffer.alloc(0);
  }

  /** Page dictionaries in reading order. */
  pages(): Record<string, Val>[] {
    const out: Record<string, Val>[] = [];
    const seen = new Set<Record<string, Val>>();
    const walk = (v: Val | undefined, depth: number) => {
      const d = this.dictOf(v);
      if (!d || seen.has(d) || depth > 30) return;
      seen.add(d);
      const type = isName(d.Type) ? d.Type.name : '';
      if (type === 'Page' || (!d.Kids && d.Contents)) out.push(d);
      else {
        const kids = this.get(d.Kids);
        if (Array.isArray(kids)) kids.forEach((k) => walk(k, depth + 1));
      }
    };
    let root: Record<string, Val> | undefined;
    for (const o of this.objs.values()) {
      if (isDict(o.val) && isName(o.val.dict.Type) && o.val.dict.Type.name === 'Catalog') root = o.val.dict;
    }
    if (root) walk(root.Pages, 0);
    if (!out.length) {
      for (const o of this.objs.values()) {
        if (isDict(o.val) && isName(o.val.dict.Type) && o.val.dict.Type.name === 'Page') out.push(o.val.dict);
      }
    }
    return out;
  }

  /** A page attribute, inherited from its parents when the page leaves it out. */
  inherited(page: Record<string, Val>, key: string): Val | undefined {
    let d: Record<string, Val> | undefined = page;
    for (let i = 0; d && i < 30; i++) {
      if (d[key] !== undefined) return d[key];
      d = this.dictOf(d.Parent);
    }
    return undefined;
  }
}

/* ---------- fonts ---------- */

const WIN_ANSI: Record<number, string> = {
  128: '€', 130: '‚', 131: 'ƒ', 132: '„', 133: '…', 134: '†', 135: '‡', 136: 'ˆ', 137: '‰', 138: 'Š', 139: '‹', 140: 'Œ',
  142: 'Ž', 145: '‘', 146: '’', 147: '“', 148: '”', 149: '•', 150: '–', 151: '—', 152: '˜', 153: '™', 154: 'š', 155: '›',
  156: 'œ', 158: 'ž', 159: 'Ÿ',
};

/** MacRomanEncoding, codes 128 to 255. */
const MAC_ROMAN =
  'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';

/** Glyph names that turn up in /Differences, beyond single letters and uniXXXX. */
const GLYPHS: Record<string, string> = {
  space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'",
  parenleft: '(', parenright: ')', asterisk: '*', plus: '+', comma: ',', hyphen: '-', period: '.', slash: '/',
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  colon: ':', semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[',
  backslash: '\\', bracketright: ']', underscore: '_', braceleft: '{', bar: '|', braceright: '}', sterling: '£',
  quoteright: '’', quoteleft: '‘', quotedblleft: '“', quotedblright: '”', endash: '–', emdash: '—', bullet: '•',
  Euro: '€', degree: '°', ellipsis: '…', copyright: '©', registered: '®', trademark: '™', fi: 'fi', fl: 'fl',
  nbspace: ' ', minus: '-', grave: '`', asciitilde: '~', asciicircum: '^',
};

type Font = {
  decode: (s: string) => { text: string; codes: number[] }[];
  width: (code: number) => number;
};

function parseCMap(src: string): { map: Map<number, string>; twoByte: boolean } {
  const map = new Map<number, string>();
  const hex = (h: string) => parseInt(h, 16);
  const uni = (h: string) => {
    let s = '';
    for (let i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(hex(h.slice(i, i + 4)));
    if (h.length % 4 === 2) s += String.fromCharCode(hex(h.slice(-2)));
    return s;
  };
  let twoByte = false;
  const cs = /begincodespacerange([\s\S]*?)endcodespacerange/.exec(src);
  if (cs && /<[0-9a-f]{4}>/i.test(cs[1])) twoByte = true;
  for (const block of src.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]*)>/gi)) {
      if (m[1].length >= 4) twoByte = true;
      map.set(hex(m[1]), uni(m[2]));
    }
  }
  for (const block of src.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*(<[0-9a-f]*>|\[[^\]]*\])/gi)) {
      if (m[1].length >= 4) twoByte = true;
      const lo = hex(m[1]);
      const hi = Math.min(hex(m[2]), lo + 65535);
      if (m[3].startsWith('[')) {
        const list = [...m[3].matchAll(/<([0-9a-f]*)>/gi)].map((x) => uni(x[1]));
        for (let c = lo; c <= hi && c - lo < list.length; c++) map.set(c, list[c - lo]);
      } else {
        const base = m[3].slice(1, -1);
        const start = hex(base.slice(-4) || '0');
        const prefix = uni(base.slice(0, -4));
        for (let c = lo; c <= hi; c++) map.set(c, prefix + String.fromCharCode(start + (c - lo)));
      }
    }
  }
  return { map, twoByte };
}

function makeFont(pdf: Pdf, fontVal: Val | undefined): Font {
  const f = pdf.dictOf(fontVal) ?? {};
  const subtype = isName(f.Subtype) ? f.Subtype.name : '';
  const type0 = subtype === 'Type0';
  let cmap: { map: Map<number, string>; twoByte: boolean } | null = null;
  if (f.ToUnicode) {
    try {
      cmap = parseCMap(pdf.streamOf(f.ToUnicode).toString('latin1'));
    } catch {
      cmap = null;
    }
  }
  // Simple fonts: base encoding plus /Differences.
  const diff = new Map<number, string>();
  const enc = pdf.get(f.Encoding);
  const encDict = isDict(enc) ? enc.dict : undefined;
  const baseEnc = isName(enc) ? enc.name : isName(pdf.get(encDict?.BaseEncoding)) ? (pdf.get(encDict?.BaseEncoding) as PdfName).name : '';
  const mac = baseEnc === 'MacRomanEncoding';
  const diffs = encDict ? pdf.get(encDict.Differences) : undefined;
  if (Array.isArray(diffs)) {
    let code = 0;
    for (const d of diffs) {
      if (typeof d === 'number') code = d;
      else if (isName(d)) {
        const n = d.name;
        const ch =
          GLYPHS[n] ??
          (/^uni([0-9A-F]{4})$/i.test(n)
            ? String.fromCharCode(parseInt(n.slice(3), 16))
            : /^[A-Za-z]$/.test(n)
              ? n
              : /^[A-Za-z](acute|grave|circumflex|dieresis|tilde|cedilla|ring)$/.test(n)
                ? n[0]
                : '');
        diff.set(code++, ch);
      }
    }
  }
  // Widths, in thousandths of the font size.
  const widths = new Map<number, number>();
  let dflt = 500;
  if (type0) {
    const desc = pdf.get(f.DescendantFonts);
    const d0 = pdf.dictOf(Array.isArray(desc) ? desc[0] : undefined);
    if (d0) {
      if (typeof pdf.get(d0.DW) === 'number') dflt = pdf.get(d0.DW) as number;
      else dflt = 1000;
      const w = pdf.get(d0.W);
      if (Array.isArray(w)) {
        for (let i = 0; i < w.length; ) {
          const a = pdf.get(w[i]);
          const b = pdf.get(w[i + 1]);
          if (typeof a !== 'number') break;
          if (Array.isArray(b)) {
            b.forEach((x, k) => {
              const n = pdf.get(x);
              if (typeof n === 'number') widths.set(a + k, n);
            });
            i += 2;
          } else {
            const c = pdf.get(w[i + 2]);
            if (typeof b === 'number' && typeof c === 'number') for (let k = a; k <= b && k - a < 65536; k++) widths.set(k, c);
            i += 3;
          }
        }
      }
    }
  } else {
    const first = pdf.get(f.FirstChar);
    const w = pdf.get(f.Widths);
    if (typeof first === 'number' && Array.isArray(w)) {
      w.forEach((x, k) => {
        const n = pdf.get(x);
        if (typeof n === 'number') widths.set(first + k, n);
      });
    }
  }
  const twoByte = type0 || (cmap?.twoByte ?? false);
  return {
    decode(s: string) {
      const out: { text: string; codes: number[] }[] = [];
      const step = twoByte ? 2 : 1;
      for (let i = 0; i < s.length; i += step) {
        const code = twoByte ? (s.charCodeAt(i) << 8) | (s.charCodeAt(i + 1) || 0) : s.charCodeAt(i);
        let ch: string | undefined = cmap?.map.get(code);
        if (ch === undefined) {
          if (twoByte) ch = '';
          else
            ch =
              diff.get(code) ??
              (mac && code >= 128 ? MAC_ROMAN[code - 128] : WIN_ANSI[code]) ??
              (code >= 32 ? String.fromCharCode(code) : '');
        }
        out.push({ text: ch, codes: [code] });
      }
      return out;
    },
    width: (code) => widths.get(code) ?? dflt,
  };
}

/* ---------- content streams ---------- */

type Item = { x: number; y: number; s: string; size: number; end: number };
type M = [number, number, number, number, number, number];
const mul = (a: M, b: M): M => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];
const ID: M = [1, 0, 0, 1, 0, 0];

function runContent(
  pdf: Pdf,
  data: Buffer,
  resources: Record<string, Val> | undefined,
  ctm0: M,
  items: Item[],
  depth: number,
  fontCache: Map<Val, Font>,
) {
  if (depth > 6) return;
  const fonts = pdf.dictOf(resources?.Font) ?? {};
  const xobjs = pdf.dictOf(resources?.XObject) ?? {};
  const lx = new Lexer(data);
  const stack: Val[] = [];
  let ctm: M = ctm0;
  const gstack: M[] = [];
  let tm: M = ID;
  let tlm: M = ID;
  let font: Font | null = null;
  let size = 10;
  let leading = 0;
  let charSp = 0;
  let wordSp = 0;
  let hScale = 1;
  let rise = 0;

  const fontFor = (name: string) => {
    const ref = fonts[name];
    const key = ref ?? name;
    let f = fontCache.get(key);
    if (!f) {
      f = makeFont(pdf, ref);
      fontCache.set(key, f);
    }
    return f;
  };

  const show = (s: string) => {
    if (!font) font = makeFont(pdf, undefined);
    const glyphs = font.decode(s);
    const m = mul(mul([size * hScale, 0, 0, size, 0, rise], tm), ctm);
    const x = m[4];
    const y = m[5];
    let adv = 0;
    let text = '';
    for (const g of glyphs) {
      text += g.text;
      const w = font.width(g.codes[0]) / 1000;
      adv += (w * size + charSp + (g.text === ' ' ? wordSp : 0)) * hScale;
    }
    tm = mul([1, 0, 0, 1, adv, 0], tm);
    const scale = Math.hypot(ctm[0], ctm[1]) || 1;
    const endX = mul(mul([1, 0, 0, 1, 0, rise], tm), ctm)[4];
    if (text) items.push({ x, y, s: text, size: Math.abs(size * Math.hypot(tm[2], tm[3])) * scale || size, end: endX });
  };

  for (;;) {
    const v = lx.next();
    if (v === undefined) break;
    if (!isOp(v)) {
      stack.push(v);
      continue;
    }
    const op = v.op;
    const n = (i: number) => {
      const x = stack[stack.length - i];
      return typeof x === 'number' ? x : 0;
    };
    switch (op) {
      case 'q':
        gstack.push(ctm);
        break;
      case 'Q':
        ctm = gstack.pop() ?? ctm;
        break;
      case 'cm':
        ctm = mul([n(6), n(5), n(4), n(3), n(2), n(1)], ctm);
        break;
      case 'BT':
        tm = ID;
        tlm = ID;
        break;
      case 'Tf': {
        const nm = stack[stack.length - 2];
        if (isName(nm)) font = fontFor(nm.name);
        size = n(1) || size;
        break;
      }
      case 'TL':
        leading = n(1);
        break;
      case 'Tc':
        charSp = n(1);
        break;
      case 'Tw':
        wordSp = n(1);
        break;
      case 'Tz':
        hScale = n(1) / 100;
        break;
      case 'Ts':
        rise = n(1);
        break;
      case 'Td':
        tlm = mul([1, 0, 0, 1, n(2), n(1)], tlm);
        tm = tlm;
        break;
      case 'TD':
        leading = -n(1);
        tlm = mul([1, 0, 0, 1, n(2), n(1)], tlm);
        tm = tlm;
        break;
      case 'Tm':
        tlm = [n(6), n(5), n(4), n(3), n(2), n(1)];
        tm = tlm;
        break;
      case 'T*':
        tlm = mul([1, 0, 0, 1, 0, -leading], tlm);
        tm = tlm;
        break;
      case 'Tj': {
        const s = stack[stack.length - 1];
        if (typeof s === 'string') show(s);
        break;
      }
      case "'": {
        tlm = mul([1, 0, 0, 1, 0, -leading], tlm);
        tm = tlm;
        const s = stack[stack.length - 1];
        if (typeof s === 'string') show(s);
        break;
      }
      case '"': {
        wordSp = n(3);
        charSp = n(2);
        tlm = mul([1, 0, 0, 1, 0, -leading], tlm);
        tm = tlm;
        const s = stack[stack.length - 1];
        if (typeof s === 'string') show(s);
        break;
      }
      case 'TJ': {
        const arr = stack[stack.length - 1];
        if (Array.isArray(arr)) {
          for (const part of arr) {
            if (typeof part === 'string') show(part);
            else if (typeof part === 'number') tm = mul([1, 0, 0, 1, (-part / 1000) * size * hScale, 0], tm);
          }
        }
        break;
      }
      case 'Do': {
        const nm = stack[stack.length - 1];
        if (!isName(nm)) break;
        const xo = pdf.objs.get(isRef(xobjs[nm.name]) ? (xobjs[nm.name] as Ref).ref : -1);
        if (!xo || !isDict(xo.val)) break;
        const st = xo.val.dict.Subtype;
        if (!isName(st) || st.name !== 'Form') break;
        const mtx = pdf.get(xo.val.dict.Matrix);
        const fm: M = Array.isArray(mtx) && mtx.length === 6 ? (mtx.map((x) => Number(pdf.get(x)) || 0) as M) : ID;
        try {
          runContent(pdf, pdf.decode(xo), pdf.dictOf(xo.val.dict.Resources) ?? resources, mul(fm, ctm), items, depth + 1, fontCache);
        } catch {
          // Skip a form we can't read.
        }
        break;
      }
      case 'BI': {
        // Inline image: skip to EI.
        const rest = data.toString('latin1', lx.pos);
        const k = rest.search(/\sEI(\s|$)/);
        lx.pos += k < 0 ? rest.length : k + 3;
        break;
      }
      default:
        break;
    }
    stack.length = 0;
  }
}

/** Items on one line, left to right, with spaces where the gaps are. */
function lineText(items: Item[]): string {
  items.sort((a, b) => a.x - b.x);
  let out = '';
  let prevEnd: number | null = null;
  for (const it of items) {
    if (prevEnd !== null) {
      const gap = it.x - prevEnd;
      const sz = it.size || 10;
      if (gap > sz * 1.2) out += '  ';
      else if (gap > sz * 0.15 && !out.endsWith(' ') && !it.s.startsWith(' ')) out += ' ';
    }
    out += it.s;
    prevEnd = Math.max(prevEnd ?? -Infinity, it.end);
  }
  return out.replace(/[ \t]+$/g, '');
}

function pageText(items: Item[]): string {
  const lines: { y: number; items: Item[]; size: number }[] = [];
  for (const it of items) {
    if (!it.s.trim() && it.s !== ' ') continue;
    const tol = Math.max(2, it.size * 0.3);
    const L = lines.find((l) => Math.abs(l.y - it.y) < tol);
    if (L) L.items.push(it);
    else lines.push({ y: it.y, items: [it], size: it.size });
  }
  lines.sort((a, b) => b.y - a.y);
  return lines
    .map((l) => lineText(l.items))
    .filter((t) => t.trim())
    .join('\n');
}

export type PdfTextResult = { text: string; pages: number; encrypted: boolean };

/** Text of the first `maxPages` pages (works orders put what matters on page one or two). */
export function pdfText(bytes: Buffer, maxPages = 6): PdfTextResult {
  if (bytes.subarray(0, 1024).toString('latin1').indexOf('%PDF') < 0) return { text: '', pages: 0, encrypted: false };
  const pdf = new Pdf(bytes);
  if (pdf.encrypted) return { text: '', pages: 0, encrypted: true };
  const pages = pdf.pages();
  const fontCache = new Map<Val, Font>();
  const out: string[] = [];
  for (const page of pages.slice(0, maxPages)) {
    const items: Item[] = [];
    const resources = pdf.dictOf(pdf.inherited(page, 'Resources'));
    const contents = pdf.get(page.Contents);
    const parts = Array.isArray(contents) ? contents : [page.Contents];
    const data = Buffer.concat(
      parts.map((p) => {
        try {
          return Buffer.concat([pdf.streamOf(p), Buffer.from('\n')]);
        } catch {
          return Buffer.alloc(0);
        }
      }),
    );
    try {
      runContent(pdf, data, resources, ID, items, 0, fontCache);
    } catch {
      // Keep whatever was read before the error.
    }
    const t = pageText(items);
    if (t) out.push(t);
  }
  return { text: out.join('\n').replace(/\u0000/g, ''), pages: pages.length, encrypted: false };
}
