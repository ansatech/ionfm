import { Icon } from '../../components/ui/Icon';
import type { RecordContact } from '../clients/clientsApi';
import { roleWho } from './roles';
import { splitEmails } from './mailTypes';

/**
 * Contacts under the To field to tap in or out (the prototype's roleDecor): the main contact
 * for this kind of email first.
 */
export function RoleChips({
  contacts,
  fn,
  value,
  onChange,
  clientWord = true,
}: {
  contacts: RecordContact[];
  fn: string;
  value: string;
  onChange: (v: string) => void;
  clientWord?: boolean;
}) {
  const w = roleWho(contacts, fn);
  const cur = splitEmails(value).map((x) => x.toLowerCase());
  const lower = fn.toLowerCase();
  const chips = [
    ...(w.main ? [{ c: w.main, tag: `Main for ${lower}` }] : []),
    ...w.others.map((c) => ({ c, tag: `Also ${lower}` })),
    ...w.rest.map((c) => ({ c, tag: '' })),
  ].filter((x) => x.c.email);
  const toggle = (email: string) => {
    const list = splitEmails(value);
    const has = list.some((x) => x.toLowerCase() === email.toLowerCase());
    onChange((has ? list.filter((x) => x.toLowerCase() !== email.toLowerCase()) : [...list, email]).join(', '));
  };
  return (
    <div className="rolec">
      {chips.length ? (
        <>
          <small>{w.main ? '' : `No main contact set for ${lower}. `}Tap to add or remove</small>
          {chips.map(({ c, tag }) => {
            const on = cur.includes(c.email!.toLowerCase());
            return (
              <button
                key={c.id}
                type="button"
                className={on ? 'on' : undefined}
                title={c.email!}
                onClick={() => toggle(c.email!)}
              >
                <Icon name={on ? 'check' : 'plus'} />
                {c.name || c.email}
                {tag ? <span>{tag}</span> : c.role ? <span>{c.role}</span> : null}
              </button>
            );
          })}
        </>
      ) : (
        <small>No contacts with an email saved{clientWord ? ' for this client' : ''}.</small>
      )}
    </div>
  );
}
