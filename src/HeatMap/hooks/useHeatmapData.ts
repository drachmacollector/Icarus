import { useMemo } from "react";
import useFlareData from "../../Solar Flare/hooks/useFlareData";
import useCmeData from "../../CME/hooks/useCmeData";
import { buildHeatmapPoints } from "../utils/heatmapUtils";

/** Fetches flares and CMEs and builds a unified, weighted heatmap point array. */
export default function useHeatmapData(range: { startDate?: string; endDate?: string } = {}) {
  const { flares } = useFlareData(range);
  const { cmes } = useCmeData(range);

  const points = useMemo(() => buildHeatmapPoints(flares, cmes), [flares, cmes]);
  return { points };
}
