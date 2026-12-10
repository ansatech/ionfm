import { useEffect, useState, type ReactNode } from 'react';
import { DatePicker } from '../../components/ui/DatePicker';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { QrCode } from '../../components/ui/QrCode';
import { useToast } from '../../components/ui/toastContext';
import { clean, firstError, inputProps } from '../../lib/fieldRules';
import { useClientList } from '../clients/clientsApi';
import { MAX_DOC_BYTES, readAsDataUrl } from '../records/documentsApi';
import { useSiteList } from '../sites/sitesApi';
import { ATYPES, CONDS, FREQS, assetUrl, freqDays, type Cond } from './assetModel';
import { useCreateAsset, useNextAssetTag } from './assetsApi';

type Form = {
  clientId: string;
  siteId: string;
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
  photo: { name: string; mimeType: string; dataUrl: string } | null;
  parts: { n: string; q: string }[];
};

const blank = (): Form => ({
  clientId: '',
  siteId: '',
  name: '',
  type: '',
  no: '',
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

/** Add asset (the prototype's openAssetForm, new mode). Saved to the site through the API. */
export function AssetFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const clients = useClientList();
  const sites = useSiteList();
  const tag = useNextAssetTag(open);
  const create = useCreateAsset();
  const [f, setF] = useState<Form>(blank);
  const [missing, setMissing] = useState<string[]>([]);
  const up = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  // The next free asset number, filled in once it arrives unless one was typed.
  const nextTag = tag.data?.assetTag ?? '';
  useEffect(() => {
    if (open && nextTag) setF((x) => (x.no ? x : { ...x, no: nextTag }));
  }, [open, nextTag]);
  const close = () => {
    setF(blank());
    setMissing([]);
    onClose();
  };
  const save = () => {
    if (!f.siteId) {
      setMissing([...(f.clientId ? [] : ['client']), 'site']);
      return toast('Choose a client and site', { warn: true });
    }
    if (!f.type) {
      setMissing(['type']);
      return toast('Choose an asset type', { warn: true });
    }
    if (!f.name.trim()) {
      setMissing(['name']);
      return toast('Add an asset name', { warn: true });
    }
    const bad = firstError(f.parts.filter((p) => p.n.trim()).map((p) => [`Qty for ${p.n.trim()}`, 'integer', p.q]));
    if (bad) return toast(bad, { warn: true });
    create.mutate(
      {
        siteId: Number(f.siteId),
        assetTag: f.no.trim(),
        name: f.name.trim(),
        category: f.type,
        location: f.loc.trim() || null,
        manufacturer: f.make.trim() || null,
        model: f.model.trim() || null,
        description: f.desc.trim() || null,
        condition: f.cond,
        ppmIntervalDays: freqDays(f.freq),
        lastServiceAt: f.last || null,
        ...(f.next ? { nextServiceDue: f.next } : {}),
        installDate: f.inst || null,
        warrantyUntil: f.warr || null,
        replaceBy: f.repl || null,
        parts: f.parts.filter((p) => p.n.trim()).map((p) => ({ n: p.n.trim(), q: Number(p.q) || 1 })),
        ...(f.photo ? { photo: f.photo } : {}),
      },
      {
        onSuccess: (a) => {
          toast(`Asset saved: ${a.name} ${a.assetTag}`);
          close();
        },
        onError: (e) => toast(`Couldn't save the asset: ${(e as Error).message}`, { warn: true }),
      },
    );
  };
  const ip = (k: 'name' | 'no' | 'loc' | 'make' | 'model', ph = '') => (
    <input
      className={missing.includes(k) ? 'in misserr' : 'in'}
      value={f[k]}
      placeholder={ph}
      onChange={(e) => up({ [k]: e.target.value })}
    />
  );
  const miss = (k: string) => (missing.includes(k) ? 'misserr' : undefined);
  const dp = (k: 'last' | 'next' | 'inst' | 'warr' | 'repl') => (
    <DatePicker value={f[k]} onChange={(v) => up({ [k]: v })} today={new Date()} clearable />
  );
  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_DOC_BYTES) return toast(`${file.name} is over 10 MB, so it wasn't added`, { warn: true });
    up({ photo: { name: file.name, mimeType: file.type, dataUrl: await readAsDataUrl(file) } });
  };
  const siteOpts = (sites.data ?? [])
    .filter((s) => String(s.clientId) === f.clientId)
    .map((s) => ({
      value: String(s.id),
      label: s.name,
      sub: [s.address, s.postcode].filter(Boolean).join(', '),
    }));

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
          <button type="button" className="btn go" onClick={save} disabled={create.isPending}>
            <Icon name="check" />
            {create.isPending ? 'Saving…' : 'Save asset'}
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
            value={f.clientId}
            placeholder={clients.isLoading ? 'Loading clients…' : 'Choose a client'}
            onChange={(v) => {
              up({ clientId: v, siteId: '' });
              setMissing([]);
            }}
            options={(clients.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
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
            value={f.siteId}
            placeholder={!f.clientId ? 'Choose a client first' : siteOpts.length ? 'Choose a site' : 'No sites yet'}
            onChange={(v) => {
              up({ siteId: v });
              setMissing([]);
            }}
            options={siteOpts}
          />
        </Lf>
      </div>
      <div className="afg">
        <div className="afphoto">
          {f.photo ? (
            <>
              <img src={f.photo.dataUrl} alt="" />
              <button type="button" className="circ sm" aria-label="Remove photo" onClick={() => up({ photo: null })}>
                <Icon name="x" />
              </button>
            </>
          ) : (
            <label>
              <Icon name="plus" />
              <span>Photo of asset</span>
              <input type="file" accept="image/*" hidden onChange={(e) => void pickPhoto(e.target.files?.[0])} />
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
            {f.no.trim() ? <QrCode text={assetUrl({ no: f.no.trim() })} cell={3} /> : null}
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
              {...inputProps('integer')}
              placeholder="Qty"
              onChange={(e) =>
                up({ parts: f.parts.map((x, j) => (j === i ? { ...x, q: clean('integer', e.target.value) } : x)) })
              }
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
