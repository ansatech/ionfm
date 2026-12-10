import { useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { clean, fieldError, inputProps, tidy, type FieldKind } from '../../lib/fieldRules';
import { Dpk } from '../pos/PoForm';
import { dmy } from '../pos/poData';
import { usePoUi } from '../pos/poUiContext';
import { MAX_DOC_BYTES, readAsDataUrl } from '../records/documentsApi';
import { RecordCard, RecordChoice, RecordText } from '../records/RecordParts';
import {
  usePeopleContactMutations,
  usePeopleContacts,
  usePeopleDocMutations,
  usePeopleDocs,
  openDoc,
  type PeopleContact,
  type PeopleDoc,
  type PeopleEntity,
} from './peopleApi';

/* The staff and subcontractor pages' fields, documents and contacts, saved to the API (the prototype's
   rcF, rcDocs, rcDocCell and rcContacts). */

/** A text field that saves when you leave it. With `num`, it saves a number. */
export function TextF({
  l,
  value,
  onSave,
  full,
  area,
  rows,
  ph,
  num,
  numeric,
  pre,
  hint,
  required,
  kind,
}: {
  l: string;
  value: string | number | null | undefined;
  onSave: (v: string) => void;
  full?: boolean;
  area?: boolean;
  rows?: number;
  ph?: string;
  /** Numbers font. */
  num?: boolean;
  /** Only numbers are accepted. */
  numeric?: boolean;
  pre?: string;
  hint?: string;
  required?: boolean;
  /** What the field holds (lib/fieldRules). `numeric` without a kind means a decimal number. */
  kind?: FieldKind;
}) {
  return (
    <RecordText
      label={l}
      hint={hint}
      full={full}
      value={value ?? null}
      area={area}
      rows={rows}
      placeholder={ph}
      num={num}
      prefix={pre}
      required={required}
      kind={kind ?? (numeric ? 'decimal' : undefined)}
      onSave={onSave}
    />
  );
}

/** A date on the app-style picker that saves when picked (rcF type date). */
export function DateF({
  l,
  value,
  onSave,
  full,
}: {
  l: string;
  value: string | null | undefined;
  onSave: (v: string) => void;
  full?: boolean;
}) {
  return (
    <div className={full ? 'rcf full' : 'rcf '}>
      <span>{l}</span>
      <Dpk value={value ?? ''} onChange={(v) => v !== (value ?? '') && onSave(v)} />
    </div>
  );
}

/** A choice from a short list that saves straight away (rcF opts). */
export function ChoiceF({
  l,
  value,
  opts,
  onSave,
  full,
}: {
  l: string;
  value: string | null | undefined;
  opts: string[];
  onSave: (v: string) => void;
  full?: boolean;
}) {
  return (
    <RecordChoice
      label={l}
      full={full}
      value={value ?? ''}
      options={opts.map((x) => ({ value: x, label: x }))}
      onSave={onSave}
    />
  );
}

/** Read the picked files and add them; files over 10 MB are refused. Returns how many were added. */
async function uploadAll(
  files: File[],
  add: (f: File, dataUrl: string) => Promise<unknown>,
  toast: (m: string, warn?: boolean) => void,
) {
  const big = files.filter((f) => f.size > MAX_DOC_BYTES);
  if (big.length) toast(`${big.map((f) => f.name).join(', ')} is over 10 MB, so it wasn't added`, true);
  let n = 0;
  for (const f of files.filter((x) => x.size <= MAX_DOC_BYTES)) {
    try {
      await add(f, await readAsDataUrl(f));
      n++;
    } catch (e) {
      toast(`Couldn't add ${f.name}: ${(e as Error).message}`, true);
    }
  }
  return n;
}

/** A document's name that renames it when you leave the box. */
function DocName({ d, onSave }: { d: PeopleDoc; onSave: (v: string) => void }) {
  const [t, setT] = useState(d.name);
  return (
    <input
      className="sidn"
      value={t}
      aria-label="Document name"
      title="Click to rename"
      onChange={(e) => setT(e.target.value)}
      onBlur={() => {
        const n = t.trim();
        if (!n) setT(d.name);
        else if (n !== d.name) onSave(n);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

/** Files kept against a member of staff or a subcontractor (the prototype's final rcDocs). */
export function PeopleDocList({
  type,
  id,
  category = 'doc',
  title = 'Documents',
  hint,
  toggle,
  expiry,
}: {
  type: PeopleEntity;
  id: number;
  /** Which of the record's files: doc or vehicle. */
  category?: string;
  title?: string;
  hint: string;
  /** The switch's label, or none. */
  toggle?: string;
  /** Show an expiry date picker on each file. */
  expiry?: boolean;
}) {
  const ui = usePoUi();
  const q = usePeopleDocs(type, id);
  const { add, update, remove } = usePeopleDocMutations(type, id);
  const [busy, setBusy] = useState(false);
  const list = (q.data ?? []).filter((d) => d.category === category);
  const fail = (what: string) => (e: Error) => ui.toast(`Couldn't ${what}: ${e.message}`, true);
  return (
    <RecordCard
      title={title}
      hint={hint}
      action={
        <label className={busy ? 'btn sm go dis' : 'btn sm go'}>
          <Icon name="plus" />
          {busy ? 'Uploading…' : 'Upload'}
          <input
            type="file"
            hidden
            multiple
            disabled={busy}
            onChange={async (e) => {
              const fs = [...(e.target.files ?? [])];
              e.target.value = '';
              if (!fs.length) return;
              setBusy(true);
              const n = await uploadAll(
                fs,
                (f, dataUrl) =>
                  add.mutateAsync({ name: f.name, category, mimeType: f.type || undefined, dataUrl, visibleToEngineers: false }),
                ui.toast,
              );
              setBusy(false);
              if (n) ui.toast(`${n} document${n > 1 ? 's' : ''} added`);
            }}
          />
        </label>
      }
    >
      {q.isPending ? (
        <div className="docsempty">Loading…</div>
      ) : q.isError ? (
        <div className="docsempty">Couldn&rsquo;t load the documents: {q.error.message}</div>
      ) : list.length ? (
        <div className="rcdl">
          {list.map((d) => (
            <div className="rcd" key={d.id}>
              <span className="dicon xs">
                <Icon name="doc" />
              </span>
              <div className="grow">
                <DocName
                  d={d}
                  onSave={(name) => update.mutate({ docId: d.id, patch: { name } }, { onError: fail('rename it') })}
                />
                <small>
                  Added {dmy(d.createdAt)}
                  {d.expiresAt ? `, expires ${dmy(d.expiresAt)}` : ''}
                </small>
              </div>
              {expiry && (
                <span title="Expires" style={{ width: 150, flex: "none" }}>
                  <Dpk
                    value={d.expiresAt ? d.expiresAt.slice(0, 10) : ''}
                    onChange={(v) =>
                      update.mutate(
                        { docId: d.id, patch: { expiresAt: v ? v + 'T12:00:00.000Z' : null } },
                        { onError: fail('save the date') },
                      )
                    }
                  />
                </span>
              )}
              {toggle && (
                <label className="rctg">
                  <input
                    type="checkbox"
                    checked={d.visibleToEngineers}
                    onChange={(e) => {
                      const on = e.target.checked;
                      update.mutate(
                        { docId: d.id, patch: { visibleToEngineers: on } },
                        {
                          onSuccess: () => ui.toast(on ? 'Engineers can see this document' : 'Hidden from engineers'),
                          onError: fail('save it'),
                        },
                      );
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
                disabled={!d.dataUrl}
                onClick={() => void openDoc(d)}
              >
                <Icon name="eye" />
              </button>
              <button
                type="button"
                className="circ sm"
                aria-label={`Remove ${d.name}`}
                onClick={() =>
                  ui.confirm({
                    title: 'Delete this file?',
                    head: d.name,
                    body: "Are you sure you want to delete it? This can't be undone.",
                    btn: 'Delete',
                    fn: () =>
                      remove.mutate(d.id, {
                        onSuccess: () => ui.toast(`${d.name} removed`),
                        onError: fail('remove it'),
                      }),
                  })
                }
              >
                <Icon name="x" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="docsempty">No documents yet.</div>
      )}
    </RecordCard>
  );
}

const cut = (s: string) => (s.length > 25 ? s.slice(0, 24) + '…' : s);

/** The Documents cell on a licence or piece of kit (rcDocCell): its files are records with category `cat`. */
export function FileCell({ id, cat, what }: { id: number; cat: string; what: string }) {
  const ui = usePoUi();
  const q = usePeopleDocs('engineer', id);
  const { add, remove } = usePeopleDocMutations('engineer', id);
  const L = (q.data ?? []).filter((d) => d.category === cat);
  const del = (d: PeopleDoc) =>
    ui.confirm({
      title: 'Delete this file?',
      head: d.name,
      body: "Are you sure you want to delete it? This can't be undone.",
      btn: 'Delete',
      fn: () =>
        remove.mutate(d.id, {
          onSuccess: () => ui.toast(`${d.name} removed`),
          onError: (e) => ui.toast(`Couldn't remove it: ${e.message}`, true),
        }),
    });
  const up = (
    <label className={L.length ? 'circ sm' : 'btn sm'} title="Upload a document">
      <Icon name="plus" />
      {L.length ? '' : 'Upload'}
      <input
        type="file"
        hidden
        multiple
        aria-label={`Upload a document for ${what}`}
        onChange={async (ev) => {
          const fs = [...(ev.target.files ?? [])];
          ev.target.value = '';
          if (!fs.length) return;
          const n = await uploadAll(
            fs,
            (f, dataUrl) => add.mutateAsync({ name: f.name, category: cat, mimeType: f.type || undefined, dataUrl }),
            ui.toast,
          );
          if (n) ui.toast(n > 1 ? `${n} files added` : `${fs[0].name} added`);
        }}
      />
    </label>
  );
  if (L.length === 1)
    return (
      <div className="rcdc">
        <span className="rcd1">
          <button type="button" className="rcd1n" title={`Open ${L[0].name}`} onClick={() => void openDoc(L[0])}>
            <Icon name="doc" />
            {cut(L[0].name)}
          </button>
          <button
            type="button"
            className="rcd1x"
            title="Delete this file"
            aria-label={`Remove ${L[0].name}`}
            onClick={() => del(L[0])}
          >
            <Icon name="x" />
          </button>
        </span>
        {up}
      </div>
    );
  return (
    <div className="rcdc">
      {L.length > 0 && (
        <button
          type="button"
          className="btn sm rcdb"
          title={L.map((d) => d.name).join(', ')}
          onClick={(ev) =>
            ui.menu(
              ev.currentTarget,
              L.map((d) => ({
                h: (
                  <span className="vfmi rcdmi" style={{ minWidth: 226 }}>
                    <Icon name="doc" />
                    <span className="grow">{d.name}</span>
                    <span
                      className="rcdmx"
                      role="button"
                      title="Delete this file"
                      aria-label={`Delete ${d.name}`}
                      onClick={(x) => {
                        x.stopPropagation();
                        del(d);
                      }}
                    >
                      <Icon name="x" />
                    </span>
                  </span>
                ),
                f: () => void openDoc(d),
              })),
            )
          }
        >
          <Icon name="doc" />
          {L.length} files
          <Icon name="chev" />
        </button>
      )}
      {up}
    </div>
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

/** A contact's text box that saves when you leave it. */
function CxIn({
  value,
  label,
  num,
  onSave,
  kind,
}: {
  value: string | null;
  label: string;
  num?: boolean;
  onSave: (v: string) => void;
  kind?: FieldKind;
}) {
  const ui = usePoUi();
  const [t, setT] = useState(value ?? '');
  return (
    <input
      className={num ? 'in num' : 'in'}
      {...inputProps(kind)}
      value={t}
      placeholder={label}
      aria-label={label}
      onChange={(e) => setT(clean(kind, e.target.value))}
      onBlur={() => {
        const bad = fieldError(label, kind, t);
        if (bad) {
          ui.toast(bad, true);
          setT(value ?? '');
          return;
        }
        const v = tidy(kind, t);
        setT(v);
        if (v !== (value ?? '')) onSave(v);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

const fnsOf = (c: PeopleContact) => (Array.isArray(c.functionsJson) ? c.functionsJson : []);
const mainOf = (c: PeopleContact) => c.mainForJson ?? {};

/** Contacts as cards with the emails each one gets (the prototype's final rcContacts). */
export function PeopleContactCards({
  type,
  id,
  fns,
  onFirstName,
}: {
  type: PeopleEntity;
  id: number;
  fns: string[];
  /** Called when the first contact's name changes. */
  onFirstName?: (v: string) => void;
}) {
  const ui = usePoUi();
  const box = useRef<HTMLDivElement>(null);
  const q = usePeopleContacts(type, id);
  const { add, update, remove } = usePeopleContactMutations(type, id);
  const list = q.data ?? [];
  const fail = (what: string) => (e: Error) => ui.toast(`Couldn't ${what}: ${e.message}`, true);
  const save = (c: PeopleContact, patch: Partial<Omit<PeopleContact, 'id'>>, i: number) =>
    update.mutate(
      { contactId: c.id, patch },
      {
        onSuccess: () => {
          ui.toast('Saved');
          if (i === 0 && patch.name !== undefined) onFirstName?.(patch.name ?? '');
        },
        onError: fail('save the contact'),
      },
    );
  /** The main contact for an email kind: the one marked, or the first who gets it (rcMainFix). */
  const mainFor = (f: string) => {
    const on = list.filter((c) => fnsOf(c).includes(f));
    return on.find((c) => mainOf(c)[f]) ?? on[0];
  };
  return (
    <RecordCard
      title="Contacts"
      action={
        <button
          type="button"
          className="btn sm go"
          onClick={() =>
            add.mutate(
              { name: '', functionsJson: [] },
              {
                onSuccess: () =>
                  setTimeout(() => {
                    const a = box.current?.querySelectorAll<HTMLInputElement>('input[aria-label="Name"]');
                    a?.[a.length - 1]?.focus();
                  }, 60),
                onError: fail('add a contact'),
              },
            )
          }
        >
          <Icon name="plus" />
          Add contact
        </button>
      }
    >
      {q.isPending ? (
        <div className="docsempty">Loading…</div>
      ) : q.isError ? (
        <div className="docsempty">Couldn&rsquo;t load the contacts: {q.error.message}</div>
      ) : list.length ? (
        <div className="cx" ref={box}>
          {list.map((c, i) => (
            <div className="cxr" key={c.id}>
              <span className="av cxa">{ini(c.name)}</span>
              <div className="cxm">
                <div className="cxf">
                  <CxIn value={c.name} label="Name" onSave={(v) => save(c, { name: v }, i)} />
                  <CxIn value={c.role} label="Job title" onSave={(v) => save(c, { role: v || null }, i)} />
                  <CxIn value={c.email} label="Email" kind="email" onSave={(v) => save(c, { email: v || null }, i)} />
                  <CxIn value={c.phone} label="Phone" num kind="phone" onSave={(v) => save(c, { phone: v || null }, i)} />
                </div>
                <div className="cxg">
                  <small>Gets</small>
                  {fns.map((f) => {
                    const on = fnsOf(c).includes(f);
                    const mn = on && mainFor(f)?.id === c.id;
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
                              ev.currentTarget.blur();
                              update.mutate(
                                {
                                  contactId: c.id,
                                  patch: {
                                    functionsJson: on ? fnsOf(c).filter((x) => x !== f) : [...fnsOf(c), f],
                                    ...(on && mainOf(c)[f] ? { mainForJson: { ...mainOf(c), [f]: false } } : {}),
                                  },
                                },
                                {
                                  onSuccess: () =>
                                    ui.toast(
                                      on
                                        ? `${c.name || 'Contact'} no longer gets ${f.toLowerCase()}`
                                        : `${c.name || 'Contact'} will get ${f.toLowerCase()}`,
                                    ),
                                  onError: fail('save the contact'),
                                },
                              );
                            }}
                          />
                          {on && <Icon name="check" />}
                          {f}
                        </label>
                        {mn && list.filter((x) => fnsOf(x).includes(f)).length > 1 && (
                          <i title="Main contact. Emails go to them first">Main</i>
                        )}
                        {on && !mn && (
                          <button
                            type="button"
                            title={`Make ${who} the main contact for ${f.toLowerCase()}`}
                            onClick={() =>
                              update.mutate(
                                { contactId: c.id, patch: { mainForJson: { ...mainOf(c), [f]: true } } },
                                { onError: fail('save the contact') },
                              )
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
                onClick={() =>
                  remove.mutate(c.id, {
                    onSuccess: () => ui.toast(`${c.name || 'Contact'} removed`),
                    onError: fail('remove the contact'),
                  })
                }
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
