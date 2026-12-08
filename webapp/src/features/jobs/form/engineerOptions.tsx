import { Avatar } from '../../../components/ui/Avatar';
import type { DropdownOption } from '../../../components/ui/Dropdown';
import type { EngineerOption } from '../types';

/** Active engineers, then subcontractors, with avatars, for an engineer picker. */
export function engineerOptions(engineers: EngineerOption[] | undefined): DropdownOption[] {
  const active = (engineers ?? []).filter((e) => e.isActive);
  const staff = active.filter((e) => !e.isSubcontractor);
  const subs = active.filter((e) => e.isSubcontractor);
  return [
    ...staff.map((e, i) => ({ e, group: i === 0 ? 'Engineers' : undefined })),
    ...subs.map((e, i) => ({ e, group: i === 0 ? 'Subcontractors' : undefined })),
  ].map(({ e, group }) => ({
    value: String(e.id),
    label: e.name,
    group,
    pre: <Avatar initials={e.code} color={e.avatarColor} size="sm" />,
  }));
}
