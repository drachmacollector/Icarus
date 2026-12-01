import type { KpPoint } from "../../lib/types";

interface Props {
  kpForecast: KpPoint[];
  selected?: KpPoint | null;
  onSelectHour: (entry: KpPoint) => void;
}

export default function AuroraTimeline({ kpForecast, selected, onSelectHour }: Props) {
  return (
    <div className="aurora-timeline">
      {kpForecast.map((entry) => {
        const height = Math.max(4, (entry.kp / 9) * 100);
        const alert = entry.kp >= 5;
        const hour = entry.time.getUTCHours();
        const isSelected = selected?.time.getTime() === entry.time.getTime();

        return (
          <div
            key={entry.time.getTime()}
            className={`timeline-bar ${alert ? "alert" : ""}`}
            onClick={() => onSelectHour(entry)}
            title={`${entry.time.toUTCString()} · Kp ${entry.kp.toFixed(1)} (${entry.observed})`}
            style={isSelected ? { outline: "1px solid #4facfe", borderRadius: 6 } : undefined}
          >
            <div className="bar-fill" style={{ height: `${height}%` }} />
            <div className="bar-label">
              {hour === 0
                ? `${entry.time.getUTCMonth() + 1}/${entry.time.getUTCDate()}`
                : `${String(hour).padStart(2, "0")}h`}
            </div>
          </div>
        );
      })}
    </div>
  );
}
