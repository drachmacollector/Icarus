import { useMemo, useState } from "react";
import { fetchKpSeries, currentKp, upcomingKp } from "../../lib/noaa";
import { useAsync } from "../../lib/useAsync";
import { computeGIC, flareProbability24h, type GICResult } from "./gicModel";
import useFlareData from "../../Solar Flare/hooks/useFlareData";

// ─── Sub-components ────────────────────────────────────────────────────────
const RISK_META: Record<string, { color: string; glow: string; icon: string; label: string }> = {
  CRITICAL: { color: "#ff2244", glow: "rgba(255,34,68,0.45)",  icon: "🚨", label: "CRITICAL" },
  HIGH:     { color: "#ff8c00", glow: "rgba(255,140,0,0.4)",   icon: "⚠️",  label: "HIGH"     },
  MEDIUM:   { color: "#ffd700", glow: "rgba(255,215,0,0.35)",  icon: "⚡",  label: "MEDIUM"   },
  LOW:      { color: "#2ed573", glow: "rgba(46,213,115,0.35)", icon: "✅",  label: "LOW"      },
};

function AlertBanner({ result }: { result: GICResult }) {
  const meta = RISK_META[result.risk];
  const isMajorFlare = result.pFlare > 0.6;
  const isModFlare   = result.pFlare > 0.3;

  return (
    <div className="gic-alert-banner" style={{
      borderColor: meta.color,
      boxShadow: `0 0 16px ${meta.glow}`,
    }}>
      <span className="gic-alert-icon">{meta.icon}</span>
      <div className="gic-alert-text">
        {result.risk === "CRITICAL" && "CRITICAL ALERT: Immediate grid protection action required!"}
        {result.risk === "HIGH"     && "HIGH RISK: Prepare GIC mitigation measures."}
        {result.risk === "MEDIUM"   && "Moderate geomagnetic disturbance expected."}
        {result.risk === "LOW"      && "Conditions normal. Continue monitoring."}
        {isMajorFlare && (
          <div className="gic-alert-sub">
            ☀️ Active region flare probability: {Math.round(result.pFlare * 100)}%
            &nbsp;<span style={{ color: meta.color }}>(+{result.flareBoostPct}% GIC amplification)</span>
          </div>
        )}
        {!isMajorFlare && isModFlare && (
          <div className="gic-alert-sub">
            ☀️ Moderate flare probability: {Math.round(result.pFlare * 100)}%
            &nbsp;<span style={{ color: meta.color }}>(+{result.flareBoostPct}% GIC boost)</span>
          </div>
        )}
      </div>
    </div>
  );
}

function RiskBadge({ risk }: { risk: string }) {
  const meta = RISK_META[risk] ?? RISK_META.LOW;
  return (
    <span className="gic-risk-badge" style={{
      color:       meta.color,
      borderColor: meta.color,
      boxShadow:   `0 0 10px ${meta.glow}`,
    }}>
      {meta.label}
    </span>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="gic-metric-row">
      <span className="gic-metric-label">{label}</span>
      <span className="gic-metric-value">{value}</span>
    </div>
  );
}

