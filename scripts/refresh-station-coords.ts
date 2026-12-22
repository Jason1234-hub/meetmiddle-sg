/**
 * Replaces the hand-written station coordinates with OneMap's.
 * OneMap search needs ONEMAP_EMAIL and ONEMAP_PASSWORD in .env.local.
 * Writes data/station-coords.json.
 *
 *   npm run data:coords
 */
import { writeFileSync } from "node:fs";
import { distanceKm } from "../src/lib/geo";
import { getOneMapToken, oneMapConfigured, searchOneMap } from "../src/lib/providers/onemap";
import { BASE_STATIONS, type Station } from "../src/lib/network/stations";
import { loadEnv, sleep } from "./env";

loadEnv();

async function locate(station: Station) {
  const kind = station.kind.toUpperCase();
  const results = await searchOneMap(`${station.name} ${kind} STATION`);
  const name = station.name.toUpperCase();
  // OneMap names stations like "BISHAN MRT STATION (NS17 / CC15)".
  const best =
    results.find((r) => station.codes.some((c) => r.label.toUpperCase().includes(c)) && r.label.toUpperCase().includes(name)) ??
    results.find((r) => r.label.toUpperCase().startsWith(`${name} ${kind} STATION`));
  return best ?? null;
}

async function main() {
  if (!oneMapConfigured()) {
    console.error("Set ONEMAP_EMAIL and ONEMAP_PASSWORD in .env.local first. Register at https://www.onemap.gov.sg/apidocs/register");
    process.exit(1);
  }
  console.log("meetmiddle station coordinates, version 3");
  // Stop at once if OneMap turns us away, instead of failing every station.
  await getOneMapToken();
  console.log("Signed in to OneMap.");
  await searchOneMap("Bishan MRT Station");
  console.log("OneMap search works. Looking up every station…");

  const out: Record<string, { lat: number; lng: number }> = {};
  const missing: string[] = [];
  for (const station of BASE_STATIONS) {
    try {
      const found = await locate(station);
      if (!found) {
        missing.push(station.name);
      } else {
        out[station.id] = { lat: Number(found.lat.toFixed(6)), lng: Number(found.lng.toFixed(6)) };
        const moved = distanceKm(station, found) * 1000;
        if (moved > 300) console.log(`${station.name}: moved ${Math.round(moved)} m`);
      }
    } catch (err) {
      missing.push(`${station.name} (${(err as Error).message})`);
    }
    await sleep(300); // Stay well under OneMap's rate limit.
  }
  writeFileSync("data/station-coords.json", JSON.stringify(out, null, 2) + "\n");
  console.log(`Wrote ${Object.keys(out).length} of ${BASE_STATIONS.length} stations to data/station-coords.json.`);
  if (missing.length) console.log(`Kept the built-in coordinates for: ${missing.join(", ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
