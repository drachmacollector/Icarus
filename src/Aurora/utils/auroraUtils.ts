import { wrapLng } from "../../lib/solar";

/** Approximate geomagnetic north pole (IGRF-13, ~2025). The south pole is its antipode. */
export const GEOMAGNETIC_POLE = { lat: 80.9, lng: -72.8 };

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/**
 * Equatorward edge of the auroral oval, in *geomagnetic* latitude, for a given Kp.
 * Empirical fit (Starkov/Feldstein-style): ~67° when quiet, ~46° at Kp 9.
 */
export function kpToGeomagneticLatitude(kp: number): number {
  return 67 - 2.3 * Math.min(9, Math.max(0, kp));
}

/**
 * Back-compat helper: the same boundary as a plain latitude number,
 * measured from the geomagnetic pole.
 */
export const kpToLatitudeBoundary = kpToGeomagneticLatitude;

/**
 * Point at angular distance `distDeg` from `origin` along initial bearing `bearingDeg`
 * (great-circle destination formula).
 */
function destination(origin: { lat: number; lng: number }, bearingDeg: number, distDeg: number) {
  const φ1 = rad(origin.lat);
  const λ1 = rad(origin.lng);
  const θ = rad(bearingDeg);
  const δ = rad(distDeg);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 =
    λ1 +
    Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: deg(φ2), lng: wrapLng(deg(λ2)) };
}

/**
 * Ring of `segments + 1` [lat, lng] points tracing a circle of constant geomagnetic
 * latitude around the north (or south) geomagnetic pole. Because the geomagnetic
 * pole is offset ~10° from the geographic pole, the ring is visibly off-centre —
 * that is why the oval reaches farther south over North America than over Siberia.
 */
export function geomagneticRing(
  geomagLat: number,
  hemisphere: "north" | "south",
  segments = 90
): [number, number][] {
  const pole =
    hemisphere === "north"
      ? GEOMAGNETIC_POLE
      : { lat: -GEOMAGNETIC_POLE.lat, lng: wrapLng(GEOMAGNETIC_POLE.lng + 180) };
  const colat = 90 - geomagLat;
  const ring: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const p = destination(pole, (i / segments) * 360, colat);
    ring.push([p.lat, p.lng]);
  }
  return ring;
}

/** Mid-latitude "can I see it?" rule of thumb: oval edge expressed as the geographic latitude over a given meridian. */
export function lowestVisibleLatitude(kp: number, observerLng: number, hemisphere: "north" | "south" = "north"): number {
  const ring = geomagneticRing(kpToGeomagneticLatitude(kp), hemisphere, 360);
  let best = ring[0];
  let bestDist = Infinity;
  for (const p of ring) {
    const d = Math.abs(wrapLng(p[1] - observerLng));
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best[0];
}
