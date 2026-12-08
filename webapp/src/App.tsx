import { useCallback, useEffect, useState } from 'react';
import {
  authApi,
  fetchBootstrapData,
  onUnauthorized,
  type AuthUser,
} from './api/client';
import ionLogo from './assets/ion-logo.png';
import { LoginScreen } from './components/LoginScreen';
import { hydrateFromBackend, initPrototypeApp, setBackendSession } from './prototype/engine';

export function App() {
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
    onUnauthorized(() => {
      setUser(null);
    });
    const onLogoutClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-logout]')) {
        e.stopImmediatePropagation();
        e.preventDefault();
        void handleLogout();
      }
    };
    window.addEventListener('click', onLogoutClick, true);
    return () => {
      window.removeEventListener('click', onLogoutClick, true);
    };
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

  useEffect(() => {
    if (!user) return;
    initPrototypeApp();
    setBackendSession(user, () => {
      void handleLogout();
    });

    let cancelled = false;
    fetchBootstrapData().then((payload) => {
      if (!cancelled) {
        hydrateFromBackend(payload);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user, handleLogout]);

  if (checkingAuth) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--ground)',
          color: 'var(--muted)',
          fontWeight: 600,
        }}
      >
        Connecting to IonFM API…
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onSuccess={(u) => setUser(u)} />;
  }

  return (
    <>
      <div className="app">
        <aside className="side" aria-label="Main navigation">
          <div className="logo">
            <img alt="ION Group" src={ionLogo} />
          </div>
          <nav className="nav" id="nav" />
          <button
            type="button"
            className="phbtn"
            id="phoneBtn"
            data-tip="Engineer app"
            aria-label="Open the engineer app"
          >
            <svg
              viewBox="0 0 24 24"
              className="ico"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
              <path d="M10.5 18.5h3" />
            </svg>
            <span>App</span>
          </button>
          <div className="today">
            <small>
              Today,{' '}
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </small>
            <div>
              <span>Visits booked</span>
              <b className="num" id="tdVisits">
                0
              </b>
            </div>
            <div>
              <span>Engineers out</span>
              <b className="num">0 of 0</b>
            </div>
            <div>
              <span>Due for service this week</span>
              <b className="num">0</b>
            </div>
          </div>
        </aside>

        <main id="main" />
      </div>

      <div className="scrim" id="scrim" />
      <aside className="drawer" id="notif" aria-label="Notifications" aria-hidden="true" />
      <div className="modal" id="modal" aria-hidden="true" />
      <div className="toast" id="toast" role="status" />
    </>
  );
}

export default App;
