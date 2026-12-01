/**
 * Central place for runtime configuration.
 * The NASA key comes from `VITE_NASA_API_KEY` (see `.env.example`);
 * otherwise we fall back to NASA's public, rate-limited DEMO_KEY.
 */
export const NASA_API_KEY: string =
  import.meta.env.VITE_NASA_API_KEY?.trim() || "DEMO_KEY";

export const DONKI_BASE = "https://api.nasa.gov/DONKI";
export const SWPC_BASE = "https://services.swpc.noaa.gov";
export const DONKI_MIRROR = "https://kauai.ccmc.gsfc.nasa.gov/DONKI/WS/get";
