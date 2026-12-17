import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';
import { badFields } from '../../lib/badFields';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';

/** Asks before leaving a page, or a tab of it, while a box holds something that can't be saved. */
export function UnsavedGuard() {
  const blocker = useBlocker(
    ({ currentLocation: a, nextLocation: b }) =>
      badFields().length > 0 && a.pathname + a.search !== b.pathname + b.search,
  );

  // Closing or refreshing the browser tab: the browser shows its own question.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (badFields().length) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  // Once the dialog has closed and given focus back, go to the box that needs fixing.
  const fixId = useRef<string | null>(null);
  useEffect(() => {
    if (blocker.state === 'blocked' || !fixId.current) return;
    document.getElementById(fixId.current)?.focus();
    fixId.current = null;
  }, [blocker.state]);

  if (blocker.state !== 'blocked') return null;
  const list = badFields();
  const stay = () => {
    fixId.current = list[0]?.id ?? null;
    blocker.reset();
  };
  return (
    <Modal
      open
      title="Leave without saving?"
      onClose={stay}
      className="delm"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn go" onClick={stay}>
            Stay and fix it
          </button>
          <button type="button" className="btn" onClick={() => blocker.proceed()}>
            Leave without saving
          </button>
        </>
      }
    >
      <div className="rwarn">
        <Icon name="alert" />
        <div>
          <b>{list.length > 1 ? 'Some changes haven’t been saved' : 'One change hasn’t been saved'}</b>
          {list.map((f) => (
            <span key={f.id} style={{ display: 'block' }}>
              {f.message}.
            </span>
          ))}
        </div>
      </div>
    </Modal>
  );
}
