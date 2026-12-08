const BADGE_TONES: Record<string, { bg: string; ink: string; dot: string }> = {
  new: { bg: '#EEF2F6', ink: '#3B5166', dot: '#4F7CA3' },
  allocated: { bg: '#FFF2DD', ink: '#8A5208', dot: '#E39B2D' },
  progress: { bg: '#EEF6E2', ink: '#3F6614', dot: '#8EC044' },
  parts: { bg: '#FFF2DD', ink: '#8A5208', dot: '#E39B2D' },
  completed: { bg: '#E3F4EA', ink: '#1C6B3D', dot: '#2E9A5B' },
  invoiced: { bg: '#E3F4EA', ink: '#1C6B3D', dot: '#2E9A5B' },
  cancelled: { bg: '#FCEBEA', ink: '#A92F2F', dot: '#D64545' },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const key = (status || '').toLowerCase();
  const tone = BADGE_TONES[key] || { bg: '#F5F6F3', ink: '#545454', dot: '#A9ADA4' };

  return (
    <span className="stb" style={{ background: tone.bg, color: tone.ink }}>
      <i style={{ background: tone.dot }} />
      <span className="stl">{label || status}</span>
    </span>
  );
}
