import { createContext, useContext } from 'react';

export type ShellActions = {
  openNotifications: () => void;
};

export const ShellContext = createContext<ShellActions | null>(null);

/** Actions owned by the app shell (drawers, overlays) for pages to call. */
export function useShell(): ShellActions {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error('useShell must be used inside <AppShell>');
  return ctx;
}