// ─── Expandable info accordion ─────────────────────────────────────────────
function GICInfoPanel() {
  return (
    <div className="gic-info-content">
      <section className="gic-info-section">
        <h4 className="gic-info-heading">⚡ What is GIC?</h4>
        <p>
          <strong>Geomagnetically Induced Currents (GICs)</strong> are ground-level electric
          currents driven by rapid changes in Earth's magnetic field during geomagnetic storms.
          They can flow through power grids, pipelines, railways and telecommunication cables,
          causing equipment damage or outages.
        </p>
      </section>

      <section className="gic-info-section">
        <h4 className="gic-info-heading">🧮 How is it calculated?</h4>
        <p>
          The base GIC is estimated from the <strong>Kp index</strong> (global magnetic
          disturbance indicator, 0–9) using an exponential model:
        </p>
        <code className="gic-formula">GIC_Kp = 0.7 × e^(0.6 × Kp)</code>
        <p>
          Kp is NOAA's live current value. A <strong>flare amplification</strong> factor then
          scales it by P_flare, the probability of at least one M/X-class flare in the next
          24 h, estimated here from the recency-weighted flare rate in NASA DONKI
          (<code>P = 1 − e<sup>−λ</sup></code>, 7-day half-life):
        </p>
        <code className="gic-formula">GIC_composite = GIC_Kp × (1 + 2.0 × P_flare)</code>
        <p>
          The 90% interval assumes 10% multiplicative noise (±16.5%). This is a
          simplified educational model from <code>gic.ipynb</code>, not an operational forecast —
          real GIC depends on local ground conductivity and grid topology.
        </p>
      </section>

      <section className="gic-info-section">
        <h4 className="gic-info-heading">🌍 How does it affect infrastructure?</h4>
        <ul className="gic-info-list">
          <li><strong>Power grids:</strong> GICs saturate transformers, causing overheating and potential failure during extreme storms.</li>
          <li><strong>Pipelines:</strong> Accelerate electrochemical corrosion in buried metallic pipelines.</li>
          <li><strong>Rail networks:</strong> Disrupt signalling systems by injecting spurious currents.</li>
          <li><strong>Telecommunications:</strong> Degrade submarine cable performance and ground-based relay stations.</li>
        </ul>
      </section>

      <section className="gic-info-section">
        <h4 className="gic-info-heading">🔴 Risk Tier Classification</h4>
        <div className="gic-tier-table">
          {[
            { tier: "LOW",      range: "< 2 A/km",  color: "#2ed573", desc: "Normal conditions. No action needed." },
            { tier: "MEDIUM",   range: "2–10 A/km", color: "#ffd700", desc: "Minor geomagnetic disturbance. Monitor closely." },
            { tier: "HIGH",     range: "10–50 A/km",color: "#ff8c00", desc: "Significant storm. Prepare mitigation measures." },
            { tier: "CRITICAL", range: "> 50 A/km", color: "#ff2244", desc: "Extreme event. Immediate grid protection required." },
          ].map(row => (
            <div key={row.tier} className="gic-tier-row">
              <span className="gic-tier-label" style={{ color: row.color }}>{row.tier}</span>
              <span className="gic-tier-range">{row.range}</span>
              <span className="gic-tier-desc">{row.desc}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ─── Main Panel ─────────────────────────────────────────────────────────────
/** The forecast always uses the trailing 30 days of flares, independent of any date filter on the page. */
const RECORD_DAYS = 30;

export default function GICPanel() {
  const { flares, loading } = useFlareData();
  const windowDays = RECORD_DAYS;
  const [expanded, setExpanded] = useState(false);
  const kpState = useAsync(fetchKpSeries, 15 * 60 * 1000);

  const { result, forecastPeak, kpTime } = useMemo(() => {
    const series = kpState.data;
    const now = currentKp(series ?? []);
    if (!now) return { result: null, forecastPeak: null, kpTime: null };
    const pFlare = flareProbability24h(flares, windowDays);
    const peakKp = upcomingKp(series ?? [], new Date(), 24).reduce((m, p) => Math.max(m, p.kp), now.kp);
    return {
      result: computeGIC(pFlare, now.kp),
      forecastPeak: peakKp > now.kp ? computeGIC(pFlare, peakKp) : null,
      kpTime: now.time,
    };
  }, [kpState.data, flares, windowDays]);

  const busy = loading || (kpState.loading && !kpState.data);

  return (
    <div className="gic-panel">
      <div className="gic-panel-header">
        <div className="gic-header-left">
          <span className="gic-panel-icon">🌐</span>
          <h3 className="gic-panel-title">GIC Forecast</h3>
          <span className="gic-panel-subtitle">Geomagnetically Induced Current</span>
        </div>
        <div className="gic-header-right">{result && !busy && <RiskBadge risk={result.risk} />}</div>
      </div>

      {kpState.error && !result && (
        <div className="gic-alert-banner" style={{ borderColor: "#ff6b6b" }}>
          <span className="gic-alert-icon">⚠️</span>
          <div className="gic-alert-text">
            Live Kp unavailable from NOAA SWPC, so no GIC estimate can be made.{" "}
            <button className="gic-expand-btn" style={{ display: "inline", width: "auto" }} onClick={kpState.reload}>
              Retry
            </button>
          </div>
        </div>
      )}

      {result && (
        <>
          <div className="gic-metrics-grid">
            <div className="gic-metric-card gic-metric-highlight">
              <span className="gic-metric-big" style={{ color: RISK_META[result.risk].color }}>
                {busy ? "—" : result.gicComposite}
              </span>
              <span className="gic-metric-unit">A/km</span>
              <span className="gic-metric-card-label">Composite GIC</span>
            </div>

            <div className="gic-metric-card">
              <span className="gic-metric-mid">{busy ? "—" : `${Math.round(result.pFlare * 100)}%`}</span>
              <span className="gic-metric-card-label">P(M/X flare, 24 h)</span>
            </div>

            <div className="gic-metric-card">
              <span className="gic-metric-mid">{busy ? "—" : result.gicKpOnly}</span>
              <span className="gic-metric-unit">A/km</span>
              <span className="gic-metric-card-label">Kp-only GIC (Kp {result.kp.toFixed(1)})</span>
            </div>

            <div className="gic-metric-card">
              <span className="gic-metric-mid" style={{ color: "#a0b2ff" }}>
                {busy ? "—" : `[${result.gicLow}, ${result.gicHigh}]`}
              </span>
              <span className="gic-metric-card-label">90% CI (A/km)</span>
            </div>
          </div>

          <div className="gic-detail-strip">
            <MetricRow label="Flare Boost" value={busy ? "—" : `+${result.flareBoostPct}%`} />
            <MetricRow label="Risk Tier" value={busy ? "—" : result.risk} />
            {forecastPeak && (
              <MetricRow
                label="If Kp peaks at"
                value={`${forecastPeak.kp.toFixed(1)} → ${forecastPeak.gicComposite} A/km (${forecastPeak.risk})`}
              />
            )}
            {kpTime && <MetricRow label="Kp as of" value={`${kpTime.toISOString().slice(0, 16).replace("T", " ")} UTC`} />}
          </div>

          {!busy && <AlertBanner result={result} />}
        </>
      )}

      <button
        className={`gic-expand-btn ${expanded ? "gic-expand-btn--open" : ""}`}
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        <span>{expanded ? "Hide Details" : "What is GIC? · How it's calculated · Risk tiers"}</span>
        <span className="gic-expand-chevron">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && <GICInfoPanel />}
    </div>
  );
}
