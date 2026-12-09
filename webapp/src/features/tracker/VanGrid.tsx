import { STATE_COLOUR, ago, MAP_LABELS, pin, useTracker, vanState } from './trackerApi';

/** Vehicles and the map (the prototype's tracker .rtg), on the tracker and the dashboard. */
export function VanGrid() {
  const q = useTracker();
  const vans = q.data ?? [];
  const placed = vans.filter((v) => v.ping);
  return (
    <div className="rtg">
      <section className="card rtl">
        <div className="njch">
          <div>
            <h2>Vehicles</h2>
            <p>
              {q.isPending
                ? 'Loading…'
                : q.isError
                  ? `Couldn’t load: ${q.error.message}`
                  : `${vans.length} van${vans.length === 1 ? '' : 's'}, updated every minute.`}
            </p>
          </div>
        </div>
        {!q.isPending && !q.isError && !vans.length && (
          <div className="docsempty">No staff yet. Add engineers under Team and suppliers, Staff.</div>
        )}
        {vans.map((v) => {
          const st = vanState(v);
          const c = STATE_COLOUR[st];
          const p = v.ping;
          const where = !p
            ? 'No location from the engineer app yet'
            : p.job
              ? `Job ${p.job.jobNumber}, ${p.job.site.name}${p.job.site.postcode ? ', ' + p.job.site.postcode : ''}`
              : `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`;
          return (
            <div key={v.id} className="rtv">
              <span className="av sm" style={{ background: v.avatarColor }}>
                {v.code}
              </span>
              <div className="grow">
                <b>
                  {v.name} <span className="muted num">{v.vanReg}</span>
                </b>
                <small>
                  {p ? (
                    <a
                      className="lnk"
                      href={`https://www.google.com/maps?q=${p.lat},${p.lng}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {where}
                    </a>
                  ) : (
                    where
                  )}
                </small>
              </div>
              <div className="rts">
                <span className="och" style={{ background: c + '1f', color: c }}>
                  <i style={{ background: c }} />
                  {st}
                </span>
                <small className="muted">{p ? ago(p.at) : ''}</small>
              </div>
            </div>
          );
        })}
      </section>
      <section className="card rtm">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="rtmap" aria-hidden="true">
          <rect width="100" height="100" fill="#EEF2EA" />
          <path d="M0 70 C20 60 30 80 55 72 S85 60 100 66 V100 H0Z" fill="#DCE9F2" />
          <g stroke="#fff" strokeWidth="1.6" fill="none">
            <path d="M0 30 L100 18" />
            <path d="M10 0 L34 100" />
            <path d="M0 55 L100 44" />
            <path d="M60 0 L72 100" />
            <path d="M20 20 L90 80" />
          </g>
          <g stroke="#F6D98B" strokeWidth="2.2" fill="none">
            <path d="M0 40 C30 34 60 40 100 30" />
          </g>
        </svg>
        {placed.map((v) => {
          const xy = pin(v.ping!.lat, v.ping!.lng);
          const st = vanState(v);
          return (
            <span
              key={v.id}
              className="rtpin"
              style={{ left: `${xy.left}%`, top: `${xy.top}%`, background: STATE_COLOUR[st] }}
              title={`${v.name}, ${st}, ${ago(v.ping!.at)}`}
            >
              {v.code}
            </span>
          );
        })}
        {MAP_LABELS.map((l) => (
          <span key={l.text} className="rtlab" style={{ left: `${l.left}%`, top: `${l.top}%` }}>
            {l.text}
          </span>
        ))}
      </section>
    </div>
  );
}
