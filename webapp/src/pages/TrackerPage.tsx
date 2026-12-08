import { useEffect, useState } from 'react';
import { Navigation, RefreshCw, Truck } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button } from '../components/ui';
import { api, type Engineer } from '../lib/api';
import { formatDateTime } from '../lib/constants';

interface PingRow {
  id: number;
  event: string;
  lat: number;
  lng: number;
  accuracy?: number | null;
  jobId?: number | null;
  createdAt: string;
  user: { id: number; name: string; email: string; initials: string; avatarColor: string };
  engineer?: { id: number; code: string; name: string; vanReg?: string | null } | null;
}

const SPOTS: [number, number][] = [
  [62, 38],
  [30, 52],
  [70, 22],
  [22, 24],
  [52, 26],
  [26, 34],
  [42, 58],
  [58, 78],
];

export function TrackerPage() {
  const [pings, setPings] = useState<PingRow[]>([]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function load() {
    try {
      const [pRes, eRes] = await Promise.all([
        api<PingRow[]>('/tracker/pings'),
        api<Engineer[]>('/engineers?subcontractors=false'),
      ]);
      setPings(pRes);
      setEngineers(eRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load pings' });
    }
  }

  useEffect(() => {
    load();
  }, []);

  function recordMyLocation() {
    if (!navigator.geolocation) {
      setBanner({ type: 'err', text: 'Geolocation is not supported by this browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await api('/tracker/pings', {
          method: 'POST',
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            event: 'manual_checkin',
          }),
        });
        setBanner({ type: 'ok', text: 'Location ping recorded' });
        await load();
      },
      (err) => setBanner({ type: 'err', text: err.message }),
    );
  }

  const latestByEng = new Map<number, PingRow>();
  for (const p of pings) {
    if (p.engineer?.id && !latestByEng.has(p.engineer.id)) latestByEng.set(p.engineer.id, p);
  }

  const rows = engineers.map((e, idx) => {
    const p = latestByEng.get(e.id);
    const ev = (p?.event || '').toLowerCase();
    const state = ev.includes('travel')
      ? 'Moving'
      : ev.includes('arrive') || ev.includes('clock_on')
        ? 'Idling'
        : 'Stopped';
    const color = state === 'Moving' ? '#5E9B1F' : state === 'Idling' ? '#E39B2D' : '#8A938A';
    return {
      e,
      p,
      state,
      color,
      xy: SPOTS[idx % SPOTS.length],
      reg: e.vanReg || `DK${70 + idx} ION`,
    };
  });

  const moving = rows.filter((r) => r.state === 'Moving').length;
  const idling = rows.filter((r) => r.state === 'Idling').length;
  const stopped = rows.filter((r) => r.state === 'Stopped').length;

  return (
    <Layout title="Tracker">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <section className="attn">
          <div className="att lime cursor-default">
            <span className="bar" />
            <span className="n num">{moving}</span>
            <span className="l">
              Moving
              <small>On the road</small>
            </span>
          </div>
          <div className="att amber cursor-default">
            <span className="bar" />
            <span className="n num">{idling}</span>
            <span className="l">
              On site / Idling
              <small>Checked in</small>
            </span>
          </div>
          <div className="att cursor-default">
            <span className="bar" />
            <span className="n num">{stopped}</span>
            <span className="l">
              Stopped
              <small>Ignition off</small>
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" onClick={load}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
            <Button onClick={recordMyLocation}>
              <Navigation className="w-3.5 h-3.5" /> Record ping
            </Button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[18px]">
          <section className="ion-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Vehicles</h2>
                <p className="m-0 text-[13px] text-[var(--muted)]">{rows.length} vans · {pings.length} total pings</p>
              </div>
              <Truck className="w-5 h-5 text-[var(--muted)]" />
            </div>

            <div className="divide-y divide-[var(--line2)]">
              {rows.map((r) => (
                <div key={r.e.id} className="flex items-center gap-3 py-3">
                  <Avatar initials={r.e.code} color={r.e.avatarColor} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-bold text-[var(--head)] truncate">
                      {r.e.name} <span className="text-[var(--muted)] font-semibold num">{r.reg}</span>
                    </div>
                    <div className="text-xs text-[var(--muted)] truncate">
                      {r.p
                        ? `${r.p.lat.toFixed(4)}, ${r.p.lng.toFixed(4)} · ${formatDateTime(r.p.createdAt)}`
                        : 'Awaiting mobile app GPS ping'}
                    </div>
                  </div>
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold shrink-0"
                    style={{ background: `${r.color}1f`, color: r.color }}
                  >
                    <i className="w-2 h-2 rounded-full" style={{ background: r.color }} />
                    {r.state}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="ion-card overflow-hidden relative min-h-[380px] bg-[#EEF2EA]">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full block">
              <rect width="100" height="100" fill="#EEF2EA" />
              <path d="M0 70 C20 60 30 80 55 72 S85 60 100 66 V100 H0Z" fill="#DCE9F2" />
              <g stroke="#fff" strokeWidth="1.6" fill="none">
                <path d="M0 30 L100 18" />
                <path d="M10 0 L34 100" />
                <path d="M0 55 L100 44" />
                <path d="M60 0 L72 100" />
                <path d="M20 20 L90 80" />
              </g>
              <g stroke="#F6D98B" strokeWidth="2.2" fill="none">
                <path d="M0 40 C30 34 60 40 100 30" />
              </g>
            </svg>

            {rows.map((r) => (
              <span
                key={r.e.id}
                title={`${r.e.name} — ${r.state}`}
                style={{ left: `${r.xy[0]}%`, top: `${r.xy[1]}%`, background: r.color }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-white text-xs font-extrabold flex items-center justify-center ring-2 ring-white shadow-md"
              >
                {r.e.code}
              </span>
            ))}

            <span className="absolute left-[28%] top-[47%] text-xs font-bold text-[#6E756B]">Liverpool</span>
            <span className="absolute left-[64%] top-[33%] text-xs font-bold text-[#6E756B]">Huyton</span>
            <span className="absolute left-[18%] top-[20%] text-xs font-bold text-[#6E756B]">Bootle</span>
            <span className="absolute left-[56%] top-[84%] text-xs font-bold text-[#6E756B]">Speke</span>
          </section>
        </div>
      </div>
    </Layout>
  );
}
