import { afterEach, describe, expect, it, vi } from "vitest";
import { buildNetwork } from "@/lib/network/network";
import { geocode, matchStations, parseCoordinates } from "@/lib/providers/geocode";
import { oneMapDateTime, parseRouteMinutes, parseSearchResults, resetOneMapHeaderStyle, resetOneMapToken, routeMinutes, searchOneMap } from "@/lib/providers/onemap";
import { directionsUrl, isIndoorType, parseGooglePlaces, samplePlaces } from "@/lib/providers/places";
import { parseTwoHourForecast } from "@/lib/providers/weather";

const net = buildNetwork("2026-12-22", { source: "estimate" }, {});
const failingFetch = (async () => {
  throw new Error("offline");
}) as unknown as typeof fetch;

describe("OneMap parsing", () => {
  it("reads search results and drops points outside Singapore", () => {
    const places = parseSearchResults({
      results: [
        {
          SEARCHVAL: "BISHAN MRT STATION (NS17 / CC15)",
          BLK_NO: "200",
          ROAD_NAME: "BISHAN ROAD",
          BUILDING: "BISHAN MRT STATION (NS17 / CC15)",
          ADDRESS: "200 BISHAN ROAD BISHAN MRT STATION SINGAPORE 579827",
          POSTAL: "579827",
          LATITUDE: "1.35092",
          LONGITUDE: "103.84825",
        },
        { SEARCHVAL: "X", ADDRESS: "X", LATITUDE: "0", LONGITUDE: "0" },
      ],
    });
    expect(places).toHaveLength(1);
    expect(places[0].label).toBe("Bishan MRT Station (NS17 / CC15)");
    expect(places[0].detail).toBe("200 Bishan Road, Singapore 579827");
  });

  it("takes the fastest itinerary in minutes", () => {
    expect(parseRouteMinutes({ plan: { itineraries: [{ duration: 1800 }, { duration: 1500 }] } })).toBe(25);
    expect(parseRouteMinutes({ error: "no route" })).toBeNull();
  });

  it("formats dates in Singapore time", () => {
    expect(oneMapDateTime(new Date("2026-12-22T11:30:00Z"))).toEqual({ date: "12-22-2026", time: "19:30:00" });
  });
});

describe("OneMap search sign-in", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetOneMapToken();
    resetOneMapHeaderStyle();
  });

  it("sends the raw token from getToken on search", async () => {
    vi.stubEnv("ONEMAP_EMAIL", "me@example.com");
    vi.stubEnv("ONEMAP_PASSWORD", "pw");
    const seen: Array<{ url: string; auth?: string }> = [];
    const fake = (async (url: string, init: RequestInit) => {
      seen.push({ url, auth: (init.headers as Record<string, string>)?.Authorization });
      if (url.includes("getToken")) {
        return new Response(JSON.stringify({ access_token: "tok123", expiry_timestamp: String(Date.now() / 1000 + 3 * 86400) }));
      }
      return new Response(JSON.stringify({ results: [] }));
    }) as unknown as typeof fetch;
    await searchOneMap("bishan", fake);
    await searchOneMap("tampines", fake);
    expect(seen.filter((c) => c.url.includes("getToken"))).toHaveLength(1);
    const searches = seen.filter((c) => c.url.includes("elastic/search"));
    expect(searches.map((c) => c.auth)).toEqual(["tok123", "tok123"]);
  });

  it("switches to a Bearer token if OneMap refuses the raw one, and remembers", async () => {
    vi.stubEnv("ONEMAP_EMAIL", "me@example.com");
    vi.stubEnv("ONEMAP_PASSWORD", "pw");
    const auths: Array<string | undefined> = [];
    const fake = (async (url: string, init: RequestInit) => {
      if (url.includes("getToken")) return new Response(JSON.stringify({ access_token: "tok", expiry_timestamp: Date.now() / 1000 + 86400 }));
      const auth = (init.headers as Record<string, string>)?.Authorization;
      auths.push(auth);
      if (auth !== "Bearer tok") return new Response("{}", { status: 401 });
      return new Response(JSON.stringify(url.includes("routingsvc") ? { plan: { itineraries: [{ duration: 600 }] } } : { results: [] }));
    }) as unknown as typeof fetch;
    await searchOneMap("bishan", fake);
    expect(await routeMinutes({ lat: 1.3, lng: 103.8 }, { lat: 1.35, lng: 103.85 }, new Date(), fake)).toBe(10);
    expect(auths).toEqual(["tok", "Bearer tok", "Bearer tok"]);
  });

  it("gives a clear error when both header styles are refused", async () => {
    vi.stubEnv("ONEMAP_EMAIL", "me@example.com");
    vi.stubEnv("ONEMAP_PASSWORD", "pw");
    let tokens = 0;
    const fake = (async (url: string) => {
      if (url.includes("getToken")) {
        tokens++;
        return new Response(JSON.stringify({ access_token: "tok", expiry_timestamp: Date.now() / 1000 + 86400 }));
      }
      return new Response("{}", { status: 401 });
    }) as unknown as typeof fetch;
    await expect(searchOneMap("bishan", fake)).rejects.toThrow(/signed you in but then refused/);
    expect(tokens).toBe(2);
  });

  it("explains a 401 when no OneMap details are set", async () => {
    vi.stubEnv("ONEMAP_EMAIL", "");
    vi.stubEnv("ONEMAP_PASSWORD", "");
    const fake = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
    await expect(searchOneMap("bishan", fake)).rejects.toThrow(/ONEMAP_EMAIL/);
  });

  it("says when OneMap rejects the email and password", async () => {
    vi.stubEnv("ONEMAP_EMAIL", "me@example.com");
    vi.stubEnv("ONEMAP_PASSWORD", "wrong");
    const fake = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
    await expect(searchOneMap("bishan", fake)).rejects.toThrow(/didn't accept/);
  });
});

