import { useMemo, useState, type KeyboardEvent } from 'react';
import { Dropdown } from '../../../components/ui/Dropdown';
import { Icon, type IconName } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/toastContext';
import { dmy, hm } from '../jobList';
import { ShowMail } from '../../mail/ShowMail';
import { useMockActs } from '../../../mock/invoiceMock';
import { useAddJobNote, type JobActivity } from './jobApi';

/**
 * Backend activity kinds mapped to the prototype's timeline classes and icons
 * (its AIC table). Unknown kinds fall back to a clock under "Changes".
 */
const KIND: Record<string, { cls: string; icon: IconName; group: Group }> = {
  note: { cls: 'note', icon: 'edit', group: 'notes' },
  status: { cls: 'stc', icon: 'swap', group: 'changes' },
  edit: { cls: 'edit', icon: 'edit', group: 'changes' },
  created: { cls: 'log', icon: 'inbox', group: 'changes' },
  visit: { cls: 'cal', icon: 'cal', group: 'visits' },
  pin: { cls: 'pin', icon: 'pin', group: 'visits' },
  van: { cls: 'pin', icon: 'van', group: 'visits' },
  doc: { cls: 'doc', icon: 'doc', group: 'changes' },
  po: { cls: 'po', icon: 'po', group: 'changes' },
  invoice: { cls: 'inv', icon: 'inv', group: 'changes' },
  mail: { cls: 'mail', icon: 'mail', group: 'changes' },
  material: { cls: 'inv', icon: 'stock', group: 'changes' },
  item: { cls: 'inv', icon: 'stock', group: 'changes' },
};

type Group = 'notes' | 'visits' | 'changes';
const kindOf = (k: string) => KIND[k] ?? { cls: k, icon: 'clock' as IconName, group: 'changes' as Group };

const PER_PAGE = 8;

const chevron = (d: string) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function JobActivityPanel({ jobId, activities: saved }: { jobId: number; activities: JobActivity[] }) {
  // Invoice activity and emails run on the in-browser mock for now (src/mock/invoiceMock.ts).
  const mockActs = useMockActs();
  const activities = useMemo(() => [...saved, ...mockActs.filter((a) => a.jobId === jobId).map((a) => ({ ...a, id: -a.id }))], [saved, mockActs, jobId]);
  const toast = useToast();
  const addNote = useAddJobNote();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<'all' | Group>('all');
  const [oldestFirst, setOldestFirst] = useState(false);
  const [mail, setMail] = useState<JobActivity | null>(null);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const dir = oldestFirst ? 1 : -1;
    return [...activities].sort((a, b) => (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir);
  }, [activities, oldestFirst]);
  const list = filter === 'all' ? sorted : sorted.filter((a) => kindOf(a.kind).group === filter);
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const current = Math.min(page, pages - 1);
  const shown = list.slice(current * PER_PAGE, (current + 1) * PER_PAGE);

  const count = (g: Group) => activities.filter((a) => kindOf(a.kind).group === g).length;
  const options = [
    { value: 'all', label: 'All activity', sub: `${activities.length} entries` },
    { value: 'notes', label: 'Notes', sub: `${count('notes')} entries` },
    { value: 'visits', label: 'Visits', sub: `${count('visits')} entries` },
    { value: 'changes', label: 'Changes', sub: `${count('changes')} entries` },
  ];

  const submit = () => {
    const message = text.trim();
    if (!message || addNote.isPending) return;
    addNote.mutate(
      { id: jobId, message },
      {
        onSuccess: () => {
          setText('');
          setPage(0);
          toast('Note added');
        },
        onError: (err) => toast(`Couldn't add the note: ${err.message}`, { warn: true }),
      },
    );
  };

  return (
    <section className="card njc jact">
      <div className="njch">
        <div>
          <h2>Activity</h2>
        </div>
      </div>
      <div className="jnote nbox">
        <textarea
          className="in"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Add a note for the office. Enter to add"
          aria-label="Add a note"
        />
        <button type="button" className="btn sm go" onClick={submit} disabled={!text.trim() || addNote.isPending}>
          Add note
        </button>
      </div>
      <div className="actbar">
        <Dropdown
          className="actdd"
          ariaLabel="Show activity"
          value={filter}
          onChange={(v) => {
            setFilter(v as typeof filter);
            setPage(0);
          }}
          options={options}
        />
        <button type="button" className="btn sm actsort" title="Change order" onClick={() => setOldestFirst((o) => !o)}>
          <Icon name="swap" />
          {oldestFirst ? 'Oldest' : 'Newest'}
        </button>
      </div>
      <ol className="tl">
        {shown.length ? (
          shown.map((a) => {
            const k = kindOf(a.kind);
            return (
              <li
                key={a.id}
                className={a.mailJson ? `${k.cls} amail` : k.cls}
                {...(a.mailJson
                  ? {
                      title: 'View the email',
                      tabIndex: 0,
                      onClick: () => setMail(a),
                      onKeyDown: (e: KeyboardEvent) => {
                        if (e.key === 'Enter') setMail(a);
                      },
                    }
                  : {})}
              >
                <span className="tli">
                  <Icon name={k.icon} />
                </span>
                <div>
                  <p>
                    {a.kind === 'note' ? (
                      <>
                        <b>Note</b> {a.message}
                      </>
                    ) : (
                      a.message
                    )}
                  </p>
                  <small>
                    {a.actorName}, {dmy(a.createdAt)} {hm(a.createdAt)}
                  </small>
                </div>
              </li>
            );
          })
        ) : (
          <li className="none">
            <p className="muted sm">Nothing here yet.</p>
          </li>
        )}
      </ol>
      {pages > 1 && (
        <div className="actpg">
          <button
            type="button"
            className="circ sm"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
            aria-label="Previous page"
          >
            {chevron('m15 6-6 6 6 6')}
          </button>
          <span>
            Page {current + 1} of {pages}
          </span>
          <button
            type="button"
            className="circ sm"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
            aria-label="Next page"
          >
            {chevron('m9 6 6 6-6 6')}
          </button>
        </div>
      )}
      {mail?.mailJson && (
        <ShowMail mail={mail.mailJson} who={mail.actorName} at={mail.createdAt} onClose={() => setMail(null)} />
      )}
    </section>
  );
}
