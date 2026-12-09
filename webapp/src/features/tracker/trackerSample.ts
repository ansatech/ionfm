/** The prototype's sample vans (RAM Tracking mock-up), as its tracker shows them. */
export type VanState = 'Moving' | 'Stopped' | 'Idling';
export type Van = {
  initials: string;
  name: string;
  reg: string;
  colour: string;
  where: string;
  state: VanState;
  mph?: number;
  ago: string;
  pin: { left: number; top: number };
};

export const STATE_COLOUR: Record<VanState, string> = { Moving: '#5E9B1F', Stopped: '#8A938A', Idling: '#E39B2D' };

export const VANS: Van[] = [
  {
    initials: 'JM',
    name: 'Joe Murphy',
    reg: 'DK70 RTV',
    colour: '#4E7A1C',
    where: 'M62, Junction 6, Huyton',
    state: 'Moving',
    mph: 54,
    ago: '1 min ago',
    pin: { left: 62, top: 38 },
  },
  {
    initials: 'KD',
    name: 'Kieran Doyle',
    reg: 'DK71 LKN',
    colour: '#4F7CA3',
    where: 'Church Alley, Liverpool L1',
    state: 'Stopped',
    ago: '3 min ago',
    pin: { left: 30, top: 52 },
  },
  {
    initials: 'RH',
    name: 'Ryan Hughes',
    reg: 'DK72 PXE',
    colour: '#B5672A',
    where: 'A580 East Lancashire Road',
    state: 'Moving',
    mph: 47,
    ago: '1 min ago',
    pin: { left: 70, top: 22 },
  },
  {
    initials: 'DP',
    name: 'Dan Pearson',
    reg: 'DK73 MHO',
    colour: '#7A62C2',
    where: 'Seaforth depot, L21',
    state: 'Idling',
    ago: '6 min ago',
    pin: { left: 22, top: 24 },
  },
  {
    initials: 'LS',
    name: 'Liam Shaw',
    reg: 'DK74 UJB',
    colour: '#545454',
    where: 'Croxteth Sports Centre, L11',
    state: 'Stopped',
    ago: '12 min ago',
    pin: { left: 52, top: 26 },
  },
  {
    initials: 'MC',
    name: 'Mark Collins',
    reg: 'DK75 WSA',
    colour: '#2F8F6B',
    where: 'ION yard, Bootle',
    state: 'Stopped',
    ago: '48 min ago',
    pin: { left: 26, top: 34 },
  },
  {
    initials: 'TB',
    name: 'Tom Bennett',
    reg: 'DK76 YCF',
    colour: '#C0504D',
    where: 'Wavertree Road, L7',
    state: 'Moving',
    mph: 22,
    ago: '2 min ago',
    pin: { left: 42, top: 58 },
  },
  {
    initials: 'SO',
    name: 'Sam Owens',
    reg: 'DK77 ZGD',
    colour: '#3B6FB6',
    where: 'Speke Boulevard, L24',
    state: 'Idling',
    ago: '4 min ago',
    pin: { left: 58, top: 78 },
  },
  {
    initials: 'AW',
    name: 'Adam Walsh',
    reg: 'DK78 RTV',
    colour: '#A07A1E',
    where: 'M62, Junction 6, Huyton',
    state: 'Moving',
    mph: 54,
    ago: '1 min ago',
    pin: { left: 62, top: 38 },
  },
];

export const MAP_LABELS = [
  { text: 'Liverpool', left: 28, top: 47 },
  { text: 'Huyton', left: 64, top: 33 },
  { text: 'Bootle', left: 18, top: 20 },
  { text: 'Speke', left: 56, top: 84 },
];
