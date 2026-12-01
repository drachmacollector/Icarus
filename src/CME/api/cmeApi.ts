import { fetchDonki, type DonkiRange } from "../../lib/donki";

/** Raw DONKI CME events for a date range (defaults to the last 30 days). */
export function fetchCmeEvents(range: DonkiRange = {}) {
  return fetchDonki<Record<string, any>>("CME", range);
}
