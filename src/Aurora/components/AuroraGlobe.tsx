import { useMemo } from "react";
import Globe from "react-globe.gl";
import { geomagneticRing, kpToGeomagneticLatitude } from "../utils/auroraUtils";
import type { OvationNowcast } from "../../lib/noaa";
import type { KpPoint } from "../../lib/types";

/** Linearly interpolate between two `#rrggbb` colours, t ∈ [0,1]. */
function lerpColor(a: string, b: string, t: number): string {
  const ah = parseInt(a.slice(1), 16);
  const bh = parseInt(b.slice(1), 16);
  const ch = (shift: number) => {
    const x = (ah >> shift) & 0xff;
    const y = (bh >> shift) & 0xff;
    return Math.round(x + (y - x) * t);
  };
  const [r, g, bl] = [ch(16), ch(8), ch(0)];
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

/** Kp [0–9] → green → purple → white. */
export function getAuroraColor(kp: number): string {
  const k = Math.min(9, Math.max(0, kp));
  return k <= 5
    ? lerpColor("#33ff33", "#9933ff", k / 5)
    : lerpColor("#9933ff", "#ffffff", (k - 5) / 4);
}

/** OVATION intensity (0–100) → translucent green. */
function ovationColor(v: number): string {
  const t = Math.min(1, v / 60);
  const g = Math.round(120 + 135 * t);
  const r = Math.round(40 + 200 * Math.max(0, t - 0.7) / 0.3);
  return `rgba(${r}, ${g}, 90, ${0.25 + 0.6 * t})`;
}

interface Props {
  kpEntry?: KpPoint | null;
  ovation?: OvationNowcast | null;
  showOval?: boolean;
}

export default function AuroraGlobe({ kpEntry, ovation, showOval = true }: Props) {
  const paths = useMemo(() => {
    if (!kpEntry || !showOval) return [];
    const geomagLat = kpToGeomagneticLatitude(kpEntry.kp);
    const color = getAuroraColor(kpEntry.kp);
    return (["north", "south"] as const).map((h) => ({
      coords: geomagneticRing(geomagLat, h),
      color,
    }));
  }, [kpEntry, showOval]);

  const kp = kpEntry?.kp ?? 0;

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Globe
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
        backgroundColor="rgba(0,0,0,0)"
        showAtmosphere
        atmosphereColor="#6496ff"
        atmosphereAltitude={0.12}
        pathsData={paths}
        pathPointLat={(p) => (p as [number, number])[0]}
        pathPointLng={(p) => (p as [number, number])[1]}
        pathPoints="coords"
        pathColor={(d) => (d as { color: string }).color}
        pathStroke={1.2 + (kp / 9) * 2}
        pathPointAlt={0.01 + (kp / 9) * 0.03}
        pathTransitionDuration={800}
        pointsData={ovation?.points ?? []}
        pointLat="lat"
        pointLng="lng"
        pointColor={(d) => ovationColor((d as { value: number }).value)}
        pointAltitude={0.005}
        pointRadius={0.5}
        pointsMerge
      />
    </div>
  );
}
