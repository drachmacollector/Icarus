import { useMemo, useState } from "react";
import Globe from "react-globe.gl";
import DatePicker from "react-datepicker";
import useCmeData from "../hooks/useCmeData";
import CmeTooltip from "./cmeTooltip";
import { cmeSeverity } from "../utils/cmeUtils";
import { MIN_EVENT_DATE, toDateParam } from "../../lib/dates";
import type { Cme } from "../../lib/types";

const COLOR = { major: "#ff0000", moderate: "#ffff00", minor: "#45ff3b" } as const;
const ALTITUDE = { major: 0.3, moderate: 0.2, minor: 0.1 } as const;
const RADIUS = { major: 0.5, moderate: 0.4, minor: 0.3 } as const;

export default function CmeTracker() {
  const [rangeStart, setRangeStart] = useState<Date | null>(null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(null);
  const [selected, setSelected] = useState<Cme | null>(null);
  const [earthOnly, setEarthOnly] = useState(false);

  const { cmes, loading, error } = useCmeData({
    startDate: toDateParam(rangeStart),
    endDate: toDateParam(rangeEnd),
  });

  const visible = useMemo(
    () => (earthOnly ? cmes.filter((c) => c.analysis.earthDirected) : cmes),
    [cmes, earthOnly]
  );
  // CMEs without any usable direction can be listed but not drawn on the globe.
  const plotted = useMemo(() => visible.filter((c) => c.lat !== null && c.lng !== null), [visible]);

  const resetDates = () => {
    setRangeStart(null);
    setRangeEnd(null);
  };

  return (
    <div className="cme-container">
      <Globe
        globeImageUrl="https://unpkg.com/three-globe/example/img/earth-night.jpg"
        backgroundImageUrl="https://unpkg.com/three-globe/example/img/night-sky.png"
        pointsData={plotted}
        pointLat={(d) => (d as Cme).lat as number}
        pointLng={(d) => (d as Cme).lng as number}
        pointColor={(d) => COLOR[cmeSeverity((d as Cme).analysis.speed)]}
        pointAltitude={(d) => ALTITUDE[cmeSeverity((d as Cme).analysis.speed)]}
        pointRadius={(d) => RADIUS[cmeSeverity((d as Cme).analysis.speed)]}
        pointLabel={(d) => {
          const c = d as Cme;
          return `<b>${c.activityID}</b><br/>${Math.round(c.analysis.speed)} km/s`;
        }}
        onPointClick={(p) => setSelected(p as Cme)}
      />

      <CmeTooltip cme={selected} onClose={() => setSelected(null)} />

      <div className="cme-control-panel">
        <div className="cme-control-section">
          <label>📅 Start Date:</label>
          <DatePicker
            selected={rangeStart}
            onChange={setRangeStart}
            dateFormat="yyyy-MM-dd"
            maxDate={new Date()}
            minDate={MIN_EVENT_DATE}
            placeholderText="Select start date"
            showYearDropdown
            scrollableYearDropdown
            yearDropdownItemNumber={15}
          />
        </div>

        <div className="cme-control-section">
          <label>📅 End Date:</label>
          <DatePicker
            selected={rangeEnd}
            onChange={setRangeEnd}
            dateFormat="yyyy-MM-dd"
            maxDate={new Date()}
            minDate={rangeStart ?? MIN_EVENT_DATE}
            placeholderText="Select end date"
            showYearDropdown
            scrollableYearDropdown
            yearDropdownItemNumber={15}
          />
        </div>

        <button onClick={resetDates} className="cme-btn">
          Reset to 30 Days
        </button>

        <label className="ix-checkbox">
          <input type="checkbox" checked={earthOnly} onChange={(e) => setEarthOnly(e.target.checked)} />
          Earth-directed only
        </label>

        {loading && <div className="loading-indicator">Loading CMEs...</div>}
        {error && <div className="error-indicator">{error}</div>}

        <h3>
          ☄️ Recent CMEs ({visible.length})
          {plotted.length < visible.length && (
            <span className="ix-muted"> · {visible.length - plotted.length} without a direction</span>
          )}
        </h3>
        {visible.map((cme) => {
          const sev = cmeSeverity(cme.analysis.speed);
          return (
            <div
              key={cme.activityID}
              onClick={() => setSelected(cme)}
              className={`cme-list-item ${selected?.activityID === cme.activityID ? "selected" : ""}`}
            >
              <p><strong>ID:</strong> {cme.activityID}</p>
              <p><strong>Time:</strong> {new Date(cme.startTime).toUTCString()}</p>
              <p>
                <strong>Speed:</strong>{" "}
                {cme.analysis.speed ? `${Math.round(cme.analysis.speed)} km/s` : "N/A"}
              </p>
              <p>
                <strong>Impact:</strong> <span className={`impact-${sev}`}>{sev[0].toUpperCase() + sev.slice(1)}</span>{" "}
                {cme.analysis.earthDirected && <span className="ix-badge ix-badge--earth">Earth-directed</span>}
              </p>
            </div>
          );
        })}
        {!loading && !error && visible.length === 0 && <p className="ix-muted">No CMEs in this range.</p>}
      </div>
    </div>
  );
}
