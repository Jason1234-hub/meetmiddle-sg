import { isInSingapore, type LatLng } from "../geo";

/**
 * OneMap (Singapore Land Authority). Search needs no account. Public
 * transport routing needs a token, which we get from ONEMAP_EMAIL and
 * ONEMAP_PASSWORD and reuse until it expires (about 3 days).
 * Docs: https://www.onemap.gov.sg/apidocs/
 */
const BASE = "https://www.onemap.gov.sg";

export interface OneMapSearchResult {
  SEARCHVAL: string;
  BLK_NO?: string;
  ROAD_NAME?: string;
  BUILDING?: string;
  ADDRESS: string;
  POSTAL?: string;
  LATITUDE: string;
  LONGITUDE: string;
}

export interface Place {
  label: string;
  detail?: string;
  lat: number;
  lng: number;
}

export function parseSearchResults(body: unknown): Place[] {
  const results = (body as { results?: OneMapSearchResult[] })?.results ?? [];
  return results
    .map((r) => {
      const lat = Number(r.LATITUDE);
      const lng = Number(r.LONGITUDE);
      const building = r.BUILDING && r.BUILDING !== "NIL" ? r.BUILDING : "";
      const label = titleCase(building || r.SEARCHVAL || r.ADDRESS);
      const postal = r.POSTAL && r.POSTAL !== "NIL" ? r.POSTAL : "";
      const street = [r.BLK_NO, r.ROAD_NAME].filter((x) => x && x !== "NIL").join(" ");
      const detail = [titleCase(street), postal ? `Singapore ${postal}` : ""].filter(Boolean).join(", ");
      return { label, detail: detail || undefined, lat, lng };
    })
    .filter((p) => isInSingapore(p));
}

/**
 * OneMap's search now answers 401 without a token, so we send the same token
 * as routing (the raw token in the Authorization header, no "Bearer").
 */
export async function searchOneMap(query: string, fetchImpl: typeof fetch = fetch): Promise<Place[]> {
  const url = `${BASE}/api/common/elastic/search?searchVal=${encodeURIComponent(query)}&returnGeom=Y&getAddrDetails=Y&pageNum=1`;
  const headers: Record<string, string> = { accept: "application/json" };
  if (oneMapConfigured()) headers.Authorization = await getOneMapToken(fetchImpl);
  const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(6000) });
  if (res.status === 401 && !oneMapConfigured()) {
    throw new Error("OneMap search failed: 401. Set ONEMAP_EMAIL and ONEMAP_PASSWORD in .env.local.");
  }
  if (!res.ok) throw new Error(`OneMap search failed: ${res.status}`);
  return parseSearchResults(await res.json());
}

export function oneMapConfigured(): boolean {
  return Boolean(process.env.ONEMAP_EMAIL && process.env.ONEMAP_PASSWORD);
}

let token: { value: string; expiresAt: number } | null = null;

/** For tests: forget the cached token. */
export function resetOneMapToken() {
  token = null;
}

export async function getOneMapToken(fetchImpl: typeof fetch = fetch): Promise<string> {
  if (token && token.expiresAt - Date.now() > 10 * 60_000) return token.value;
  const res = await fetchImpl(`${BASE}/api/auth/post/getToken`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: process.env.ONEMAP_EMAIL, password: process.env.ONEMAP_PASSWORD }),
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 401 || res.status === 404) {
    throw new Error(`OneMap didn't accept ONEMAP_EMAIL and ONEMAP_PASSWORD (${res.status}). Check them in .env.local.`);
  }
  if (!res.ok) throw new Error(`OneMap token request failed: ${res.status}`);
  const body = (await res.json()) as { access_token: string; expiry_timestamp: string | number };
  if (!body.access_token) throw new Error("OneMap gave no token. Check ONEMAP_EMAIL and ONEMAP_PASSWORD in .env.local.");
  token = { value: body.access_token, expiresAt: Number(body.expiry_timestamp) * 1000 };
  return token.value;
}

/** OneMap wants MM-DD-YYYY and HH:MM:SS, in Singapore time. */
export function oneMapDateTime(when: Date): { date: string; time: string } {
  const sg = new Date(when.getTime() + 8 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${pad(sg.getUTCMonth() + 1)}-${pad(sg.getUTCDate())}-${sg.getUTCFullYear()}`,
    time: `${pad(sg.getUTCHours())}:${pad(sg.getUTCMinutes())}:00`,
  };
}

/** Fastest public transport itinerary in minutes, or null when OneMap finds none. */
export function parseRouteMinutes(body: unknown): number | null {
  const itineraries = (body as { plan?: { itineraries?: Array<{ duration: number }> } })?.plan?.itineraries ?? [];
  const seconds = itineraries.map((i) => i.duration).filter((d) => Number.isFinite(d));
  return seconds.length ? Math.min(...seconds) / 60 : null;
}

export async function routeMinutes(
  from: LatLng,
  to: LatLng,
  when: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<number | null> {
  const { date, time } = oneMapDateTime(when);
  const params = new URLSearchParams({
    start: `${from.lat},${from.lng}`,
    end: `${to.lat},${to.lng}`,
    routeType: "pt",
    date,
    time,
    mode: "TRANSIT",
    maxWalkDistance: "1000",
    numItineraries: "3",
  });
  const res = await fetchImpl(`${BASE}/api/public/routingsvc/route?${params}`, {
    headers: { Authorization: await getOneMapToken(fetchImpl) },
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 429) throw new Error("OneMap rate limit");
  if (!res.ok) return null;
  return parseRouteMinutes(await res.json());
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\bMrt\b/g, "MRT")
    .replace(/\bLrt\b/g, "LRT")
    .replace(/\b(Ns|Ew|Ne|Cc|Ce|Dt|Te|Cg|Bp|Se|Sw|Pe|Pw)(\d+)\b/g, (_, p, n) => `${p.toUpperCase()}${n}`);
}
