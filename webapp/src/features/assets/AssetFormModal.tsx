import { useState, type ReactNode } from 'react';
import { DatePicker } from '../../components/ui/DatePicker';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { QrCode } from '../../components/ui/QrCode';
import { useToast } from '../../components/ui/toastContext';
import { ASSETS, ASSET_CLIENTS, ATYPES, CLIENT_SITES, CONDS, FREQS, SAMPLE_NOW, type Cond } from './assetSample';

/** Next free asset number, as the prototype's afNew: one past the highest, at least A901. */
const nextId = () => 'A' + (Math.max(900, ...ASSETS.map((a) => Number(a.id.replace(/\D/g, '')) || 0)) + 1);

type Form = {
  client: string;
  site: string;
  name: string;
  type: string;
  no: string;
  loc: string;
  make: string;
  model: string;
  desc: string;
  cond: Cond;
  freq: string;
  last: string;
  next: string;
  inst: string;
  warr: string;
  repl: string;
  photo: string | null;
  parts: { n: string; q: string }[];
};

const blank = (): Form => ({
  client: '',
  site: '',
  name: '',
  type: '',
  no: nextId(),
  loc: '',
  make: '',
  model: '',
  desc: '',
  cond: 'Good',
  freq: '6-monthly',
  last: '',
  next: '',
  inst: '',
  warr: '',
  repl: '',
  photo: null,
  parts: [],
});

const Lf = ({ l, children }: { l: ReactNode; children: ReactNode }) => (
  <label className="lf">
    <span>{l}</span>
    {children}
  </label>
);
const Req = () => <i className="req">*</i>;

