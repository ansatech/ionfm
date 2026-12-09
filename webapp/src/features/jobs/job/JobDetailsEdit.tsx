import { Icon } from '../../../components/ui/Icon';
import { ClientSiteFields } from '../form/ClientSiteFields';
import { Field } from '../form/Field';
import { CategoryField, TypeField } from '../form/JobFields';
import { joinCategories, splitCategories } from '../form/jobFormMeta';
import type { JobDraft } from './jobDraft';

type Props = {
  draft: JobDraft;
  change: (patch: Partial<JobDraft>) => void;
  onDone: () => void;
};

/**
 * "Job details" form that replaces the job header while editing (the prototype's
 * jdedit / jobDetailsForm). Changes go into the draft and save with the page's Save.
 */
export function JobDetailsEdit({ draft, change, onDone }: Props) {
  const isQuote = draft.type === 'QUOTE';
  const done = () => {
    if (draft.siteId === null) return; // the Site field shows as required
    onDone();
  };
  return (
    <div className="jdedit">
      <div className="jdeh">
        <b>{isQuote ? 'Quote details' : 'Job details'}</b>
        <button type="button" className="btn sm go" onClick={done} disabled={draft.siteId === null}>
          <Icon name="check" />
          Done
        </button>
      </div>
      <div className="ng">
        <ClientSiteFields
          clientId={draft.clientId}
          siteId={draft.siteId}
          onChange={({ clientId, siteId }) => clientId !== null && change({ clientId, siteId })}
          missingSite={draft.siteId === null}
        />
        <Field label={isQuote ? 'Quote name' : 'Job name'}>
          <input
            className="in"
            value={draft.name}
            onChange={(e) => change({ name: e.target.value })}
            aria-label={isQuote ? 'Quote name' : 'Job name'}
          />
        </Field>
        {draft.type === 'QUOTE' ? (
          <TypeField value={draft.quoteFor} onChange={(quoteFor) => change({ quoteFor })} label="Quote type" />
        ) : (
          <TypeField value={draft.type} onChange={(type) => change({ type })} />
        )}
        {(isQuote ? draft.quoteFor : draft.type) !== 'SERVICE' && (
          <CategoryField
            value={splitCategories(draft.category)}
            onChange={(list) => change({ category: joinCategories(list) })}
          />
        )}
        <Field label="Client order no." hint="PO or WO">
          <input
            className="in"
            value={draft.orderRef === 'None' ? '' : draft.orderRef}
            onChange={(e) => change({ orderRef: e.target.value })}
            aria-label="Client order number"
          />
        </Field>
      </div>
    </div>
  );
}
