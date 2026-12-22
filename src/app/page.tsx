"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocationInput, type PickedPlace } from "@/components/LocationInput";
import { api, saveKey } from "@/lib/client";

type Mode = "link" | "both";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [me, setMe] = useState<PickedPlace | null>(null);
  const [mode, setMode] = useState<Mode>("link");
  const [dateName, setDateName] = useState("");
  const [them, setThem] = useState<PickedPlace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = me && (mode === "link" || them);

  const start = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      const body = {
        host: { name: name || null, lat: me.lat, lng: me.lng },
        ...(mode === "both" && them ? { guest: { name: dateName || null, lat: them.lat, lng: them.lng } } : {}),
      };
      const res = await api<{ id: string; hostKey: string }>("/api/meetups", { method: "POST", body: JSON.stringify(body) });
      saveKey(res.id, res.hostKey, "host");
      router.push(`/m/${res.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <header className="hero">
        <h1>Meet in the middle</h1>
        <p>A fair spot by MRT and bus, and a place to go, in 30 seconds.</p>
      </header>

      <section className="card">
        <div className="field">
          <label className="label" htmlFor="name">
            Your first name <span className="muted">(optional)</span>
          </label>
          <input id="name" className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="So your date knows who sent the link" />
        </div>
        <LocationInput label="Where are you starting?" value={me} onChange={setMe} />

        <div className="segmented" role="tablist">
          <button type="button" className={mode === "link" ? "on" : ""} onClick={() => setMode("link")}>
            Send my date a link
          </button>
          <button type="button" className={mode === "both" ? "on" : ""} onClick={() => setMode("both")}>
            I&apos;ll enter both
          </button>
        </div>

        {mode === "both" && (
          <>
            <div className="field">
              <label className="label" htmlFor="date-name">
                Their first name <span className="muted">(optional)</span>
              </label>
              <input id="date-name" className="input" value={dateName} maxLength={30} onChange={(e) => setDateName(e.target.value)} />
            </div>
            <LocationInput label="Where are they starting?" value={them} onChange={setThem} />
          </>
        )}

        {error && <p className="hint error">{error}</p>}
        <button className="btn primary block" disabled={!ready || busy} onClick={start}>
          {busy ? "Working…" : mode === "link" ? "Get a link to send" : "Find our spot"}
        </button>
      </section>

      <p className="fineprint">
        We round start points to about 100 m, never show them to the other person, and delete them after 6 hours.
      </p>
    </main>
  );
}
