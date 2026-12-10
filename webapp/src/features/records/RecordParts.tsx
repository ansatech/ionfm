import { useState, type ReactNode } from 'react';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { clean, fieldError, inputProps, tidy, type FieldKind } from '../../lib/fieldRules';
import { useContactMutations, useContacts, type RecordContact, type RecordEntity } from '../clients/clientsApi';
import { CONTACT_ROLES, mainFor, roles } from './contactRoles';

/** A titled card on a record page (the prototype's rcCard). */
export function RecordCard({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card njc rcc">
      <div className="njch">
        <div>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
        {action && (
          <>
            <span className="grow" />
            {action}
          </>
        )}
      </div>
      {children}
    </section>
  );
}

type FieldBase = { label: string; hint?: string; full?: boolean };

/**
 * A text field that saves when you leave it (the prototype's rcF). `onSave` gets the trimmed text,
 * or null when it was cleared and `nullable` is set.
 */
export function RecordText({
  label,
  hint,
  full,
  value,
  onSave,
  area,
  rows,
  placeholder,
  num,
  prefix,
  type = 'text',
  required,
  kind,
}: FieldBase & {
  value: string | number | null;
  onSave: (v: string) => void;
  area?: boolean;
  rows?: number;
  placeholder?: string;
  num?: boolean;
  prefix?: string;
  type?: 'text' | 'email' | 'tel' | 'url';
  required?: boolean;
  /** What the field holds: limits typing, checks before saving and tidies the value (lib/fieldRules). */
  kind?: FieldKind;
}) {
  const shown = value === null || value === undefined ? '' : String(value);
  return (
    <TextBody
      key={shown}
      shown={shown}
      label={label}
      hint={hint}
      full={full}
      onSave={onSave}
      area={area}
      rows={rows}
      placeholder={placeholder}
      num={num}
      prefix={prefix}
      type={type}
      required={required}
      kind={kind}
    />
  );
}

function TextBody({
  shown,
  label,
  hint,
  full,
  onSave,
  area,
  rows,
  placeholder,
  num,
  prefix,
  type,
  required,
  kind,
}: FieldBase & {
  shown: string;
  onSave: (v: string) => void;
  area?: boolean;
  rows?: number;
  placeholder?: string;
  num?: boolean;
  prefix?: string;
  type: string;
  required?: boolean;
  kind?: FieldKind;
}) {
  const toast = useToast();
  const [text, setText] = useState(shown);
  const commit = () => {
    const t = text.trim();
    if (t === shown.trim()) return;
    if (required && !t) {
      toast(`${label} can't be empty`, { warn: true });
      setText(shown);
      return;
    }
    const bad = fieldError(label, kind, t);
    if (bad) {
      toast(bad, { warn: true });
      setText(shown);
      return;
    }
    const v = tidy(kind, t);
    setText(v);
    if (v !== shown.trim()) onSave(v);
  };
  const common = {
    className: num ? 'in num' : 'in',
    value: text,
    placeholder,
    'aria-label': label,
    onChange: (e: { target: { value: string } }) => setText(clean(kind, e.target.value)),
    onBlur: commit,
  };
  const kp = inputProps(kind);
  const input = area ? (
    <textarea {...common} rows={rows ?? 3} />
  ) : (
    <input
      {...common}
      type={kp.type ?? type}
      inputMode={kp.inputMode ?? (num ? 'decimal' : undefined)}
      maxLength={kp.maxLength}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setText(shown);
      }}
    />
  );
  return (
    <label className={full ? 'rcf full' : 'rcf'}>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      {prefix ? (
        <span className="rcpre">
          <i>{prefix}</i>
          {input}
        </span>
      ) : (
        input
      )}
    </label>
  );
}

