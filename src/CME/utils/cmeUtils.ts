import { parseSourceLocation, wrapLng } from "../../lib/solar";
import type { Cme, CmeAnalysis } from "../../lib/types";

const AU_KM = 149_597_870.7;
const rad = (d: number) => (d * Math.PI) / 180;

/** DONKI timestamps like `2026-11-01T19:00Z` parse fine in `Date`. */
const toMs = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/**
 * Constant-speed transit time (hours) from Sun to Earth for a CME at `speed` km/s.
 * `1 AU / v`, with km ÷ (km/s) = s → ÷ 3600 = h. A 1000 km/s CME needs ~41.6 h.
 * (Real CMEs drag toward the solar-wind speed, so slow ones arrive earlier and
 * fast ones later than this; treat the result as a rough estimate.)
 */
export function transitHours(speedKmS: number): number | null {
  return speedKmS > 0 ? AU_KM / speedKmS / 3600 : null;
}

/** Angular separation (deg) between a CME direction (HEEQ lat/lon) and the Sun–Earth line. */
export function angleFromEarthLine(lat: number, lon: number): number {
  const c = Math.cos(rad(lat)) * Math.cos(rad(lon));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

/**
 * Summarise a raw DONKI CME: pick the "most accurate" analysis (not blindly
 * the first), decide whether it is Earth-directed, and attach an arrival time —
 * the NOAA/ENLIL shock-arrival prediction when one exists, else a ballistic
 * estimate for Earth-directed events.
 */
export function parseCmeAnalysis(cme: Record<string, any>): CmeAnalysis {
  const list: Record<string, any>[] = cme.cmeAnalyses ?? [];
  const a = list.find((x) => x.isMostAccurate) ?? list[0] ?? {};

  const speed = Number(a.speed) || 0;
  const latitude = typeof a.latitude === "number" ? a.latitude : null;
  const longitude = typeof a.longitude === "number" ? a.longitude : null;
  const halfAngle = typeof a.halfAngle === "number" ? a.halfAngle : null;

  const enlil: Record<string, any>[] = a.enlilList ?? [];
  const modelled = enlil
    .map((e) => e.estimatedShockArrivalTime as string | null)
    .filter((t): t is string => !!t)
    .sort()[0];

  const earthDirected =
    enlil.some((e) => e.isEarthGB || e.estimatedShockArrivalTime) ||
    (latitude !== null &&
      longitude !== null &&
      halfAngle !== null &&
      angleFromEarthLine(latitude, longitude) <= halfAngle);

  let arrivalTime: string | null = null;
  let arrivalIsModelled = false;
  if (modelled) {
    arrivalTime = modelled;
    arrivalIsModelled = true;
  } else if (earthDirected && speed > 0 && !Number.isNaN(toMs(cme.startTime))) {
    const hours = transitHours(speed)!;
    arrivalTime = new Date(toMs(cme.startTime) + hours * 3_600_000).toISOString();
  }

  return { speed, latitude, longitude, halfAngle, arrivalTime, arrivalIsModelled, earthDirected };
}

/**
 * Globe position for a CME, in the same convention as flares (north/east positive).
 * Prefer the catalogued source location; otherwise use the analysed direction.
 * DONKI analysis longitude is HEEQ (west positive), so it is negated to match.
 * No position at all → `null` so the CME is not drawn at (0°, 0°).
 */
export function cmeGlobePosition(
  cme: Record<string, any>,
  analysis: CmeAnalysis
): { lat: number; lng: number } | null {
  const src = parseSourceLocation(cme.sourceLocation);
  if (src) return src;
  if (analysis.latitude !== null && analysis.longitude !== null) {
    return { lat: analysis.latitude, lng: wrapLng(-analysis.longitude) };
  }
  return null;
}

/** Severity band used by every CME view (colour, label, filters). */
export type CmeSeverity = "major" | "moderate" | "minor";
export function cmeSeverity(speedKmS: number): CmeSeverity {
  if (speedKmS > 1000) return "major";
  if (speedKmS > 500) return "moderate";
  return "minor";
}

export function enrichCme(raw: Record<string, any>): Cme {
  const analysis = parseCmeAnalysis(raw);
  const pos = cmeGlobePosition(raw, analysis);
  return { ...(raw as Cme), analysis, lat: pos?.lat ?? null, lng: pos?.lng ?? null };
}
