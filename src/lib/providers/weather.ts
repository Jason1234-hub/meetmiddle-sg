import { distanceKm, type LatLng } from "../geo";

export interface RainReport {
  raining: boolean;
  forecast: string;
  area: string;
  validUntil?: string;
  source: "data.gov.sg" | "unavailable";
}

interface AreaMeta {
  name: string;
  label_location: { latitude: number; longitude: number };
}

const RAIN_WORDS = /(rain|shower|thunder|drizzle)/i;

/**
 * Parses the 2-hour forecast. Handles both the v2 shape ({ data: {...} }) and
 * the older v1 shape, which has the same fields at the top level.
 */
export function parseTwoHourForecast(body: unknown, point: LatLng): RainReport | null {
  const root = (body as { data?: unknown })?.data ?? body;
  const { area_metadata: areas, items } = (root ?? {}) as {
    area_metadata?: AreaMeta[];
    items?: Array<{ valid_period?: { end?: string }; forecasts?: Array<{ area: string; forecast: string | { text?: string } }> }>;
  };
  if (!areas?.length || !items?.length) return null;
  const nearest = areas
    .map((a) => ({ a, km: distanceKm(point, { lat: a.label_location.latitude, lng: a.label_location.longitude }) }))
    .sort((x, y) => x.km - y.km)[0].a;
  const item = items[items.length - 1];
  const entry = item.forecasts?.find((f) => f.area === nearest.name);
  if (!entry) return null;
  const forecast = typeof entry.forecast === "string" ? entry.forecast : (entry.forecast.text ?? "");
  return {
    raining: RAIN_WORDS.test(forecast),
    forecast,
    area: nearest.name,
    validUntil: item.valid_period?.end,
    source: "data.gov.sg",
  };
}

let cache: { at: number; body: unknown } | null = null;

/** data.gov.sg's free 2-hour forecast, cached for 10 minutes. */
export async function rainNear(point: LatLng, fetchImpl: typeof fetch = fetch): Promise<RainReport> {
  try {
    if (!cache || Date.now() - cache.at > 10 * 60_000) {
      const res = await fetchImpl("https://api-open.data.gov.sg/v2/real-time/api/two-hr-forecast", {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(String(res.status));
      cache = { at: Date.now(), body: await res.json() };
    }
    return parseTwoHourForecast(cache.body, point) ?? unavailable();
  } catch {
    return unavailable();
  }
}

function unavailable(): RainReport {
  return { raining: false, forecast: "", area: "", source: "unavailable" };
}
