import type { JobStatus } from '../../../types/api';
import { STATUS_BY_KEY } from '../jobMeta';

/** Coloured status chip (`.stb`), as used in the pill and in menus. */
export function StatusChip({ status }: { status: JobStatus }) {
  const s = STATUS_BY_KEY[status];
  return (
    <span className="stb" style={{ background: s.bg, color: s.ink, height: 26 }}>
      <i style={{ background: s.c }} />
      {s.label}
    </span>
  );
}
