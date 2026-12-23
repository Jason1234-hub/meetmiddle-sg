"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef } from "react";

// MapLibre draws the map in a background worker that it looks for next to its
// own file. Next.js bundles that file elsewhere, so the worker failed to load.
// `npm run dev` and `npm run build` copy the worker into public/ first.
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

const NO_PLACES: Pin[] = [];

interface Pin {
  lat: number;
  lng: number;
  name: string;
}

/**
 * MapLibre with OneMap's free basemap. OneMap asks for its logo and SLA
 * credit on every map, which the attribution below provides.
 */
export function AreaMap({
  areas,
  selected,
  onSelect,
  places = NO_PLACES,
}: {
  areas: Pin[];
  selected: number;
  onSelect?: (i: number) => void;
  places?: Pin[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!box.current || map.current) return;
    map.current = new maplibregl.Map({
      container: box.current,
      style: {
        version: 8,
        sources: {
          onemap: {
            type: "raster",
            tiles: ["https://www.onemap.gov.sg/maps/tiles/Default/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution:
              '<img src="https://www.onemap.gov.sg/web-assets/images/logo/om_logo.png" style="height:16px;width:16px;vertical-align:middle"/> <a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener noreferrer">OneMap</a> © contributors | <a href="https://www.sla.gov.sg/" target="_blank" rel="noopener noreferrer">Singapore Land Authority</a>',
          },
        },
        layers: [{ id: "onemap", type: "raster", source: "onemap" }],
      },
      center: [103.85, 1.33],
      zoom: 10.5,
      minZoom: 10,
      maxZoom: 19,
      maxBounds: [
        [103.55, 1.15],
        [104.15, 1.5],
      ],
      attributionControl: { compact: true },
    });
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current = [];

    areas.forEach((a, i) => {
      const el = document.createElement("button");
      el.className = `pin ${i === selected ? "on" : ""}`;
      el.textContent = String(i + 1);
      el.title = a.name;
      el.onclick = () => onSelect?.(i);
      markers.current.push(new maplibregl.Marker({ element: el }).setLngLat([a.lng, a.lat]).addTo(m));
    });
    places.forEach((p) => {
      const el = document.createElement("div");
      el.className = "pin place";
      el.title = p.name;
      markers.current.push(new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m));
    });

    const focus = areas[selected];
    if (places.length && focus) {
      m.flyTo({ center: [focus.lng, focus.lat], zoom: 15 });
    } else if (areas.length) {
      const bounds = new maplibregl.LngLatBounds();
      areas.forEach((a) => bounds.extend([a.lng, a.lat]));
      m.fitBounds(bounds, { padding: 50, maxZoom: 14, duration: 0 });
    }
  }, [areas, selected, onSelect, places]);

  return <div ref={box} className="map" />;
}