describe("geocoding", () => {
  it("matches station names and codes", () => {
    expect(matchStations("bishan", net)[0].label).toBe("Bishan MRT");
    expect(matchStations("CC15", net)[0].label).toBe("Bishan MRT");
    expect(matchStations("Bishan MRT station", net)[0].label).toBe("Bishan MRT");
    expect(matchStations("x", net)).toEqual([]);
  });

  it("accepts coordinates in Singapore only", () => {
    expect(parseCoordinates("1.3521, 103.8198")).toMatchObject({ lat: 1.3521, lng: 103.8198 });
    expect(parseCoordinates("51.5, -0.12")).toBeNull();
  });

  it("falls back to stations when OneMap is unreachable", async () => {
    const results = await geocode("tampines", net, failingFetch);
    expect(results[0].source).toBe("stations");
    expect(results.map((r) => r.label)).toContain("Tampines MRT");
  });

  it("mixes in OneMap results when it answers", async () => {
    const okFetch = (async () =>
      new Response(
        JSON.stringify({
          results: [
            { SEARCHVAL: "TAMPINES MALL", BUILDING: "TAMPINES MALL", ADDRESS: "4 TAMPINES CENTRAL 5", POSTAL: "529510", LATITUDE: "1.3525", LONGITUDE: "103.9447" },
          ],
        }),
      )) as unknown as typeof fetch;
    const results = await geocode("tampines mall", net, okFetch);
    expect(results.some((r) => r.label === "Tampines Mall" && r.source === "onemap")).toBe(true);
  });
});

describe("places", () => {
  const center = { lat: 1.3, lng: 103.84 };

  it("reads Google's Nearby Search response", () => {
    const venues = parseGooglePlaces(
      {
        places: [
          {
            id: "abc",
            displayName: { text: "Maxwell Food Centre" },
            formattedAddress: "1 Kadayanallur St",
            location: { latitude: 1.2804, longitude: 103.8447 },
            types: ["food_court", "food"],
            primaryType: "food_court",
            rating: 4.3,
            userRatingCount: 20000,
            priceLevel: "PRICE_LEVEL_INEXPENSIVE",
            currentOpeningHours: { openNow: true },
            googleMapsUri: "https://maps.google.com/?cid=1",
          },
          { id: "no-location", displayName: { text: "Ghost" } },
        ],
      },
      "food",
      center,
    );
    expect(venues).toHaveLength(1);
    expect(venues[0]).toMatchObject({ name: "Maxwell Food Centre", type: "food court", priceLevel: 1, openNow: true, indoor: true });
    expect(venues[0].metres).toBeGreaterThan(2000);
  });

  it("treats parks as outdoor", () => {
    expect(isIndoorType(["park", "tourist_attraction"])).toBe(false);
    expect(isIndoorType(["shopping_mall"])).toBe(true);
  });

  it("labels sample places and keeps them repeatable", () => {
    const a = samplePlaces(center, "Bishan", "cafe");
    expect(a.every((v) => v.sample && v.name.includes("(sample)"))).toBe(true);
    expect(samplePlaces(center, "Bishan", "cafe")).toEqual(a);
  });

  it("builds directions without anyone's start point", () => {
    const url = directionsUrl({ lat: 1.28, lng: 103.84 });
    expect(url).toContain("destination=1.28,103.84");
    expect(url).toContain("travelmode=transit");
    expect(url).not.toContain("origin=");
  });
});

describe("rain forecast", () => {
  const meta = [
    { name: "Bishan", label_location: { latitude: 1.35, longitude: 103.84 } },
    { name: "Tampines", label_location: { latitude: 1.35, longitude: 103.94 } },
  ];
  const items = [{ valid_period: { end: "2026-12-22T20:00:00+08:00" }, forecasts: [{ area: "Bishan", forecast: "Thundery Showers" }, { area: "Tampines", forecast: "Partly Cloudy (Night)" }] }];

  it("finds the nearest area's forecast (v2 shape)", () => {
    const r = parseTwoHourForecast({ code: 0, data: { area_metadata: meta, items } }, { lat: 1.351, lng: 103.85 });
    expect(r).toMatchObject({ area: "Bishan", raining: true, forecast: "Thundery Showers" });
  });

  it("reads the older v1 shape too", () => {
    const r = parseTwoHourForecast({ area_metadata: meta, items }, { lat: 1.35, lng: 103.93 });
    expect(r).toMatchObject({ area: "Tampines", raining: false });
  });

  it("returns null for an empty answer", () => {
    expect(parseTwoHourForecast({}, { lat: 1.3, lng: 103.8 })).toBeNull();
  });
});
