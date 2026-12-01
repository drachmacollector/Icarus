import { utcDateString, formatUtcLabel } from "../../lib/dates";

/** `YYYY-MM-DD` for 30 days before now (UTC). */
export function defaultStartDateUTC(): string {
  return utcDateString(30);
}

/** `YYYY-MM-DD` for today (UTC). */
export function defaultEndDateUTC(): string {
  return utcDateString(0);
}

/** Formats an ISO timestamp as e.g. `2025-07-01 14:23 UTC`. */
export function formatUTCTimeLabel(isoString: string): string {
  return formatUtcLabel(isoString);
}
