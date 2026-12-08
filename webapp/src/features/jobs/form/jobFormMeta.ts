import type { JobType } from '../../../types/api';
import type { SiteRow } from './formApi';

export type FormJobType = Exclude<JobType, 'QUOTE'>;

/** Categories grouped by trade, from the prototype's CATGROUPS. */
export const CATEGORY_GROUPS: [string, string[]][] = [
  ['Fire', ['Fire alarm', 'Fire extinguishers', 'Fire doors', 'Emergency lighting', 'AOVs']],
  ['Electrical', ['Electrical', 'Electrical testing', 'PAT testing']],
  [
    'Doors, shutters and gates',
    [
      'Roller shutters',
      'Industrial doors',
      'Automatic doors',
      'Power-operated doors',
      'Automatic gates',
      'Automatic barriers',
    ],
  ],
  ['Security', ['Intruder alarm', 'CCTV', 'Access control']],
];

/** A job stores several categories as one string, comma separated (as the prototype's jobCats). */
export const splitCategories = (c: string | null | undefined) =>
  String(c ?? '')
    .split(', ')
    .filter(Boolean);
export const joinCategories = (list: string[]) => list.join(', ');

export const siteText = (s: Pick<SiteRow, 'address' | 'postcode'>) =>
  [s.address, s.postcode].filter(Boolean).join(', ');
