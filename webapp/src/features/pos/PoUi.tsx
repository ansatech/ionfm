import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PopoverMenu } from '../../components/ui/PopoverMenu';
import { useToast } from '../../components/ui/toastContext';
import { MailCompose } from '../mail/MailCompose';
import type { MailAtt } from '../mail/mailTypes';
import { poPath } from './poActions';
import '../people/supSync';
import { mutate, onSaveError, poRow, supContacts } from './poData';
import { PoDocument } from './PoDocument';
import {
  DocModal,
  EmailModal,
  FileModal,
  GenModal,
  JobPickModal,
  QueryModal,
  SipModal,
  SnpModal,
  StaleModal,
} from './PoModals';
import { PoUiContext, type ConfirmDef, type MailDef, type MenuDef, type PoModal, type PoUi } from './poUiContext';

/** Holds the purchase order pages' menus, popups and emails. */
export function PoUiProvider({ children }: { children: ReactNode }) {
  const toastFn = useToast();
  const navigate = useNavigate();
  const [modal, setModal] = useState<PoModal | null>(null);
  const [confirm, setConfirm] = useState<ConfirmDef | null>(null);
  const [mail, setMail] = useState<MailDef | null>(null);
  const [menu, setMenu] = useState<{ items: MenuDef[]; fit: boolean; n: number } | null>(null);
  const [done, setDone] = useState<{ no: string; title: string; sub: string; n: number } | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  // Changes save in the background; say so when one does not.
  useEffect(() => onSaveError((m) => toastFn('Not saved: ' + m, { warn: true })), [toastFn]);

  const ui = useMemo<PoUi>(
    () => ({
      menu: (a, items, fit = false) => {
        anchor.current = a;
        setMenu({ items: items.filter((x): x is MenuDef => !!x), fit, n: Date.now() });
      },
      confirm: (c) => {
        setModal(null);
        setMenu(null);
        setConfirm(c);
      },
      mail: (m) => {
        setModal(null);
        setMail(m);
      },
      open: (m) => setModal(m),
      close: () => setModal(null),
      toast: (msg, warn) => toastFn(msg, warn ? { warn: true } : undefined),
      done: (no, title, sub) => setDone({ no, title, sub, n: Date.now() }),
    }),
    [toastFn],
  );

  const att = (a: string | MailAtt): MailAtt => {
    if (typeof a !== 'string') return a;
    const m = /^(PO-[\w-]+)\.pdf$/i.exec(a);
    const p = m ? poRow(m[1]) : null;
    return p ? { name: a, preview: () => <PoDocument p={p} /> } : { name: a };
  };
  const close = () => setModal(null);

  return (
    <PoUiContext.Provider value={ui}>
      {children}
      {menu && (
        <PopoverMenu
          key={menu.n}
          anchorRef={anchor}
          open
          fit={menu.fit}
          onClose={closeMenu}
          items={menu.items.map((it, i) => ({ key: String(i), content: it.h, onSelect: it.f }))}
        />
      )}
      {modal?.k === 'query' && <QueryModal no={modal.no} onClose={close} />}
      {modal?.k === 'gen' && <GenModal onClose={close} />}
      {modal?.k === 'jobs' && (
        <JobPickModal
          title="Raise a purchase order"
          sub="Choose the job the order is for."
          onClose={close}
          onPick={(j) => {
            close();
            navigate(`/jobs/${j.no}`, { state: { tab: 'po', raisePo: true } });
          }}
        />
      )}
      {modal?.k === 'sip' && <SipModal onClose={close} />}
      {modal?.k === 'snp' && <SnpModal onClose={close} />}
      {modal?.k === 'doc' && <DocModal no={modal.no} onClose={close} />}
      {modal?.k === 'email' && <EmailModal no={modal.no} onClose={close} />}
      {modal?.k === 'stale' && <StaleModal onClose={close} />}
      {modal?.k === 'file' && (
        <FileModal name={modal.name} sub={modal.sub} url={modal.url} kind={modal.kind} onClose={close} />
      )}
      {confirm && (
        <Modal
          open
          title={confirm.title}
          onClose={() => setConfirm(null)}
          className="delm"
          bodyClass="ahb"
          footerClass={confirm.stack ? 'mfst' : undefined}
          footer={
            <>
              {!confirm.stack && <span className="grow" />}
              <button type="button" className="btn" onClick={() => setConfirm(null)}>
                {confirm.stack === true ? 'Cancel' : 'Keep it'}
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  const f = confirm.fn;
                  setConfirm(null);
                  f();
                }}
              >
                {confirm.btn}
              </button>
            </>
          }
        >
          <div className="rwarn">
            <Icon name="alert" />
            <div>
              <b>{confirm.head}</b>
              <span>{confirm.body}</span>
            </div>
          </div>
        </Modal>
      )}
      {mail && (
        <MailCompose
          title={mail.title}
          to={mail.to}
          subject={mail.subject}
          body={mail.body}
          atts={mail.atts.map(att)}
          contacts={mail.sup ? supContacts(mail.sup) : undefined}
          fn={mail.fn}
          keepTo
          onClose={() => setMail(null)}
          onSend={async (email) => {
            const to = email.to.join(', ');
            mutate(() => mail.on?.());
            ui.toast(`Logged as sent to ${to}. Email sending is not connected yet, so send it from your mailbox`);
          }}
        />
      )}
      {done && (
        <PoDone
          key={done.n}
          {...done}
          onOpen={() => {
            setDone(null);
            navigate(poPath(done.no));
          }}
          onClose={() => setDone(null)}
        />
      )}
    </PoUiContext.Provider>
  );
}

/** poDone: a confirmation in the middle of the screen, with a way straight into the order. */
function PoDone({
  no,
  title,
  sub,
  onOpen,
  onClose,
}: {
  no: string;
  title: string;
  sub: string;
  onOpen: () => void;
  onClose: () => void;
}) {
  const [hold, setHold] = useState(false);
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (hold) return;
    const t = setTimeout(() => {
      setOut(true);
      setTimeout(onClose, 220);
    }, 5000);
    return () => clearTimeout(t);
  }, [hold, onClose]);
  return (
    <div
      className={['pocf', out && 'out', hold && 'hold'].filter(Boolean).join(' ')}
      role="status"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
    >
      <span className="pdi">
        <Icon name="check" />
      </span>
      <div>
        <b>{title}</b>
        <span>{sub}</span>
      </div>
      <button type="button" className="btn go sm" onClick={onOpen}>
        Open {no}
      </button>
      <button type="button" className="circ sm" aria-label="Dismiss" onClick={onClose}>
        <Icon name="x" />
      </button>
      <i className="pdbar" />
    </div>
  );
}
