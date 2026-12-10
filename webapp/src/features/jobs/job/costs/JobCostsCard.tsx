import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../../../../components/ui/Icon';
import { PopoverMenu, type MenuItem } from '../../../../components/ui/PopoverMenu';
import { useToast } from '../../../../components/ui/toastContext';
import { clean, fieldError, inputProps, type FieldKind } from '../../../../lib/fieldRules';
import { gbp } from '../../jobList';
import {
  useAddCostLine,
  useDeleteCostLines,
  useUpdateCostLine,
  useUpdateCostLines,
  type CostLine,
  type CostLinePatch,
  type VatCode,
} from './costApi';
import {
  VAT_LONG,
  VAT_SHORT,
  groupLines,
  invoiceTotals,
  kindTag,
  lineCost,
  lineSell,
  marginClass,
  marginOf,
  markupOf,
  money2,
  parseNum,
  sellFrom,
} from './costMath';

const chevronDown = (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const VAT_CODES = Object.keys(VAT_LONG) as VatCode[];

/** Text box that keeps its own text while typing and reports it on blur or Enter. */
function CellInput({
  value,
  onCommit,
  ariaLabel,
  className = 'in num',
  multiline,
  autoFocus,
  kind,
}: {
  value: string;
  onCommit: (text: string) => void;
  ariaLabel: string;
  className?: string;
  multiline?: boolean;
  autoFocus?: boolean;
  kind?: FieldKind;
}) {
  const toast = useToast();
  const [text, setText] = useState(value);
  const commit = () => {
    if (text === value) return;
    const bad = fieldError(ariaLabel, kind, text);
    if (bad) {
      toast(bad, { warn: true });
      setText(value);
      return;
    }
    onCommit(text);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setText(value);
    }
  };
  return multiline ? (
    <textarea
      className={className}
      rows={1}
      value={text}
      aria-label={ariaLabel}
      placeholder="Description"
      autoFocus={autoFocus}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  ) : (
    <input
      className={className}
      value={text}
      inputMode="decimal"
      {...inputProps(kind)}
      aria-label={ariaLabel}
      onChange={(e) => setText(clean(kind, e.target.value))}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}

/** A button that opens a PopoverMenu. */
function MenuButton({
  className,
  label,
  title,
  items,
  children,
}: {
  className: string;
  label: string;
  title?: string;
  items: MenuItem[];
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        ref={ref}
        type="button"
        className={className}
        aria-label={label}
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {children}
      </button>
      <PopoverMenu anchorRef={ref} open={open} onClose={close} items={items} />
    </>
  );
}

const check = (on: boolean) => (on ? <Icon name="check" /> : null);

type RowProps = {
  line: CostLine;
  selected: boolean;
  onSelect: (on: boolean) => void;
  update: (patch: CostLinePatch) => void;
  remove: () => void;
  focusDesc: boolean;
  poNumber?: string;
};

function CostRow({ line: l, selected, onSelect, update, remove, focusDesc, poNumber }: RowProps) {
  const lockQty = l.kind === 'time' || l.kind === 'sub';
  const lockCost = lockQty || l.kind === 'po';
  const mk = markupOf(l.unitCost, l.unitSell);
  const mg = marginOf(l.unitCost, l.unitSell);

  // Editing rules from the prototype's lineSet: a new cost keeps the markup, a markup sets the sell price.
  const setQty = (t: string) => {
    const n = parseNum(t);
    update({ qty: Number.isNaN(n) ? 0 : n });
  };
  const setCost = (t: string) => {
    const n = parseNum(t);
    const cost = Number.isNaN(n) ? 0 : n;
    const sell =
      mk !== null && cost > 0 ? sellFrom(cost, mk) : cost > 0 && !l.unitSell ? sellFrom(cost, 20) : l.unitSell;
    update({ unitCost: cost, unitSell: sell, markupPct: markupOf(cost, sell) ?? l.markupPct });
  };
  const setMarkup = (t: string) => {
    const n = parseNum(t);
    if (Number.isNaN(n) || l.unitCost <= 0) return;
    update({ markupPct: n, unitSell: sellFrom(l.unitCost, n) });
  };
  const setSell = (t: string) => {
    const n = parseNum(t);
    const sell = Number.isNaN(n) ? 0 : n;
    update({ unitSell: sell, markupPct: markupOf(l.unitCost, sell) ?? l.markupPct });
  };

  // Keys include the saved value, so a cell shows the server's value again after each save.
  return (
    <tr className={[l.billable ? null : 'nb', selected ? 'ison' : null].filter(Boolean).join(' ') || undefined}>
      <td>
        <label className="ack">
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onSelect(e.target.checked)}
            aria-label={`Select ${l.description || 'line'}`}
          />
          <span className="bx">
            <Icon name="check" />
          </span>
        </label>
      </td>
      <td>
        <div className="icell">
          <CellInput
            key={`d${l.description}`}
            className="in cdesc"
            multiline
            autoFocus={focusDesc}
            value={l.description}
            ariaLabel="Description"
            onCommit={(t) => update({ description: t })}
          />
          <span className={`stag ${l.kind}`}>{poNumber ?? kindTag(l.kind)}</span>
        </div>
      </td>
      <td className="r">
        {lockQty ? (
          <span className="lk num">{l.qty}</span>
        ) : (
          <CellInput key={`q${l.qty}`} value={String(l.qty)} ariaLabel="Quantity" kind="decimal" onCommit={setQty} />
        )}
      </td>
      <td className="r">
        {lockCost ? (
          <span className="lk num">{gbp(l.unitCost)}</span>
        ) : (
          <span className="money sm">
            £<CellInput key={`c${l.unitCost}`} value={money2(l.unitCost)} ariaLabel="Unit cost" kind="money" onCommit={setCost} />
          </span>
        )}
      </td>
      <td className="r">
        <span className="money sm pct">
          <CellInput
            key={`m${l.unitCost}-${l.unitSell}`}
            value={mk === null ? '' : String(Math.round(mk))}
            ariaLabel="Markup"
            kind="decimal"
            onCommit={setMarkup}
          />
          %
        </span>
      </td>
      <td className="r">
        <span className="money sm">
          £<CellInput key={`s${l.unitSell}`} value={money2(l.unitSell)} ariaLabel="Unit sell" kind="money" onCommit={setSell} />
        </span>
      </td>
      <td className={`r num mg ${l.unitSell ? marginClass(mg) : ''}`}>{l.unitSell ? `${mg}%` : '–'}</td>
      <td className="r num b">{gbp(lineSell(l))}</td>
      <td>
        <MenuButton
          className={`vatb ${l.vatCode}`}
          label={`VAT, ${VAT_LONG[l.vatCode]}`}
          title={VAT_LONG[l.vatCode]}
          items={VAT_CODES.map((k) => ({
            key: k,
            content: (
              <>
                {VAT_LONG[k]}
                {check(l.vatCode === k)}
              </>
            ),
            onSelect: () => l.vatCode !== k && update({ vatCode: k }),
          }))}
        >
          {VAT_SHORT[l.vatCode]}
          {chevronDown}
        </MenuButton>
      </td>
      <td className="r">
        <MenuButton
          className="circ xs"
          label="Line options"
          title="Billable, non-billable or remove"
          items={[
            {
              key: 'b',
              content: <>Billable{check(l.billable)}</>,
              onSelect: () => !l.billable && update({ billable: true }),
            },
            {
              key: 'nb',
              content: <>Non-billable{check(!l.billable)}</>,
              onSelect: () => l.billable && update({ billable: false }),
            },
            { key: 'rm', content: <span style={{ color: '#A92F2F' }}>Remove line</span>, onSelect: remove },
          ]}
        >
          <Icon name="more" />
        </MenuButton>
      </td>
    </tr>
  );
}

