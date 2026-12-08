import { useCallback, useEffect, useState } from 'react';
import { parseSlugFromLocation, type RouteSlug } from '../routes/routes';

/** Synchronizes the active route slug with window.location.pathname and popstate. */
export function useUrlSlug() {
  const [slug, setSlug] = useState<RouteSlug>(() => parseSlugFromLocation());

  const navigate = useCallback((nextSlug: RouteSlug) => {
    setSlug(nextSlug);
    const targetPath = `/${nextSlug}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ page: nextSlug }, '', targetPath);
    }
  }, []);

  const syncSlug = useCallback((nextSlug: RouteSlug) => {
    setSlug(nextSlug);
  }, []);

  useEffect(() => {
    const onPopState = () => setSlug(parseSlugFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return { slug, navigate, syncSlug };
}