/** A choice that saves straight away. The current value is kept in the list even if it is not a standard one. */
export function RecordChoice({
  label,
  hint,
  full,
  value,
  options,
  onSave,
}: FieldBase & {
  value: string;
  options: { value: string; label: string }[];
  onSave: (v: string) => void;
}) {
  const list = options.some((o) => o.value === value) ? options : [{ value, label: value }, ...options];
  return (
    <div className={full ? 'rcf full' : 'rcf'}>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <Dropdown value={value} onChange={(v) => v !== value && onSave(v)} options={list} ariaLabel={label} />
    </div>
  );
}

/** An on/off switch that saves straight away (the prototype's rctg). */
export function RecordToggle({
  label,
  checked,
  onSave,
}: {
  label: string;
  checked: boolean;
  onSave: (v: boolean) => void;
}) {
  return (
    <label className="rctg full">
      <input type="checkbox" checked={checked} onChange={(e) => onSave(e.target.checked)} />
      <i />
      <span>{label}</span>
    </label>
  );
}

export const SavedNote = ({ text = 'Changes save as you go.' }: { text?: string }) => (
  <p className="rcsaved">
    <Icon name="check" />
    {text}
  </p>
);

/* ---------- contacts ---------- */

const CONTACT_HINT: Record<RecordEntity, string> = {
  client: 'Who deals with what at this client.',
  site: 'Who to ring on site, and who gets copied on reports for this site.',
};

function ContactCell({
  value,
  label,
  num,
  onSave,
  kind,
}: {
  value: string | null;
  label: string;
  num?: boolean;
  onSave: (v: string | null) => void;
  kind?: FieldKind;
}) {
  const shown = value ?? '';
  return <ContactInput key={shown} shown={shown} label={label} num={num} onSave={onSave} kind={kind} />;
}

