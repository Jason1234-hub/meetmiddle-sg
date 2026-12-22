"use client";

import { useCallback, useEffect, useState } from "react";
import { LocationInput, type PickedPlace } from "@/components/LocationInput";
import { Places } from "@/components/Places";
import { Results } from "@/components/Results";
import { api, forgetKey, loadKey, saveKey } from "@/lib/client";
import type { MeetupView } from "@/lib/meetup-service";

export function MeetupScreen({ id }: { id: string }) {
  const [key, setKey] = useState<string | null>(null);
  const [view, setView] = useState<MeetupView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState(0);
  const [ended, setEnded] = useState(false);

  const load = useCallback(
    async (k: string | null) => {
      try {
        setView(await api<MeetupView>(`/api/meetups/${id}`, { key: k }));
        setError(null);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [id],
  );

  useEffect(() => {
    const k = loadKey(id);
    setKey(k);
    load(k);
  }, [id, load]);

  // While waiting for the other person, check every 4 seconds.
  useEffect(() => {
    if (!view || view.joined) return;
    const t = setInterval(() => load(key), 4000);
    return () => clearInterval(t);
  }, [view, key, load]);

  const end = async () => {
    await api(`/api/meetups/${id}`, { method: "DELETE", key }).catch(() => undefined);
    forgetKey(id);
    setEnded(true);
  };

  if (ended)
    return (
      <main className="page">
        <section className="card">
          <h2>Deleted</h2>
          <p>Both start points are gone.</p>
          <a className="btn primary" href="/">
            Plan another
          </a>
        </section>
      </main>
    );

  if (error && !view)
    return (
      <main className="page">
        <section className="card">
          <h2>This link has ended</h2>
          <p>{error}</p>
          <a className="btn primary" href="/">
            Start a new one
          </a>
        </section>
      </main>
    );

  if (!view) return <main className="page"><p className="muted center">Loading…</p></main>;

  const meIsGuest = view.role === "guest";
  const myName = "You";
  const theirName = (meIsGuest ? view.hostName : view.guestName) ?? "Your date";

  return (
    <main className="page">
      {!view.joined && view.role === "host" && <WaitForDate id={id} />}
      {!view.joined && view.role !== "host" && (
        <JoinForm
          id={id}
          hostName={view.hostName}
          onJoined={(k) => {
            saveKey(id, k, "guest");
            setKey(k);
            load(k);
          }}
        />
      )}

      {view.joined && view.areas && (
        <>
          <Results
            areas={view.areas}
            times={view.times ?? "estimate"}
            selected={selected}
            onSelect={setSelected}
            names={
              view.role === "viewer"
                ? [view.hostName ?? "First person", view.guestName ?? "Second person"]
                : meIsGuest
                  ? [theirName, myName]
                  : [myName, theirName]
            }
            meIndex={view.role === "viewer" ? null : meIsGuest ? 1 : 0}
          />
          {view.areas[selected] && <Places key={view.areas[selected].stationId} area={view.areas[selected]} />}
        </>
      )}

      {view.role !== "viewer" && (
        <p className="fineprint">
          Start points are deleted at {new Date(view.expiresAt).toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" })}.{" "}
          <button className="linkish" onClick={end}>
            Delete now
          </button>
        </p>
      )}
    </main>
  );
}

function WaitForDate({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/m/${id}` : "";
  const share = async () => {
    const text = "Where are you starting from? Let's meet somewhere fair:";
    if (navigator.share) {
      await navigator.share({ title: "Meet in the middle", text, url }).catch(() => undefined);
    } else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
    }
  };
  return (
    <section className="card">
      <h2>Send this link to your date</h2>
      <p>They add where they&apos;re starting, no app needed. Your spots show up here as soon as they do.</p>
      <div className="link-box">{url}</div>
      <div className="row">
        <button className="btn primary" onClick={share}>
          Share link
        </button>
        <button
          className="btn ghost"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="muted waiting">Waiting for them to join…</p>
    </section>
  );
}

function JoinForm({ id, hostName, onJoined }: { id: string; hostName: string | null; onJoined: (key: string) => void }) {
  const [name, setName] = useState("");
  const [start, setStart] = useState<PickedPlace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const join = async () => {
    if (!start) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ guestKey: string }>(`/api/meetups/${id}/join`, {
        method: "POST",
        body: JSON.stringify({ name: name || null, lat: start.lat, lng: start.lng }),
      });
      onJoined(res.guestKey);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <section className="card">
      <h2>{hostName ? `${hostName} wants to meet you halfway` : "Let's meet halfway"}</h2>
      <p>Add where you&apos;re starting and we&apos;ll find spots where your trips are about the same.</p>
      <div className="field">
        <label className="label" htmlFor="guest-name">
          Your first name <span className="muted">(optional)</span>
        </label>
        <input id="guest-name" className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
      </div>
      <LocationInput label="Where are you starting?" value={start} onChange={setStart} autoFocus />
      {error && <p className="hint error">{error}</p>}
      <button className="btn primary block" disabled={!start || busy} onClick={join}>
        {busy ? "Working…" : "Find our spot"}
      </button>
      <p className="fineprint">The other person sees your travel time, not where you start.</p>
    </section>
  );
}
