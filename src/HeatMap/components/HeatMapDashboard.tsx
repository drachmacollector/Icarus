import { useState, useMemo } from 'react';
import DatePicker from 'react-datepicker';
import useFlareData from '../../Solar Flare/hooks/useFlareData';
import useCmeData from '../../CME/hooks/useCmeData';
import { buildHeatmapPoints } from '../utils/heatmapUtils';
import HeatMapGlobe from './HeatMapGlobe';
import { MIN_EVENT_DATE, resolveRange } from '../../lib/dates';

export default function HeatMapDashboard() {
  // Date range state
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  // Toggles
  const [showFlares, setShowFlares] = useState(true);
  const [showCmes, setShowCmes] = useState(true);
  const [showInfo, setShowInfo] = useState(true);

  const range = useMemo(() => resolveRange(startDate, endDate), [startDate, endDate]);
  const { flares, loading: flaresLoading } = useFlareData(range);
  const { cmes, loading: cmesLoading } = useCmeData(range);

  // Combine data based on toggles
  const points = useMemo(
    () => buildHeatmapPoints(showFlares ? flares : [], showCmes ? cmes : []),
    [flares, cmes, showFlares, showCmes]
  );

  return (
    <div className="heatmap-dashboard">
      {/* === Heatmap Controls Overlay === */}
      <div className="heatmap-controls">
        <div className="controls-header">
          <h3>Heatmap Controls</h3>

        </div>

        <div className="control-group">
          <label>Start Date</label>
          <DatePicker
            selected={startDate}
            onChange={(d: Date | null) => setStartDate(d)}
            dateFormat="yyyy-MM-dd"
            placeholderText="Last 30 days"
            maxDate={new Date()}
            minDate={MIN_EVENT_DATE}
            className="datepicker-input"
            showYearDropdown
            scrollableYearDropdown
            yearDropdownItemNumber={15}
          />
        </div>

        <div className="control-group">
          <label>End Date</label>
          <DatePicker
            selected={endDate}
            onChange={(d: Date | null) => setEndDate(d)}
            dateFormat="yyyy-MM-dd"
            placeholderText="Today"
            maxDate={new Date()}
            minDate={MIN_EVENT_DATE}
            className="datepicker-input"
            showYearDropdown
            scrollableYearDropdown
            yearDropdownItemNumber={15}
          />
        </div>

        <div className="control-group">
          <div className="checkbox-group">
            <input
              type="checkbox"
              checked={showFlares}
              onChange={() => setShowFlares(v => !v)}
              id="flr"
            />
            <label htmlFor="flr">Show Solar Flares ({flares.filter((f) => f.lat !== null).length} mapped)</label>
          </div>
        </div>

        <div className="control-group">
          <div className="checkbox-group">
            <input
              type="checkbox"
              checked={showCmes}
              onChange={() => setShowCmes(v => !v)}
              id="cme"
            />
            <label htmlFor="cme">Show CMEs ({cmes.filter((c) => c.lat !== null).length} mapped)</label>
          </div>
        </div>

        <div className="stats">
          <strong>Total points:</strong> {points.length}
          {(flaresLoading || cmesLoading) && <span className="ix-muted"> · loading…</span>}
          {!showInfo && (
            <div>
              <button className="close-info" style={{ width: "auto" }} onClick={() => setShowInfo(true)}>
                ℹ︎ Show guide
              </button>
            </div>
          )}
        </div>
      </div>

      {/* === Information Panel - Made smaller and more subtle === */}
      <div
        className="heatmap-info-panel"
        style={{
          transform: showInfo ? "translateX(0)" : "translateX(100%)",
          opacity: showInfo ? 1 : 0,
          pointerEvents: showInfo ? "auto" : "none",
        }}
      >
        <div className="info-header-heatmap">
          <h3>Understanding the Heatmap</h3>
          <button 
            className="close-info"
            onClick={() => setShowInfo(false)}
          >
            ×
          </button>
        </div>
        
        <div className="info-section-heatmap">
          <div className="info-title">
            <div className="color-indicator red"></div>
            <h4>Clusters of Activity</h4>
          </div>
          <p>Red peaks show flares and CMEs originating within a few degrees of each other.</p>
        </div>
        
        <div className="info-section-heatmap">
          <div className="info-title">
            <div className="color-indicator blue"></div>
            <h4>Bandwidth</h4>
          </div>
          <p>~2.5° kernel reveals hotspots without washing out detail.</p>
        </div>
        
        <div className="info-section-heatmap">
          <div className="info-title">
            <div className="color-indicator green"></div>
            <h4>3D Hills</h4>
          </div>
          <p>Height is weighted by flare class (C1 = 1, M1 = 2, X1 = 3) and CME speed (500 km/s = 1), so one X-flare outweighs several C-flares.</p>
        </div>
      </div>

      {/* === HeatMap Globe === */}
      <HeatMapGlobe points={points} />
    </div>
  );
}