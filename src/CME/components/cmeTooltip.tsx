import type { Cme } from "../../lib/types";
import { formatDuration } from "../../lib/dates";

export default function CmeTooltip({ cme, onClose }: { cme: Cme | null; onClose: () => void }) {
  if (!cme) return null;
  const { analysis } = cme;
  const arrival = analysis.arrivalTime ? new Date(analysis.arrivalTime) : null;
  const msUntil = arrival ? arrival.getTime() - Date.now() : null;

  return (
    <div className="cme-tooltip-fixed">
      <button onClick={onClose} className="cme-tooltip-btn-close" aria-label="Close">×</button>

      <h4>{cme.activityID}</h4>

      {analysis.earthDirected && (
        <p><span className="ix-badge ix-badge--earth">Earth-directed</span></p>
      )}

      <p><strong>Catalog:</strong> {cme.catalog ?? "N/A"}</p>
      <p><strong>Start:</strong> {new Date(cme.startTime).toUTCString()}</p>
      {cme.submissionTime && (
        <p><strong>Submitted:</strong> {new Date(cme.submissionTime).toUTCString()}</p>
      )}

      <p>
        <strong>Location:</strong> {cme.sourceLocation || "N/A"}<br />
        <strong>Region #:</strong> {cme.activeRegionNum ?? "N/A"}
      </p>

      <p>
        <strong>Instruments:</strong><br />
        {(cme.instruments ?? []).map((i) => i.displayName).join(", ") || "N/A"}
      </p>

      <hr />

      <p><strong>Analysis:</strong></p>
      <p>• Speed: {analysis.speed ? `${Math.round(analysis.speed)} km/s` : "N/A"}</p>
      <p>
        • Direction (lat / lon):{" "}
        {analysis.latitude !== null ? analysis.latitude.toFixed(1) : "—"},{" "}
        {analysis.longitude !== null ? analysis.longitude.toFixed(1) : "—"}
      </p>
      {analysis.halfAngle !== null && <p>• Half-angle: {analysis.halfAngle.toFixed(0)}°</p>}
      <p>
        • Earth arrival:{" "}
        {arrival ? (
          <>
            {arrival.toUTCString()}
            <br />
            <span className="ix-muted">
              {analysis.arrivalIsModelled ? "ENLIL model" : "ballistic estimate"}
              {msUntil !== null &&
                (msUntil > 0
                  ? ` · in ${formatDuration(msUntil)}`
                  : ` · ${formatDuration(msUntil)} ago`)}
            </span>
          </>
        ) : (
          "Not Earth-directed / unknown"
        )}
      </p>

      <p>
        <strong>Linked Events:</strong><br />
        {(cme.linkedEvents ?? []).map((e) => e.activityID).join(", ") || "None"}
      </p>

      {cme.note && (
        <p><strong>Note:</strong><br />{cme.note}</p>
      )}

      {cme.link && (
        <a href={cme.link} target="_blank" rel="noopener noreferrer">
          🔗 Full NASA Details
        </a>
      )}
    </div>
  );
}
