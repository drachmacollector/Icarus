import { format, subDays } from "date-fns";

export const MIN_EVENT_DATE = new Date("2010-01-01");

/**
 * Formats a Date as `yyyy-MM-dd` using the viewer's *local* calendar day.
 * `toISOString().slice(0, 10)` converts to UTC first, which shifts the day
 * backwards for anyone ahead of UTC (e.g. IST at local midnight).
 */
export function toDateParam(d: Date | null | undefined): string | undefined {
  return d ? format(d, "yyyy-MM-dd") : undefined;
}

/** `yyyy-MM-dd` for the UTC calendar day `daysAgo` days before now. */
export function utcDateString(daysAgo = 0): string {
  const d = subDays(new Date(), daysAgo);
  return d.toISOString().slice(0, 10);
}

/**
 * NOAA SWPC timestamps look like `2026-12-01T12:00:00` or
 * `2026-12-01 12:00:00` with no zone designator, but they are UTC.
 * `new Date()` would parse them as local time, so tag them explicitly.
 */
export function parseUtc(ts: string): Date {
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(ts)) return new Date(ts);
  return new Date(ts.replace(" ", "T") + "Z");
}

/** `2025-07-01 14:23 UTC` */
export function formatUtcLabel(input: string | Date): string {
  const d = typeof input === "string" ? parseUtc(input) : input;
  return d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

/** `1d 4h`, `3h 20m`, `12m` — for countdowns and "x ago" labels. */
export function formatDuration(ms: number): string {
  const abs = Math.abs(ms);
  const m = Math.floor(abs / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${mm}m`;
  return `${mm}m`;
}

/**
 * Turns optional picker dates into a valid DONKI range. A lone end date gets a
 * 30-day window ending on it (the API default start — 30 days before *today* —
 * would otherwise fall after the end and return nothing); a lone start date
 * runs to today; an inverted range is swapped.
 */
export function resolveRange(
  start: Date | null | undefined,
  end: Date | null | undefined
): { startDate?: string; endDate?: string } {
  if (start && end && start > end) [start, end] = [end, start];
  if (!start && end) start = subDays(end, 30);
  return { startDate: toDateParam(start), endDate: toDateParam(end) };
}
