import { useEffect, useState } from "react";
import useAuroraData from "../hooks/useAuroraData";
import AuroraGlobe from "./AuroraGlobe";
import AuroraTimeline from "./AuroraTimeline";
import { kpToGeomagneticLatitude, lowestVisibleLatitude } from "../utils/auroraUtils";
import { formatUtcLabel } from "../../lib/dates";
import type { KpPoint } from "../../lib/types";

export default function AuroraForecast() {
  const [useOvation, setUseOvation] = useState(true);
  const { kpForecast, loading, error, ovation, ovationLoading, ovationError } = useAuroraData(useOvation);
  const [selected, setSelected] = useState<KpPoint | null>(null);
  const [showInfo, setShowInfo] = useState(true);

  // Selection holds a timestamp, so it survives auto-refreshes but not an expired forecast.
  useEffect(() => {
    if (selected && !kpForecast.some((p) => p.time.getTime() === selected.time.getTime())) {
      setSelected(null);
    }
  }, [kpForecast, selected]);

  const active = selected ?? kpForecast[0] ?? null;

  return (
    <div className="aurora-container">
      <div className="aurora-content">
        <div className="aurora-globe-section">
          {loading && !kpForecast.length && <div className="aurora-status">Loading…</div>}
          {error && <div className="aurora-status error">{error}</div>}
          {ovationError && !error && <div className="aurora-status error">{ovationError}</div>}
          {active && !error && (
            <div className="aurora-status" style={{ top: "auto", bottom: 10 }}>
              <div>
                <strong>Kp {active.kp.toFixed(1)}</strong> · {formatUtcLabel(active.time)}
              </div>
              <div className="ix-muted">
                Oval edge ≈ {kpToGeomagneticLatitude(active.kp).toFixed(0)}° geomagnetic
                (≈ {lowestVisibleLatitude(active.kp, 0).toFixed(0)}°N near the prime meridian,{" "}
                {lowestVisibleLatitude(active.kp, -100).toFixed(0)}°N over North America)
              </div>
              <label className="ix-checkbox" style={{ margin: "0.4rem 0 0" }}>
                <input
                  type="checkbox"
                  checked={useOvation}
                  onChange={(e) => setUseOvation(e.target.checked)}
                />
                Live NOAA OVATION nowcast
                {ovationLoading && <span className="ix-muted"> (loading…)</span>}
              </label>
              {useOvation && ovation && (
                <div className="ix-muted">Nowcast valid {formatUtcLabel(ovation.forecastTime)}</div>
              )}
            </div>
          )}
          <AuroraGlobe kpEntry={active} ovation={useOvation ? ovation : null} />
        </div>

        {showInfo && (
          <div className="aurora-info-panel">
            <div className="info-header-aurora">
              <h3>Aurora Forecast at a Glance</h3>
              <button className="close-info" onClick={() => setShowInfo(false)} aria-label="Close panel">
                ×
              </button>
            </div>

            <div className="info-section">
              <h4>Kp Index 0–9</h4>
              <p>Global measure of geomagnetic disturbance. Kp ≥ 5 is a geomagnetic storm (G1+).</p>
            </div>

            <div className="info-section">
              <h4>Oval Migration</h4>
              <p>
                Higher Kp pushes the aurora toward the equator. The ring is centred on the
                <em> geomagnetic</em> pole, so it sits lower over North America than over Asia.
              </p>
            </div>

            <div className="info-section">
              <h4>24‑Hour Timeline</h4>
              <p>Kp is reported in 3‑hour blocks. Click one to move the oval to that UTC time.</p>
            </div>

            <div className="info-section">
              <h4>OVATION Nowcast</h4>
              <p>Green glow is NOAA's modelled aurora intensity right now; the ring is the Kp-based oval edge.</p>
            </div>
          </div>
        )}
      </div>

      <div className="aurora-timeline-section">
        <div className="aurora-timeline-header">
          <h3>Kp Index Forecast Timeline</h3>
          <p>Click a bar to see the oval for that 3‑hour block (UTC)</p>
        </div>
        <AuroraTimeline kpForecast={kpForecast} selected={active} onSelectHour={setSelected} />
        <div className="aurora-footer">
          <a
            href="https://www.swpc.noaa.gov/products/planetary-k-index"
            target="_blank"
            rel="noopener noreferrer"
          >
            Learn more about Aurora Forecasts →
          </a>
        </div>
      </div>
    </div>
  );
}
