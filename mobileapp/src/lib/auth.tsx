import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, ApiError, loadToken, saveToken, setUnauthorizedHandler } from './api';
import type { User } from './types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthValue {
  status: Status;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);

  const dropSession = useCallback(() => {
    void saveToken(null);
    setUser(null);
    setStatus('signedOut');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(dropSession);
    let live = true;
    (async () => {
      await loadToken();
      try {
        // On the web the httpOnly session cookie also works, so try even without a stored token.
        const me = await api.me();
        if (!live) return;
        setUser(me);
        setStatus('signedIn');
      } catch (e) {
        if (!live) return;
        if (e instanceof ApiError && e.status === 0) {
          // Offline at start-up: stay on the sign-in screen rather than guess.
        }
        setUser(null);
        setStatus('signedOut');
      }
    })();
    return () => {
      live = false;
      setUnauthorizedHandler(null);
    };
  }, [dropSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api.login(email.trim(), password);
    await saveToken(res.access_token);
    setUser(res.user);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // the session may already be gone
    }
    dropSession();
  }, [dropSession]);

  const value = useMemo(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
