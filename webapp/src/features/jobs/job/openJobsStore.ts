import { useSyncExternalStore } from 'react';
import type { JobType } from '../../../types/api';
import type { JobDraft } from './jobDraft';

/**
 * Jobs open as workspace tabs, with any unsaved edits. Kept for the browser
 * session so switching between tabs or pages never loses a draft.
 */
export type OpenJob = {
  jobNumber: number;
  type: JobType;
  name: string;
  draft?: JobDraft;
};

type State = { jobs: OpenJob[] };

const STORAGE_KEY = 'ionfm.openJobs';

function load(): State {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      if (Array.isArray(parsed.jobs)) return parsed;
    }
  } catch {
    // Corrupt or unavailable storage: start empty.
  }
  return { jobs: [] };
}

let state: State = load();
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: tabs still work for this page load.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useOpenJobs(): OpenJob[] {
  return useSyncExternalStore(subscribe, () => state.jobs);
}

export const openJobsStore = {
  /** Add a tab, or refresh its label if it is already open. */
  open(job: { jobNumber: number; type: JobType; name: string }) {
    const existing = state.jobs.find((j) => j.jobNumber === job.jobNumber);
    if (existing && existing.type === job.type && existing.name === job.name) return;
    set({
      jobs: existing
        ? state.jobs.map((j) => (j.jobNumber === job.jobNumber ? { ...j, type: job.type, name: job.name } : j))
        : [...state.jobs, { ...job }],
    });
  },

  /** Remove a tab and its draft. Returns the tabs left. */
  close(jobNumber: number): OpenJob[] {
    set({ jobs: state.jobs.filter((j) => j.jobNumber !== jobNumber) });
    return state.jobs;
  },

  setDraft(jobNumber: number, draft: JobDraft | undefined) {
    set({ jobs: state.jobs.map((j) => (j.jobNumber === jobNumber ? { ...j, draft } : j)) });
  },

  /** Drop every tab, e.g. on sign-out. */
  clear() {
    set({ jobs: [] });
  },
};