/** Add asset (the prototype's openAssetForm, new mode). */
export function AssetFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<Form>(blank);
  const [missing, setMissing] = useState<string[]>([]);
  const up = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const close = () => {
    setF(blank());
    setMissing([]);
    onClose();
  };
  const save = () => {
    if (!f.site) {
      setMissing([...(f.client ? [] : ['client']), 'site']);
      return toast('Choose a client and site', { warn: true });
    }
    if (!f.type) {
      setMissing(['type']);
      return toast('Choose an asset type', { warn: true });
    }
    if (!f.name.trim()) return toast('Add an asset name');
    toast('Asset saved');
    close();
  };
  const ip = (k: 'name' | 'no' | 'loc' | 'make' | 'model', ph = '') => (
    <input className="in" value={f[k]} placeholder={ph} onChange={(e) => up({ [k]: e.target.value })} />
  );
  const miss = (k: string) => (missing.includes(k) ? 'misserr' : undefined);
  const dp = (k: 'last' | 'next' | 'inst' | 'warr' | 'repl') => (
    <DatePicker value={f[k]} onChange={(v) => up({ [k]: v })} today={SAMPLE_NOW} />
  );
  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => up({ photo: String(r.result) });
    r.readAsDataURL(file);
  };

  return (
    <Modal
      open={open}
      title="Add asset"
      sub="Saved to the site and available on every job there"
      onClose={close}
      className="prev ahm afm"
      bodyClass="ahb aedit"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={save}>
            <Icon name="check" />
            Save asset
          </button>
        </>
      }
    >
      <div className="two">
        <Lf
          l={
            <>
              Client
              <Req />
            </>
          }
        >
          <Dropdown
            search
            className={miss('client')}
            value={f.client}
            placeholder="Choose a client"
            onChange={(v) => {
              up({ client: v, site: '' });
              setMissing([]);
            }}
            options={ASSET_CLIENTS.map((c) => ({ value: c, label: c }))}
          />
        </Lf>
        <Lf
          l={
            <>
              Site
              <Req />
            </>
          }
        >
          <Dropdown
            search
            className={miss('site')}
            value={f.site}
            placeholder={f.client ? 'Choose a site' : 'Choose a client first'}
            onChange={(v) => {
              up({ site: v });
              setMissing([]);
            }}
            options={(CLIENT_SITES[f.client] ?? []).map((s) => ({ value: s.v, label: s.l, sub: s.sub }))}
          />
        </Lf>
      </div>
      <div className="afg">
        <div className="afphoto">
          {f.photo ? (
            <>
              <img src={f.photo} alt="" />
              <button type="button" className="circ sm" aria-label="Remove photo" onClick={() => up({ photo: null })}>
                <Icon name="x" />
              </button>
            </>
          ) : (
            <label>
              <Icon name="plus" />
              <span>Photo of asset</span>
              <input type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
            </label>
          )}
        </div>
        <div className="afmain">
          <div className="two">
            <Lf
              l={
                <>
                  Asset name
                  <Req />
                </>
              }
            >
              {ip('name', 'e.g. Workshop door 3')}
            </Lf>
            <Lf
              l={
                <>
                  Asset type
                  <Req />
                </>
              }
            >
              <Dropdown
                search
                className={miss('type')}
                value={f.type}
                placeholder="Choose a type"
                onChange={(v) => {
                  up({ type: v });
                  setMissing([]);
                }}
                options={ATYPES.map((t) => ({ value: t, label: t }))}
              />
            </Lf>
          </div>
          <div className="two">
            <Lf l="Asset number">{ip('no')}</Lf>
            <Lf l="Location">{ip('loc', 'e.g. Loading bay')}</Lf>
          </div>
        </div>
      </div>
      <div className="two">
        <Lf l="Manufacturer">{ip('make')}</Lf>
        <Lf l="Model number">{ip('model')}</Lf>
      </div>
      <Lf l="Description of asset">
        <textarea className="in" rows={2} value={f.desc} onChange={(e) => up({ desc: e.target.value })} />
      </Lf>
      <Lf l="Condition">
        <div className="tseg c4">
          {CONDS.map((c) => (
            <button key={c} type="button" className={f.cond === c ? 'on' : ''} onClick={() => up({ cond: c })}>
              {c}
            </button>
          ))}
        </div>
      </Lf>
      <div className="three">
        <Lf l="Service frequency">
          <Dropdown
            value={f.freq}
            onChange={(v) => up({ freq: v })}
            options={FREQS.map((x) => ({ value: x, label: x }))}
          />
        </Lf>
        <Lf l="Last service date">{dp('last')}</Lf>
        <Lf l="Next service date">{dp('next')}</Lf>
      </div>
      <div className="two">
        <Lf l="Date installed">{dp('inst')}</Lf>
        <Lf
          l={
            <>
              Warranty expires <small>Leave blank if none</small>
            </>
          }
        >
          {dp('warr')}
        </Lf>
      </div>
      <div className="two">
        <Lf
          l={
            <>
              Replacement due <small>For future reference</small>
            </>
          }
        >
          {dp('repl')}
        </Lf>
        <div className="lf">
          <span>QR code</span>
          <div className="afqr">
            <QrCode text={`https://jobs.ionfm.co.uk/a/${f.no || nextId()}`} cell={3} />
            <small>Made from the asset number. Print it from the asset once saved.</small>
          </div>
        </div>
      </div>
      <div className="parts">
        <small>
          What&apos;s on this asset <span>Optional. For a panel, add the devices it covers.</span>
        </small>
        {f.parts.map((p, i) => (
          <div key={i} className="partr">
            <input
              className="in"
              value={p.n}
              placeholder="Item"
              onChange={(e) => up({ parts: f.parts.map((x, j) => (j === i ? { ...x, n: e.target.value } : x)) })}
            />
            <input
              className="in qty"
              value={p.q}
              inputMode="numeric"
              placeholder="Qty"
              onChange={(e) => up({ parts: f.parts.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })}
            />
            <button
              type="button"
              className="circ sm"
              aria-label="Remove"
              onClick={() => up({ parts: f.parts.filter((_, j) => j !== i) })}
            >
              <Icon name="x" />
            </button>
          </div>
        ))}
        <button type="button" className="linkb" onClick={() => up({ parts: [...f.parts, { n: '', q: '' }] })}>
          <Icon name="plus" />
          Add item
        </button>
      </div>
    </Modal>
  );
}
