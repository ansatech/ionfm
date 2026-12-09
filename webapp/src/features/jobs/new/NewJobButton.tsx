import { useNavigate } from 'react-router';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/toastContext';
import { newJobStore, type NewJobForm } from './newJobStore';

/**
 * Opens the New job form, filled in with `preset` (a client and site, say). If a new quote is already
 * being filled in, that form is kept and shown instead, as the prototype's openNewJob does.
 */
export function NewJobButton({ preset }: { preset?: Partial<NewJobForm> }) {
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn go"
      onClick={() => {
        if (!newJobStore.openJob()) toast('Finish or cancel the new quote first', { warn: true });
        else if (preset) newJobStore.update(preset);
        navigate('/jobs/new');
      }}
    >
      <Icon name="plus" />
      <span>New job</span>
    </button>
  );
}
