import type { FlareClassLetter } from "./types";

const HELIO_RE = /^([NS])(\d+(?:\.\d+)?)([EW])(\d+(?:\.\d+)?)$/;

/**
 * Parse a DONKI `sourceLocation` such as `N12W34`.
 * Returns signed degrees: north/east positive, south/west negative.
 */
export function parseSourceLocation(
  loc: string | null | undefined
): { lat: number; lng: number } | null {
  if (!loc) return null;
  const m = HELIO_RE.exec(loc.trim());
  if (!m) return null;
  const lat = (m[1] === "N" ? 1 : -1) * parseFloat(m[2]);
  const lng = (m[3] === "E" ? 1 : -1) * parseFloat(m[4]);
  return { lat, lng };
}

/** Wraps a longitude into [-180, 180]. */
export function wrapLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

/**
 * Peak flux (W/m²) for a GOES class string, e.g. `M5.2` → 5.2e-5.
 * Returns `null` when the class cannot be parsed.
 */
export function flareClassToFlux(cls: string | null | undefined): number | null {
  if (!cls) return null;
  const m = /^([ABCMX])(\d+(?:\.\d+)?)$/i.exec(cls.trim());
  if (!m) return null;
  const base = { A: 1e-8, B: 1e-7, C: 1e-6, M: 1e-5, X: 1e-4 }[
    m[1].toUpperCase() as FlareClassLetter
  ];
  return base * parseFloat(m[2]);
}

/** Inverse of {@link flareClassToFlux}: `5.2e-5` → `M5.2`. */
export function fluxToFlareClass(flux: number): string {
  if (!(flux > 0)) return "A0.0";
  const bands: [FlareClassLetter, number][] = [
    ["X", 1e-4],
    ["M", 1e-5],
    ["C", 1e-6],
    ["B", 1e-7],
    ["A", 1e-8],
  ];
  for (const [letter, base] of bands) {
    if (flux >= base || letter === "A") {
      return `${letter}${(flux / base).toFixed(1)}`;
    }
  }
  return "A0.0";
}

/** Class letter of a GOES class string, or `null`. */
export function flareLetter(cls: string | null | undefined): FlareClassLetter | null {
  const c = cls?.trim()[0]?.toUpperCase();
  return c && "ABCMX".includes(c) ? (c as FlareClassLetter) : null;
}

/**
 * NOAA Space Weather "R" (radio blackout) scale from peak X-ray flux:
 * R1 ≥ M1, R2 ≥ M5, R3 ≥ X1, R4 ≥ X10, R5 ≥ X20. Returns 0 below M1.
 */
export function radioBlackoutScale(flux: number | null | undefined): 0 | 1 | 2 | 3 | 4 | 5 {
  if (!flux || flux < 1e-5) return 0;
  if (flux < 5e-5) return 1;
  if (flux < 1e-4) return 2;
  if (flux < 1e-3) return 3;
  if (flux < 2e-3) return 4;
  return 5;
}
