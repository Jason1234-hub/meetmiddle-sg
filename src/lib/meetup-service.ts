import { getAccess } from "./access";
import { findMeetingAreas, type Fairness } from "./fairness";
import { isInSingapore } from "./geo";
import { getNetwork } from "./network/network";
import { linesForStation } from "./network/stations";
import {
  MEETUP_LIFETIME_HOURS,
  getStore,
  hashKey,
  makePerson,
  newId,
  newKey,
  type Meetup,
  type MeetupStore,
} from "./store/meetups";

export class InputError extends Error {}

export interface StartInput {
  name?: unknown;
  lat: unknown;
  lng: unknown;
}

function readPoint(input: StartInput | undefined, whose: string) {
  const lat = Number(input?.lat);
  const lng = Number(input?.lng);
  if (!isInSingapore({ lat, lng })) throw new InputError(`${whose} start point must be in Singapore.`);
  return makePerson({ name: input?.name, lat, lng });
}

export async function createMeetup(
  body: { host?: StartInput; guest?: StartInput },
  store: MeetupStore = getStore(),
  now = new Date(),
) {
  const host = readPoint(body.host, "Your");
  const guest = body.guest ? readPoint(body.guest, "Your date's") : null;
  const hostKey = newKey();
  const guestKey = guest ? newKey() : null;
  const meetup: Meetup = {
    id: newId(),
    host,
    guest,
    hostKeyHash: hashKey(hostKey),
    guestKeyHash: guestKey ? hashKey(guestKey) : null,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + MEETUP_LIFETIME_HOURS * 3600_000).toISOString(),
  };
  await store.create(meetup);
  return { id: meetup.id, hostKey, guestKey };
}

export async function joinMeetup(id: string, body: StartInput, store: MeetupStore = getStore()) {
  const guest = readPoint(body, "Your");
  const guestKey = newKey();
  const ok = await store.join(id, guest, hashKey(guestKey));
  return ok ? { guestKey } : null;
}

export type Role = "host" | "guest" | "viewer";

export function roleFor(m: Meetup, key: string | null): Role {
  if (!key) return "viewer";
  const h = hashKey(key);
  if (h === m.hostKeyHash) return "host";
  if (m.guestKeyHash && h === m.guestKeyHash) return "guest";
  return "viewer";
}

export interface AreaView {
  stationId: string;
  name: string;
  codes: string[];
  lines: Array<{ id: string; name: string; color: string }>;
  lat: number;
  lng: number;
  hostMinutes: number;
  guestMinutes: number;
  gap: number;
  fairness: Fairness;
}

export interface MeetupView {
  id: string;
  role: Role;
  hostName: string | null;
  guestName: string | null;
  joined: boolean;
  expiresAt: string;
  times?: "onemap" | "estimate";
  areas?: AreaView[];
}

// Results are cached per meetup so polling doesn't repeat OneMap calls.
const resultCache = new Map<string, { areas: AreaView[]; times: "onemap" | "estimate"; at: number }>();

export async function computeAreas(m: Meetup): Promise<{ areas: AreaView[]; times: "onemap" | "estimate" }> {
  const cached = resultCache.get(m.id);
  if (cached) return cached;
  if (!m.guest) throw new Error("Both people are needed.");
  const network = getNetwork();
  const [a, b] = await Promise.all([getAccess(m.host, network), getAccess(m.guest, network)]);
  const areas = findMeetingAreas([a.access, b.access], network).map((area) => {
    const s = network.stations[area.station];
    return {
      stationId: s.id,
      name: s.name,
      codes: s.codes,
      lines: linesForStation(s).map(({ id, name, color }) => ({ id, name, color })),
      lat: s.lat,
      lng: s.lng,
      hostMinutes: Math.round(area.minutes[0]),
      guestMinutes: Math.round(area.minutes[1]),
      gap: Math.round(area.gap),
      fairness: area.fairness,
    };
  });
  // Times come from OneMap only when both the table and both people's routes did.
  const times = network.source === "onemap" && a.source === "onemap" && b.source === "onemap" ? "onemap" : "estimate";
  const result = { areas, times, at: Date.now() } as const;
  resultCache.set(m.id, result);
  if (resultCache.size > 500) resultCache.delete(resultCache.keys().next().value!);
  return result;
}

/** What the browser sees. Start points never leave the server. */
export async function viewMeetup(id: string, key: string | null, store: MeetupStore = getStore()): Promise<MeetupView | null> {
  const m = await store.get(id);
  if (!m) {
    resultCache.delete(id);
    return null;
  }
  const view: MeetupView = {
    id: m.id,
    role: roleFor(m, key),
    hostName: m.host.name,
    guestName: m.guest?.name ?? null,
    joined: Boolean(m.guest),
    expiresAt: m.expiresAt,
  };
  if (m.guest) Object.assign(view, await computeAreas(m));
  return view;
}

export async function deleteMeetup(id: string, key: string | null, store: MeetupStore = getStore()): Promise<boolean> {
  const m = await store.get(id);
  if (!m) return true;
  if (roleFor(m, key) === "viewer") return false;
  await store.delete(id);
  resultCache.delete(id);
  return true;
}
