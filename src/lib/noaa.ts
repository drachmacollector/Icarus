import axios from "axios";
import { SWPC_BASE } from "./config";
import { parseUtc } from "./dates";
import type { KpPoint } from "./types";

const get = async <T>(path: string, timeout = 20000): Promise<T> =>
  (await axios.get<T>(`${SWPC_BASE}/${path}`, { timeout })).data;

// ── Kp ────────────────────────────────────────────────────────────────────

type KpRow =
  | { time_tag: string; kp: number | string; observed?: string; noaa_scale?: string | null }
  | [string, string | number, string?, (string | null)?];

/**
 * NOAA's Kp forecast product (observed + estimated + 3-day prediction, 3-hourly).
 * The feed has been served both as an array of objects and as a header-prefixed
 * array of arrays; both shapes are normalised here.
 */
export async function fetchKpSeries(): Promise<KpPoint[]> {
  const raw = await get<KpRow[]>("products/noaa-planetary-k-index-forecast.json");
  const rows = Array.isArray(raw) ? raw : [];

  return rows
    .map((r): KpPoint | null => {
      const [t, kp, obs, scale] = Array.isArray(r)
        ? r
        : [r.time_tag, r.kp, r.observed, r.noaa_scale ?? null];
      const value = Number(kp);
      if (!t || typeof t !== "string" || Number.isNaN(value) || t === "time_tag") return null;
      const observed = obs === "observed" || obs === "estimated" ? obs : "predicted";
      return { time: parseUtc(t), kp: value, observed, noaaScale: scale ?? null };
    })
    .filter((p): p is KpPoint => p !== null);
}

/** Points at or after the 3-hour block containing `now`. */
export function upcomingKp(series: KpPoint[], now = new Date(), hours = 24): KpPoint[] {
  const start = now.getTime() - 3 * 3600_000;
  const end = now.getTime() + hours * 3600_000;
  return series.filter((p) => p.time.getTime() > start && p.time.getTime() <= end);
}

/** The most recent non-predicted Kp value (the "current" Kp). */
export function currentKp(series: KpPoint[]): KpPoint | null {
  const real = series.filter((p) => p.observed !== "predicted");
  return real[real.length - 1] ?? series[0] ?? null;
}

// ── Live conditions ───────────────────────────────────────────────────────

export interface LiveConditions {
  /** Latest GOES long-band (0.1–0.8 nm) X-ray flux in W/m². */
  xrayFlux: number | null;
  xrayTime: Date | null;
  /** Solar wind bulk speed, km/s. */
  windSpeed: number | null;
  /** Interplanetary magnetic field total strength / southward component, nT. */
  bt: number | null;
  bz: number | null;
  /** NOAA Space Weather Scales: R (radio), S (radiation), G (geomagnetic). */
  scales: { R: number; S: number; G: number } | null;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

export async function fetchLiveConditions(): Promise<LiveConditions> {
  const [xr, wind, mag, scales] = await Promise.allSettled([
    get<{ time_tag: string; flux: number; energy: string }[]>("json/goes/primary/xrays-6-hour.json", 30000),
    get<{ proton_speed: number }[]>("products/summary/solar-wind-speed.json"),
    get<{ bt: number; bz_gsm: number }[]>("products/summary/solar-wind-mag-field.json"),
    get<Record<string, any>>("products/noaa-scales.json"),
  ]);

  let xrayFlux: number | null = null;
  let xrayTime: Date | null = null;
  if (xr.status === "fulfilled") {
    const longBand = xr.value.filter((x) => x.energy === "0.1-0.8nm" && num(x.flux) !== null);
    const last = longBand[longBand.length - 1];
    if (last) {
      xrayFlux = last.flux;
      xrayTime = parseUtc(last.time_tag);
    }
  }

  const w = wind.status === "fulfilled" ? wind.value[0] : undefined;
  const m = mag.status === "fulfilled" ? mag.value[0] : undefined;

  let sc: LiveConditions["scales"] = null;
  if (scales.status === "fulfilled") {
    const cur = scales.value["0"];
    if (cur) {
      sc = {
        R: num(cur.R?.Scale) ?? 0,
        S: num(cur.S?.Scale) ?? 0,
        G: num(cur.G?.Scale) ?? 0,
      };
    }
  }

  return {
    xrayFlux,
    xrayTime,
    windSpeed: num(w?.proton_speed),
    bt: num(m?.bt),
    bz: num(m?.bz_gsm),
    scales: sc,
  };
}

// ── Alerts ────────────────────────────────────────────────────────────────

export interface SwpcAlert {
  id: string;
  issued: Date;
  code: string;
  headline: string;
  body: string;
  severity: "info" | "watch" | "warning" | "alert";
}

/** Parse the free-text SWPC message into a headline, body and rough severity. */
function parseAlert(a: { product_id: string; issue_datetime: string; message: string }): SwpcAlert {
  const lines = a.message.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const code = lines.find((l) => l.startsWith("Space Weather Message Code:"))?.split(":")[1]?.trim() ?? a.product_id;
  const headIdx = lines.findIndex((l) => /^(ALERT|WARNING|WATCH|SUMMARY|CONTINUED ALERT|EXTENDED WARNING):/.test(l));
  const headline = headIdx >= 0 ? lines[headIdx] : lines[0] ?? a.product_id;
  const body = lines
    .filter((l, i) => i !== headIdx && !/^(Space Weather Message Code|Serial Number|Issue Time):/.test(l))
    .join("\n");
  const kind = headline.split(":")[0];
  const severity: SwpcAlert["severity"] =
    kind.includes("ALERT") ? "alert" : kind.includes("WARNING") ? "warning" : kind === "WATCH" ? "watch" : "info";
  return {
    id: `${a.product_id}-${a.issue_datetime}`,
    issued: parseUtc(a.issue_datetime),
    code,
    headline,
    body,
    severity,
  };
}

export async function fetchAlerts(limit = 25): Promise<SwpcAlert[]> {
  const raw = await get<{ product_id: string; issue_datetime: string; message: string }[]>("products/alerts.json");
  return raw
    .map(parseAlert)
    .sort((a, b) => b.issued.getTime() - a.issued.getTime())
    .slice(0, limit);
}

// ── OVATION aurora nowcast ────────────────────────────────────────────────

export interface OvationPoint {
  lat: number;
  lng: number;
  /** Aurora probability / intensity 0–100. */
  value: number;
}

export interface OvationNowcast {
  observationTime: Date;
  forecastTime: Date;
  points: OvationPoint[];
}

/** NOAA OVATION Prime aurora nowcast (1°×1° grid), thresholded to visible values. */
export async function fetchOvation(minValue = 5): Promise<OvationNowcast> {
  const d = await get<{
    "Observation Time": string;
    "Forecast Time": string;
    coordinates: [number, number, number][];
  }>("json/ovation_aurora_latest.json", 30000);

  const points: OvationPoint[] = [];
  for (const [lng, lat, value] of d.coordinates) {
    if (value >= minValue) points.push({ lat, lng: lng > 180 ? lng - 360 : lng, value });
  }
  return {
    observationTime: parseUtc(d["Observation Time"]),
    forecastTime: parseUtc(d["Forecast Time"]),
    points,
  };
}
