import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import * as THREE from "three";
import DatePicker from "react-datepicker";
import { computeSubsolarPoint } from "../utils/geoUtils";
import useFlareData from "../hooks/useFlareData";
import RiskDashboard from "./RiskDashboard";
import { MIN_EVENT_DATE, resolveRange, toDateParam, formatUtcLabel } from "../../lib/dates";
import { flareLetter } from "../../lib/solar";
import type { Flare } from "../../lib/types";

/** three-globe draws the Earth with a radius of 100 world units. */
const GLOBE_RADIUS = 100;

/** Unit vector (world space) pointing at a lat/lng, matching three-globe's convention. */
function latLngToVector(lat: number, lng: number) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  return new THREE.Vector3(
    Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta)
  );
}

/** Translucent shell: darkens the night side and warms the day side of the globe. */
function createDayNightMesh() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { sunDir: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: `
      varying vec3 vNormalW;
      void main() {
        vNormalW = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 sunDir;
      varying vec3 vNormalW;
      void main() {
        float d = dot(normalize(vNormalW), normalize(sunDir));
        float night = smoothstep(0.08, -0.18, d);
        float day = smoothstep(-0.05, 0.35, d);
        vec3 color = mix(vec3(0.0, 0.01, 0.1), vec3(1.0, 0.85, 0.5), day);
        float alpha = max(night * 0.55, day * 0.14);
        gl_FragColor = vec4(color, alpha);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.003, 96, 96), material);
}

const CLASS_STYLE = {
  X: { color: "red", altitude: 0.3, radius: 0.5 },
  M: { color: "yellow", altitude: 0.2, radius: 0.4 },
  C: { color: "green", altitude: 0.1, radius: 0.3 },
} as const;
const DEFAULT_STYLE = { color: "#8aa0b8", altitude: 0.05, radius: 0.2 };

export default function GlobeVisualizer() {
  const globeEl = useRef<GlobeMethods | undefined>(undefined);
  const dayNight = useRef<THREE.Mesh | null>(null);
  const [subsolar, setSubsolar] = useState({ lat: 0, lng: 0 });
  const [autoRotate, setAutoRotate] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [selectedClass, setSelectedClass] = useState("All");
  const [showRiskPanel, setShowRiskPanel] = useState(false);
  const [selectedFlare, setSelectedFlare] = useState<Flare | null>(null);

  // An exact date fetches just that day; otherwise use the (validated) range.
  const range = useMemo(
    () => (selectedDate ? resolveRange(selectedDate, selectedDate) : resolveRange(startDate, endDate)),
    [selectedDate, startDate, endDate]
  );
  const isLive = !selectedDate && !startDate && !endDate;

  const { flares, loading, error, updatedAt } = useFlareData(range);

  // Day/night shading: add once, then re-aim at the Sun every minute.
  useEffect(() => {
    const globe = globeEl.current;
    if (!globe) return;
    const mesh = createDayNightMesh();
    dayNight.current = mesh;
    globe.scene().add(mesh);

    const update = () => {
      const pt = computeSubsolarPoint(new Date());
      setSubsolar(pt);
      (mesh.material as THREE.ShaderMaterial).uniforms.sunDir.value.copy(latLngToVector(pt.lat, pt.lng));
    };
    update();
    const timer = setInterval(update, 60_000);

    return () => {
      clearInterval(timer);
      globe.scene().remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    };
  }, []);

  // Auto-rotate
  useEffect(() => {
    const controls = globeEl.current?.controls();
    if (controls) {
      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 0.8;
    }
  }, [autoRotate]);

  const pointsData = useMemo(
    () =>
      flares
        .filter((f) => f.lat !== null && f.lng !== null)
        .filter((f) => selectedClass === "All" || flareLetter(f.classType) === selectedClass)
        .map((f) => {
          const letter = flareLetter(f.classType);
          const style = letter && letter in CLASS_STYLE ? CLASS_STYLE[letter as keyof typeof CLASS_STYLE] : DEFAULT_STYLE;
          return { lat: f.lat as number, lng: f.lng as number, ...style, flare: f };
        }),
    [flares, selectedClass]
  );

  return (
    <div className="globe-container">
      <div className="controls-container">

        <div className="control-group">
          <label>📅 Exact Date</label>
          <DatePicker
            selected={selectedDate}
            onChange={(d: Date | null) => {
              setSelectedDate(d);
              setStartDate(null);
              setEndDate(null);
            }}
            dateFormat="yyyy-MM-dd"
            isClearable
            placeholderText="Select date"
            showYearDropdown
            scrollableYearDropdown
            yearDropdownItemNumber={15}
            minDate={MIN_EVENT_DATE}
            maxDate={new Date()}
          />
        </div>

        <div className="control-group">
          <label>⏱ Date Range</label>
          <div className="date-picker-group">
            <DatePicker
              selected={startDate}
              onChange={(d: Date | null) => {
                setStartDate(d);
                setSelectedDate(null);
              }}
              selectsStart
              startDate={startDate}
              endDate={endDate}
              dateFormat="yyyy-MM-dd"
              placeholderText="Start"
              showYearDropdown
              scrollableYearDropdown
              yearDropdownItemNumber={15}
              minDate={MIN_EVENT_DATE}
              maxDate={new Date()}
            />
            <DatePicker
              selected={endDate}
              onChange={(d: Date | null) => {
                setEndDate(d);
                setSelectedDate(null);
              }}
              selectsEnd
              startDate={startDate}
              endDate={endDate}
              minDate={startDate ?? MIN_EVENT_DATE}
              dateFormat="yyyy-MM-dd"
              placeholderText="End"
              showYearDropdown
              scrollableYearDropdown
              yearDropdownItemNumber={15}
              maxDate={new Date()}
            />
          </div>
        </div>

        <div className="control-group">
          <label>☀️ Flare Class</label>
          <select
            value={selectedClass}
            onChange={e => setSelectedClass(e.target.value)}
          >
            <option>All</option>
            <option>X</option>
            <option>M</option>
            <option>C</option>
          </select>
        </div>

        <div className="control-group">
          <label>⚠️ Risk Dashboard</label>
          <button
            onClick={() => setShowRiskPanel(prev => !prev)}
            className="control-button"
            style={{
              width: '100%',
              backgroundColor: '#c0392b',
              color: 'white',
              fontWeight: 'bold'
            }}
          >
            {showRiskPanel ? 'Hide Risk Panel' : 'Show Risk Panel'}
          </button>
        </div>

        {showRiskPanel && (
          <div className="risk-dashboard-embedded">
            <RiskDashboard flares={flares} live={isLive} updatedAt={updatedAt} />
          </div>
        )}
      </div>

      <div className="top-buttons">
        <button
          onClick={() => setAutoRotate(prev => !prev)}
          className="control-button"
        >
          {autoRotate ? '⏸ Pause Rotation' : '▶ Resume Rotation'}
        </button>
      </div>

      <div className="info-panel-flares">
        <div className="info-header-flares">
          <h3>Solar Flares at a Glance</h3>
        </div>

        <div className="info-section">
          <div className="info-title">What They Are</div>
          <div className="info-content">
            Intense bursts of X‑ray and extreme ultraviolet radiation from the Sun’s magnetic active regions.
          </div>
        </div>

        <div className="info-section">
          <div className="info-title">Classification</div>
          <div className="info-content">
            C‑class (minor), M‑class (medium), X‑class (major); each step is 10× more powerful.
          </div>
        </div>

        <div className="info-section">
          <div className="info-title">Frequency</div>
          <div className="info-content">
            During Solar Cycle peaks, you’ll see ~200 M‑class and ~10 X‑class flares per year.
          </div>
        </div>

        <div className="info-section">
          <div className="info-title">Communications Impact</div>
          <div className="info-content">
            M‑class flares cause brief, localized HF‑band “fades”; X‑class flares trigger widespread blackout across the entire sunlit hemisphere.
          </div>
        </div>

        <div className="info-section">
          <div className="info-title">Energy Scale</div>
          <div className="info-content">
            An X1.0 flare releases ~10²⁵ joules—equivalent to billions of Hiroshima bombs.
          </div>
        </div>
      </div>

      <Globe
        ref={globeEl}
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
        backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
        backgroundColor="#000000"
        showAtmosphere
        atmosphereColor="blue"
        atmosphereAltitude={0.25}
        pointsData={pointsData}
        pointLat="lat"
        pointLng="lng"
        pointColor="color"
        pointAltitude="altitude"
        pointRadius="radius"
        pointLabel={(d) => {
          const f = (d as { flare: Flare }).flare;
          return `<b>${f.classType ?? "Flare"}</b><br/>${formatUtcLabel(f.peakTime)}`;
        }}
        onPointClick={(p) => setSelectedFlare((p as { flare: Flare }).flare)}
      />

      {selectedFlare && (
        <div className="cme-tooltip-fixed" style={{ right: "auto", left: 20, top: "auto", bottom: 20, width: 280 }}>
          <button className="cme-tooltip-btn-close" onClick={() => setSelectedFlare(null)} aria-label="Close">
            ×
          </button>
          <h4>Flare {selectedFlare.classType ?? "?"}</h4>
          <p><strong>Peak:</strong> {formatUtcLabel(selectedFlare.peakTime)}</p>
          {selectedFlare.beginTime && <p><strong>Begin:</strong> {formatUtcLabel(selectedFlare.beginTime)}</p>}
          <p><strong>Source:</strong> {selectedFlare.sourceLocation || "N/A"}</p>
          <p><strong>Active region:</strong> {selectedFlare.activeRegionNum ?? "N/A"}</p>
          <p>
            <strong>Instruments:</strong>{" "}
            {selectedFlare.instruments?.map((i) => i.displayName).join(", ") || "N/A"}
          </p>
          {selectedFlare.link && (
            <a href={selectedFlare.link} target="_blank" rel="noopener noreferrer">🔗 Full NASA Details</a>
          )}
        </div>
      )}

      <div className="aurora-status" style={{ top: "auto", bottom: 10, right: 10, left: "auto" }}>
        {pointsData.length} flares plotted · subsolar point {subsolar.lat.toFixed(1)}°, {subsolar.lng.toFixed(1)}°
      </div>

      {loading && <div className="loading-overlay">Loading solar flare data...</div>}
      {error && <div className="error-overlay">⚠️ {error}</div>}
    </div>
  );
}
