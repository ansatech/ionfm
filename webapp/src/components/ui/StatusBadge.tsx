import { SMAP } from '../../engine/constants';

const EXTRA_BADGE_TONES: Record<string, { bg: string; ink: string; dot: string; label?: string }> = {
  cancelled: { bg: '#FCEBEA', ink: '#A92F2F', dot: '#D64545', label: 'Cancelled' },
};

const FALLBACK_TONE = { bg: '#F5F6F3', ink: '#545454', dot: '#A9ADA4' };

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const key = (status || '').toLowerCase();
  const statusMeta = SMAP[key];
  const extra = EXTRA_BADGE_TONES[key];
  const tone = statusMeta
    ? { bg: statusMeta.bg, ink: statusMeta.ink, dot: statusMeta.c }
    : extra || FALLBACK_TONE;
  const text = label || statusMeta?.l || extra?.label || status;

  return (
    <span className="stb" style={{ background: tone.bg, color: tone.ink }}>
      <i style={{ background: tone.dot }} />
      <span className="stl">{text}</span>
    </span>
  );
}
