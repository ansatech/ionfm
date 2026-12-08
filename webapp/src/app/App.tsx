import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { isUnauthorized } from '../api/client';
import { authKeys } from '../api/auth';
import { ToastProvider } from '../components/ui/Toast';
import { router } from './router';

const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Don't retry auth failures; anything else gets one retry.
      retry: (count, err) => !isUnauthorized(err) && count < 1,
    },
  },
});

// A 401 from any request means the session ended: mark the user signed out,
// which makes <RequireAuth> send them to the login page.
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'updated' && event.action.type === 'error' && isUnauthorized(event.action.error)) {
    queryClient.setQueryData(authKeys.me, null);
  }
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  );
}
