import { wrapLng } from "../../lib/solar";

/**
 * Projects a heliographic position (as DONKI reports it, relative to the
 * Earth-facing disc) onto the Earth globe for marker placement: solar
 * latitude maps to Earth latitude and solar longitude to Earth longitude,
 * so the disc centre (0°, 0°) sits on the equator/prime meridian and east
 * limb events fall to the east. It is a visual metaphor, not a physical
 * mapping of where a flare's effects land.
 */
export function mapHelioToEarth(helioLat: number, helioLon: number) {
  return { lat: helioLat, lng: wrapLng(helioLon) };
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/**
 * Subsolar point (where the Sun is directly overhead) for a UTC instant,
 * using the standard low-precision solar position algorithm (Astronomical
 * Almanac), accurate to roughly 0.01° — plenty for shading a globe.
 */
export function computeSubsolarPoint(date: Date): { lat: number; lng: number } {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0; // days since J2000

  const L = (280.46 + 0.9856474 * n) % 360; // mean longitude
  const g = rad((357.528 + 0.9856003 * n) % 360); // mean anomaly
  const lambda = rad(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)); // ecliptic lon
  const eps = rad(23.439 - 0.0000004 * n); // obliquity

  const declination = deg(Math.asin(Math.sin(eps) * Math.sin(lambda)));
  const rightAscension = deg(Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)));

  // Greenwich mean sidereal time (deg); subsolar longitude = RA - GMST.
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;
  return { lat: declination, lng: wrapLng(rightAscension - gmst) };
}

/** `true` when a surface point is on the sunlit side of the given subsolar point. */
export function isSunlit(
  lat: number,
  lng: number,
  subsolar: { lat: number; lng: number }
): boolean {
  const cosAngle =
    Math.sin(rad(lat)) * Math.sin(rad(subsolar.lat)) +
    Math.cos(rad(lat)) * Math.cos(rad(subsolar.lat)) * Math.cos(rad(lng - subsolar.lng));
  return cosAngle > 0;
}
