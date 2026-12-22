import { NextResponse } from "next/server";
import { getNetwork } from "@/lib/network/network";
import { oneMapConfigured } from "@/lib/providers/onemap";
import { placesConfigured } from "@/lib/providers/places";
import { storeKind } from "@/lib/store/meetups";

/** Which parts are live and which are running on stand-ins. */
export async function GET() {
  const network = getNetwork();
  return NextResponse.json({
    date: network.date,
    stations: network.stations.length,
    stationToStationTimes: network.source,
    startPointRouting: oneMapConfigured() ? "onemap" : "estimate",
    places: placesConfigured() ? "google" : "sample",
    meetupStore: storeKind(),
  });
}
