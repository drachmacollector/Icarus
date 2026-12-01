import { useEffect, useMemo, useState, type ReactNode } from "react";
import { VerticalTimeline, VerticalTimelineElement } from "react-vertical-timeline-component";
import { FaSun, FaBolt, FaWind, FaCircleNotch } from "react-icons/fa";
import { fetchDonki } from "../lib/donki";
import { utcDateString, formatUtcLabel } from "../lib/dates";
import { enrichCme } from "../CME/utils/cmeUtils";

type Category = "flare" | "cme" | "gst" | "hss";

interface TimelineEvent {
  id: string;
  type: Category;
  /** ISO timestamp used for ordering. */
  time: string;
  title: string;
  description: string;
  icon: ReactNode;
  color: string;
  link?: string;
}

const CATEGORIES: { key: Category | "all"; label: string }[] = [
  { key: "all", label: "All Events" },
  { key: "flare", label: "Solar Flares" },
  { key: "cme", label: "CMEs" },
  { key: "gst", label: "Geomagnetic Storms" },
  { key: "hss", label: "Solar Wind Streams" },
];

const asIso = (t?: string | null) => (t ? t : "");

async function loadEvents(days: number): Promise<{ events: TimelineEvent[]; failed: string[] }> {
  const range = { startDate: utcDateString(days), endDate: utcDateString(0) };
  const [flares, cmes, gsts, hss] = await Promise.allSettled([
    fetchDonki<any>("FLR", range),
    fetchDonki<any>("CME", range),
    fetchDonki<any>("GST", range),
    fetchDonki<any>("HSS", range),
  ]);

  const events: TimelineEvent[] = [];
  const failed: string[] = [];

  if (flares.status === "fulfilled") {
    for (const e of flares.value) {
      events.push({
        id: e.flrID,
        type: "flare",
        time: asIso(e.peakTime),
        title: `Solar Flare ${e.classType ?? ""}`.trim(),
        description: `Class: ${e.classType || "N/A"} · Source: ${e.sourceLocation || "Unknown"}`,
        icon: <FaSun />,
        color: "#FFD700",
        link: e.link,
      });
    }
  } else failed.push("flares");

  if (cmes.status === "fulfilled") {
    for (const raw of cmes.value) {
      const c = enrichCme(raw);
      const speed = c.analysis.speed ? `${Math.round(c.analysis.speed)} km/s` : "speed unknown";
      events.push({
        id: c.activityID,
        type: "cme",
        time: asIso(c.startTime),
        title: c.analysis.earthDirected ? "Coronal Mass Ejection (Earth-directed)" : "Coronal Mass Ejection (CME)",
        description: `${speed}${c.analysis.arrivalTime ? ` · arrival ${formatUtcLabel(c.analysis.arrivalTime)}` : ""}. ${c.note ?? "No notes"}`.slice(0, 280),
        icon: <FaCircleNotch />,
        color: c.analysis.earthDirected ? "#ff8c42" : "#4db8ff",
        link: c.link,
      });
    }
  } else failed.push("CMEs");

  if (gsts.status === "fulfilled") {
    for (const e of gsts.value) {
      const kps: number[] = (e.allKpIndex ?? e.kpIndex ?? []).map((k: any) => k.kpIndex);
      events.push({
        id: e.gstID,
        type: "gst",
        time: asIso(e.startTime),
        title: "Geomagnetic Storm",
        description: kps.length ? `Peak Kp ${Math.max(...kps)} (${kps.join(", ")})` : "Kp: N/A",
        icon: <FaBolt />,
        color: "#e67e22",
        link: e.link,
      });
    }
  } else failed.push("geomagnetic storms");

  if (hss.status === "fulfilled") {
    for (const e of hss.value) {
      events.push({
        id: e.hssID,
        type: "hss",
        time: asIso(e.eventTime),
        title: "High Speed Stream (HSS)",
        description: `Instruments: ${(e.instruments ?? []).map((i: any) => i.displayName).join(", ") || "N/A"}`,
        icon: <FaWind />,
        color: "#00e1ff",
        link: e.link,
      });
    }
  } else failed.push("solar wind streams");

  events.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
  return { events, failed };
}

const Timeline = () => {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);
  const [activeCategory, setActiveCategory] = useState<Category | "all">("all");

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadEvents(days)
      .then((r) => {
        if (!active) return;
        setEvents(r.events);
        setFailed(r.failed);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [days]);

  const filteredEvents = useMemo(
    () => (activeCategory === "all" ? events : events.filter((e) => e.type === activeCategory)),
    [events, activeCategory]
  );

  return (
    <div className="timeline-container-timeline">
      <div className="timeline-header">
        <div className="header-content">
          <h1>Space Weather Timeline</h1>
          <p>Historical record of solar events and space weather phenomena</p>
        </div>
        
        <div className="controls-container-timeline">
          <div className="time-selector">
            <label className="control-label">Time Range:</label>
            <select value={days} onChange={e => setDays(Number(e.target.value))}>
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
              <option value={180}>Last 180 Days</option>
            </select>
          </div>
          
          <div className="category-selector">
            <label className="control-label">Filter by Type:</label>
            <div className="category-buttons">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  className={`category-btn ${activeCategory === c.key ? "active" : ""}`}
                  onClick={() => setActiveCategory(c.key)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {failed.length > 0 && !loading && (
        <p style={{ textAlign: "center", color: "#ff9f6b" }}>
          Couldn't load: {failed.join(", ")} (NASA rate limit or network). Showing what loaded.
        </p>
      )}

      {loading ? (
        <div className="loading-container-timeline">
          <div className="loading-spinner"></div>
          <p>Loading cosmic events...</p>
        </div>
      ) : filteredEvents.length === 0 ? (
        <p style={{ textAlign: "center", opacity: 0.7 }}>No events in this range.</p>
      ) : (
        <div className="timeline-wrapper">
          <VerticalTimeline lineColor="rgba(100, 200, 255, 0.2)">
            {filteredEvents.map((event) => (
              <VerticalTimelineElement
                key={`${event.type}-${event.id}`}
                date={event.time ? formatUtcLabel(event.time) : "Unknown"}
                dateClassName="timeline-date"
                iconStyle={{ 
                  background: event.color, 
                  color: "#fff",
                  boxShadow: `0 0 0 4px rgba(255,255,255,0.2), 0 0 15px ${event.color}`
                }}
                icon={event.icon}
                contentStyle={{ 
                  background: "rgba(25, 30, 50, 0.7)",
                  color: "#fff",
                  borderTop: `4px solid ${event.color}`,
                  boxShadow: "0 8px 30px rgba(0, 0, 0, 0.3)",
                  backdropFilter: "blur(10px)"
                }}
                contentArrowStyle={{ borderRight: "7px solid rgba(25, 30, 50, 0.7)" }}
              >
                <div className="timeline-card">
                  <h3>{event.title}</h3>
                  <p>{event.description}</p>
                  {event.link && (
                    <a 
                      href={event.link} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="event-link"
                    >
                      View Event Source
                      <span className="link-icon">↗</span>
                    </a>
                  )}
                </div>
              </VerticalTimelineElement>
            ))}
          </VerticalTimeline>
        </div>
      )}
      
      <div className="space-background"></div>
    </div>
  );
};

export default Timeline;