export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="empty">
      <b>{title}</b>
      {description ? <p>{description}</p> : null}
    </div>
  );
}
