/**
 * Prints the top 3 meeting areas for two start points, with no API calls.
 * Use it to compare the engine with Google Maps for real pairs of places.
 *
 *   npm run try -- "Jurong East" "Tampines"
 *   npm run try -- 1.3521,103.8198 "Pasir Ris"
 *
 * Each argument is a station name or "lat,lng".
 */
import { estimateAccess, findMeetingAreas } from "../src/lib/fairness";
import { getNetwork } from "../src/lib/network/network";

const network = getNetwork();

function parse(arg: string) {
  const m = arg.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (m) return { lat: Number(m[1]), lng: Number(m[2]), label: arg };
  const s = network.stations.find((st) => st.name.toLowerCase() === arg.trim().toLowerCase());
  if (!s) throw new Error(`Not a station name or lat,lng: ${arg}`);
  return { lat: s.lat, lng: s.lng, label: s.name };
}

const args = process.argv.slice(2);
if (args.length !== 2) {
  console.error('Usage: npm run try -- "<start A>" "<start B>"');
  process.exit(1);
}
const [a, b] = args.map(parse);
const areas = findMeetingAreas([estimateAccess(a, network), estimateAccess(b, network)], network);
console.log(`${a.label} + ${b.label} (times: ${network.source})`);
for (const area of areas) {
  const s = network.stations[area.station];
  console.log(
    `  ${s.name} (${s.codes.join("/")}): A ${Math.round(area.minutes[0])} min, B ${Math.round(area.minutes[1])} min, ${area.fairness}`,
  );
}
