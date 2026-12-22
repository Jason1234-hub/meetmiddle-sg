"use client";

import { useEffect, useRef, useState } from "react";

export interface PickedPlace {
  label: string;
  lat: number;
  lng: number;
}

interface Suggestion extends PickedPlace {
  detail?: string;
  source: string;
}

/**
 * Type a postal code, an address or an MRT station, or use your location.
 * Search runs through our server (OneMap), so no key is in the browser.
 */
export function LocationInput({
  label,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  value: PickedPlace | null;
  onChange: (p: PickedPlace | null) => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(value?.label ?? "");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (value && text === value.label) return;
    if (timer.current) clearTimeout(timer.current);
    const q = text.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        const body = (await res.json()) as { results: Suggestion[] };
        setSuggestions(body.results);
      } catch {
        setSuggestions([]);
      }
    }, 250);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [text, value]);

  const choose = (s: PickedPlace) => {
    onChange({ label: s.label, lat: s.lat, lng: s.lng });
    setText(s.label);
    setSuggestions([]);
    setError(null);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("This browser can't share your location. Type a postal code instead.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        choose({ label: "My current location", lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setBusy(false);
        setError("Couldn't get your location. Type a postal code or MRT station instead.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  return (
    <div className="field">
      <label className="label">{label}</label>
      <div className="input-row">
        <input
          className="input"
          value={text}
          autoFocus={autoFocus}
          placeholder="Postal code, address or MRT station"
          onChange={(e) => {
            setText(e.target.value);
            if (value) onChange(null);
          }}
          aria-autocomplete="list"
        />
        <button type="button" className="btn ghost small" onClick={useMyLocation} disabled={busy}>
          {busy ? "Finding…" : "Use my location"}
        </button>
      </div>
      {suggestions.length > 0 && (
        <ul className="suggestions" role="listbox">
          {suggestions.map((s, i) => (
            <li key={`${s.label}-${i}`}>
              <button type="button" onClick={() => choose(s)}>
                <span>{s.label}</span>
                {s.detail && <small>{s.detail}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && <p className="hint ok">Set: {value.label}</p>}
      {error && <p className="hint error">{error}</p>}
    </div>
  );
}
