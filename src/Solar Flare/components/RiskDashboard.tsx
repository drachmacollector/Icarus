import { AlertTriangle, Globe, Clock, Activity } from "lucide-react";
import { flareClassToFlux, flareLetter, radioBlackoutScale } from "../../lib/solar";
import { formatUtcLabel } from "../../lib/dates";
import type { Flare } from "../../lib/types";

interface Props {
  flares: Flare[];
  /** When true only flares from the last 24 h count; otherwise the whole supplied period. */
  live?: boolean;
  updatedAt?: Date | null;
}

const DAY_MS = 24 * 3600 * 1000;

export default function RiskDashboard({ flares, live = true, updatedAt }: Props) {
  const considered = live
    ? flares.filter((f) => Date.now() - Date.parse(f.peakTime) <= DAY_MS)
    : flares;

  const peak = considered.reduce<{ flux: number; cls: string } | null>((best, f) => {
    const flux = flareClassToFlux(f.classType);
    return flux !== null && (!best || flux > best.flux) ? { flux, cls: f.classType! } : best;
  }, null);

  const rScale = radioBlackoutScale(peak?.flux);
  const counts = { X: 0, M: 0, C: 0 };
  for (const f of considered) {
    const l = flareLetter(f.classType);
    if (l === "X" || l === "M" || l === "C") counts[l]++;
  }

  const risk =
    rScale >= 3
      ? { level: "HIGH", className: "risk-badge high", label: "Wide-area HF blackout on the sunlit side" }
      : rScale >= 1
        ? { level: "MODERATE", className: "risk-badge moderate", label: "Limited HF radio degradation" }
        : { level: "LOW", className: "risk-badge low", label: "Normal HF radio conditions" };

  const scope = live ? "last 24 h" : "selected period";

  return (
    <div className="risk-container">
      <div className="risk-card">
        <div className="risk-header" />

        <div className="section">
          <p className="subheading">Current Risk Level ({scope})</p>
          <div className={risk.className}>
            <AlertTriangle className="icon-sm" />
            <span>{risk.level}</span>
          </div>
          <p className="risk-label">{risk.label}</p>
        </div>

        <div className="section">
          <div className="blackout-title">
            <Globe className="icon-sm" />
            <span>
              Radio Blackout Scale: {rScale > 0 ? `R${rScale}` : "none"}
              {peak ? ` · peak ${peak.cls}` : ""}
            </span>
          </div>
          <p className="blackout-info">
            {considered.length === 0
              ? `No flares in the ${scope}`
              : `${considered.length} flares — X: ${counts.X} · M: ${counts.M} · C: ${counts.C}`}
          </p>
        </div>

        <div className="section">
          <div className="impact-title">
            <Activity className="icon-sm" />
            <span>Impact Summary</span>
          </div>
          <ul className="impact-list">
            <li>HF Communications: {rScale === 0 ? "Nominal" : rScale >= 3 ? "Blackout (sunlit side)" : "Degraded"}</li>
            <li>Navigation (GPS): {rScale >= 3 ? "Possible signal loss" : "Stable"}</li>
            <li>Polar Routes: {rScale >= 1 ? "Risk of signal fade" : "No disruption"}</li>
          </ul>
        </div>

        <div className="section last-updated">
          <Clock className="icon-sm" />
          <span>Last updated: {updatedAt ? formatUtcLabel(updatedAt) : "—"}</span>
        </div>
      </div>
    </div>
  );
}
