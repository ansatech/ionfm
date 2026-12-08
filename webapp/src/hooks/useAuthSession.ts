import { useCallback, useEffect, useState } from 'react';
import { authApi, onUnauthorized, type AuthUser } from '../api/client';

/** Manages the authenticated IonFM user session, logout, and 401 handling. */
export function useAuthSession() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);

  const handleLogout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    onUnauthorized(() => setUser(null));

    const onLogoutClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-logout]')) {
        e.stopImmediatePropagation();
        e.preventDefault();
        void handleLogout();
      }
    };

    window.addEventListener('click', onLogoutClick, true);
    return () => window.removeEventListener('click', onLogoutClick, true);
  }, [handleLogout]);

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { user, setUser, checkingAuth, handleLogout };
}
