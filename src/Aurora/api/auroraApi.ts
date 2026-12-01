import { fetchKpSeries, upcomingKp } from "../../lib/noaa";
import type { KpPoint } from "../../lib/types";

export { fetchOvation } from "../../lib/noaa";

/** Kp for the current 3-hour block and the next `hours` hours (NOAA SWPC). */
export async function fetchKpForecast(hours = 24): Promise<KpPoint[]> {
  return upcomingKp(await fetchKpSeries(), new Date(), hours);
}
