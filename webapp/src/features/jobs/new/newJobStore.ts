import { useSyncExternalStore } from 'react';
import type { FormJobType } from '../form/jobFormMeta';
import { woFiles, type WoDoc } from './worksOrder';

/** The New job form while it is being filled in (the prototype's NJ). */
export type NewJobForm = {
  /** A new quote rather than a job. `type` is then the kind of job the quote is for. */
  quote: boolean;
  clientId: number | null;
  siteId: number | null;
  name: string;
  type: FormJobType;
  categories: string[];
  orderRef: string;
  quoted: string;
  description: string;
  notes: string;
  engineerNoteImportant: boolean;
  internalNotes: string;
  priority: number;
  /** A target the user picked; null follows the priority. */
  target: string | null;
  /** Planned call-outs only: whether to set a target at all. */
  planTarget: boolean;
  rams: boolean;
  visit: { engineerIds: number[]; date: string; start: string; end: string };
  /** The client's own priority wording, from the works order. */
  clientPriority: string;
  /** The works order the form was filled from, shown beside it. */
  woDoc: WoDoc | null;
  /** Fields filled from the works order and not changed since (the prototype's NJ.filled). */
  filled: string[];
  /** The Inbox email this job or quote is being made from. */
  fromInbox: number | null;
};

export const emptyNewJob = (): NewJobForm => ({
  quote: false,
  clientId: null,
  siteId: null,
  name: '',
  type: 'CALL',
  categories: [],
  orderRef: '',
  quoted: '',
  description: '',
  notes: '',
  engineerNoteImportant: false,
  internalNotes: '',
  priority: 3,
  target: null,
  planTarget: false,
  rams: false,
  visit: { engineerIds: [], date: '', start: '09:00', end: '11:00' },
  clientPriority: '',
  woDoc: null,
  filled: [],
  fromInbox: null,
});

const STORAGE_KEY = 'ionfm.newJob';

function load(): NewJobForm | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    // Merge over the defaults so a form saved by an older build still has every field.
    if (raw) return { ...emptyNewJob(), ...(JSON.parse(raw) as Partial<NewJobForm>) };
  } catch {
    // Corrupt or unavailable storage: no form open.
  }
  return null;
}

let state: NewJobForm | null = load();
const listeners = new Set<() => void>();

function set(next: NewJobForm | null) {
  state = next;
  try {
    if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage full or blocked: the form still works for this page load.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The open New job form, or null when there is none. */
export function useNewJob(): NewJobForm | null {
  return useSyncExternalStore(subscribe, () => state);
}

export const newJobStore = {
  /** The form as it is now, outside React (after an await, say). */
  current(): NewJobForm | null {
    return state;
  },
  /** Start a form if none is open. */
  open() {
    if (!state) set(emptyNewJob());
  },
  /**
   * Start a new job (the prototype's openNewJob). An empty quote form becomes a job form; a quote form
   * with something in it stays, and this returns false.
   */
  openJob(): boolean {
    if (state && !state.quote) return true;
    if (state && isStarted(state)) return false;
    set(emptyNewJob());
    return true;
  },
  /**
   * Start a new quote (the prototype's openNewQuote). An empty job form becomes a quote form; a job form
   * with something in it stays, and this returns false.
   */
  openQuote(): boolean {
    if (state?.quote) return true;
    if (state && isStarted(state)) return false;
    set({ ...emptyNewJob(), quote: true, priority: 7 });
    return true;
  },
  update(patch: Partial<NewJobForm>) {
    set({ ...(state ?? emptyNewJob()), ...patch });
  },
  close() {
    woFiles.clear();
    set(null);
  },
};

/** Whether anything has been filled in, so closing should ask first. */
export function isStarted(f: NewJobForm) {
  const e = { ...emptyNewJob(), ...(f.quote ? { priority: 7 } : {}) };
  return (
    f.clientId !== null ||
    f.woDoc !== null ||
    f.name.trim() !== '' ||
    f.description.trim() !== '' ||
    f.categories.length > 0 ||
    f.orderRef.trim() !== '' ||
    f.notes.trim() !== '' ||
    f.internalNotes.trim() !== '' ||
    f.visit.engineerIds.length > 0 ||
    f.type !== e.type ||
    f.priority !== e.priority
  );
}