function ContactInput({
  shown,
  label,
  num,
  onSave,
  kind,
}: {
  shown: string;
  label: string;
  num?: boolean;
  onSave: (v: string | null) => void;
  kind?: FieldKind;
}) {
  const toast = useToast();
  const [text, setText] = useState(shown);
  return (
    <input
      className={num ? 'in num' : 'in'}
      {...inputProps(kind)}
      value={text}
      aria-label={label}
      onChange={(e) => setText(clean(kind, e.target.value))}
      onBlur={() => {
        const bad = fieldError(label, kind, text);
        if (bad) {
          toast(bad, { warn: true });
          setText(shown);
          return;
        }
        const v = tidy(kind, text);
        setText(v);
        if (v !== shown) onSave(v || null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

/** Contacts with the kinds of email each one gets, and who is main for each (the prototype's rcContacts). */
export function ContactsCard({ type, id }: { type: RecordEntity; id: number }) {
  const toast = useToast();
  const q = useContacts(type, id);
  const { add, update, remove } = useContactMutations(type, id);
  const list = q.data ?? [];
  const FN = CONTACT_ROLES[type];
  const fail = (what: string) => (e: Error) => toast(`Couldn't ${what}: ${e.message}`, { warn: true });
  const save = (c: RecordContact, patch: Partial<Omit<RecordContact, 'id'>>) =>
    update.mutate({ contactId: c.id, patch }, { onError: fail('save the contact') });

  const toggleRole = (c: RecordContact, role: string) => {
    const has = roles(c).includes(role);
    const functionsJson = has ? roles(c).filter((r) => r !== role) : [...roles(c), role];
    save(c, {
      functionsJson,
      ...(has && c.mainForJson?.[role] ? { mainForJson: { ...c.mainForJson, [role]: false } } : {}),
    });
  };

  const body = q.isPending ? (
    <div className="docsempty">Loading contacts…</div>
  ) : q.isError ? (
    <div className="docsempty">Couldn&rsquo;t load the contacts: {q.error.message}</div>
  ) : !list.length ? (
    <div className="docsempty">No contacts yet.</div>
  ) : (
    <>
      <div className="tw">
        <table className="rct rcct">
          <thead>
            <tr>
              <th style={{ width: '16%' }}>Name</th>
              <th style={{ width: '13%' }}>Job title</th>
              <th style={{ width: '20%' }}>Email</th>
              <th style={{ width: '12%' }}>Phone</th>
              {FN.map((f) => (
                <th key={f} className="c">
                  {f}
                </th>
              ))}
              <th style={{ width: 58 }} />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} data-contact={c.id}>
                <td>
                  <ContactCell
                    value={c.name}
                    label="Name"
                    onSave={(v) => (v ? save(c, { name: v }) : toast('A contact needs a name', { warn: true }))}
                  />
                </td>
                <td>
                  <ContactCell value={c.role} label="Job title" onSave={(v) => save(c, { role: v })} />
                </td>
                <td>
                  <ContactCell value={c.email} label="Email" kind="email" onSave={(v) => save(c, { email: v })} />
                </td>
                <td>
                  <ContactCell value={c.phone} label="Phone" num kind="phone" onSave={(v) => save(c, { phone: v })} />
                </td>
                {FN.map((f) => {
                  const on = roles(c).includes(f);
                  const isMain = on && mainFor(list, f)?.id === c.id;
                  return (
                    <td key={f} className="c">
                      <span className="rcrole2">
                        <label className="ack">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleRole(c, f)}
                            aria-label={`${f} for ${c.name}`}
                          />
                          <span className="bx">
                            <Icon name="check" />
                          </span>
                        </label>
                        {on ? (
                          isMain ? (
                            <span
                              className="rcmn on"
                              title={`${c.name} is the main contact for ${f.toLowerCase()}. Emails go to them first`}
                            >
                              Main
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="rcmn"
                              title={`Make ${c.name} the main contact for ${f.toLowerCase()}`}
                              onClick={() => save(c, { mainForJson: { ...(c.mainForJson ?? {}), [f]: true } })}
                            >
                              Set as main
                            </button>
                          )
                        ) : (
                          <span className="rcmn ph" />
                        )}
                      </span>
                    </td>
                  );
                })}
                <td className="r">
                  <button
                    type="button"
                    className="circ sm"
                    aria-label={`Remove ${c.name}`}
                    onClick={() => {
                      if (!window.confirm(`Remove ${c.name} from the contacts?`)) return;
                      remove.mutate(c.id, {
                        onSuccess: () => toast('Contact removed'),
                        onError: fail('remove the contact'),
                      });
                    }}
                  >
                    <Icon name="x" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rcfnt">
        <b>Who gets what</b>
        <span>
          Tick who gets each kind of email. One person in each column is the <i className="rcmn on">Main</i> contact:
          emails go to them first, and anyone else ticked can be added in one click.
        </span>
      </div>
      <div className="rcfnw rcfn2">
        {FN.map((f) => {
          const who = list.filter((c) => roles(c).includes(f));
          const main = mainFor(list, f);
          const rest = who.filter((c) => c !== main);
          const nm = (c: RecordContact) => c.name + (type !== 'site' && !c.email ? ' (no email saved)' : '');
          const bad = type !== 'site' && who.some((c) => !c.email);
          return (
            <div key={f} className={who.length && !bad ? 'rcfc' : 'rcfc none'} data-role={f}>
              <b>{f}</b>
              {main ? (
                <>
                  <span>
                    <i className="rcmn on">Main</i>
                    {nm(main)}
                  </span>
                  {rest.length > 0 && <small>Also: {rest.map(nm).join(', ')}</small>}
                </>
              ) : (
                <span>No one ticked</span>
              )}
            </div>
          );
        })}
      </div>
    </>
  );

  return (
    <RecordCard
      title="Contacts"
      hint={CONTACT_HINT[type]}
      action={
        <button
          type="button"
          className="btn sm go"
          disabled={add.isPending}
          onClick={() => {
            const name = window.prompt('Name of the new contact')?.trim();
            if (!name) return;
            add.mutate(
              { name, functionsJson: list.length ? [] : FN },
              { onSuccess: () => toast(`${name} added`), onError: fail('add the contact') },
            );
          }}
        >
          <Icon name="plus" />
          Add contact
        </button>
      }
    >
      {body}
    </RecordCard>
  );
}
