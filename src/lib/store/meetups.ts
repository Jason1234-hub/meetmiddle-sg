import { createHash, randomBytes } from "node:crypto";
import { coarsen, type LatLng } from "../geo";

/**
 * A meetup holds two start points for a few hours, then it's deleted. Start
 * points are rounded to about 110 m before they're stored, and the API never
 * sends one person's start point to the other.
 */
export const MEETUP_LIFETIME_HOURS = 6;

export interface Person extends LatLng {
  name: string | null;
}

export interface Meetup {
  id: string;
  host: Person;
  guest: Person | null;
  hostKeyHash: string;
  guestKeyHash: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface MeetupStore {
  create(m: Meetup): Promise<void>;
  get(id: string): Promise<Meetup | null>;
  /** Sets the guest only if nobody has joined yet. Returns false if taken. */
  join(id: string, guest: Person, guestKeyHash: string): Promise<boolean>;
  delete(id: string): Promise<void>;
}

export function newId(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  return [...randomBytes(10)].map((b) => alphabet[b % alphabet.length]).join("");
}

export function newKey(): string {
  return randomBytes(18).toString("base64url");
}

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function cleanName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const trimmed = name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 30);
  return trimmed || null;
}

export function makePerson(input: { name?: unknown; lat: number; lng: number }): Person {
  return { name: cleanName(input.name), ...coarsen(input) };
}

export function isExpired(m: Meetup, now = new Date()): boolean {
  return new Date(m.expiresAt).getTime() <= now.getTime();
}

/** In-process store for local development and tests. Lost on restart. */
export class MemoryStore implements MeetupStore {
  private items = new Map<string, Meetup>();
  async create(m: Meetup) {
    this.sweep();
    this.items.set(m.id, structuredClone(m));
  }
  async get(id: string) {
    this.sweep();
    const m = this.items.get(id);
    return m ? structuredClone(m) : null;
  }
  async join(id: string, guest: Person, guestKeyHash: string) {
    const m = this.items.get(id);
    if (!m || m.guest || isExpired(m)) return false;
    m.guest = { ...guest };
    m.guestKeyHash = guestKeyHash;
    return true;
  }
  async delete(id: string) {
    this.items.delete(id);
  }
  private sweep() {
    for (const [id, m] of this.items) if (isExpired(m)) this.items.delete(id);
  }
}

/** Supabase over its REST API, using the service role key on the server only. */
export class SupabaseStore implements MeetupStore {
  constructor(
    private url: string,
    private serviceKey: string,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  private async call(path: string, init: RequestInit = {}) {
    const res = await this.fetchImpl(`${this.url.replace(/\/$/, "")}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        "content-type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) throw new Error(`Supabase ${init.method ?? "GET"} ${path.split("?")[0]} failed: ${res.status}`);
    return res;
  }

  private async sweep() {
    await this.call(`meetups?expires_at=lt.${encodeURIComponent(new Date().toISOString())}`, { method: "DELETE" });
  }

  async create(m: Meetup) {
    await this.sweep();
    await this.call("meetups", { method: "POST", body: JSON.stringify(toRow(m)), headers: { Prefer: "return=minimal" } });
  }

  async get(id: string) {
    const res = await this.call(`meetups?id=eq.${encodeURIComponent(id)}&select=*`);
    const rows = (await res.json()) as Row[];
    if (!rows.length) return null;
    const m = fromRow(rows[0]);
    if (isExpired(m)) {
      await this.delete(id);
      return null;
    }
    return m;
  }

  async join(id: string, guest: Person, guestKeyHash: string) {
    const res = await this.call(
      `meetups?id=eq.${encodeURIComponent(id)}&guest_lat=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}`,
      {
        method: "PATCH",
        body: JSON.stringify({ guest_name: guest.name, guest_lat: guest.lat, guest_lng: guest.lng, guest_key_hash: guestKeyHash }),
        headers: { Prefer: "return=representation" },
      },
    );
    return ((await res.json()) as Row[]).length === 1;
  }

  async delete(id: string) {
    await this.call(`meetups?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  }
}

interface Row {
  id: string;
  host_name: string | null;
  host_lat: number;
  host_lng: number;
  guest_name: string | null;
  guest_lat: number | null;
  guest_lng: number | null;
  host_key_hash: string;
  guest_key_hash: string | null;
  created_at: string;
  expires_at: string;
}

function toRow(m: Meetup): Row {
  return {
    id: m.id,
    host_name: m.host.name,
    host_lat: m.host.lat,
    host_lng: m.host.lng,
    guest_name: m.guest?.name ?? null,
    guest_lat: m.guest?.lat ?? null,
    guest_lng: m.guest?.lng ?? null,
    host_key_hash: m.hostKeyHash,
    guest_key_hash: m.guestKeyHash,
    created_at: m.createdAt,
    expires_at: m.expiresAt,
  };
}

function fromRow(r: Row): Meetup {
  return {
    id: r.id,
    host: { name: r.host_name, lat: r.host_lat, lng: r.host_lng },
    guest: r.guest_lat === null || r.guest_lng === null ? null : { name: r.guest_name, lat: r.guest_lat, lng: r.guest_lng },
    hostKeyHash: r.host_key_hash,
    guestKeyHash: r.guest_key_hash,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  };
}

const globalStore = globalThis as unknown as { __meetupStore?: MeetupStore };

/** Supabase when its keys are set, otherwise memory (kept across hot reloads in dev). */
export function getStore(): MeetupStore {
  if (!globalStore.__meetupStore) {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
    globalStore.__meetupStore =
      SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY ? new SupabaseStore(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) : new MemoryStore();
  }
  return globalStore.__meetupStore;
}

export function storeKind(): "supabase" | "memory" {
  return process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? "supabase" : "memory";
}
