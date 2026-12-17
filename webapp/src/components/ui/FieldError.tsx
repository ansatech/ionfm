/** Why a box wasn't saved, shown under it. */
export function FieldError({ id, error }: { id: string; error: string | null }) {
  return error ? (
    <small className="ferr" id={id} role="alert">
      {error}. Not saved.
    </small>
  ) : null;
}
