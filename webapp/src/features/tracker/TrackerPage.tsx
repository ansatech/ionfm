import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { VanGrid } from './VanGrid';
import { STATES, STATE_COLOUR, useTracker, vanState } from './trackerApi';

/**
 * Van tracker (the prototype's final renderTracker). RAM Tracking is not connected, so it shows each
 * engineer's last position from the engineer app.
 */
export function TrackerPage() {
  const vans = useTracker().data ?? [];
  return (
    <>
      <Topbar title="Tracker" />
      <div className="draftb">
        <b>Not live</b>
        <span>
          RAM Tracking is not connected yet. Until it is, this shows where each engineer last checked in from the
          engineer app.
        </span>
      </div>
      <div className="rtnote">
        <Icon name="van" />
        <div>
          <b>RAM Tracking live view, not connected</b>
          <span>
            The real page will be RAM&apos;s own dashboard shown here through their API. Positions below come from the
            engineer app, not the vans.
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
                  {vans.filter((v) => vanState(v) === s).length}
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
