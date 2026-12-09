// ION look from the prototype: charcoal and lime on a faintly green grey ground.
export const C = {
  ground: '#EDEFEC',
  phone: '#F2F3EF',
  card: '#FFFFFF',
  soft: '#F5F6F3',
  line: '#E1E4DE',
  line2: '#ECEEE9',
  head: '#2F3133',
  ink: '#545454',
  muted: '#74786F',
  faint: '#A9ADA4',
  lime: '#8EC044',
  limeDeep: '#6E9C2B',
  limeInk: '#3F6614',
  limeSoft: '#EEF6E2',
  limeLine: '#CFE5AE',
  amber: '#E39B2D',
  amberSoft: '#FFF2DD',
  amberInk: '#8A5208',
  red: '#D64545',
  redSoft: '#FCEBEA',
  redInk: '#A92F2F',
  redLine: '#F2C4C1',
  blueSoft: '#E3EEF8',
  blueInk: '#24527F',
  blueLine: '#9BBDE3',
  toast: '#1F2420',
};

export const FONT = {
  400: 'PlusJakartaSans_400Regular',
  600: 'PlusJakartaSans_600SemiBold',
  700: 'PlusJakartaSans_700Bold',
  800: 'PlusJakartaSans_800ExtraBold',
} as const;

export type JobType = 'CALL' | 'SERVICE' | 'PROJECT' | 'INSTALL' | 'QUOTE';

export const TYPES: Record<string, { l: string; bg: string; fg: string }> = {
  CALL: { l: 'Call-out', bg: '#FDE9E4', fg: '#A8442E' },
  SERVICE: { l: 'PPM', bg: C.limeSoft, fg: C.limeInk },
  PROJECT: { l: 'Project', bg: '#DFF1EF', fg: '#1F6B66' },
  INSTALL: { l: 'Installation', bg: '#E4EEF8', fg: '#2F5E86' },
  QUOTE: { l: 'Quote', bg: C.amberSoft, fg: C.amberInk },
};

/** Visit outcome chip colours: dot, background, text. */
export const OUTC: Record<string, [string, string, string]> = {
  Booked: ['#3D7CC0', '#E3EEF8', '#24527F'],
  Travelling: ['#3D7CC0', '#E3EEF8', '#24527F'],
  'On site': ['#8EC044', '#EEF6E2', '#3F6614'],
  Completed: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  'Parts required': ['#E39B2D', '#FFF2DD', '#8A5208'],
  'Quote required': ['#7A62C2', '#F1EEFA', '#5D44A8'],
  'Follow-up required': ['#2F6FB0', '#E3EEF8', '#24527F'],
  'No access': ['#D64545', '#FCEBEA', '#A92F2F'],
};

/** Job statuses an engineer can finish a visit with (prototype AST). */
export const AST = ['Complete', 'End of day', 'Parts required', 'Quote required', 'Follow-up required', 'No access'];

export const STC: Record<string, string> = {
  Complete: '#2E9A5B',
  'End of day': '#3D7CC0',
  'Parts required': '#E39B2D',
  'Quote required': '#7A62C2',
  'Follow-up required': '#2F6FB0',
  'No access': '#D64545',
};
