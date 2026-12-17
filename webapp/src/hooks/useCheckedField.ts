import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { setBadField } from '../lib/badFields';
import { clean, fieldError, tidy, type FieldKind } from '../lib/fieldRules';

type Options = {
  label: string;
  /** The saved value. Give the component a key of this, so a new saved value replaces the text. */
  shown: string;
  onSave: (v: string) => void;
  kind?: FieldKind;
  required?: boolean;
};

/**
 * A box that saves when you leave it. Text that isn't valid stays in the box, unsaved, with a message
 * to show under it; leaving the page then asks first (UnsavedGuard).
 */
export function useCheckedField({ label, shown, onSave, kind, required }: Options) {
  const id = useId();
  const [text, setText] = useState(shown);
  // The message waits until the box is left, so it doesn't nag while typing.
  const [left, setLeft] = useState(false);
  const t = text.trim();
  const bad =
    t === shown.trim() ? null : required && !t ? `${label} can't be empty` : fieldError(label, kind, t);
  const error = left ? bad : null;

  useEffect(() => {
    setBadField(id, bad);
    return () => setBadField(id, null);
  }, [id, bad]);

  const onBlur = () => {
    setLeft(Boolean(bad));
    if (bad || t === shown.trim()) return;
    const v = tidy(kind, t);
    setText(v);
    if (v !== shown.trim()) onSave(v);
  };

  return {
    /** Not saved, and why: show it in a FieldError. */
    error,
    errorId: `${id}-e`,
    /** Put the saved value back. */
    reset: () => setText(shown),
    input: {
      id,
      value: text,
      'aria-label': label,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? `${id}-e` : undefined,
      onChange: (e: { target: { value: string } }) => setText(clean(kind, e.target.value)),
      onBlur,
    },
    /** Enter saves and Escape puts the saved value back. For single-line boxes. */
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') e.currentTarget.blur();
      if (e.key === 'Escape') setText(shown);
    },
  };
}
