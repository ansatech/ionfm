import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { VanGrid } from './VanGrid';
import { STATE_COLOUR, VANS, type VanState } from './trackerSample';

const STATES: [VanState, string][] = [
  ['Moving', 'On the road'],
  ['Idling', 'Engine on, not moving'],
  ['Stopped', 'Ignition off'],
];

/** Van tracker (the prototype's final renderTracker): a RAM Tracking mock-up with sample vans. */
export function TrackerPage() {
  return (
    <>
      <Topbar title="Tracker" />
      <div className="draftb">
        <b>Mock-up</b>
        <span>The tracker is a mock-up only. It is not connected to RAM Tracking and the layout is not finalised.</span>
      </div>
      <div className="rtnote">
        <Icon name="van" />
        <div>
          <b>RAM Tracking live view, mock-up</b>
          <span>
            The real page will be RAM&apos;s own dashboard shown here through their API. Nothing on this screen is live.
          </span>
        </div>
      </div>
      <section className="attn">
        <div className="alerts">
          {STATES.map(([s, l]) => {
            const c = STATE_COLOUR[s];
            return (
              <div key={s} className="alrt" style={{ cursor: 'default' }}>
                <span className="an num" style={{ background: c + '22', color: c }}>
                  {VANS.filter((v) => v.state === s).length}
                </span>
                <span className="at">
                  <b>{s}</b>
                  <small>{l}</small>
                </span>
              </div>
            );
          })}
        </div>
      </section>
      <VanGrid />
    </>
  );
}
