import { Icon } from '../../../components/ui/Icon';
import type { MenuItem } from '../../../components/ui/PopoverMenu';
import type { JobStatus } from '../../../types/api';
import { STATUSES, SUB_STATUS } from '../jobMeta';
import { StatusChip } from './StatusChip';

/** Menu entries for every status and sub-status, ticking the current one if given. */
export function statusMenuItems(
  onPick: (status: JobStatus, subStatus: string | null) => void,
  current?: { status: JobStatus; subStatus: string | null },
): MenuItem[] {
  return STATUSES.flatMap((s) => [
    {
      key: s.key,
      content: (
        <>
          <StatusChip status={s.key} />
          {current?.status === s.key && !current.subStatus && <Icon name="check" />}
        </>
      ),
      onSelect: () => onPick(s.key, null),
    },
    ...(s.subs ?? []).map((sub) => ({
      key: `${s.key}:${sub}`,
      content: (
        <>
          <span className="subi">
            <i style={{ background: SUB_STATUS[sub]?.c ?? s.c }} />
            {sub}
          </span>
          {current?.status === s.key && current.subStatus === sub && <Icon name="check" />}
        </>
      ),
      onSelect: () => onPick(s.key, sub),
    })),
  ]);
}
