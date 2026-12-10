import { useState } from 'react';
import { useLocation } from 'react-router';
import { Dropdown } from '../../../../components/ui/Dropdown';
import { Icon } from '../../../../components/ui/Icon';
import { useToast } from '../../../../components/ui/toastContext';
import { clean, firstError, inputProps, tidy } from '../../../../lib/fieldRules';
import { Field, LabelledInput } from '../../form/Field';
import { dmy, gbp, hm } from '../../jobList';
import { marginOf, parseNum, sellFrom } from '../costs/costMath';
import type { JobDetail } from '../jobApi';
import {
  useCancelPo,
  useCreateSupplier,
  useRaisePo,
  useReceivePo,
  useSuppliers,
  type PoStatus,
  type PurchaseOrder,
} from './poApi';

/** Chip colours from the prototype's POST table: [dot, background, text]. */
const PO_STATUS: Record<PoStatus, { label: string; c: [string, string, string] }> = {
  RAISED: { label: 'Raised', c: ['#3D7CC0', '#E3EEF8', '#24527F'] },
  APPROVED: { label: 'Approved', c: ['#3D7CC0', '#E3EEF8', '#24527F'] },
  ORDERED: { label: 'Sent', c: ['#E39B2D', '#FFF2DD', '#8A5208'] },
  PARTIAL: { label: 'Partially received', c: ['#7A62C2', '#EFEBFA', '#4B3A8C'] },
  RECEIVED: { label: 'Received', c: ['#2E9A5B', '#E3F4EA', '#1C6B3D'] },
  IN_QUERY: { label: 'In query', c: ['#D64545', '#FCEBEA', '#A92F2F'] },
  INVOICED: { label: 'Invoiced', c: ['#545454', '#ECEEEB', '#2F3133'] },
  CANCELLED: { label: 'Cancelled', c: ['#D64545', '#FCEBEA', '#A92F2F'] },
};

function PoChip({ po }: { po: PurchaseOrder }) {
  const collect = po.status === 'RAISED' && po.deliveryType === 'Collection';
  const meta = collect
    ? { label: 'Ready to collect', c: ['#1F9E96', '#E0F4F2', '#14645F'] }
    : (PO_STATUS[po.status] ?? { label: po.status, c: ['#9AA19A', '#EFF0EE', '#4C514B'] });
  return (
    <span className="och" style={{ background: meta.c[1], color: meta.c[2] }}>
      <i style={{ background: meta.c[0] }} />
      {meta.label}
    </span>
  );
}

const poNet = (po: PurchaseOrder) => po.lines.reduce((a, l) => a + l.qty * l.unitCost, 0) || po.total;

function PoRow({ po }: { po: PurchaseOrder }) {
  const toast = useToast();
  const cancel = useCancelPo();
  const receive = useReceivePo();
  const cancelled = po.status === 'CANCELLED';
  const canReceive = !['RECEIVED', 'CANCELLED', 'INVOICED'].includes(po.status);
  const canCancel = !['RECEIVED', 'CANCELLED', 'INVOICED', 'PARTIAL'].includes(po.status);
  const busy = cancel.isPending || receive.isPending;

  return (
    <div className={cancelled ? 'por cx' : 'por'}>
      <span className="dicon xs">
        <Icon name="po" />
      </span>
      <div className="pom">
        <div className="pot">
          <b className="num">{po.poNumber}</b>
          <PoChip po={po} />
          {po.fromApp && (
            <span className="apptag">
              <Icon name="phone" />
              Engineer app
            </span>
          )}
        </div>
        <small>
          {po.supplier}. {po.deliveryType}
        </small>
        <small className="poi">{po.lines.map((l) => `${l.description} × ${l.qty}`).join(', ') || po.description}</small>
        <small className="muted">
          Raised by {po.raisedBy}, {dmy(po.createdAt)} {hm(po.createdAt)}
        </small>
      </div>
      <b className="num poamt">{gbp(poNet(po))}</b>
      <div className="poa">
        {canReceive && (
          <button
            type="button"
            className="btn sm"
            disabled={busy}
            onClick={() =>
              receive.mutate(po, {
                onSuccess: () => toast(`${po.poNumber} marked as received`),
                onError: (e) => toast(`Couldn't update ${po.poNumber}: ${e.message}`, { warn: true }),
              })
            }
          >
            <Icon name="check" />
            Mark received
          </button>
        )}
        {canCancel && (
          <button
            type="button"
            className="btn sm"
            style={{ color: '#A92F2F' }}
            disabled={busy}
            onClick={() => {
              if (!window.confirm(`Cancel ${po.poNumber}? Its items come off the job's costs.`)) return;
              cancel.mutate(po.id, {
                onSuccess: () => toast(`${po.poNumber} cancelled`),
                onError: (e) => toast(`Couldn't cancel ${po.poNumber}: ${e.message}`, { warn: true }),
              });
            }}
          >
            Cancel PO
          </button>
        )}
      </div>
    </div>
  );
}

