import { isInSingapore } from "../geo";
import type { Network } from "../network/network";
import { isOpen } from "../network/stations";
import { searchOneMap, type Place } from "./onemap";

export interface GeocodeResult extends Place {
  source: "onemap" | "stations" | "coordinates";
}

/** Matches station names locally, so typing "bishan" works even when OneMap is down. */
export function matchStations(query: string, network: Network, limit = 5): GeocodeResult[] {
  const q = query.trim().toLowerCase().replace(/\s+(mrt|lrt)(\s+station)?$/, "");
  if (q.length < 2) return [];
  return network.stations
    .filter((s) => isOpen(s, network.date))
    .map((s) => {
      const name = s.name.toLowerCase();
      const codeHit = s.codes.some((c) => c.toLowerCase() === q);
      const rank = name === q || codeHit ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : -1;
      return { s, rank };
    })
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.s.name.localeCompare(b.s.name))
    .slice(0, limit)
    .map(({ s }) => ({
      label: `${s.name} ${s.kind.toUpperCase()}`,
      detail: s.codes.join(" / "),
      lat: s.lat,
      lng: s.lng,
      source: "stations" as const,
    }));
}

export function parseCoordinates(query: string): GeocodeResult | null {
  const m = query.match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{2,3}\.\d+)\s*$/);
  if (!m) return null;
  const p = { lat: Number(m[1]), lng: Number(m[2]) };
  return isInSingapore(p) ? { label: "Pinned location", ...p, source: "coordinates" } : null;
}

/**
 * Turns what someone typed (a postal code, an address, a place or an MRT
 * station) into map points. OneMap first, then the local station list.
 */
export async function geocode(query: string, network: Network, fetchImpl: typeof fetch = fetch): Promise<GeocodeResult[]> {
  const coords = parseCoordinates(query);
  if (coords) return [coords];
  const stations = matchStations(query, network, 3);
  try {
    const remote = (await searchOneMap(query, fetchImpl)).slice(0, 6).map((p) => ({ ...p, source: "onemap" as const }));
    // Put an exact station match first, then OneMap's results.
    const seen = new Set(stations.map((s) => s.label.toLowerCase()));
    return [...stations.slice(0, 1), ...remote.filter((r) => !seen.has(r.label.toLowerCase()))].slice(0, 6);
  } catch {
    return stations;
  }
}
