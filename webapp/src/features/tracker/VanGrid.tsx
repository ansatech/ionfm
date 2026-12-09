import { MAP_LABELS, STATE_COLOUR, VANS } from './trackerSample';

/** Vehicles and the map (the prototype's tracker .rtg), on the tracker and the dashboard. */
export function VanGrid() {
  return (
    <div className="rtg">
      <section className="card rtl">
        <div className="njch">
          <div>
            <h2>Vehicles</h2>
            <p>{VANS.length} vans, updated every minute.</p>
          </div>
        </div>
        {VANS.map((v) => {
          const c = STATE_COLOUR[v.state];
          return (
            <div key={v.reg} className="rtv">
              <span className="av sm" style={{ background: v.colour }}>
                {v.initials}
              </span>
              <div className="grow">
                <b>
                  {v.name} <span className="muted num">{v.reg}</span>
                </b>
                <small>{v.where}</small>
              </div>
              <div className="rts">
                <span className="och" style={{ background: c + '1f', color: c }}>
                  <i style={{ background: c }} />
                  {v.state}
                  {v.mph ? `, ${v.mph} mph` : ''}
                </span>
                <small className="muted">{v.ago}</small>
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
        {VANS.map((v) => (
          <span
            key={v.reg}
            className="rtpin"
            style={{ left: `${v.pin.left}%`, top: `${v.pin.top}%`, background: STATE_COLOUR[v.state] }}
            title={`${v.name}, ${v.state}`}
          >
            {v.initials}
          </span>
        ))}
        {MAP_LABELS.map((l) => (
          <span key={l.text} className="rtlab" style={{ left: `${l.left}%`, top: `${l.top}%` }}>
            {l.text}
          </span>
        ))}
      </section>
    </div>
  );
}
