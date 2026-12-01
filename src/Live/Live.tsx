import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  fetchAlerts,
  fetchKpSeries,
  fetchLiveConditions,
  currentKp,
  upcomingKp,
  type SwpcAlert,
} from "../lib/noaa";
import { useAsync } from "../lib/useAsync";
import { fluxToFlareClass, radioBlackoutScale } from "../lib/solar";
import { formatDuration, formatUtcLabel } from "../lib/dates";

type Tone = "ok" | "warn" | "bad";

const kpTone = (kp: number): Tone => (kp >= 7 ? "bad" : kp >= 5 ? "warn" : "ok");
const gScaleFromKp = (kp: number) => (kp >= 5 ? Math.min(5, Math.floor(kp) - 4) : 0);

function Card({
  label,
  value,
  unit,
  note,
  tone = "ok",
}: {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  tone?: Tone;
}) {
  return (
    <div className={`ix-live-card ix-tone-${tone}`}>
      <div className="ix-live-label">{label}</div>
      <div className="ix-live-value">
        {value}
        {unit && <span className="ix-live-unit"> {unit}</span>}
      </div>
      {note && <div className="ix-live-note">{note}</div>}
    </div>
  );
}

function Scale({ letter, name, level }: { letter: string; name: string; level: number | null }) {
  const tone: Tone = level === null || level === 0 ? "ok" : level >= 3 ? "bad" : "warn";
  return (
    <div className={`ix-live-card ix-tone-${tone}`}>
      <div className="ix-live-label">{name}</div>
      <div className="ix-live-value">{level === null ? "—" : `${letter}${level}`}</div>
      <div className="ix-live-note">{level ? "Active" : "None"}</div>
    </div>
  );
}

const SEVERITY_BADGE: Record<SwpcAlert["severity"], string> = {
  alert: "ix-badge--bad",
  warning: "ix-badge--warn",
  watch: "ix-badge--warn",
  info: "ix-badge--ok",
};

export default function Live() {
  const conditions = useAsync(fetchLiveConditions, 60_000);
  const kp = useAsync(fetchKpSeries, 5 * 60_000);
  const alerts = useAsync(() => fetchAlerts(20), 5 * 60_000);

  const now = useMemo(() => (kp.data ? currentKp(kp.data) : null), [kp.data]);
  const next24 = useMemo(() => (kp.data ? upcomingKp(kp.data, new Date(), 24) : []), [kp.data]);
  const peak24 = next24.reduce((m, p) => Math.max(m, p.kp), 0);

  const c = conditions.data;
  const xr = c?.xrayFlux ?? null;
  const rLevel = c?.scales?.R ?? (xr !== null ? radioBlackoutScale(xr) : null);

  return (
    <div className="ix-live">
      <header className="ix-live-header">
        <h1>Space Weather Now</h1>
        <p>
          Live conditions from NOAA SWPC · refreshed every minute
          {conditions.updatedAt && ` · updated ${conditions.updatedAt.toISOString().slice(11, 19)} UTC`}
        </p>
        {(conditions.error || kp.error) && (
          <p className="ix-live-error" role="alert">
            Some NOAA feeds are unreachable.{" "}
            <button onClick={() => { conditions.reload(); kp.reload(); }}>Retry</button>
          </p>
        )}
      </header>

      <section className="ix-live-grid" aria-label="Current conditions">
        <Card
          label="Planetary Kp"
          value={now ? now.kp.toFixed(1) : "—"}
          note={now ? `${gScaleFromKp(now.kp) ? `G${gScaleFromKp(now.kp)} storm` : "No storm"} · 24 h peak forecast ${peak24.toFixed(1)}` : undefined}
          tone={now ? kpTone(now.kp) : "ok"}
        />
        <Card
          label="X-ray flux (GOES)"
          value={xr !== null ? fluxToFlareClass(xr) : "—"}
          note={c?.xrayTime ? `as of ${c.xrayTime.toISOString().slice(11, 16)} UTC` : undefined}
          tone={xr !== null && xr >= 1e-4 ? "bad" : xr !== null && xr >= 1e-5 ? "warn" : "ok"}
        />
        <Card
          label="Solar wind speed"
          value={c?.windSpeed != null ? String(Math.round(c.windSpeed)) : "—"}
          unit="km/s"
          note="Typical 300–450 · fast stream > 500"
          tone={c?.windSpeed != null && c.windSpeed > 700 ? "bad" : c?.windSpeed != null && c.windSpeed > 500 ? "warn" : "ok"}
        />
        <Card
          label="IMF Bz (GSM)"
          value={c?.bz != null ? c.bz.toFixed(1) : "—"}
          unit="nT"
          note={c?.bz != null && c.bz < 0 ? "Southward — couples with Earth's field" : "Northward / neutral"}
          tone={c?.bz != null && c.bz <= -10 ? "bad" : c?.bz != null && c.bz <= -5 ? "warn" : "ok"}
        />
        <Scale letter="R" name="Radio blackouts" level={rLevel} />
        <Scale letter="S" name="Radiation storms" level={c?.scales?.S ?? null} />
        <Scale letter="G" name="Geomagnetic storms" level={c?.scales?.G ?? (now ? gScaleFromKp(now.kp) : null)} />
      </section>

      <section className="ix-live-alerts" aria-label="Alerts and watches">
        <h2>Alerts, Watches & Warnings</h2>
        {alerts.loading && !alerts.data && <p className="ix-muted">Loading alerts…</p>}
        {alerts.error && !alerts.data && <p className="ix-live-error">Couldn't load alerts.</p>}
        {alerts.data?.map((a) => (
          <details key={a.id} className="ix-live-alert">
            <summary>
              <span className={`ix-badge ${SEVERITY_BADGE[a.severity]}`}>{a.severity}</span>{" "}
              <strong>{a.headline.replace(/^(ALERT|WARNING|WATCH|SUMMARY|CONTINUED ALERT|EXTENDED WARNING):\s*/, "")}</strong>
              <span className="ix-muted">
                {" "}· {formatUtcLabel(a.issued)} ({formatDuration(Date.now() - a.issued.getTime())} ago)
              </span>
            </summary>
            <pre>{a.body}</pre>
          </details>
        ))}
        <p className="ix-muted">
          Source: <a href="https://www.swpc.noaa.gov/" target="_blank" rel="noopener noreferrer">NOAA Space Weather Prediction Center</a>
          {" · "}
          <Link to="/Kp">Kp details</Link> · <Link to="/AuroraForecast">Aurora forecast</Link>
        </p>
      </section>
    </div>
  );
}
