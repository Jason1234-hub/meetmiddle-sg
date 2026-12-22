import { describe, expect, it } from "vitest";
import { estimateTravelTimes } from "@/lib/network/graph";
import { buildNetwork } from "@/lib/network/network";
import { BASE_STATIONS, LINES, isOpen, singaporeDate } from "@/lib/network/stations";

const byName = (net: ReturnType<typeof buildNetwork>, name: string) => net.stations.findIndex((s) => s.name === name);

describe("station data", () => {
  it("has unique ids and codes", () => {
    const ids = BASE_STATIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const codes = BASE_STATIONS.flatMap((s) => s.codes);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("knows every code used by a line", () => {
    const codes = new Set(BASE_STATIONS.flatMap((s) => s.codes));
    for (const line of LINES) for (const seg of line.segments) for (const c of seg) expect(codes.has(c), `${line.id} ${c}`).toBe(true);
  });

  it("puts every station in Singapore", () => {
    for (const s of BASE_STATIONS) {
      expect(s.lat).toBeGreaterThan(1.2);
      expect(s.lat).toBeLessThan(1.48);
      expect(s.lng).toBeGreaterThan(103.6);
      expect(s.lng).toBeLessThan(104.0);
    }
  });

  it("opens the December 2026 stations on the 26th", () => {
    const xilin = BASE_STATIONS.find((s) => s.name === "Xilin")!;
    expect(isOpen(xilin, "2026-12-25")).toBe(false);
    expect(isOpen(xilin, "2026-12-26")).toBe(true);
  });

  it("gives Singapore's date, not UTC's", () => {
    expect(singaporeDate(new Date("2026-12-22T17:00:00Z"))).toBe("2026-12-23");
  });
});

describe("estimated travel times", () => {
  const net = buildNetwork("2026-12-22", { source: "estimate" }, {});

  it("connects every open station to every other", () => {
    net.stations.forEach((a, i) =>
      net.stations.forEach((b, j) => {
        if (isOpen(a, net.date) && isOpen(b, net.date)) expect(Number.isFinite(net.minutes[i][j]), `${a.name} to ${b.name}`).toBe(true);
      }),
    );
  });

  it("is symmetric and zero on the diagonal", () => {
    for (let i = 0; i < net.stations.length; i += 7)
      for (let j = 0; j < net.stations.length; j += 5) {
        if (i === j) expect(net.minutes[i][j]).toBe(0);
        else expect(net.minutes[i][j]).toBeCloseTo(net.minutes[j][i], 6);
      }
  });

  it("lands near real journey times", () => {
    // Rough real times from published journey planners, door to platform.
    const checks: Array<[string, string, number, number]> = [
      ["Jurong East", "City Hall", 22, 34],
      ["Tampines", "City Hall", 22, 34],
      ["Woodlands", "Orchard", 22, 36],
      ["Pasir Ris", "Tuas Link", 60, 90],
      ["Bishan", "Serangoon", 4, 10],
    ];
    for (const [a, b, lo, hi] of checks) {
      const t = net.minutes[byName(net, a)][byName(net, b)];
      expect(t, `${a} to ${b}`).toBeGreaterThanOrEqual(lo);
      expect(t, `${a} to ${b}`).toBeLessThanOrEqual(hi);
    }
  });

  it("leaves stations that aren't open yet out of the network", () => {
    const table = estimateTravelTimes(BASE_STATIONS, "2026-12-22");
    const xilin = BASE_STATIONS.findIndex((s) => s.name === "Xilin");
    const expo = BASE_STATIONS.findIndex((s) => s.name === "Expo");
    expect(table[expo][xilin]).toBe(Infinity);
    const later = estimateTravelTimes(BASE_STATIONS, "2026-12-26");
    expect(Number.isFinite(later[expo][xilin])).toBe(true);
  });
});

describe("OneMap table", () => {
  it("uses OneMap's minutes where present and the estimate elsewhere", () => {
    const ids = BASE_STATIONS.map((s) => s.id);
    const a = ids.indexOf("bishan");
    const b = ids.indexOf("serangoon");
    const minutes = ids.map(() => ids.map(() => null as number | null));
    minutes[a][b] = 11;
    const net = buildNetwork("2026-12-22", { source: "onemap", stationIds: ids, minutes }, {});
    expect(net.source).toBe("onemap");
    expect(net.minutes[a][b]).toBe(11);
    expect(net.minutes[b][a]).toBe(11);
    const c = ids.indexOf("orchard");
    expect(Number.isFinite(net.minutes[a][c])).toBe(true);
  });

  it("applies coordinate overrides", () => {
    const net = buildNetwork("2026-12-22", { source: "estimate" }, { bishan: { lat: 1.35, lng: 103.85 } });
    expect(net.stations.find((s) => s.id === "bishan")!.lat).toBe(1.35);
  });
});
