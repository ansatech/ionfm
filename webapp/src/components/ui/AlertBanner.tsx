export function AlertBanner({
  type,
  text,
}: {
  type: 'ok' | 'err';
  text: string;
}) {
  return (
    <div
      role="alert"
      className={`px-4 py-2.5 rounded-xl border text-xs font-semibold ${
        type === 'ok'
          ? 'bg-[var(--limeSoft)] border-[var(--limeLine)] text-[var(--limeInk)]'
          : 'bg-[var(--redSoft)] border-[#F2C4C1] text-[var(--redInk)]'
      }`}
    >
      {text}
    </div>
  );
}
