/*
 * Boxes on the page holding text that can't be saved (an unfinished email, say). Each one lists itself here
 * while it is invalid, so the app can warn before the page, or a tab of it, is left (UnsavedGuard).
 */
const bad = new Map<string, string>();

/** List a box by its element id with its message, or take it off with null. */
export function setBadField(id: string, message: string | null) {
  if (message) bad.set(id, message);
  else bad.delete(id);
}

export const badFields = () => [...bad].map(([id, message]) => ({ id, message }));
