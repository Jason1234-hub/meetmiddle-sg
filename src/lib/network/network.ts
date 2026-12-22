import coordOverrides from "../../../data/station-coords.json";
import travelTimeFile from "../../../data/travel-times.json";
import { estimateTravelTimes } from "./graph";
import { BASE_STATIONS, isOpen, singaporeDate, type Station } from "./stations";

/** Minutes of platform wait added to every estimated train trip. */
export const FIRST_WAIT_MINUTES = 3;

export interface Network {
  stations: Station[];
  /**
   * minutes[a][b]: door-to-door minutes from station a to station b by
   * train, including the first wait. Infinity when either is not open.
   */
  minutes: number[][];
  source: "estimate" | "onemap";
  date: string;
}

export interface TravelTimeFile {
  source: "estimate" | "onemap";
  generatedAt?: string;
  departure?: string;
  stationIds?: string[];
  /** Rows and columns follow stationIds. null means OneMap gave no route. */
  minutes?: Array<Array<number | null>>;
}

type CoordOverrides = Record<string, { lat: number; lng: number }>;

export function applyCoordOverrides(stations: Station[], overrides: CoordOverrides): Station[] {
  return stations.map((s) => (overrides[s.id] ? { ...s, lat: overrides[s.id].lat, lng: overrides[s.id].lng } : s));
}

/** Builds the network for a date, preferring OneMap times where the file has them. */
export function buildNetwork(
  date: string,
  file: TravelTimeFile = travelTimeFile as TravelTimeFile,
  overrides: CoordOverrides = coordOverrides as CoordOverrides,
): Network {
  const stations = applyCoordOverrides(BASE_STATIONS, overrides);
  const estimate = estimateTravelTimes(stations, date).map((row, a) =>
    row.map((m, b) => (a === b ? 0 : m + FIRST_WAIT_MINUTES)),
  );

  if (file.source !== "onemap" || !file.stationIds || !file.minutes) {
    return { stations, minutes: estimate, source: "estimate", date };
  }

  const fileIndex = new Map(file.stationIds.map((id, i) => [id, i]));
  const minutes = stations.map((sa, a) =>
    stations.map((sb, b) => {
      if (a === b) return 0;
      if (!isOpen(sa, date) || !isOpen(sb, date)) return Infinity;
      const i = fileIndex.get(sa.id);
      const j = fileIndex.get(sb.id);
      const real = i !== undefined && j !== undefined ? (file.minutes![i][j] ?? file.minutes![j][i]) : null;
      // Pairs OneMap could not route, or stations added after the file was
      // built, fall back to the estimate.
      return typeof real === "number" ? real : estimate[a][b];
    }),
  );
  return { stations, minutes, source: "onemap", date };
}

let cached: Network | null = null;

/** The network for today in Singapore, rebuilt once a day so new stations switch on by themselves. */
export function getNetwork(date: string = singaporeDate()): Network {
  if (!cached || cached.date !== date) cached = buildNetwork(date);
  return cached;
}
