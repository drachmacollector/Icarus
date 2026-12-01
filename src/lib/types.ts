export interface Instrument {
  displayName: string;
}

/** A DONKI flare enriched with an Earth-globe position. */
export interface Flare {
  flrID: string;
  classType?: string;
  beginTime?: string;
  peakTime: string;
  endTime?: string | null;
  sourceLocation?: string;
  activeRegionNum?: number | null;
  instruments?: Instrument[];
  link?: string;
  lat: number | null;
  lng: number | null;
}

export interface CmeAnalysis {
  speed: number;
  latitude: number | null;
  longitude: number | null;
  halfAngle: number | null;
  /** Estimated shock arrival time at Earth (ISO) when known, else a ballistic estimate. */
  arrivalTime: string | null;
  /** `true` when the arrival time is an ENLIL model value, `false` for our estimate. */
  arrivalIsModelled: boolean;
  /** CME cone intersects the Sun–Earth line. */
  earthDirected: boolean;
}

export interface Cme {
  activityID: string;
  catalog?: string;
  startTime: string;
  submissionTime?: string;
  sourceLocation?: string;
  activeRegionNum?: number | null;
  instruments?: Instrument[];
  note?: string;
  link?: string;
  linkedEvents?: { activityID: string }[] | null;
  analysis: CmeAnalysis;
  lat: number | null;
  lng: number | null;
}

export interface KpPoint {
  time: Date;
  kp: number;
  observed: "observed" | "estimated" | "predicted";
  noaaScale: string | null;
}

export type FlareClassLetter = "A" | "B" | "C" | "M" | "X";
