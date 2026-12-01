import { fetchDonki, type DonkiRange } from "../../lib/donki";

/** Fetch raw DONKI solar-flare (FLR) events. */
export function fetchFlareData(range: DonkiRange = {}) {
  return fetchDonki<Record<string, any>>("FLR", range);
}
