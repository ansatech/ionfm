export function LoadingScreen({ message = 'Connecting to IonFM API…' }: { message?: string }) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--ground)',
        color: 'var(--muted)',
        fontWeight: 600,
      }}
    >
      {message}
    </div>
  );
}
