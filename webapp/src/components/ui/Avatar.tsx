type AvatarProps = {
  initials: string;
  color?: string;
  size?: 'sm';
  title?: string;
};

/** Round initials badge (`.av`). Pass no colour for the dashed "unassigned" style. */
export function Avatar({ initials, color, size, title }: AvatarProps) {
  const cls = ['av', size, color ? null : 'none'].filter(Boolean).join(' ');
  return (
    <span className={cls} style={color ? { background: color } : undefined} title={title}>
      {initials}
    </span>
  );
}
