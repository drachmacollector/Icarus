import { useMemo } from "react";
import Globe from "react-globe.gl";
import type { HeatPoint } from "../utils/heatmapUtils";

export default function HeatMapGlobe({ points }: { points: HeatPoint[] }) {
  const heatmaps = useMemo(
    () =>
      points.length
        ? [{ points, bandwidth: 2.5, baseAltitude: 0.01, topAltitude: 0.2 }]
        : [],
    [points]
  );

  return (
    <Globe
      globeImageUrl="https://unpkg.com/three-globe/example/img/earth-night.jpg"
      backgroundImageUrl="https://unpkg.com/three-globe/example/img/night-sky.png"
      backgroundColor="rgba(0,0,0,0)"
      heatmapsData={heatmaps}
      heatmapPoints="points"
      heatmapPointLat="lat"
      heatmapPointLng="lng"
      heatmapPointWeight="weight"
      heatmapBandwidth="bandwidth"
      heatmapBaseAltitude="baseAltitude"
      heatmapTopAltitude="topAltitude"
      heatmapsTransitionDuration={500}
    />
  );
}
