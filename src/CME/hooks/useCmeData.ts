import { useState, useEffect } from "react";
import { fetchCmeEvents } from "../api/cmeApi";
import { enrichCme } from "../utils/cmeUtils";
import type { Cme } from "../../lib/types";

interface Options {
  startDate?: string;
  endDate?: string;
}

export default function useCmeData({ startDate, endDate }: Options = {}) {
  const [cmes, setCmes] = useState<Cme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetchCmeEvents({ startDate, endDate })
      .then((raw) => {
        if (!active) return;
        // Newest first
        setCmes(raw.map(enrichCme).sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime)));
      })
      .catch((e) => {
        console.error("CME fetch error", e);
        if (!active) return;
        setCmes([]);
        setError("Failed to load CME data from NASA DONKI.");
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [startDate, endDate]);

  return { cmes, loading, error };
}
