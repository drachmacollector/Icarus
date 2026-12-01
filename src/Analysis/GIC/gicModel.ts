import { flareLetter } from "../../lib/solar";
import type { Flare } from "../../lib/types";

/** Flare-driven amplification factor α (from gic.ipynb; tune against real GIC measurements). */
export const FLARE_AMPLIFICATION = 2.0;
/** 10% multiplicative noise → 90% interval is ±1.645σ ≈ ±16.45%. */
export const CI_FRACTION = 1.645 * 0.1;

export type RiskTier = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface GICResult {
  kp: number;
  pFlare: number;
  gicKpOnly: number;
  gicComposite: number;
  gicLow: number;
  gicHigh: number;
  flareBoostPct: number;
  risk: RiskTier;
}

/** Baseline GIC (A/km) from Kp: `0.7 · e^(0.6·Kp)`. */
export function gicFromKp(kp: number): number {
  return 0.7 * Math.exp(0.6 * kp);
}

/** Tiers identical to the notebook and to the "Risk Tier Classification" table in the UI. */
export function getRiskTier(gic: number): RiskTier {
  if (gic < 2) return "LOW";
  if (gic < 10) return "MEDIUM";
  if (gic < 50) return "HIGH";
  return "CRITICAL";
}

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

/** Composite GIC: `GIC_kp · (1 + α · P_flare)` with a ±16.45% (90%) interval. */
export function computeGIC(pFlare: number, kp: number): GICResult {
  const p = Math.min(1, Math.max(0, pFlare));
  const base = gicFromKp(kp);
  const composite = base * (1 + FLARE_AMPLIFICATION * p);
  return {
    kp,
    pFlare: round(p, 3),
    gicKpOnly: round(base, 2),
    gicComposite: round(composite, 2),
    gicLow: round(composite * (1 - CI_FRACTION), 2),
    gicHigh: round(composite * (1 + CI_FRACTION), 2),
    flareBoostPct: round(FLARE_AMPLIFICATION * p * 100, 1),
    risk: getRiskTier(composite),
  };
}

const DAY_MS = 86_400_000;

/**
 * Probability of at least one M- or X-class flare in the next 24 h, from the
 * recent flare record: recency-weighted Poisson rate with a 7-day half-life,
 * `P = 1 − e^(−λ)`. This is a *base-rate* estimate — the notebook's SHARP
 * magnetogram classifier needs active-region features that aren't available
 * in the browser.
 *
 * @param windowDays length of the fetched record, used to normalise the rate.
 */
export function flareProbability24h(
  flares: Pick<Flare, "classType" | "peakTime">[],
  windowDays = 30,
  now = Date.now(),
  halfLifeDays = 7
): number {
  const k = Math.LN2 / halfLifeDays;
  let weighted = 0;
  for (const f of flares) {
    const l = flareLetter(f.classType);
    if (l !== "M" && l !== "X") continue;
    const ageDays = Math.max(0, (now - Date.parse(f.peakTime)) / DAY_MS);
    if (ageDays > windowDays) continue;
    weighted += Math.exp(-k * ageDays);
  }
  // ∫₀^T e^(−kt) dt: the weighted length of the observation window.
  const norm = (1 - Math.exp(-k * windowDays)) / k;
  const lambdaPerDay = weighted / norm;
  return Math.min(0.99, Math.max(0.01, 1 - Math.exp(-lambdaPerDay)));
}