type Item = { description: string; code: string; qty: string; cost: string; markup: string };
type DeliveryType = 'Delivery' | 'Collection' | 'Other';

const blankItem = (): Item => ({ description: '', code: '', qty: '1', cost: '', markup: '20' });

function RaisePoForm({ job, onDone }: { job: JobDetail; onDone: () => void }) {
  const toast = useToast();
  const suppliers = useSuppliers();
  const createSupplier = useCreateSupplier();
  const raise = useRaisePo(job.id);
  const siteAddress = [job.site.name, job.site.address, job.site.postcode].filter(Boolean).join(', ');

  const [supplier, setSupplier] = useState('');
  const [newSup, setNewSup] = useState<{ name: string; acc: string; email: string; phone: string } | null>(null);
  const [type, setType] = useState<DeliveryType>('Delivery');
  const [other, setOther] = useState('');
  const [address, setAddress] = useState(siteAddress);
  const [items, setItems] = useState<Item[]>([blankItem()]);
  const [notes, setNotes] = useState('');

  const sup = suppliers.data?.find((s) => s.name === supplier);
  const setItem = (i: number, patch: Partial<Item>) =>
    setItems(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  const num = (s: string) => {
    const n = parseNum(s);
    return Number.isNaN(n) ? 0 : n;
  };
  const net = items.reduce((a, it) => a + num(it.qty) * num(it.cost), 0);

  const pickType = (t: DeliveryType) => {
    setType(t);
    setAddress(t === 'Delivery' ? siteAddress : '');
  };

  const saveSupplier = () => {
    if (!newSup) return;
    const name = newSup.name.trim();
    if (!name) return toast('Add the supplier name', { warn: true });
    if (suppliers.data?.some((s) => s.name.toLowerCase() === name.toLowerCase()))
      return toast('That supplier already exists', { warn: true });
    const bad = firstError([
      ['Phone', 'phone', newSup.phone],
      ['Email', 'email', newSup.email],
    ]);
    if (bad) return toast(bad, { warn: true });
    createSupplier.mutate(
      {
        name,
        accountCode: newSup.acc.trim() || undefined,
        email: tidy('email', newSup.email) || undefined,
        phone: tidy('phone', newSup.phone) || undefined,
      },
      {
        onSuccess: (s) => {
          setSupplier(s.name);
          setNewSup(null);
          toast('Supplier saved for future orders');
        },
        onError: (e) => toast(`Couldn't save the supplier: ${e.message}`, { warn: true }),
      },
    );
  };

  const submit = () => {
    if (!supplier) return toast('Choose a supplier', { warn: true });
    const filled = items.filter((it) => it.description.trim() && Number.parseInt(it.qty, 10) > 0);
    if (!filled.length) return toast('Add at least one item with a description and quantity', { warn: true });
    if (filled.some((it) => it.cost.trim() === '' || Number.isNaN(parseNum(it.cost))))
      return toast('Add a unit cost for every item', { warn: true });
    const bad = firstError(
      filled.flatMap((it, i): [string, 'money' | 'decimal', string][] => [
        [`Item ${i + 1} unit cost`, 'money', it.cost],
        [`Item ${i + 1} markup`, 'decimal', it.markup],
      ]),
    );
    if (bad) return toast(bad, { warn: true });
    const addrLabel = type === 'Collection' ? 'Collect from' : type === 'Delivery' ? 'Deliver to' : 'Address';
    raise.mutate(
      {
        supplier,
        deliveryType: type === 'Other' ? other.trim() || 'Other' : type,
        notes:
          [address.trim() && `${addrLabel}: ${address.trim()}`, notes.trim()].filter(Boolean).join('\n\n') || undefined,
        lines: filled.map((it) => ({
          description: it.description.trim(),
          code: it.code.trim() || undefined,
          qty: Number.parseInt(it.qty, 10),
          unitCost: num(it.cost),
          markupPct: num(it.markup),
        })),
      },
      {
        onSuccess: (po) => {
          toast(`${po.poNumber} raised and added to the job costs`);
          onDone();
        },
        onError: (e) => toast(`Couldn't raise the PO: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <section className="card njc pof">
      <div className="njch">
        <div>
          <h2>New purchase order</h2>
          <p>
            For job {job.jobNumber}
            {job.orderRef ? `, order no. ${job.orderRef}` : ''}.
          </p>
        </div>
      </div>
      <div className="ng">
        <Field
          label="Supplier"
          act={
            newSup ? undefined : (
              <button
                type="button"
                className="linkb"
                onClick={() => setNewSup({ name: '', acc: '', email: '', phone: '' })}
              >
                <Icon name="plus" />
                New
              </button>
            )
          }
        >
          {newSup ? (
            <div className="newbox">
              <div className="nbh">
                <b>New supplier</b>
                <button type="button" className="linkb" onClick={() => setNewSup(null)}>
                  Cancel
                </button>
              </div>
              <LabelledInput
                label="Supplier name"
                autoFocus
                value={newSup.name}
                onChange={(name) => setNewSup({ ...newSup, name })}
              />
              <div className="two">
                <LabelledInput
                  label="Account number"
                  value={newSup.acc}
                  onChange={(acc) => setNewSup({ ...newSup, acc })}
                />
                <LabelledInput
                  label="Phone"
                  type="tel"
                  value={newSup.phone}
                  onChange={(phone) => setNewSup({ ...newSup, phone: clean('phone', phone) })}
                />
              </div>
              <LabelledInput
                label="Email for orders"
                type="email"
                value={newSup.email}
                onChange={(email) => setNewSup({ ...newSup, email: clean('email', email) })}
              />
              <button
                type="button"
                className="btn sm go savebtn"
                onClick={saveSupplier}
                disabled={createSupplier.isPending}
              >
                <Icon name="check" />
                Save supplier
              </button>
            </div>
          ) : (
            <>
              <Dropdown
                value={supplier}
                onChange={setSupplier}
                options={(suppliers.data ?? []).map((s) => ({
                  value: s.name,
                  label: s.name,
                  sub: [s.accountCode && `Account ${s.accountCode}`, s.email].filter(Boolean).join(', ') || undefined,
                }))}
                placeholder={suppliers.isPending ? 'Loading suppliers…' : 'Search or choose a supplier'}
                search
                ariaLabel="Supplier"
              />
              {sup && (sup.accountCode || sup.email || sup.phone) && (
                <small className="psupi">
                  {sup.accountCode && (
                    <>
                      Account <b className="num">{sup.accountCode}</b>
                    </>
                  )}
                  {[sup.email, sup.phone].filter(Boolean).map((x) => `, ${x}`)}
                </small>
              )}
            </>
          )}
        </Field>
        <Field label="Type">
          <div
            className="tseg"
            role="radiogroup"
            aria-label="Delivery type"
            style={{ gridTemplateColumns: 'repeat(3,1fr)' }}
          >
            {(['Delivery', 'Collection', 'Other'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                className={type === t ? 'on' : undefined}
                onClick={() => pickType(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {type === 'Other' && (
            <input
              className="in"
              style={{ marginTop: 8 }}
              value={other}
              onChange={(e) => setOther(e.target.value)}
              placeholder="What is it? e.g. supplier to fit on site"
              aria-label="Other type"
            />
          )}
        </Field>
        <Field
          label={type === 'Collection' ? 'Collect from' : type === 'Delivery' ? 'Deliver to' : 'Address'}
          full
          act={
            type === 'Delivery' && address !== siteAddress ? (
              <button type="button" className="linkb" onClick={() => setAddress(siteAddress)}>
                Use site address
              </button>
            ) : undefined
          }
        >
          <textarea
            className="in"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            aria-label="Address"
          />
        </Field>
      </div>

      <div className="nf full">
        <div className="nfl">
          <span>Items</span>
        </div>
        <table className="ct poit">
          <thead>
            <tr>
              <th>Item</th>
              <th>Code</th>
              <th className="r">Qty</th>
              <th className="r">Unit cost</th>
              <th className="r">Markup</th>
              <th className="r">Sell</th>
              <th className="r">Margin</th>
              <th className="r">Total cost</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={9} className="muted">
                  No items yet. Add one below.
                </td>
              </tr>
            )}
            {items.map((it, i) => {
              const sell = sellFrom(num(it.cost), num(it.markup));
              return (
                <tr key={i}>
                  <td>
                    <input
                      className="in"
                      value={it.description}
                      placeholder="Describe the item"
                      aria-label={`Item ${i + 1} description`}
                      onChange={(e) => setItem(i, { description: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="in num"
                      value={it.code}
                      placeholder="Code"
                      aria-label={`Item ${i + 1} code`}
                      onChange={(e) => setItem(i, { code: e.target.value })}
                    />
                  </td>
                  <td className="r">
                    <input
                      className="in r num pqty"
                      value={it.qty}
                      {...inputProps('integer')}
                      aria-label={`Item ${i + 1} quantity`}
                      onChange={(e) => setItem(i, { qty: clean('integer', e.target.value) })}
                    />
                  </td>
                  <td className="r">
                    <label className="money pcost">
                      £
                      <input
                        className="in r num"
                        value={it.cost}
                        {...inputProps('money')}
                        placeholder="0.00"
                        aria-label={`Item ${i + 1} unit cost`}
                        onChange={(e) => setItem(i, { cost: clean('money', e.target.value) })}
                      />
                    </label>
                  </td>
                  <td className="r">
                    <label className="money pcost pmk">
                      <input
                        className="in r num"
                        value={it.markup}
                        {...inputProps('decimal')}
                        aria-label={`Item ${i + 1} markup`}
                        onChange={(e) => setItem(i, { markup: clean('decimal', e.target.value) })}
                      />
                      %
                    </label>
                  </td>
                  <td className="r num">{gbp(sell)}</td>
                  <td className="r num muted">{marginOf(num(it.cost), sell)}%</td>
                  <td className="r num">{gbp(num(it.qty) * num(it.cost))}</td>
                  <td className="r">
                    <button
                      type="button"
                      className="circ sm"
                      aria-label={`Remove item ${i + 1}`}
                      onClick={() => setItems(items.filter((_, k) => k !== i))}
                    >
                      <Icon name="x" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="poadd">
          <button type="button" className="btn sm" onClick={() => setItems([...items, blankItem()])}>
            <Icon name="plus" />
            Add item
          </button>
        </div>
      </div>

      <Field label="Notes for the supplier" full>
        <textarea
          className="in"
          rows={2}
          value={notes}
          placeholder="Optional"
          onChange={(e) => setNotes(e.target.value)}
          aria-label="Notes for the supplier"
        />
      </Field>

      <div className="pototl">
        <div>
          <span>Net</span>
          <b className="num">{gbp(net)}</b>
        </div>
        <div>
          <span>VAT 20%</span>
          <b className="num">{gbp(net * 0.2)}</b>
        </div>
        <div className="t">
          <span>Total</span>
          <b className="num">{gbp(net * 1.2)}</b>
        </div>
      </div>
      <div className="pofoot">
        <button type="button" className="btn" onClick={onDone} disabled={raise.isPending}>
          Cancel
        </button>
        <span className="grow" />
        <button type="button" className="btn go" onClick={submit} disabled={raise.isPending}>
          <Icon name="check" />
          {raise.isPending ? 'Raising…' : 'Raise PO'}
        </button>
      </div>
    </section>
  );
}

/** The job page's Purchase orders tab (the prototype's jpPOs and poForm). */
export function JobPurchaseOrders({ job }: { job: JobDetail }) {
  // Opened from the Purchase orders page's Raise PO, For a job: start on the form.
  const location = useLocation();
  const askedRaise = (location.state as { raisePo?: unknown } | null)?.raisePo === true;
  const [raising, setRaising] = useState(askedRaise);
  const [seenKey, setSeenKey] = useState(location.key);
  if (seenKey !== location.key) {
    setSeenKey(location.key);
    if (askedRaise) setRaising(true);
  }
  if (raising) return <RaisePoForm job={job} onDone={() => setRaising(false)} />;

  const list = [...(job.purchaseOrders ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = list.filter((p) => p.status !== 'CANCELLED').reduce((a, p) => a + poNet(p), 0);

  return (
    <section className="card njc">
      <div className="njch">
        <div>
          <h2>Purchase orders</h2>
          <p>Raised here or by engineers on the mobile app. Items go into the job&apos;s costs automatically.</p>
        </div>
        <button type="button" className="btn sm go" onClick={() => setRaising(true)}>
          <Icon name="plus" />
          Raise PO
        </button>
      </div>
      {list.length ? (
        <>
          <div className="pol">
            {list.map((po) => (
              <PoRow key={po.id} po={po} />
            ))}
          </div>
          <div className="potot">
            <span>Total on purchase orders, excluding VAT</span>
            <b className="num">{gbp(total)}</b>
          </div>
        </>
      ) : (
        <div className="docsempty">
          No purchase orders on this job yet. Raise one here, or engineers can raise them from the mobile app.
        </div>
      )}
    </section>
  );
}
