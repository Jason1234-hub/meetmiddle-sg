"use client";

import { useEffect, useMemo, useState } from "react";
import type { AreaView } from "@/lib/meetup-service";
import { pickForUs, sortVenues } from "@/lib/pick";
import { directionsUrl, type Category, type Venue } from "@/lib/providers/places";
import type { RainReport } from "@/lib/providers/weather";

const TABS: Array<[Category, string]> = [
  ["food", "Food"],
  ["cafe", "Cafes"],
  ["activity", "Things to do"],
];

interface PlacesResponse {
  provider: "google" | "sample";
  places: Venue[];
  rain: RainReport;
}

export function Places({ area }: { area: AreaView }) {
  const [tab, setTab] = useState<Category>("food");
  const [data, setData] = useState<Partial<Record<Category, PlacesResponse>>>({});
  const [error, setError] = useState<string | null>(null);
  const [openOnly, setOpenOnly] = useState(true);
  const [cheap, setCheap] = useState(false);
  const [picked, setPicked] = useState<Venue | null>(null);

  useEffect(() => {
    if (data[tab]) return;
    const params = new URLSearchParams({ lat: String(area.lat), lng: String(area.lng), category: tab, area: area.name });
    fetch(`/api/places?${params}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Couldn't load places."))))
      .then((body: PlacesResponse) => setData((d) => ({ ...d, [tab]: body })))
      .catch((e: Error) => setError(e.message));
  }, [tab, area, data]);

  const current = data[tab];
  const raining = Boolean(current?.rain.raining);
  const list = useMemo(() => {
    if (!current) return [];
    const filtered = current.places.filter((v) => (!openOnly || v.openNow !== false) && (!cheap || (v.priceLevel ?? 2) <= 1));
    return sortVenues(filtered, raining);
  }, [current, openOnly, cheap, raining]);

  return (
    <section className="card">
      <div className="places-head">
        <h2>Around {area.name}</h2>
        <button className="btn primary" disabled={!list.length} onClick={() => setPicked(pickForUs(list, { raining }))}>
          Just pick for us
        </button>
      </div>

      {raining && (
        <p className="rain">
          {current!.rain.forecast} expected near {current!.rain.area}, so indoor places come first.
        </p>
      )}

      {picked && (
        <div className="picked">
          <span className="muted">We picked</span>
          <VenueRow venue={picked} highlight />
          <button className="linkish" onClick={() => setPicked(pickForUs(list, { raining }))}>
            Pick again
          </button>
        </div>
      )}

      <div className="segmented">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "on" : ""}
            onClick={() => {
              setTab(id);
              setPicked(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="filters">
        <label>
          <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} /> Open now
        </label>
        <label>
          <input type="checkbox" checked={cheap} onChange={(e) => setCheap(e.target.checked)} /> Cheap
        </label>
        <a className="linkish" href={directionsUrl(area)} target="_blank" rel="noopener noreferrer">
          Directions to {area.name}
        </a>
      </div>

      {error && <p className="hint error">{error}</p>}
      {!current && !error && <p className="muted">Loading places…</p>}
      {current?.provider === "sample" && (
        <p className="hint">These are sample places. Real ones appear once a Google Places key is set.</p>
      )}
      {current && !list.length && <p className="muted">Nothing matches. Try turning off a filter.</p>}
      <ul className="venues">
        {list.map((v) => (
          <li key={v.id}>
            <VenueRow venue={v} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function VenueRow({ venue, highlight }: { venue: Venue; highlight?: boolean }) {
  const price = venue.priceLevel === undefined ? "" : venue.priceLevel === 0 ? "Free" : "$".repeat(venue.priceLevel);
  return (
    <a className={`venue ${highlight ? "highlight" : ""}`} href={venue.mapsUrl} target="_blank" rel="noopener noreferrer">
      <div className="venue-name">{venue.name}</div>
      <div className="venue-meta">
        {[
          venue.type,
          venue.rating ? `★ ${venue.rating.toFixed(1)}` : "",
          price,
          `${venue.metres} m`,
          venue.indoor ? "" : "Outdoors",
          venue.openNow === false ? "Closed now" : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </div>
    </a>
  );
}
