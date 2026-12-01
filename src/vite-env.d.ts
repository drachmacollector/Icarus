/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** NASA api.nasa.gov key. Falls back to the rate-limited DEMO_KEY. */
  readonly VITE_NASA_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
