import * as Location from 'expo-location';

import { api } from './api';

// expo-location uses the browser's geolocation API on the web.
let denied = false;
let asked = false;

/** Asks for location once. Returns false when refused; the app keeps working without it. */
export async function locationAllowed(): Promise<boolean> {
  if (denied) return false;
  try {
    const cur = await Location.getForegroundPermissionsAsync();
    if (cur.granted) return true;
    if (asked && !cur.canAskAgain) {
      denied = true;
      return false;
    }
    asked = true;
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) denied = true;
    return perm.granted;
  } catch {
    denied = true;
    return false;
  }
}

export const locationDenied = () => denied;

/**
 * Records where the engineer is, for the office tracker. Best effort: never blocks the engineer.
 * Events: clock_on, clock_off, travel (driving to a job), arrive, onsite, complete, checkin (clocked on, between jobs).
 */
export async function sendPing(event: string, opts: { jobId?: number; engineerId?: number } = {}) {
  if (!(await locationAllowed())) return;
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: event === 'travel' ? Location.Accuracy.High : Location.Accuracy.Balanced });
    await api.ping({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy ?? undefined,
      event,
      jobId: opts.jobId,
      engineerId: opts.engineerId,
    });
  } catch {
    // no fix or no signal; try again next time
  }
}
