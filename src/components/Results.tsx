"use client";

import dynamic from "next/dynamic";
import type { AreaView } from "@/lib/meetup-service";

const AreaMap = dynamic(() => import("./AreaMap").then((m) => m.AreaMap), {
  ssr: false,
  loading: () => <div className="map placeholder" />,
});

const FAIRNESS_TEXT: Record<AreaView["fairness"], string> = {
  "very fair": "Very fair",
  fair: "Fair",
  "a bit uneven": "A bit uneven",
  uneven: "Uneven",
};

export function Results({
  areas,
  times,
  selected,
  onSelect,
  names,
  meIndex,
}: {
  areas: AreaView[];
  times: "onemap" | "estimate";
  selected: number;
  onSelect: (i: number) => void;
  names: [string, string];
  meIndex: number | null;
}) {
  if (!areas.length) return <section className="card"><p>No fair spot found. Try a different start point.</p></section>;
  return (
    <section>
      <h2 className="section-title">Your fairest spots</h2>
      <AreaMap areas={areas} selected={selected} onSelect={onSelect} />
      <div className="areas">
        {areas.map((a, i) => {
          const minutes = [a.hostMinutes, a.guestMinutes];
          return (
            <button key={a.stationId} className={`area ${i === selected ? "on" : ""}`} onClick={() => onSelect(i)}>
              <div className="area-head">
                <span className="area-name">{a.name}</span>
                <span className="lines">
                  {a.lines.map((l) => (
                    <span key={l.id} className="line-chip" style={{ background: l.color }} title={l.name}>
                      {l.id.replace("LRT", "")}
                    </span>
                  ))}
                </span>
              </div>
              <div className="area-times">
                {names.map((n, p) => (
                  <span key={p} className={p === meIndex ? "me" : ""}>
                    {n} {minutes[p]} min
                  </span>
                ))}
              </div>
              <span className={`fair-tag ${a.fairness.replace(/ /g, "-")}`}>{FAIRNESS_TEXT[a.fairness]}</span>
            </button>
          );
        })}
      </div>
      <p className="fineprint">
        {times === "onemap"
          ? "Times by MRT and bus from OneMap."
          : "Times are estimates from the MRT map. Check the route in Google Maps before you go."}
      </p>
    </section>
  );
}
