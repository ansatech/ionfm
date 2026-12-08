import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import type { JobType } from '../lib/constants';

export interface WorkspaceTab {
  key: string;
  label: string;
  path: string;
  jobType?: JobType;
  jobNumber?: string | number;
}

interface WorkspaceCtx {
  tabs: WorkspaceTab[];
  openTab: (tab: WorkspaceTab) => void;
  closeTab: (key: string) => void;
}

const STORAGE_KEY = 'ionfm_ws_tabs';
const WorkspaceContext = createContext<WorkspaceCtx | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [tabs, setTabs] = useState<WorkspaceTab[]>(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(tabs));
    } catch {
      // ignore
    }
  }, [tabs]);

  useEffect(() => {
    if (location.pathname === '/jobs/new') {
      setTabs((prev) => {
        if (prev.some((t) => t.key === 'new-job')) return prev;
        return [...prev, { key: 'new-job', label: '+ New job', path: '/jobs/new' }];
      });
    }
  }, [location.pathname]);

  const openTab = useCallback((tab: WorkspaceTab) => {
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.key === tab.key);
      if (idx >= 0) {
        if (prev[idx].label === tab.label && prev[idx].path === tab.path) return prev;
        const copy = [...prev];
        copy[idx] = tab;
        return copy;
      }
      return [...prev.slice(-7), tab];
    });
  }, []);

  const closeTab = useCallback(
    (key: string) => {
      const cur = location.pathname + location.search;
      setTabs((prev) => {
        const closing = prev.find((t) => t.key === key);
        const next = prev.filter((t) => t.key !== key);
        if (closing && (cur === closing.path || location.pathname === closing.path)) {
          const fallback = next[next.length - 1]?.path || (closing.key.includes('quote') ? '/quotes' : '/jobs');
          setTimeout(() => navigate(fallback), 0);
        }
        return next;
      });
    },
    [location.pathname, location.search, navigate],
  );

  return (
    <WorkspaceContext.Provider value={{ tabs, openTab, closeTab }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be inside WorkspaceProvider');
  return ctx;
}
