import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Runs `fn` on mount (and every `refreshMs` if given), exposing
 * `{ data, loading, error, reload }`. Out-of-order or post-unmount results are dropped.
 * `data` keeps the last good value if a refresh fails.
 */
export function useAsync<T>(fn: () => Promise<T>, refreshMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    try {
      const result = await fnRef.current();
      if (id !== seq.current) return;
      setData(result);
      setError(null);
      setUpdatedAt(new Date());
    } catch (e) {
      if (id !== seq.current) return;
      console.error(e);
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const counter = seq;
    reload();
    const timer = refreshMs ? setInterval(reload, refreshMs) : undefined;
    return () => {
      counter.current++;
      if (timer) clearInterval(timer);
    };
  }, [reload, refreshMs]);

  return { data, loading, error, updatedAt, reload };
}
