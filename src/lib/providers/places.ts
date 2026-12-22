import { distanceKm, type LatLng } from "../geo";

export type Category = "food" | "cafe" | "activity";

export interface Venue {
  id: string;
  name: string;
  category: Category;
  type: string;
  address?: string;
  lat: number;
  lng: number;
  rating?: number;
  ratingCount?: number;
  /** 0 (free) to 4 (very expensive), Google's scale. */
  priceLevel?: number;
  openNow?: boolean;
  indoor: boolean;
  /** Walking metres from the station. */
  metres: number;
  mapsUrl: string;
  sample?: boolean;
}

/**
 * Google Places API (New) place types for each tab. Hawker centres show up
 * as food courts in Google's data.
 * https://developers.google.com/maps/documentation/places/web-service/place-types
 */
export const CATEGORY_TYPES: Record<Category, string[]> = {
  food: ["restaurant", "food_court"],
  cafe: ["cafe", "coffee_shop", "dessert_shop", "bakery"],
  activity: ["movie_theater", "bowling_alley", "amusement_center", "museum", "shopping_mall", "park"],
};

const OUTDOOR_TYPES = new Set(["park", "hiking_area", "beach", "playground", "zoo", "garden"]);

export function isIndoorType(types: string[]): boolean {
  return !types.some((t) => OUTDOOR_TYPES.has(t));
}

const PRICE_LEVELS: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

export const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.types",
  "places.primaryType",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.currentOpeningHours.openNow",
  "places.googleMapsUri",
].join(",");

interface GooglePlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  types?: string[];
  primaryType?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  currentOpeningHours?: { openNow?: boolean };
  googleMapsUri?: string;
}

export function parseGooglePlaces(body: unknown, category: Category, center: LatLng): Venue[] {
  const places = (body as { places?: GooglePlace[] })?.places ?? [];
  return places
    .filter((p) => p.location && p.displayName?.text)
    .map((p) => {
      const lat = p.location!.latitude;
      const lng = p.location!.longitude;
      const types = p.types ?? [];
      return {
        id: p.id,
        name: p.displayName!.text,
        category,
        type: (p.primaryType ?? types[0] ?? category).replace(/_/g, " "),
        address: p.formattedAddress,
        lat,
        lng,
        rating: p.rating,
        ratingCount: p.userRatingCount,
        priceLevel: p.priceLevel ? PRICE_LEVELS[p.priceLevel] : undefined,
        openNow: p.currentOpeningHours?.openNow,
        indoor: isIndoorType(types),
        metres: Math.round(distanceKm(center, { lat, lng }) * 1000),
        mapsUrl: p.googleMapsUri ?? directionsUrl({ lat, lng }),
      };
    });
}

export function placesConfigured(): boolean {
  return Boolean(process.env.GOOGLE_PLACES_API_KEY);
}

/**
 * Nearby Search (New). Asking for rating, price and opening hours puts each
 * call in Google's Enterprise price tier; see the README for costs.
 */
export async function googleNearby(center: LatLng, category: Category, fetchImpl: typeof fetch = fetch): Promise<Venue[]> {
  const res = await fetchImpl("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY ?? "",
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify({
      includedTypes: CATEGORY_TYPES[category],
      maxResultCount: 20,
      rankPreference: "POPULARITY",
      locationRestriction: { circle: { center: { latitude: center.lat, longitude: center.lng }, radius: 800 } },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Google Places failed: ${res.status}`);
  return parseGooglePlaces(await res.json(), category, center);
}

const SAMPLE_NAMES: Record<Category, Array<[name: string, type: string, indoor: boolean, price: number]>> = {
  food: [
    ["Hawker Centre", "food court", false, 1],
    ["Food Court", "food court", true, 1],
    ["Zi Char", "restaurant", true, 2],
    ["Ramen Bar", "restaurant", true, 2],
    ["Thai Kitchen", "restaurant", true, 2],
    ["Bistro", "restaurant", true, 3],
  ],
  cafe: [
    ["Kopi House", "coffee shop", true, 1],
    ["Brew Lab", "cafe", true, 2],
    ["Dessert Bar", "dessert shop", true, 2],
    ["Bakehouse", "bakery", true, 2],
    ["Garden Cafe", "cafe", false, 2],
  ],
  activity: [
    ["Cineplex", "movie theater", true, 2],
    ["Arcade", "amusement center", true, 2],
    ["Bowling", "bowling alley", true, 2],
    ["Mall", "shopping mall", true, 1],
    ["Park Connector", "park", false, 0],
  ],
};

/**
 * Clearly labelled sample places, so the screens work before a Google key
 * exists. Deterministic for a given area and tab.
 */
export function samplePlaces(center: LatLng, areaName: string, category: Category): Venue[] {
  const seed = [...`${areaName}${category}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return SAMPLE_NAMES[category].map(([name, type, indoor, price], i) => {
    const angle = ((seed + i * 97) % 360) * (Math.PI / 180);
    const metres = 120 + ((seed >> (i + 1)) % 500);
    const lat = center.lat + (metres / 111_000) * Math.cos(angle);
    const lng = center.lng + (metres / 111_000) * Math.sin(angle);
    return {
      id: `sample-${category}-${i}`,
      name: `${areaName} ${name} (sample)`,
      category,
      type,
      lat,
      lng,
      rating: Math.round((3.8 + ((seed >> i) % 12) / 10) * 10) / 10,
      ratingCount: 40 + ((seed >> (i + 2)) % 900),
      priceLevel: price,
      openNow: (seed + i) % 5 !== 0,
      indoor,
      metres: Math.round(distanceKm(center, { lat, lng }) * 1000),
      mapsUrl: directionsUrl({ lat, lng }),
      sample: true,
    };
  });
}

/**
 * Google Maps directions by public transport. The origin is left out, so
 * each phone starts from where it is, and nobody's start point is shared.
 */
export function directionsUrl(to: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}&travelmode=transit`;
}
