import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import {
  ME,
  POMETH,
  POST,
  SUPPLIERS,
  first,
  gbp,
  methAddr,
  mutate,
  nowIso,
  poInv,
  poInvNote,
  poLimitOf,
  poLog,
  poNeedsAppr,
  poNet,
  poRow,
  type Po,
} from './poData';
import { usePoUi } from './poUiContext';

export const poPath = (no: string, q = '') => `/purchase-orders/${encodeURIComponent(no)}${q ? '?' + q : ''}`;

/** The prototype's PO handlers, shared by the list and the PO page. */
export function usePoActions() {
  const ui = usePoUi();
  const navigate = useNavigate();
  const row = (no: string) => poRow(no) as Po;

  const view = (no: string) => navigate(poPath(no));
  const receive = (no: string) => navigate(poPath(no, 'do=receive'));

  /** poInvOpen: the invoice tab, or log one. */
  const invOpen = (no: string) => {
    const p = row(no);
    if (!poInv(p) && poNeedsAppr(p))
      return ui.toast(`${no} needs approving before an invoice can be logged against it`, true);
    if (!poInv(p) && p.status === 'Cancelled')
      return ui.toast(`${no} is cancelled. Reinstate it to log an invoice`, true);
    navigate(poPath(no, poInv(p) ? 'tab=inv' : 'tab=inv&do=log'));
  };

  const resolve = (no: string) => {
    const p = row(no);
    if (!p.query) return;
    const w = p.query.why;
    mutate(() => {
      p.query = null;
      poLog(p, `${no} query resolved (${w.toLowerCase()})`);
      const i = poInv(p);
      if (i) poInvNote(i, 'PO query resolved, hold lifted');
    });
    ui.toast(`${no} is no longer in query`);
  };

  const reinstate = (no: string) => {
    const p = row(no);
    mutate(() => {
      p.declined = false;
      p.hold = null;
      p.appr = { by: ME, d: nowIso() };
      p.status = 'Raised';
      poLog(p, `${no} reinstated by ${ME}`);
    });
    ui.toast(`${no} reinstated`);
  };

  /** poMailSup: an office PO by the email form, a job one by poEmail. */
  const mailSup = (no: string) => {
    const p = row(no);
    if (!p.j.gen) return ui.open({ k: 'email', no });
    const sp = SUPPLIERS[p.sup];
    ui.mail({
      title: 'Email purchase order',
      to: sp?.orders?.email || sp?.email || '',
      subject: `Purchase order ${p.no}, ION Group`,
      body: `Hi,\n\nPlease find our purchase order ${p.no} attached.\n\n${p.items.map((it) => `• ${it.qty} × ${it.d}`).join('\n')}\n\n${p.type === 'Collection' ? 'We will collect from your branch. Please let us know when it is ready.' : 'Please deliver to: ' + p.addr}\n\nPlease quote ${p.no} on your invoice.\n\nThanks,`,
      atts: [p.no + '.pdf'],
      sup: p.sup,
      fn: 'Orders',
      log: (to) => `${p.no} emailed to ${to}`,
      on: () => {
        if (p.status === 'Raised') p.status = 'Sent';
      },
    });
  };

  /** poApproveGo */
  const approve = (no: string, send: boolean, onList: boolean) => {
    const p = row(no);
    const who = first(p.by || 'The engineer');
    const col = p.type === 'Collection';
    const lim = poLimitOf(p);
    mutate(() => {
      p.appr = { by: ME, d: nowIso() };
      p.hold = null;
      p.aq = null;
      poLog(
        p,
        `${no} approved by ${ME}, ${gbp(poNet(p))} net${p.app ? `, raised by ${p.by}${isFinite(lim) ? ` over their £${lim} limit` : ''}` : ''}. ${col ? `${who} told in the app it is ready to collect from ${p.sup}` : send ? `Email to ${p.sup} opened to place the order` : `Not sent to ${p.sup} yet`}`,
      );
    });
    if (col) {
      if (onList) ui.done(no, `${no} approved`, `${who} is told in the app it is ready to collect from ${p.sup}.`);
      else ui.toast(`${no} approved. ${who} is told in the app it is ready to collect`);
      return;
    }
    if (send) {
      mailSup(no);
      ui.toast(`${no} approved. Send it to ${p.sup} to place the order`);
    } else if (onList) ui.done(no, `${no} approved`, `It still needs sending to ${p.sup}.`);
    else ui.toast(`${no} approved. It still needs sending to ${p.sup}`, true);
  };

  const unapprove = (no: string) => {
    const p = row(no);
    const sent = p.status === 'Sent';
    ui.confirm({
      title: `Withdraw approval for ${no}?`,
      head: `${p.sup}, ${gbp(poNet(p))}`,
      body: sent
        ? `It has already been sent to ${p.sup}. Tell them to hold the order. It goes back to Needs approval and can't be received until it is approved again.`
        : "It goes back to Needs approval and can't be sent or received until it is approved again.",
      btn: 'Withdraw approval',
      fn: () => {
        mutate(() => {
          p.hold = { by: ME, d: nowIso(), was: p.status };
          p.appr = null;
          poLog(p, `Approval for ${no} withdrawn by ${ME}`);
        });
        ui.toast(`${no} is back in Needs approval`);
      },
    });
  };

  const decline = (no: string, told: boolean) => {
    const p = row(no);
    const who = first(p.by || 'the engineer');
    ui.confirm({
      title: `Decline ${no}?`,
      head: `${p.sup}, ${gbp(poNet(p))}, raised by ${p.by}`,
      body: `${who} is told in the app. The items come off the job's costs.`,
      btn: 'Decline',
      stack: true,
      fn: () => {
        mutate(() => {
          p.status = 'Cancelled';
          p.declined = true;
          poLog(p, `${no} declined by ${ME}`);
        });
        ui.toast(told ? `${no} declined. ${who} has been told` : `${no} declined`);
      },
    });
  };

  const cancel = (no: string) => {
    const p = row(no);
    ui.confirm({
      title: `Cancel ${no}?`,
      head: `${p.sup}, ${gbp(poNet(p))}`,
      body:
        (p.status === 'Sent' || p.status === 'Partially received'
          ? `It has already gone to ${p.sup}, so tell them yourself. `
          : '') +
        (p.j.gen
          ? 'It stays in the list as Cancelled and can be reinstated.'
          : `The items come off job ${p.j.no}'s costs. It stays in the list as Cancelled and can be reinstated.`),
      btn: 'Cancel purchase order',
      stack: 'keep',
      fn: () => {
        mutate(() => {
          p.status = 'Cancelled';
          p.hold = null;
          poLog(p, `${no} cancelled`);
        });
        ui.toast(`${no} cancelled`);
      },
    });
  };

  const pomi = (dot: string, l: string, on: boolean, sub?: string) => (
    <span className="pomi">
      <i style={{ background: dot }} />
      {on ? <b>{l}</b> : l}
      {sub && (
        <small className="muted" style={{ marginLeft: 6 }}>
          {sub}
        </small>
      )}
      {on && <Icon name="check" />}
    </span>
  );

  /** The status chip's menu (data-post). */
  const statusMenu = (b: HTMLElement, no: string) => {
    const p = row(no);
    const cur = p.status;
    const set = (s: string, msg: string) => () => {
      mutate(() => {
        if (cur === 'Cancelled') {
          p.declined = false;
          p.hold = null;
          p.appr = { by: ME, d: nowIso() };
        }
        p.status = s;
        poLog(p, `${no} ${msg}`);
      });
      ui.toast(`${no} ${msg}`);
    };
    const it = (s: string, l: string, f: () => void) => ({
      h: pomi(POST[s][0], l, cur === s),
      f: cur === s ? () => {} : f,
    });
    ui.menu(b, [
      ['Raised', 'Sent'].includes(cur) && { h: pomi('#D64545', 'Needs approval', false), f: () => unapprove(no) },
      it(
        'Raised',
        p.type === 'Collection' ? 'Approved, ready to collect' : 'Approved, not sent yet',
        cur === 'Cancelled' ? set('Raised', 'reinstated and approved') : set('Raised', 'set back to not sent'),
      ),
      it('Sent', 'Sent to supplier', set('Sent', 'marked as sent to ' + p.sup)),
      it('Partially received', 'Partially received', () => receive(no)),
      it('Received', 'Received', () => receive(no)),
      it('Cancelled', 'Cancelled', () =>
        ui.confirm({
          title: `Cancel ${no}?`,
          head: `${p.sup}, ${gbp(poNet(p))}`,
          body: p.j.gen
            ? 'It stays in the list as Cancelled. Tell the supplier yourself.'
            : `The items come off job ${p.j.no}'s costs. Tell the supplier yourself.`,
          btn: 'Cancel purchase order',
          fn: () => {
            mutate(() => {
              p.status = 'Cancelled';
              poLog(p, `${no} cancelled`);
            });
            ui.toast(`${no} cancelled`);
          },
        }),
      ),
    ]);
  };

  /** The delivery method chip's menu (data-pometh). */
  const methMenu = (b: HTMLElement, no: string) => {
    const p = row(no);
    const opt = (k: string, l: string) => ({
      h: pomi(POMETH[k][1], k, p.type === k, l),
      f: () => setMeth(no, k, false),
    });
    ui.menu(b, [opt('Delivery', p.j.gen ? 'To the yard' : 'To site'), opt('Collection', 'From the branch')]);
  };
  const setMeth = (no: string, k: string, page: boolean) => {
    const p = row(no);
    if (p.type === k) return;
    mutate(() => {
      p.type = k;
      p.addr = methAddr(p, k);
      poLog(
        p,
        page
          ? `${no} changed from ${k === 'Collection' ? 'delivery' : 'collection'} to ${k.toLowerCase()} by ${ME}. ${k === 'Collection' ? 'Collect from' : 'Deliver to'}: ${p.addr || 'not set'}`
          : `${no} changed to ${k.toLowerCase()} by ${ME}. ${k === 'Collection' ? 'Collect from' : 'Deliver to'}: ${p.addr || 'not set'}`,
      );
    });
    ui.toast(
      `${no} is now a ${k.toLowerCase()}${p.status === 'Sent' ? '. Tell ' + p.sup + ', it has already been sent' : ''}`,
      p.status === 'Sent',
    );
  };

  /** The row's split button chevron (data-pomenu). */
  const moreMenu = (b: HTMLElement, no: string) => {
    const p = row(no);
    ui.menu(
      b,
      [
        p.query
          ? { h: 'Mark query resolved', f: () => resolve(no) }
          : { h: 'Query with supplier', f: () => ui.open({ k: 'query', no }) },
        ['Raised', 'Sent'].includes(p.status) && {
          h: p.status === 'Sent' ? 'Email supplier again' : 'Email to supplier',
          f: () => mailSup(no),
        },
        ['Raised', 'Sent', 'Partially received'].includes(p.status) && {
          h: poInv(p) ? 'Open supplier invoice' : 'Log supplier invoice',
          f: () => invOpen(no),
        },
      ],
      true,
    );
  };

  /** Approve's chevron (data-poapprm). */
  const apprMenu = (b: HTMLElement, no: string, onList: boolean) => {
    const p = row(no);
    ui.menu(
      b,
      [
        ...(p.type === 'Collection'
          ? [{ h: 'Approve for collection', f: () => approve(no, true, onList) }]
          : [
              { h: 'Approve and send to supplier', f: () => approve(no, true, onList) },
              { h: 'Approve, send later', f: () => approve(no, false, onList) },
            ]),
        { h: <span style={{ color: '#A92F2F' }}>Decline</span>, f: () => decline(no, true) },
      ],
      true,
    );
  };

  return {
    view,
    receive,
    invOpen,
    resolve,
    reinstate,
    mailSup,
    approve,
    unapprove,
    decline,
    cancel,
    statusMenu,
    methMenu,
    setMeth,
    moreMenu,
    apprMenu,
    query: (no: string) => ui.open({ k: 'query', no }),
    doc: (no: string) => ui.open({ k: 'doc', no }),
  };
}
export type PoActions = ReturnType<typeof usePoActions>;
