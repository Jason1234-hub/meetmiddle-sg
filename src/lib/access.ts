import { estimateAccess, nearestStations, type Access } from "./fairness";
import type { LatLng } from "./geo";
import type { Network } from "./network/network";
import { oneMapConfigured, routeMinutes } from "./providers/onemap";

/**
 * Each person's ways in to the train network. With OneMap keys set, the
 * nearest 3 stations get real bus-and-walk times from OneMap (3 calls per
 * person, as the research doc suggests). Otherwise, or if OneMap fails, the
 * built-in walk-or-feeder-bus estimate is used.
 */
export async function getAccess(point: LatLng, network: Network, when = new Date()): Promise<{ access: Access[]; source: "onemap" | "estimate" }> {
  const estimate = estimateAccess(point, network);
  if (!oneMapConfigured()) return { access: estimate, source: "estimate" };
  try {
    const nearest = nearestStations(point, network, 3);
    const real = await Promise.all(
      nearest.map(async ({ station }) => {
        const minutes = await routeMinutes(point, network.stations[station], when);
        return minutes === null ? null : { station, minutes };
      }),
    );
    const found = real.filter((a): a is Access => a !== null);
    if (found.length === 0) return { access: estimate, source: "estimate" };
    // Keep the estimate for any station OneMap couldn't route to.
    const merged = [...found, ...estimate.filter((e) => !found.some((f) => f.station === e.station))];
    return { access: merged, source: "onemap" };
  } catch {
    return { access: estimate, source: "estimate" };
  }
}
