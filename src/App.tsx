import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";

import Navbar from "./Navbar/Navbar";
import Home from "./Home/Home";

// Route-level code splitting: three.js / globe.gl / leaflet are large and
// most visitors only open a few pages.
const GlobeVisualizer = lazy(() => import("./Solar Flare/components/GlobeVisualizer"));
const RiskPage = lazy(() => import("./Solar Flare/pages/risk"));
const AnalysisPage = lazy(() => import("./Analysis/Analysis"));
const CmeTracker = lazy(() => import("./CME/components/CmeTracker"));
const News = lazy(() => import("./News/News"));
const AuroraForecast = lazy(() => import("./Aurora/components/AuroraForecast"));
const HeatMapDashboard = lazy(() => import("./HeatMap/components/HeatMapDashboard"));
const Kp = lazy(() => import("./Kp/Kp"));
const Timeline = lazy(() => import("./Timeline/Timeline"));
const AboutPage = lazy(() => import("./About/AboutPage"));
const Live = lazy(() => import("./Live/Live"));

function NotFound() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center" }}>
      <div>
        <h1 style={{ fontWeight: 300 }}>Lost in space</h1>
        <p style={{ opacity: 0.7 }}>That page doesn't exist.</p>
        <Link to="/" style={{ color: "#7fc4ff" }}>Back to Earth →</Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <div className="relative h-screen w-screen text-white">
        <Navbar />

        <Suspense fallback={<div style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center" }}>Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/Live" element={<Live />} />
            <Route path="/Flare" element={<GlobeVisualizer />} />
            <Route path="/Analysis" element={<AnalysisPage />} />
            <Route path="/Risk" element={<RiskPage />} />
            <Route path="/CmeTracker" element={<CmeTracker />} />
            <Route path="/News" element={<News />} />
            <Route path="/AuroraForecast" element={<AuroraForecast />} />
            <Route path="/HeatMapDashboard" element={<HeatMapDashboard />} />
            <Route path="/Kp" element={<Kp />} />
            <Route path="/Timeline" element={<Timeline />} />
            <Route path="/AboutPage" element={<AboutPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>
    </Router>
  );
}
