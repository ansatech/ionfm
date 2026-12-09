import { createContext, useContext, type ReactNode } from 'react';
import type { MailAtt } from '../mail/mailTypes';

export type MenuDef = { h: ReactNode; f: () => void };
export type ConfirmDef = {
  title: string;
  head: string;
  body: string;
  btn: string;
  fn: () => void;
  /** 'keep': stacked buttons with Keep it; true: stacked with Cancel. */
  stack?: boolean | 'keep';
};
export type MailDef = {
  title: string;
  to: string;
  subject: string;
  body: string;
  atts: (string | MailAtt)[];
  /** Supplier whose contacts show under To. */
  sup?: string;
  fn?: string;
  /** What gets logged, given the address it went to. */
  log?: (to: string) => string;
  on?: () => void;
};
export type PoModal =
  | { k: 'query'; no: string }
  | { k: 'gen' }
  | { k: 'jobs' }
  | { k: 'sip' }
  | { k: 'snp' }
  | { k: 'ask'; no: string }
  | { k: 'doc'; no: string }
  | { k: 'email'; no: string }
  | { k: 'stale' }
  | { k: 'file'; name: string; sub: string; url: string; kind: string };

export type PoUi = {
  menu: (anchor: HTMLElement, items: (MenuDef | false | null | undefined)[], fit?: boolean) => void;
  confirm: (c: ConfirmDef) => void;
  mail: (m: MailDef) => void;
  open: (m: PoModal) => void;
  close: () => void;
  toast: (msg: string, warn?: boolean) => void;
  /** The centre confirmation with a way straight into the order (poDone). */
  done: (no: string, title: string, sub: string) => void;
};

export const PoUiContext = createContext<PoUi | null>(null);
export function usePoUi(): PoUi {
  const v = useContext(PoUiContext);
  if (!v) throw new Error('usePoUi outside PoUiProvider');
  return v;
}
