import { useEffect, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, EmptyState } from '../components/ui';
import { api } from '../lib/api';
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

export function TrackerPage() {
  const [pings, setPings] = useState<PingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function load() {
    setLoading(true);
    try {
      setPings(await api<PingRow[]>('/tracker/pings'));
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load pings' });
    } finally {
      setLoading(false);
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

  return (
    <Layout title="GPS Tracker">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}
        <div className="flex items-center justify-between">
          <span className="text-xs text-[var(--muted)]">{pings.length} recent location pings</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={load}>Refresh</Button>
            <Button onClick={recordMyLocation}>
              <Navigation className="w-3.5 h-3.5" />
              <span>Record My Location</span>
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading location pings...</div>
          ) : pings.length === 0 ? (
            <EmptyState
              message="No GPS pings recorded yet"
              sub="Location pings are captured automatically from the engineer mobile app on clock-on and job transitions."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">User / Engineer</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Coordinates</th>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3 text-right">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {pings.map((p) => (
                    <tr key={p.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar initials={p.user.initials} color={p.user.avatarColor} />
                          <div>
                            <div className="font-semibold text-[var(--head)]">{p.user.name}</div>
                            {p.engineer?.vanReg && (
                              <div className="text-[11px] text-[var(--muted)]">Van {p.engineer.vanReg}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--head)]">{p.event}</td>
                      <td className="px-4 py-3 text-[var(--ink)]">
                        {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                      </td>
                      <td className="px-4 py-3 text-[var(--muted)]">{formatDateTime(p.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={`https://maps.google.com/?q=${p.lat},${p.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--limeInk)] hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Open Map</span>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
