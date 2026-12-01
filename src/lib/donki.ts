import axios from "axios";
import { DONKI_BASE, DONKI_MIRROR, NASA_API_KEY } from "./config";
import { utcDateString } from "./dates";

const TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; promise: Promise<unknown[]> }>();

export interface DonkiRange {
  startDate?: string;
  endDate?: string;
}

export const defaultRange = (): Required<DonkiRange> => ({
  startDate: utcDateString(30),
  endDate: utcDateString(0),
});

/**
 * Fetch a DONKI list endpoint (`FLR`, `CME`, `GST`, `HSS`, ...).
 * Results are cached for 10 minutes and concurrent callers share one request,
 * so pages that need the same data (Flares + Heatmap + Analysis) don't each
 * burn NASA rate limit. Failed requests are evicted so a retry hits the network.
 */
export function fetchDonki<T = unknown>(
  endpoint: string,
  range: DonkiRange = {}
): Promise<T[]> {
  const def = defaultRange();
  const startDate = range.startDate || def.startDate;
  const endDate = range.endDate || def.endDate;
  const key = `${endpoint}|${startDate}|${endDate}`;

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise as Promise<T[]>;

  const viaGateway = () =>
    axios.get(`${DONKI_BASE}/${endpoint}`, {
      params: { startDate, endDate, api_key: NASA_API_KEY },
      timeout: 60000,
    });
  // CCMC's own keyless web service: used when the api.nasa.gov gateway is
  // rate-limited (DEMO_KEY allows only a handful of calls per hour) or down.
  const viaMirror = () =>
    axios.get(`${DONKI_MIRROR}/${endpoint}`, { params: { startDate, endDate }, timeout: 60000 });

  const promise = viaGateway()
    .catch(() => viaMirror())
    .then((res) => (Array.isArray(res.data) ? (res.data as T[]) : []))
    .catch((err) => {
      cache.delete(key);
      throw err;
    });

  cache.set(key, { at: Date.now(), promise });
  return promise;
}

/** Drop cached responses (used by manual "refresh" buttons). */
export function clearDonkiCache() {
  cache.clear();
}
