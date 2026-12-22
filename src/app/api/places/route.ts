import { NextResponse } from "next/server";
import { isInSingapore } from "@/lib/geo";
import { googleNearby, placesConfigured, samplePlaces, type Category } from "@/lib/providers/places";
import { rainNear } from "@/lib/providers/weather";

const CATEGORIES: Category[] = ["food", "cafe", "activity"];

/** Places around a meeting area, plus the rain forecast there. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const center = { lat: Number(params.get("lat")), lng: Number(params.get("lng")) };
  const category = params.get("category") as Category;
  const area = (params.get("area") ?? "").slice(0, 40);
  if (!isInSingapore(center) || !CATEGORIES.includes(category)) {
    return NextResponse.json({ error: "Give lat, lng in Singapore and a category." }, { status: 400 });
  }

  const rain = rainNear(center);
  let provider: "google" | "sample" = "sample";
  let places = samplePlaces(center, area || "Nearby", category);
  if (placesConfigured()) {
    try {
      places = await googleNearby(center, category);
      provider = "google";
    } catch (err) {
      console.error(err);
    }
  }
  return NextResponse.json(
    { provider, places, rain: await rain },
    // Share one answer per area and tab for 10 minutes, to keep the Google bill down.
    { headers: { "cache-control": "public, s-maxage=600, stale-while-revalidate=600" } },
  );
}
