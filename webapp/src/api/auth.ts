import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthResponse, User } from '../types/api';
import { openJobsStore } from '../features/jobs/job/openJobsStore';
import { newJobStore } from '../features/jobs/new/newJobStore';
import { setMe } from '../features/pos/poData';
import { api, isUnauthorized } from './client';

export const authKeys = {
  me: ['auth', 'me'] as const,
};

/**
 * The signed-in user, or null when there is no valid session.
 * A 401 is a normal "signed out" answer, not an error.
 */
export function useCurrentUser() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: async (): Promise<User | null> => {
      try {
        // An empty body is treated as signed out rather than leaving the query undefined.
        const user = (await api.get<User | undefined>('/auth/me')) ?? null;
        setMe(user?.name);
        return user;
      } catch (err) {
        if (isUnauthorized(err)) return null;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) => api.post<AuthResponse>('/auth/login', input),
    onSuccess: (res) => {
      setMe(res.user.name);
      qc.setQueryData(authKeys.me, res.user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout'),
    onSettled: () => {
      // Mark the user signed out first, so the sign-in guard (watching this query) sends them to /login.
      // qc.clear() would also remove the query the guard watches, and it would never see the change.
      setMe(null);
      qc.setQueryData(authKeys.me, null);
      // Drop every other cached record so nothing from this session survives sign-out.
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== authKeys.me[0] });
      openJobsStore.clear();
      newJobStore.close();
    },
  });
}
