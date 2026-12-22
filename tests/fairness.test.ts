import { describe, expect, it } from "vitest";
import {
  accessMinutes,
  estimateAccess,
  fairnessLabel,
  findMeetingAreas,
  rankAreas,
  score,
} from "@/lib/fairness";
import { distanceKm } from "@/lib/geo";
import { buildNetwork } from "@/lib/network/network";

const net = buildNetwork("2026-12-22", { source: "estimate" }, {});
const at = (name: string) => {
  const s = net.stations.find((st) => st.name === name)!;
  return { lat: s.lat, lng: s.lng };
};
const find = (a: string, b: string) =>
  findMeetingAreas([estimateAccess(at(a), net), estimateAccess(at(b), net)], net).map((x) => ({
    ...x,
    name: net.stations[x.station].name,
  }));

describe("score", () => {
  it("is the longest trip plus a tenth of the total", () => {
    expect(score([20, 30])).toBeCloseTo(30 + 5);
  });

  it("prefers a fair spot over a lopsided one with the same total", () => {
    expect(score([25, 25])).toBeLessThan(score([10, 40]));
  });
});

describe("fairness labels", () => {
  it("follows the 5, 10 and 15 minute steps", () => {
    expect(fairnessLabel(0)).toBe("very fair");
    expect(fairnessLabel(4.9)).toBe("very fair");
    expect(fairnessLabel(7)).toBe("fair");
    expect(fairnessLabel(12)).toBe("a bit uneven");
    expect(fairnessLabel(15)).toBe("uneven");
  });
});

describe("getting to a station", () => {
  it("walks short distances and takes a bus for long ones", () => {
    expect(accessMinutes(0)).toBe(0);
    expect(accessMinutes(0.4)).toBeCloseTo((0.4 * 1.3) / 0.08);
    expect(accessMinutes(3)).toBeLessThan((3 * 1.3) / 0.08);
  });

  it("offers the nearest few stations", () => {
    const access = estimateAccess(at("Bishan"), net);
    expect(access).toHaveLength(4);
    expect(net.stations[access[0].station].name).toBe("Bishan");
    expect(access[0].minutes).toBe(0);
  });
});

describe("finding where to meet", () => {
  it("returns 3 areas with both people's minutes", () => {
    const areas = find("Jurong East", "Tampines");
    expect(areas).toHaveLength(3);
    for (const a of areas) expect(a.minutes).toHaveLength(2);
  });

  it("puts a west and east pair somewhere central and fair", () => {
    const [best] = find("Jurong East", "Tampines");
    expect(best.gap).toBeLessThan(10);
    expect(Math.max(...best.minutes)).toBeLessThan(40);
    // Central means roughly between the two, not next to either.
    expect(distanceKm(at("Jurong East"), net.stations[best.station])).toBeGreaterThan(5);
    expect(distanceKm(at("Tampines"), net.stations[best.station])).toBeGreaterThan(5);
  });

  it("is fairer than meeting at either person's station", () => {
    const [best] = find("Woodlands", "Marina Bay");
    const travel = net.minutes[net.stations.findIndex((s) => s.name === "Woodlands")][
      net.stations.findIndex((s) => s.name === "Marina Bay")
    ];
    expect(Math.max(...best.minutes)).toBeLessThan(travel);
  });

  it("keeps the 3 picks apart", () => {
    const areas = find("Punggol", "Clementi");
    for (let i = 0; i < areas.length; i++)
      for (let j = i + 1; j < areas.length; j++)
        expect(distanceKm(net.stations[areas[i].station], net.stations[areas[j].station])).toBeGreaterThanOrEqual(1.2);
  });

  it("meets at the shared station when both start there", () => {
    const [best] = find("Bishan", "Bishan");
    expect(best.name).toBe("Bishan");
    expect(best.minutes).toEqual([0, 0]);
  });

  it("skips LRT-only stations unless asked", () => {
    const areas = find("Sengkang", "Punggol");
    for (const a of areas) expect(net.stations[a.station].kind).toBe("mrt");
  });

  it("works for the far ends of the island", () => {
    const [best] = find("Tuas Link", "Changi Airport");
    expect(best.gap).toBeLessThan(10);
  });

  it("ranks by score, lowest first", () => {
    const perPerson = [net.stations.map((_, i) => i), net.stations.map((_, i) => 2 * i)];
    const areas = rankAreas(perPerson, net, { minSeparationKm: 0 });
    expect(areas.map((a) => a.score)).toEqual([...areas.map((a) => a.score)].sort((x, y) => x - y));
  });
});
