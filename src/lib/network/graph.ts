import { distanceKm } from "../geo";
import { LINES, WALK_LINKS, isOpen, type Station } from "./stations";

/**
 * Rules for the built-in travel-time estimate. They follow the simple model
 * PropertyNet.SG describes (wait, per-stop time, line changes), with ride
 * time scaled by distance so long hops such as Tuas or Changi cost more.
 */
export const ESTIMATE_RULES = {
  /** Minutes to change lines inside one station, walking and waiting. */
  transferMinutes: 5,
  /** Fixed minutes per stop for MRT (doors, braking) plus distance time. */
  mrtStopMinutes: 1.0,
  mrtMinutesPerKm: 1.1,
  lrtStopMinutes: 0.8,
  lrtMinutesPerKm: 2.0,
};

interface Node {
  station: number;
  line: string;
}

interface Edge {
  to: number;
  minutes: number;
}

/**
 * Builds an all-pairs station-to-station table in minutes of riding,
 * excluding the first wait on the platform (the engine adds that).
 * Stations not open on `onDate` are left out of the network; their rows
 * stay at Infinity.
 */
export function estimateTravelTimes(stations: Station[], onDate: string): number[][] {
  const indexByCode = new Map<string, number>();
  const indexByName = new Map<string, number>();
  stations.forEach((s, i) => {
    s.codes.forEach((c) => indexByCode.set(c, i));
    indexByName.set(s.name, i);
  });

  const nodes: Node[] = [];
  const nodeIndex = new Map<string, number>();
  const adj: Edge[][] = [];
  const nodeFor = (station: number, line: string) => {
    const key = `${station}|${line}`;
    let idx = nodeIndex.get(key);
    if (idx === undefined) {
      idx = nodes.length;
      nodes.push({ station, line });
      nodeIndex.set(key, idx);
      adj.push([]);
    }
    return idx;
  };
  const link = (a: number, b: number, minutes: number) => {
    adj[a].push({ to: b, minutes });
    adj[b].push({ to: a, minutes });
  };

  for (const line of LINES) {
    const stop = line.kind === "lrt" ? ESTIMATE_RULES.lrtStopMinutes : ESTIMATE_RULES.mrtStopMinutes;
    const perKm = line.kind === "lrt" ? ESTIMATE_RULES.lrtMinutesPerKm : ESTIMATE_RULES.mrtMinutesPerKm;
    for (const seg of line.segments) {
      for (let i = 0; i + 1 < seg.length; i++) {
        const a = indexByCode.get(seg[i]);
        const b = indexByCode.get(seg[i + 1]);
        if (a === undefined || b === undefined) throw new Error(`Unknown station code in ${line.id}: ${seg[i]}/${seg[i + 1]}`);
        if (!isOpen(stations[a], onDate) || !isOpen(stations[b], onDate)) continue;
        const minutes = stop + distanceKm(stations[a], stations[b]) * perKm;
        link(nodeFor(a, line.id), nodeFor(b, line.id), minutes);
      }
    }
  }

  // Line changes inside an interchange.
  const nodesByStation = new Map<number, number[]>();
  nodes.forEach((n, i) => nodesByStation.set(n.station, [...(nodesByStation.get(n.station) ?? []), i]));
  for (const list of nodesByStation.values()) {
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) link(list[i], list[j], ESTIMATE_RULES.transferMinutes);
  }

  // Walking links between nearby stations.
  for (const [from, to, minutes] of WALK_LINKS) {
    const a = indexByName.get(from);
    const b = indexByName.get(to);
    if (a === undefined || b === undefined) continue;
    for (const na of nodesByStation.get(a) ?? []) for (const nb of nodesByStation.get(b) ?? []) link(na, nb, minutes);
  }

  const table: number[][] = stations.map(() => stations.map(() => Infinity));
  stations.forEach((station, s) => {
    if (!isOpen(station, onDate)) return;
    const dist = dijkstra(adj, nodesByStation.get(s) ?? []);
    table[s][s] = 0;
    nodes.forEach((n, i) => {
      if (dist[i] < table[s][n.station]) table[s][n.station] = dist[i];
    });
  });
  return table;
}

function dijkstra(adj: Edge[][], sources: number[]): number[] {
  const dist = new Array(adj.length).fill(Infinity);
  const heap = new MinHeap();
  for (const s of sources) {
    dist[s] = 0;
    heap.push(0, s);
  }
  while (heap.size > 0) {
    const [d, u] = heap.pop();
    if (d > dist[u]) continue;
    for (const e of adj[u]) {
      const nd = d + e.minutes;
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        heap.push(nd, e.to);
      }
    }
  }
  return dist;
}

class MinHeap {
  private items: Array<[number, number]> = [];
  get size() {
    return this.items.length;
  }
  push(priority: number, value: number) {
    const items = this.items;
    items.push([priority, value]);
    let i = items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (items[p][0] <= items[i][0]) break;
      [items[p], items[i]] = [items[i], items[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const items = this.items;
    const top = items[0];
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < items.length && items[l][0] < items[m][0]) m = l;
        if (r < items.length && items[r][0] < items[m][0]) m = r;
        if (m === i) break;
        [items[m], items[i]] = [items[i], items[m]];
        i = m;
      }
    }
    return top;
  }
}
