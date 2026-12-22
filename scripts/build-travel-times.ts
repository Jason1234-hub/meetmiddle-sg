/**
 * Builds the station-to-station travel-time table from OneMap's public
 * transport routing. Needs ONEMAP_EMAIL and ONEMAP_PASSWORD in .env.local.
 *
 *   npm run data:onemap                      # every pair, about 18,000 routes
 *   npm run data:onemap -- --limit 50        # a quick trial
 *   npm run data:onemap -- --when 2027-01-09T19:00
 *
 * It is slow on purpose (about 3 routes a second, roughly 1.5 to 2 hours for
 * all pairs) to stay under OneMap's limits, and it can be stopped and run
 * again: finished routes are kept in data/.onemap-cache.json.
 * Run it again when a new line opens.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { BASE_STATIONS, isOpen } from "../src/lib/network/stations";
import { applyCoordOverrides, type TravelTimeFile } from "../src/lib/network/network";
import { oneMapConfigured, routeMinutes } from "../src/lib/providers/onemap";
import coords from "../data/station-coords.json";
import { arg, loadEnv, sleep } from "./env";

loadEnv();

const CACHE = "data/.onemap-cache.json";
const OUT = "data/travel-times.json";

/** Default departure: the coming Saturday at 7 PM Singapore time, a typical date night. */
function defaultWhen(): Date {
  const now = new Date();
  const sg = new Date(now.getTime() + 8 * 3600_000);
  const daysToSat = (6 - sg.getUTCDay() + 7) % 7 || 7;
  const sat = new Date(Date.UTC(sg.getUTCFullYear(), sg.getUTCMonth(), sg.getUTCDate() + daysToSat, 19 - 8, 0));
  return sat;
}

async function main() {
  if (!oneMapConfigured()) {
    console.error("Set ONEMAP_EMAIL and ONEMAP_PASSWORD in .env.local first. Register at https://www.onemap.gov.sg/apidocs/register");
    process.exit(1);
  }
  const whenArg = arg("when");
  const when = whenArg ? new Date(`${whenArg}:00+08:00`) : defaultWhen();
  const limit = Number(arg("limit") ?? Infinity);
  const day = new Date(when.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
  const stations = applyCoordOverrides(BASE_STATIONS, coords as Record<string, { lat: number; lng: number }>).filter((s) =>
    isOpen(s, day),
  );

  const cache: Record<string, number | null> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < stations.length; i++) for (let j = i + 1; j < stations.length; j++) pairs.push([i, j]);
  const todo = pairs.filter(([i, j]) => !(`${stations[i].id}|${stations[j].id}` in cache)).slice(0, limit);
  console.log(`${stations.length} stations, ${pairs.length} pairs, ${todo.length} to fetch. Departure ${when.toISOString()}.`);

  let done = 0;
  for (const [i, j] of todo) {
    const key = `${stations[i].id}|${stations[j].id}`;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        cache[key] = await routeMinutes(stations[i], stations[j], when);
        break;
      } catch (err) {
        const wait = (err as Error).message.includes("rate limit") ? 60_000 : 5_000;
        console.log(`  ${key}: ${(err as Error).message}, waiting ${wait / 1000}s`);
        await sleep(wait);
      }
    }
    done++;
    if (done % 100 === 0) {
      writeFileSync(CACHE, JSON.stringify(cache));
      console.log(`  ${done}/${todo.length}`);
    }
    await sleep(330);
  }
  writeFileSync(CACHE, JSON.stringify(cache));

  const ids = stations.map((s) => s.id);
  const minutes = ids.map((a, i) =>
    ids.map((b, j) => {
      if (i === j) return 0;
      const v = cache[`${a}|${b}`] ?? cache[`${b}|${a}`];
      return typeof v === "number" ? Math.round(v * 10) / 10 : null;
    }),
  );
  const missing = minutes.flat().filter((v) => v === null).length / 2;
  const file: TravelTimeFile = {
    source: "onemap",
    generatedAt: new Date().toISOString(),
    departure: when.toISOString(),
    stationIds: ids,
    minutes,
  };
  writeFileSync(OUT, JSON.stringify(file) + "\n");
  console.log(`Wrote ${OUT}. ${missing} pairs have no OneMap route yet and use the estimate.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