/** The job page's Costs tab (the prototype's jpCosts, cost lines table and summary). */
export function JobCostsCard({
  jobId,
  lines,
  poNumbers = {},
  onInvoice,
  quote = false,
}: {
  jobId: number;
  lines: CostLine[];
  /** PO numbers by id, to label lines that came from a purchase order. */
  poNumbers?: Record<number, string>;
  /** Opens the Invoice tab. */
  onInvoice?: () => void;
  /** On a quote the costs are the quote's pricing. */
  quote?: boolean;
}) {
  const toast = useToast();
  const add = useAddCostLine(jobId);
  const updateOne = useUpdateCostLine(jobId);
  const updateMany = useUpdateCostLines(jobId);
  const del = useDeleteCostLines(jobId);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [focusId, setFocusId] = useState<number | null>(null);

  const fail = (what: string) => (e: Error) => toast(`Couldn't ${what}: ${e.message}`, { warn: true });
  // Ignore selections of lines that have since gone.
  const sel = new Set([...selected].filter((id) => lines.some((l) => l.id === id)));

  const update = (id: number, patch: CostLinePatch) =>
    updateOne.mutate({ id, patch }, { onError: fail('save the line') });
  const remove = (ids: number[]) =>
    del.mutate(ids, {
      onSuccess: () => {
        setSelected(new Set());
        toast(ids.length === 1 ? 'Line removed' : `${ids.length} lines removed`);
      },
      onError: fail('remove the line'),
    });
  const setAll = (patch: CostLinePatch, ids: number[]) =>
    updateMany.mutate(
      ids.map((id) => ({ id, patch })),
      { onSuccess: () => setSelected(new Set()), onError: fail('save the lines') },
    );

  const addOneOff = () =>
    add.mutate(
      { kind: 'oneoff', description: '', qty: 1, unitCost: 0, markupPct: 20, unitSell: 0 },
      { onSuccess: (l) => setFocusId(l.id), onError: fail('add the line') },
    );

  const groups = groupLines(lines);
  const allOn = lines.length > 0 && lines.every((l) => sel.has(l.id));
  const sums = groups.map((g) => {
    const cost = g.lines.reduce((a, l) => a + lineCost(l), 0);
    const sell = g.billable ? g.lines.reduce((a, l) => a + lineSell(l), 0) : 0;
    return { ...g, cost, sell, profit: sell - cost };
  });
  const totCost = sums.reduce((a, r) => a + r.cost, 0);
  const totSell = sums.reduce((a, r) => a + r.sell, 0);
  const pct = (p: number, s: number) => (s ? `${Math.round((p / s) * 1000) / 10}%` : '–');
  const inv = invoiceTotals(lines);
  const busy = add.isPending || del.isPending || updateMany.isPending;

  return (
    <section className="card njc cost4">
      <div className="njch">
        <div>
          <h2>{quote ? 'Quote costs' : 'Costs'}</h2>
          <p>
            {quote
              ? 'Add items, labour and rates. The billable lines are what the client sees on the quote.'
              : 'Materials the engineers log in the app are added for you.'}
          </p>
        </div>
        {onInvoice && (
          <div className="njbtns">
            <button type="button" className="btn go" onClick={onInvoice}>
              <Icon name="inv" />
              Create invoice
            </button>
          </div>
        )}
      </div>

      <div className="addbar">
        <span>Add to costs</span>
        <button type="button" onClick={addOneOff} disabled={add.isPending}>
          <Icon name="plus" />
          One-off line
        </button>
      </div>

      {sel.size > 0 && (
        <div className="bulk lbulk">
          <span className="grow">{sel.size} selected</span>
          <button
            type="button"
            className="btn sm"
            disabled={busy}
            onClick={() => setAll({ billable: false }, [...sel])}
          >
            Non-billable
          </button>
          <button type="button" className="btn sm" disabled={busy} onClick={() => setAll({ billable: true }, [...sel])}>
            Billable
          </button>
          <button
            type="button"
            className="btn sm danger"
            disabled={busy}
            onClick={() => window.confirm(`Remove ${sel.size} line${sel.size === 1 ? '' : 's'}?`) && remove([...sel])}
          >
            <Icon name="x" />
            Remove
          </button>
        </div>
      )}

      <div className="tw">
        <table className="ct c4t">
          <colgroup>
            <col style={{ width: 44 }} />
            <col />
            <col style={{ width: 46 }} />
            <col style={{ width: 108 }} />
            <col style={{ width: 62 }} />
            <col style={{ width: 108 }} />
            <col style={{ width: 56 }} />
            <col style={{ width: 96 }} />
            <col style={{ width: 60 }} />
            <col style={{ width: 30 }} />
          </colgroup>
          <thead>
            <tr>
              <th>
                <label className="ack">
                  <input
                    type="checkbox"
                    checked={allOn}
                    aria-label="Select all lines"
                    onChange={(e) => setSelected(e.target.checked ? new Set(lines.map((l) => l.id)) : new Set())}
                  />
                  <span className="bx">
                    <Icon name="check" />
                  </span>
                </label>
              </th>
              <th>Item</th>
              <th className="r">Qty</th>
              <th className="r">Cost</th>
              <th className="r">Markup</th>
              <th className="r">Sell</th>
              <th className="r">Margin</th>
              <th className="r">Total</th>
              <th>VAT</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sums.length === 0 && (
              <tr>
                <td colSpan={10} className="c4empty">
                  Nothing on this job yet. Use Add to costs above.
                </td>
              </tr>
            )}
            {sums.map((g) => [
              <tr key={`g-${g.name}`} className={g.billable ? 'grp' : 'grp nbg'}>
                <td colSpan={6}>
                  <b>{g.name}</b>
                  <small>
                    {g.billable ? `Cost ${gbp(g.cost)}` : `Costs the job ${gbp(g.cost)} but is not charged`}
                  </small>
                </td>
                <td className={`r num ${g.sell ? marginClass(g.profit) : ''}`}>
                  {g.sell ? pct(g.profit, g.sell) : ''}
                </td>
                <td className="r num">{g.billable ? gbp(g.sell) : ''}</td>
                <td colSpan={2} />
              </tr>,
              ...g.lines.map((l) => (
                <CostRow
                  key={l.id}
                  line={l}
                  selected={sel.has(l.id)}
                  onSelect={(on) => {
                    const next = new Set(sel);
                    if (on) next.add(l.id);
                    else next.delete(l.id);
                    setSelected(next);
                  }}
                  update={(patch) => update(l.id, patch)}
                  remove={() => remove([l.id])}
                  focusDesc={focusId === l.id}
                  poNumber={l.poId ? poNumbers[l.poId] : undefined}
                />
              )),
            ])}
          </tbody>
          {sums.length > 0 && (
            <tfoot className="c4sum">
              <tr className="sumh">
                <td />
                <td colSpan={4}>
                  <b>Summary</b>
                </td>
                <td className="r">Cost</td>
                <td className="r">Margin</td>
                <td className="r">Sell</td>
                <td className="r" colSpan={2}>
                  Profit
                </td>
              </tr>
              {sums.map((r) => (
                <tr key={r.name}>
                  <td />
                  <td colSpan={4}>{r.name}</td>
                  <td className="r num">{gbp(r.cost)}</td>
                  <td className={`r num ${marginClass(r.profit)}`}>{r.billable ? pct(r.profit, r.sell) : '–'}</td>
                  <td className="r num sell">{r.billable ? gbp(r.sell) : '–'}</td>
                  <td className={`r num ${marginClass(r.profit)}`} colSpan={2}>
                    {gbp(r.profit)}
                  </td>
                </tr>
              ))}
              <tr className="c4tot">
                <td />
                <td colSpan={4}>Total</td>
                <td className="r num">{gbp(totCost)}</td>
                <td className={`r num ${marginClass(totSell - totCost)}`}>{pct(totSell - totCost, totSell)}</td>
                <td className="r num sell">{gbp(totSell)}</td>
                <td className={`r num ${marginClass(totSell - totCost)}`} colSpan={2}>
                  {gbp(totSell - totCost)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="cinv cinv2">
        <div>
          <span>Net to invoice</span>
          <b className="num">{gbp(inv.net)}</b>
        </div>
        <div>
          <span className="cvl">
            VAT{' '}
            <MenuButton
              className={`vatb ${inv.vatCode ?? ''}`}
              label="Change the tax code on every line"
              title="Change the tax code on every line"
              items={VAT_CODES.map((k) => ({
                key: k,
                content: VAT_LONG[k],
                onSelect: () =>
                  setAll(
                    { vatCode: k },
                    lines.filter((l) => l.vatCode !== k).map((l) => l.id),
                  ),
              }))}
            >
              {inv.vatCode ? VAT_LONG[inv.vatCode] : 'Mixed'}
              {chevronDown}
            </MenuButton>
          </span>
          <b className="num">{gbp(inv.vat)}</b>
        </div>
        {inv.hasDrc && <small>Some lines are domestic reverse charge. The client accounts for that VAT.</small>}
        <div className="cvt">
          <span>{quote ? 'Quote total' : 'Total to invoice'}</span>
          <b className="num">{gbp(inv.total)}</b>
        </div>
      </div>
    </section>
  );
}
