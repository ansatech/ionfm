import { LoginScreen } from './components/layout/LoginScreen';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { useAuthSession } from './hooks/useAuthSession';
import { AppRouter } from './routes/AppRouter';

export function App() {
  const { user, setUser, checkingAuth, handleLogout } = useAuthSession();

  if (checkingAuth) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <LoginScreen onSuccess={(u) => setUser(u)} />;
  }

  return (
    <AppRouter
      user={user}
      onLogout={() => {
        void handleLogout();
      }}
    />
  );
}

export default App;
