import { fetchKpForecast, fetchOvation } from "../api/auroraApi";
import { useAsync } from "../../lib/useAsync";

const FIFTEEN_MIN = 15 * 60 * 1000;

export default function useAuroraData(withOvation: boolean) {
  const kp = useAsync(() => fetchKpForecast(24), FIFTEEN_MIN);
  const ovation = useAsync(
    () => (withOvation ? fetchOvation(5) : Promise.resolve(null)),
    withOvation ? FIFTEEN_MIN : undefined
  );

  return {
    kpForecast: kp.data ?? [],
    loading: kp.loading,
    error: kp.error ? "Failed to load aurora data" : null,
    ovation: ovation.data,
    ovationLoading: withOvation && ovation.loading,
    ovationError: withOvation && ovation.error ? "Failed to load OVATION nowcast" : null,
  };
}
