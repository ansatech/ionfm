import { createElement } from 'react';
import { useSearchParams } from 'react-router';
import type { IconName } from '../../components/ui/Icon';
import { mutate } from '../pos/poData';
import type { MenuDef, PoUi } from '../pos/poUiContext';

export type RecTab = { key: string; label: string; icon: IconName; count?: number };

/** The current tab, from ?tab= in the address. */
export function useRecTab(tabs: RecTab[]) {
  const [params, setParams] = useSearchParams();
  const t = params.get('tab');
  const tab = tabs.some((x) => x.key === t) ? t! : 'details';
  return [tab, (k: string) => setParams(k === 'details' ? {} : { tab: k }, { replace: true })] as const;
}

/** The "more" menu on every record: export the details, archive or delete. */
export function moreMenu(
  ui: PoUi,
  one: string,
  name: string,
  details: Record<string, unknown>,
  used: boolean,
  onArchive: () => void,
  onDelete: () => void,
): MenuDef[] {
  return [
    {
      h: `Export ${one} details`,
      f: () => {
        const text = Object.entries(details)
          .filter(([, v]) => typeof v !== 'object')
          .map(([k, v]) => k + ': ' + v)
          .join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
        a.download = `${name}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 0);
        ui.toast('Details downloaded');
      },
    },
    {
      h: createElement('span', { style: { color: '#A92F2F' } }, `${used ? 'Archive' : 'Delete'} ${one}`),
      f: () =>
        ui.confirm({
          title: (used ? 'Archive ' : 'Delete ') + one,
          head: (used ? 'Archive ' : 'Delete ') + name + '?',
          body: used
            ? 'It has history, so it is kept and archived. It stops appearing in pickers.'
            : 'This removes it for good and cannot be undone.',
          btn: used ? 'Archive' : 'Delete',
          stack: true,
          fn: () => {
            if (used) {
              mutate(onArchive);
              ui.toast(`${name} has history, so it is archived, not deleted. It will stop appearing in pickers`);
            } else {
              mutate(onDelete);
              ui.toast('Deleted');
            }
          },
        }),
    },
  ];
}

/** "Saved" when a field is left changed, as the prototype's change event does. */
export function useSavedToast(toast: (m: string) => void) {
  return {
    onFocus: (e: { target: { value: string; dataset: DOMStringMap } }) => {
      e.target.dataset.was = e.target.value;
    },
    onBlur: (e: { target: { value: string; dataset: DOMStringMap } }) => {
      if (e.target.dataset.was !== undefined && e.target.dataset.was !== e.target.value) toast('Saved');
    },
  };
}
