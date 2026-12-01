import { useState, useEffect, useCallback, useRef } from "react";
import { fetchFlareData } from "../utils/api";
import { clearDonkiCache } from "../../lib/donki";
import { mapHelioToEarth } from "../utils/geoUtils";
import { parseSourceLocation } from "../../lib/solar";
import type { Flare } from "../../lib/types";

interface Options {
  /** `yyyy-MM-dd`; defaults to 30 days ago. */
  startDate?: string;
  /** `yyyy-MM-dd`; defaults to today. */
  endDate?: string;
}

/** Fetches DONKI solar flares and projects each onto Earth-globe coordinates. */
export default function useFlareData({ startDate, endDate }: Options = {}) {
  const [flares, setFlares] = useState<Flare[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const requestId = useRef(0);

  const loadData = useCallback(
    async (force = false) => {
      const id = ++requestId.current;
      if (force) clearDonkiCache();
      setLoading(true);
      setError(null);

      try {
        const data = await fetchFlareData({ startDate, endDate });
        if (id !== requestId.current) return; // a newer request superseded this one

        setUpdatedAt(new Date());
        setFlares(
          data.map((event): Flare => {
            const src = parseSourceLocation(event.sourceLocation);
            const pos = src ? mapHelioToEarth(src.lat, src.lng) : null;
            return { ...(event as Flare), lat: pos?.lat ?? null, lng: pos?.lng ?? null };
          })
        );
      } catch (err) {
        if (id !== requestId.current) return;
        console.error("Error fetching flare data:", err);
        setFlares([]);
        setError("Failed to load solar flare data from NASA DONKI.");
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [startDate, endDate]
  );

  useEffect(() => {
    const counter = requestId;
    loadData();
    return () => {
      counter.current++; // ignore results after unmount / param change
    };
  }, [loadData]);

  const refresh = useCallback(() => loadData(true), [loadData]);

  return { flares, loading, error, refresh, updatedAt };
}
