import { flareClassToFlux } from "../../lib/solar";
import type { Cme, Flare } from "../../lib/types";

export interface HeatPoint {
  lat: number;
  lng: number;
  weight: number;
}

/** Flare weight on a log scale: C1 = 1, M1 = 2, X1 = 3 (B/A flares count as little). */
export function flareWeight(classType?: string): number {
  const flux = flareClassToFlux(classType);
  if (!flux) return 0.3;
  return Math.min(5, Math.max(0.2, 1 + Math.log10(flux / 1e-6)));
}

/** CME weight grows with speed: 500 km/s = 1, 1000 km/s = 2 (clamped to 0.3–3). */
export function cmeWeight(speedKmS: number): number {
  return Math.min(3, Math.max(0.3, speedKmS / 500));
}

/**
 * Merge flares and CMEs into weighted heatmap points. Events without a known
 * position are skipped, so a CME lacking a direction can't pile up at (0°, 0°).
 */
export function buildHeatmapPoints(flares: Flare[] = [], cmes: Cme[] = []): HeatPoint[] {
  const pts: HeatPoint[] = [];

  for (const f of flares) {
    if (f.lat != null && f.lng != null) pts.push({ lat: f.lat, lng: f.lng, weight: flareWeight(f.classType) });
  }
  for (const c of cmes) {
    if (c.lat != null && c.lng != null) pts.push({ lat: c.lat, lng: c.lng, weight: cmeWeight(c.analysis.speed) });
  }
  return pts;
}
