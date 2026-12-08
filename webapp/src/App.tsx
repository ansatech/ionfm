import { useEffect } from 'react';
import { AppShell } from './components/AppShell';
import { LoginScreen } from './components/LoginScreen';
import { useAuthSession } from './hooks/useAuthSession';
import { startAndHydrateApp } from './services/backendHydrator';

export function App() {
  const { user, setUser, checkingAuth, handleLogout } = useAuthSession();

  useEffect(() => {
    if (!user) return;
    return startAndHydrateApp(user, () => {
      void handleLogout();
    });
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

  return <AppShell />;
}

export default App;
