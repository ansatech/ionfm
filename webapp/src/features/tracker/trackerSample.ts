/** Vans for the tracker. The sample vans have been removed until RAM Tracking is connected. */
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

export const VANS: Van[] = [];

export const MAP_LABELS = [
  { text: 'Liverpool', left: 28, top: 47 },
  { text: 'Huyton', left: 64, top: 33 },
  { text: 'Bootle', left: 18, top: 20 },
  { text: 'Speke', left: 56, top: 84 },
];
