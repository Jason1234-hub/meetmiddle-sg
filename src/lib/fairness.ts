import { distanceKm, type LatLng } from "./geo";
import type { Network } from "./network/network";
import { isOpen } from "./network/stations";

/** How long it takes one person to reach one station from where they start. */
export interface Access {
  station: number;
  minutes: number;
}

export const ACCESS_RULES = {
  /** Stations to consider as each person's way in to the network. */
  nearestStations: 4,
  /** Street distance is longer than a straight line; this is the usual detour factor. */
  detourFactor: 1.3,
  walkKmPerMinute: 0.08,
  /** A feeder bus: walk to the stop and wait, then ride. */
  busFixedMinutes: 8,
  busMinutesPerKm: 2.5,
};

/** Minutes to get from a point to a station, walking or by feeder bus, whichever is faster. */
export function accessMinutes(km: number): number {
  const street = km * ACCESS_RULES.detourFactor;
  const walk = street / ACCESS_RULES.walkKmPerMinute;
  const bus = ACCESS_RULES.busFixedMinutes + street * ACCESS_RULES.busMinutesPerKm;
  return Math.min(walk, bus);
}

/** The few open stations nearest a point, in order of distance. */
export function nearestStations(point: LatLng, network: Network, count: number): Array<{ station: number; km: number }> {
  return network.stations
    .map((s, i) => ({ station: i, km: distanceKm(point, s), open: isOpen(s, network.date) }))
    .filter((s) => s.open)
    .sort((a, b) => a.km - b.km)
    .slice(0, count)
    .map(({ station, km }) => ({ station, km }));
}

/** Estimated ways in to the network from a start point, with no API calls. */
export function estimateAccess(point: LatLng, network: Network): Access[] {
  return nearestStations(point, network, ACCESS_RULES.nearestStations).map(({ station, km }) => ({
    station,
    minutes: accessMinutes(km),
  }));
}

/** One person's minutes to every station, through the best of their ways in. */
export function minutesToEveryStation(access: Access[], network: Network): number[] {
  return network.stations.map((_, s) => {
    let best = Infinity;
    for (const a of access) {
      const t = a.minutes + network.minutes[a.station][s];
      if (t < best) best = t;
    }
    return best;
  });
}

export type Fairness = "very fair" | "fair" | "a bit uneven" | "uneven";

/** median's scale: under 5 minutes apart is excellent, 15 or more is uneven. */
export function fairnessLabel(gapMinutes: number): Fairness {
  if (gapMinutes < 5) return "very fair";
  if (gapMinutes < 10) return "fair";
  if (gapMinutes < 15) return "a bit uneven";
  return "uneven";
}

/** The research doc's score: the longest trip decides, total travel breaks ties. */
export const TOTAL_WEIGHT = 0.1;

export function score(minutes: number[]): number {
  return Math.max(...minutes) + TOTAL_WEIGHT * minutes.reduce((a, b) => a + b, 0);
}

export interface Area {
  station: number;
  /** Minutes for each person, in the order they were given. */
  minutes: number[];
  score: number;
  gap: number;
  fairness: Fairness;
}

export interface RankOptions {
  count?: number;
  /** Keep the picks at least this far apart, so the choice feels real. */
  minSeparationKm?: number;
  /** Also offer LRT-only stations as meeting areas. Off by default: they have few places to go. */
  includeLrt?: boolean;
}

/** Ranks open stations by score and keeps the best few that aren't next to each other. */
export function rankAreas(perPerson: number[][], network: Network, options: RankOptions = {}): Area[] {
  const { count = 3, minSeparationKm = 1.2, includeLrt = false } = options;
  const candidates: Area[] = [];
  network.stations.forEach((station, s) => {
    if (!isOpen(station, network.date)) return;
    if (!includeLrt && station.kind === "lrt") return;
    const minutes = perPerson.map((times) => times[s]);
    if (minutes.some((m) => !Number.isFinite(m))) return;
    const gap = Math.max(...minutes) - Math.min(...minutes);
    candidates.push({ station: s, minutes, score: score(minutes), gap, fairness: fairnessLabel(gap) });
  });
  candidates.sort((a, b) => a.score - b.score || a.gap - b.gap);

  const picked: Area[] = [];
  for (const c of candidates) {
    const tooClose = picked.some(
      (p) => distanceKm(network.stations[p.station], network.stations[c.station]) < minSeparationKm,
    );
    if (!tooClose) picked.push(c);
    if (picked.length === count) break;
  }
  return picked;
}

/** The whole engine for people whose ways in are already known. */
export function findMeetingAreas(accessPerPerson: Access[][], network: Network, options?: RankOptions): Area[] {
  const perPerson = accessPerPerson.map((access) => minutesToEveryStation(access, network));
  return rankAreas(perPerson, network, options);
}
