import type { JobEngineer } from '../types';

/** Overlapping engineer avatars with a hover list of names (`.engs.etip`). */
export function EngineerStack({ engineers }: { engineers: JobEngineer[] }) {
  if (!engineers.length) return null;
  return (
    <span className="engs etip">
      <span className="stack">
        {engineers.map((e) => (
          <span
            key={e.id}
            className={e.isSubcontractor ? 'av sm subav' : 'av sm'}
            style={{ background: e.avatarColor }}
          >
            {e.code}
          </span>
        ))}
      </span>
      <span className="etipb">
        {engineers.map((e) => (
          <span key={e.id}>
            <i style={{ background: e.avatarColor }} />
            {e.name}
            {e.isSubcontractor && (
              <>
                {' '}
                <em>Subcontractor</em>
              </>
            )}
          </span>
        ))}
      </span>
    </span>
  );
}
