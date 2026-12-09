import { Icon } from '../../components/ui/Icon';
import {
  AWAIT,
  ENG,
  HOLD,
  PINV,
  POMETH,
  POST,
  TONES,
  invStLabel,
  poHeld,
  poInv,
  poNeedsAppr,
  type Po,
  type Tone,
} from './poData';

/** The prototype's coloured status chip (.och). */
export function Och({ t, l }: { t: Tone; l: string }) {
  return (
    <span className="och" style={{ background: t[1], color: t[2] }}>
      <i style={{ background: t[0] }} />
      {l}
    </span>
  );
}

/** rcTone: a chip in one of the named tones. */
export const ToneChip = ({ l, tone }: { l: string; tone?: string }) => <Och t={TONES[tone || 'grey']} l={l} />;

export function PoMeth({ p }: { p: Po }) {
  const m = POMETH[p.type] || POMETH.Other;
  return <Och t={[m[1], m[2], m[3]]} l={p.type === 'Other' ? p.other || 'Other' : m[0]} />;
}

/** poChip: the plain status. */
export const PoChip = ({ s }: { s: string }) => (
  <Och t={POST[s] || POST.Raised} l={s === 'Sent' ? 'Sent to supplier' : s} />
);

/** poChip2: Ready to collect, Approved not sent yet, Declined, or the status. */
export function PoChip2({ p }: { p: Po }) {
  if (p.status === 'Raised' && p.type === 'Collection')
    return <Och t={['#1F9E96', '#E0F4F2', '#14645F']} l="Ready to collect" />;
  if (p.status === 'Raised') return <Och t={POST.Raised} l="Approved, not sent yet" />;
  if (p.declined) return <Och t={HOLD} l="Declined" />;
  return <PoChip s={p.status} />;
}

/** poChipX: Needs approval first. */
export const PoChipX = ({ p }: { p: Po }) => (poNeedsAppr(p) ? <Och t={HOLD} l="Needs approval" /> : <PoChip2 p={p} />);

/** povStChip: on the PO page, once received the invoice stage shows instead. */
export function PovStChip({ p }: { p: Po }) {
  const i = poInv(p);
  if (!i || (p.status !== 'Received' && !['Matched', 'Paid'].includes(i.st)) || poNeedsAppr(p))
    return <PoChip2 p={p} />;
  const m: [string, string, string, string] | undefined = poHeld(p)
    ? ['Invoice on hold', '#D64545', '#FCEBEA', '#A92F2F']
    : (
        {
          'To check': ['Invoice to check', '#E39B2D', '#FFF2DD', '#8A5208'],
          Matched: ['Approved to pay', '#3D7CC0', '#E3EEF8', '#24527F'],
          Query: ['Invoice in query', '#D64545', '#FCEBEA', '#A92F2F'],
          'Credit requested': ['Awaiting credit', '#7A62C2', '#EFEBFA', '#4B3A8C'],
          Paid: ['Paid', '#2E9A5B', '#E3F4EA', '#1C6B3D'],
        } as Record<string, [string, string, string, string]>
      )[i.st];
  if (!m) return <PoChip2 p={p} />;
  return <Och t={[m[1], m[2], m[3]]} l={m[0]} />;
}

export const HoldChip = () => <Och t={HOLD} l="On hold, PO in query" />;
export const AwaitChip = () => <Och t={AWAIT} l="Awaiting invoice" />;

/** The invoice chip for an invoice stage. */
export const InvChip = ({ s }: { s: string }) => <ToneChip l={invStLabel(s)} tone={PINV[s]} />;

/** poInvCell: the Supplier invoice column. */
export function PoInvCell({ p }: { p: Po }) {
  const i = poInv(p);
  if (!i) {
    if (p.status === 'Cancelled') return <span className="muted">None</span>;
    if (['Received', 'Partially received'].includes(p.status)) return <AwaitChip />;
    return <span className="muted">Not due yet</span>;
  }
  return (
    <>
      {poHeld(p) ? <HoldChip /> : <InvChip s={i.st} />}
      <small className="lps num">{i.no}</small>
    </>
  );
}

/** poWho: who raised it, an avatar with a hover name. */
export function PoWho({ name }: { name: string }) {
  const e = ENG.find((x) => x.name === name);
  const ini =
    e?.k ||
    name
      .split(/\s+/)
      .map((w) => w[0] || '')
      .join('')
      .slice(0, 2)
      .toUpperCase();
  const c = e ? e.c : '#5B645B';
  return (
    <span className="engs etip" aria-label={`Raised by ${name}`}>
      <span className="stack">
        <span className="av sm" style={{ background: c }}>
          {ini}
        </span>
      </span>
      <span className="etipb">
        <span>
          <i style={{ background: c }} />
          {name}
          {e ? '' : ' '}
          {e ? null : <em>Office</em>}
        </span>
      </span>
    </span>
  );
}

/** The job type tag. */
export const TypeTag = ({ type, l }: { type: string; l: string }) => (
  <span className={`ttag ${type}`} style={{ margin: 0 }}>
    {l}
  </span>
);

/** The chevron in status and method buttons. */
export const Chev = () => <Icon name="chev" />;

/** The first load of the orders, or why it failed. */
export function PoLoading({ err, what = 'purchase orders' }: { err: string | null; what?: string }) {
  return (
    <section className="card">
      <div className="empty">
        {err ? (
          <>
            <b>Couldn&rsquo;t load the {what}</b>
            <p>{err}</p>
          </>
        ) : (
          <b>Loading {what}…</b>
        )}
      </div>
    </section>
  );
}
