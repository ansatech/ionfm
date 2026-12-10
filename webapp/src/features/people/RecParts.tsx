import { useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { useSavedToast, type RecTab } from './recUtil';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { Dpk } from '../pos/PoForm';
import { dmy, mutate, NOW, type SupContact } from '../pos/poData';
import { usePoUi, type MenuDef } from '../pos/poUiContext';
import { RecordCard, RecordChoice } from '../records/RecordParts';
import type { RecDoc } from './peopleData';
import { printElement } from '../../lib/print';
import { clean, fieldError, firstError, inputProps, tidy, type FieldKind } from '../../lib/fieldRules';

/* Pieces shared by the supplier, subcontractor and staff pages (the prototype's rcDetail, rcF, rcContacts,
   rcDocs). They edit the sample data in place. */

/** Back link, header with figures, the tabs and the body (rcDetail). */
export function RecShell({
  back,
  backLabel,
  av,
  kind,
  title,
  sub,
  cells,
  tabs,
  tab,
  onTab,
  more,
  bodyClass = 'rcb',
  children,
}: {
  back: string;
  backLabel: string;
  av?: { k: string; c: string };
  kind: string;
  title: string;
  sub: string;
  cells: [string, ReactNode][];
  tabs: RecTab[];
  tab: string;
  onTab: (k: string) => void;
  more: MenuDef[];
  bodyClass?: string;
  children: ReactNode;
}) {
  const ui = usePoUi();
  const navigate = useNavigate();
  return (
    <>
      <WorkspaceTabs />
      <div className="aph2 rcbk">
        <button type="button" className="lnk apback" onClick={() => navigate(back)}>
          ‹ {backLabel}
        </button>
      </div>
      <section className="card rch rch2">
        <div className="rch1">
          {av && (
            <span className="rcav lg" style={{ background: av.c }}>
              {av.k}
            </span>
          )}
          <div className="rcht">
            <small>{kind}</small>
            <h1>{title}</h1>
            <p>{sub}</p>
          </div>
          <div className="rchp">
            {cells.map(([l, v]) => (
              <div className="rchc" key={l}>
                <small>{l}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <div className="rcha">
            <button type="button" className="circ" aria-label="More" onClick={(e) => ui.menu(e.currentTarget, more)}>
              <Icon name="more" />
            </button>
          </div>
        </div>
        <nav className="jtabs jnav rcjt" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={tab === t.key ? 'on' : undefined}
              onClick={() => {
                onTab(t.key);
              }}
            >
              <Icon name={t.icon} />
              {t.label}
              {t.count !== undefined && <span className="c">{t.count || ''}</span>}
            </button>
          ))}
        </nav>
      </section>
      <div className={bodyClass}>{children}</div>
    </>
  );
}

/** Two columns of cards; `after` goes under the right-hand one. */
export const Two = ({ a, b, after }: { a: ReactNode; b: ReactNode; after?: ReactNode }) => (
  <div className="rcg2">
    <div>{a}</div>
    <div>
      {b}
      {after}
    </div>
  </div>
);
export const Grid = ({ children, cls }: { children: ReactNode; cls?: string }) => (
  <div className={cls ? 'rcfg ' + cls : 'rcfg'}>{children}</div>
);
export const SubHead = ({ b, s }: { b: string; s?: string }) => (
  <div className="rcsub">
    <b>{b}</b>
    {s && <small>{s}</small>}
  </div>
);
export const Saved = ({ text = 'Changes save as you type.' }: { text?: string }) => (
  <p className="rcsaved">
    <Icon name="check" />
    {text}
  </p>
);

type Obj = Record<string, unknown>;
const NUMS = ['cost', 'chg', 'ot', 'callout', 'hours', 'allow', 'limit', 'minOrder'];

/** A field that saves as you type (rcF). Numeric fields keep a number. */
export function F({
  o,
  k,
  l,
  hint,
  full,
  area,
  rows,
  ph,
  num,
  pre,
  onSet,
  kind,
}: {
  o: object;
  k: string;
  l: string;
  hint?: string;
  full?: boolean;
  area?: boolean;
  rows?: number;
  ph?: string;
  num?: boolean;
  pre?: string;
  /** Extra work after the value changes. */
  onSet?: (v: string) => void;
  /** What the field holds (lib/fieldRules): limits typing; on leaving, an invalid value is put back. */
  kind?: FieldKind;
}) {
  const R = o as Obj;
  const isNum = NUMS.includes(k);
  const stored = R[k] == null ? '' : String(R[k]);
  // Numbers keep the text as typed ("1." or ""), as the prototype does until the page redraws.
  const [typed, setTyped] = useState<string | null>(null);
  const v = isNum && typed !== null && (+typed || 0) === R[k] ? typed : stored;
  const set = (val: string) => {
    if (isNum) setTyped(val);
    mutate(() => {
      R[k] = isNum ? +val || 0 : val;
      onSet?.(val);
    });
  };
  const toast = useToast();
  const savedToast = useSavedToast(toast);
  const saved = {
    onFocus: savedToast.onFocus,
    onBlur: (e: { target: { value: string; dataset: DOMStringMap } }) => {
      const bad = fieldError(l, kind, e.target.value);
      if (bad) {
        toast(bad, { warn: true });
        set(e.target.dataset.was ?? '');
        return;
      }
      const t = tidy(kind, e.target.value);
      if (kind && t !== e.target.value) set(t);
      savedToast.onBlur({ target: { value: kind ? t : e.target.value, dataset: e.target.dataset } });
    },
  };
  const kp = inputProps(kind);
  const inp = area ? (
    <textarea
      className="in"
      rows={rows ?? 3}
      value={v}
      placeholder={ph ?? ''}
      onChange={(e) => set(e.target.value)}
      {...saved}
    />
  ) : (
    <input
      className={num ? 'in num' : 'in '}
      type={kp.type ?? 'text'}
      inputMode={kp.inputMode}
      maxLength={kp.maxLength}
      value={v}
      placeholder={ph ?? ''}
      onChange={(e) => set(clean(kind, e.target.value))}
      {...saved}
    />
  );
  return (
    <label className={full ? 'rcf full' : 'rcf '}>
      <span>
        {l}
        {hint && <small>{hint}</small>}
      </span>
      {pre ? (
        <span className="rcpre">
          <i>{pre}</i>
          {inp}
        </span>
      ) : (
        inp
      )}
    </label>
  );
}

/** A date field on the app-style picker (rcF type date). */
export function FDate({ o, k, l, full }: { o: object; k: string; l: string; full?: boolean }) {
  const R = o as Obj;
  return (
    <div className={full ? 'rcf full' : 'rcf '}>
      <span>{l}</span>
      <Dpk value={String(R[k] ?? '')} onChange={(v) => mutate(() => (R[k] = v))} />
    </div>
  );
}

/** A choice from a short list (rcF opts). */
export function FChoice({ o, k, l, opts, full }: { o: object; k: string; l: string; opts: string[]; full?: boolean }) {
  const R = o as Obj;
  return (
    <RecordChoice
      label={l}
      full={full}
      value={String(R[k] ?? '')}
      options={opts.map((x) => ({ value: x, label: x }))}
      onSave={(v) => mutate(() => (R[k] = v))}
    />
  );
}

/** A name field that renames the record. Not saved in this prototype until you leave it. */
export function FName({ l, value, onSave }: { l: string; value: string; onSave: (v: string) => void }) {
  const [t, setT] = useState(value);
  const toast = useToast();
  return (
    <label className="rcf full">
      <span>{l}</span>
      <input
        className="in "
        type="text"
        value={t}
        onChange={(e) => setT(e.target.value)}
        onBlur={() => {
          const n = t.trim();
          if (!n) {
            toast('A name is needed', { warn: true });
            setT(value);
          } else if (n !== value) onSave(n);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
    </label>
  );
}

/* ---------- contacts ---------- */

const ini = (n: string) =>
  (n || '')
    .trim()
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';

/** Keep one main contact for each kind of email (rcMainFix). */
function mainFix(L: SupContact[], FN: string[]) {
  FN.forEach((f) => {
    L.forEach((c) => {
      c.main = (c.main || []).filter((r) => r !== f || (c.fn || []).includes(f));
    });
    const on = L.filter((c) => (c.fn || []).includes(f));
    const mains = on.filter((c) => c.main.includes(f));
    if (!mains.length && on.length) on[0].main.push(f);
    mains.slice(1).forEach((c) => (c.main = c.main.filter((r) => r !== f)));
  });
}

/** Contacts as cards with the emails each one gets (the prototype's final rcContacts). */
export function ContactCards({
  list,
  fns,
  onName,
}: {
  list: SupContact[];
  fns: string[];
  /** Called when the first contact's name changes. */
  onName?: (v: string) => void;
}) {
  const ui = usePoUi();
  const saved = useSavedToast(ui.toast);
  const box = useRef<HTMLDivElement>(null);
  mainFix(list, fns);
  const set = (c: SupContact, k: 'name' | 'role' | 'email' | 'phone', v: string, i: number) =>
    mutate(() => {
      c[k] = v;
      if (k === 'name' && i === 0) onName?.(v);
    });
  const checked = (c: SupContact, k: 'email' | 'phone', l: string, i: number) => ({
    onFocus: saved.onFocus,
    onBlur: (e: { target: { value: string; dataset: DOMStringMap } }) => {
      const bad = fieldError(l, k, e.target.value);
      if (bad) {
        ui.toast(bad, true);
        set(c, k, e.target.dataset.was ?? '', i);
        return;
      }
      const t = tidy(k, e.target.value);
      if (t !== e.target.value) set(c, k, t, i);
      saved.onBlur({ target: { value: t, dataset: e.target.dataset } });
    },
  });
  return (
    <RecordCard
      title="Contacts"
      action={
        <button
          type="button"
          className="btn sm go"
          onClick={() => {
            mutate(() => list.push({ name: '', role: '', email: '', phone: '', fn: [], main: [] }));
            setTimeout(() => {
              const a = box.current?.querySelectorAll<HTMLInputElement>('input[aria-label="Name"]');
              a?.[a.length - 1]?.focus();
            }, 30);
          }}
        >
          <Icon name="plus" />
          Add contact
        </button>
      }
    >
      {list.length ? (
        <div className="cx" ref={box}>
          {list.map((c, i) => (
            <div className="cxr" key={i}>
              <span className="av cxa">{ini(c.name)}</span>
              <div className="cxm">
                <div className="cxf">
                  <input
                    className="in"
                    value={c.name}
                    placeholder="Name"
                    aria-label="Name"
                    {...saved}
                    onChange={(e) => set(c, 'name', e.target.value, i)}
                  />
                  <input
                    className="in"
                    value={c.role}
                    placeholder="Job title"
                    aria-label="Job title"
                    {...saved}
                    onChange={(e) => set(c, 'role', e.target.value, i)}
                  />
                  <input
                    className="in"
                    {...inputProps('email')}
                    value={c.email}
                    placeholder="Email"
                    aria-label="Email"
                    {...checked(c, 'email', 'Email', i)}
                    onChange={(e) => set(c, 'email', clean('email', e.target.value), i)}
                  />
                  <input
                    className="in num"
                    {...inputProps('phone')}
                    value={c.phone}
                    placeholder="Phone"
                    aria-label="Phone"
                    {...checked(c, 'phone', 'Phone', i)}
                    onChange={(e) => set(c, 'phone', clean('phone', e.target.value), i)}
                  />
                </div>
                <div className="cxg">
                  <small>Gets</small>
                  {fns.map((f) => {
                    const on = c.fn.includes(f);
                    const mn = on && c.main.includes(f);
                    const who = c.name || 'this contact';
                    return (
                      <span key={f} className={['cxc', on && 'on', mn && 'mn'].filter(Boolean).join(' ')}>
                        <label
                          title={`${on ? 'Untick to stop' : 'Tick to send'} ${f.toLowerCase()} ${on ? 'going' : ''} to ${who}`}
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={(ev) => {
                              // The prototype redraws the card, so the tick never keeps focus.
                              ev.currentTarget.blur();
                              mutate(() => {
                                c.fn = on ? c.fn.filter((x) => x !== f) : [...c.fn, f];
                                if (on) c.main = c.main.filter((x) => x !== f);
                              });
                              ui.toast(
                                on
                                  ? `${c.name || 'Contact'} no longer gets ${f.toLowerCase()}`
                                  : `${c.name || 'Contact'} will get ${f.toLowerCase()}`,
                              );
                            }}
                          />
                          {on && <Icon name="check" />}
                          {f}
                        </label>
                        {mn && list.filter((q) => q.fn.includes(f)).length > 1 && (
                          <i title="Main contact. Emails go to them first">Main</i>
                        )}
                        {on && !mn && (
                          <button
                            type="button"
                            title={`Make ${who} the main contact for ${f.toLowerCase()}`}
                            onClick={() =>
                              mutate(() => {
                                list.forEach((q) => (q.main = q.main.filter((r) => r !== f)));
                                c.main.push(f);
                              })
                            }
                          >
                            Make main
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                className="circ sm"
                aria-label={`Remove ${c.name || 'contact'}`}
                onClick={() => {
                  mutate(() => list.splice(i, 1));
                  ui.toast(`${c.name || 'Contact'} removed`);
                }}
              >
                <Icon name="x" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="docsempty">No contacts yet.</div>
      )}
    </RecordCard>
  );
}

/* ---------- documents ---------- */

export type SheetRows = [string, string][];
export type Sheet = { name: string; title: string; rows: SheetRows; note?: string };

/** A stand-in page for a sample file (sampleDocOpen). */
export function SampleSheet({ s, onClose }: { s: Sheet; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <Modal
      open
      title={s.name}
      onClose={onClose}
      className="wom"
      bodyClass="worev one"
      actions={
        <button
          type="button"
          className="circ sm dlh"
          title="Download"
          aria-label="Download"
          onClick={() => {
            const el = box.current?.querySelector<HTMLElement>('.wodoc');
            if (el) printElement(el, s.name);
          }}
        >
          <Icon name="down" />
        </button>
      }
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div ref={box} style={{ display: 'contents' }}>
        <div className="wodoc">
          <div className="wdh">
            <img src="/sig/logo.png" alt="ION Group" />
            <div>
              <b>{s.title}</b>
              <span>Sample sheet</span>
            </div>
          </div>
          <table className="ct">
            <tbody>
              {s.rows
                .filter((r) => r[1] !== '')
                .map((r) => (
                  <tr key={r[0]}>
                    <td style={{ width: '38%', color: '#6B746B' }}>{r[0]}</td>
                    <td>
                      <b>{r[1]}</b>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {s.note && (
            <div className="wds">
              <small>Details</small>
              <p>{s.note}</p>
            </div>
          )}
          <div className="wds">
            <small>About this file</small>
            <p>This is a sample sheet standing in for {s.name}. Files you upload open here in full.</p>
          </div>
          <div className="wdf">
            ION Facilities Management Group Ltd, Unit 16 North Mersey Business Centre, Woodward Road, Kirkby L33 7UY.
            0330 043 0316
          </div>
        </div>
      </div>
    </Modal>
  );
}

const readDataUrl = (f: File) =>
  new Promise<string>((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => bad(r.error);
    r.readAsDataURL(f);
  });

/** Files kept against a record (the prototype's final rcDocs). */
export function DocList({
  list,
  title = 'Documents',
  hint,
  toggle,
  sheet,
  kept = 'Documents',
  fileOf,
}: {
  list: RecDoc[];
  title?: string;
  hint: string;
  /** The switch's label, or none. */
  toggle?: string;
  /** Rows for the stand-in page: the record's kind and name. */
  sheet: { one: string; name: string };
  kept?: string;
  /** Fetches a saved document's file (a data URL); documents with one open it instead of the stand-in page. */
  fileOf?: (d: RecDoc) => Promise<string | null>;
}) {
  const ui = usePoUi();
  const [open, setOpen] = useState<Sheet | null>(null);
  const openFile = async (d: RecDoc) => {
    const url = d.url ?? (fileOf && d.file ? await fileOf(d).catch(() => null) : null);
    if (!url) return false;
    const blob = await (await fetch(url)).blob();
    window.open(URL.createObjectURL(blob), '_blank', 'noopener');
    return true;
  };
  return (
    <RecordCard
      title={title}
      hint={hint}
      action={
        <label className="btn sm go">
          <Icon name="plus" />
          Upload
          <input
            type="file"
            hidden
            multiple
            onChange={(e) => {
              const fs = [...(e.target.files ?? [])];
              e.target.value = '';
              if (!fs.length) return;
              // The files go up with the documents (as data URLs) when the record is saved.
              void Promise.all(fs.map(readDataUrl)).then((urls) => {
                mutate(() =>
                  fs.forEach((f, n) => list.push({ name: f.name, at: NOW.toISOString(), exp: '', eng: false, url: urls[n] })),
                );
                ui.toast(`${fs.length} document${fs.length > 1 ? 's' : ''} added`);
              });
            }}
          />
        </label>
      }
    >
      {list.length ? (
        <div className="rcdl">
          {list.map((d, i) => (
            <div className="rcd" key={i}>
              <span className="dicon xs">
                <Icon name="doc" />
              </span>
              <div className="grow">
                <input
                  className="sidn"
                  value={d.name}
                  aria-label="Document name"
                  title="Click to rename"
                  onChange={(e) => mutate(() => (d.name = e.target.value))}
                />
                <small>
                  Added {dmy(d.at)}
                  {d.exp ? `, expires ${dmy(new Date(d.exp + 'T12:00'))}` : ''}
                </small>
              </div>
              {toggle && (
                <label className="rctg">
                  <input
                    type="checkbox"
                    checked={!!d.eng}
                    onChange={(e) => {
                      const on = e.target.checked;
                      mutate(() => (d.eng = on));
                      ui.toast(on ? 'Engineers can see this document' : 'Hidden from engineers');
                    }}
                  />
                  <i />
                  <span>{toggle}</span>
                </label>
              )}
              <button
                type="button"
                className="circ sm"
                aria-label={`Open ${d.name}`}
                title="Open"
                onClick={async () =>
                  (await openFile(d)) ||
                  setOpen({
                    name: d.name,
                    title: d.name.replace(/\.[a-z0-9]+$/i, ''),
                    rows: [
                      [sheet.one, sheet.name],
                      ['Added', dmy(d.at)],
                      ['Expires', d.exp ? dmy(new Date(d.exp + 'T12:00')) : ''],
                      ['Kept under', kept],
                    ],
                  })
                }
              >
                <Icon name="eye" />
              </button>
              <button
                type="button"
                className="circ sm"
                aria-label={`Remove ${d.name}`}
                onClick={() => {
                  mutate(() => list.splice(i, 1));
                  ui.toast(`${d.name} removed`);
                }}
              >
                <Icon name="x" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="docsempty">No documents yet.</div>
      )}
      {open && <SampleSheet s={open} onClose={() => setOpen(null)} />}
    </RecordCard>
  );
}

/* ---------- add a record ---------- */

type AddResult = { go: string } | { err: string };

/** "Add supplier" and the like (rcNew): a name and a field or two, the rest on the record page. */
export function RecNew({
  one,
  nameLabel,
  extra,
  onClose,
  onAdd,
}: {
  one: string;
  nameLabel: string;
  extra?: { l: string; ph?: string; kind?: FieldKind }[];
  onClose: () => void;
  /** Returns the path to open, or an error to show (straight away, or once the record is saved). */
  onAdd: (name: string, extra: string[]) => AddResult | Promise<AddResult>;
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [n, setN] = useState('');
  const [x, setX] = useState<string[]>(() => (extra ?? []).map(() => ''));
  const [busy, setBusy] = useState(false);
  const go = async () => {
    const name = n.trim();
    if (!name) {
      toast('Give it a name first', { warn: true });
      return;
    }
    if (busy) return;
    const bad = firstError((extra ?? []).map((f, i) => [f.l, f.kind, x[i]]));
    if (bad) {
      toast(bad, { warn: true });
      return;
    }
    setBusy(true);
    const r = await onAdd(
      name,
      x.map((v, i) => tidy(extra?.[i]?.kind, v)),
    );
    setBusy(false);
    if ('err' in r) {
      toast(r.err, { warn: true });
      return;
    }
    onClose();
    navigate(r.go);
    toast(`${name} added`);
  };
  return (
    <Modal
      open
      title={`Add ${one}`}
      onClose={onClose}
      bodyClass="ahb"
      style={{ maxWidth: 480 }}
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" disabled={busy} onClick={() => void go()}>
            <Icon name="check" />
            Add {one}
          </button>
        </>
      }
    >
      <div className="rcfg">
        <label className="rcf full">
          <span>{nameLabel}</span>
          <input className="in" value={n} onChange={(e) => setN(e.target.value)} autoFocus />
        </label>
        {(extra ?? []).map((f, i) => (
          <label className="rcf full" key={f.l}>
            <span>{f.l}</span>
            <input
              className="in"
              {...inputProps(f.kind)}
              value={x[i]}
              placeholder={f.ph}
              onChange={(e) => setX((a) => a.map((v, j) => (j === i ? clean(f.kind, e.target.value) : v)))}
            />
          </label>
        ))}
      </div>
      <p className="muted sm" style={{ margin: '12px 0 0' }}>
        You can fill in the rest on the next page.
      </p>
    </Modal>
  );
}

/** Paging under a record table: "1 to 20 of 31". */
export function RcPager({ pg, per, n, go }: { pg: number; per: number; n: number; go: (n: number) => void }) {
  const pages = Math.ceil(n / per) || 1;
  if (pages < 2) return null;
  return (
    <div className="rcpg">
      <button type="button" className="circ xs" disabled={!pg} aria-label="Previous page" onClick={() => go(pg - 1)}>
        ‹
      </button>
      <span className="num">
        {pg * per + 1} to {Math.min(n, pg * per + per)} of {n}
      </span>
      <button
        type="button"
        className="circ xs"
        disabled={pg >= pages - 1}
        aria-label="Next page"
        onClick={() => go(pg + 1)}
      >
        ›
      </button>
    </div>
  );
}
