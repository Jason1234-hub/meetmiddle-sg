import { describe, expect, it } from "vitest";
import { createMeetup, deleteMeetup, joinMeetup, roleFor, viewMeetup } from "@/lib/meetup-service";
import { pickForUs, sortVenues } from "@/lib/pick";
import type { Venue } from "@/lib/providers/places";
import { MemoryStore, SupabaseStore, cleanName, hashKey } from "@/lib/store/meetups";

const venue = (over: Partial<Venue>): Venue => ({
  id: over.name ?? "v",
  name: "v",
  category: "food",
  type: "restaurant",
  lat: 1.3,
  lng: 103.8,
  indoor: true,
  metres: 200,
  mapsUrl: "",
  rating: 4.2,
  ratingCount: 300,
  openNow: true,
  ...over,
});

describe("just pick for us", () => {
  it("never picks a closed place", () => {
    const venues = [venue({ name: "closed", openNow: false }), venue({ name: "open" })];
    for (const r of [0, 0.5, 0.999]) expect(pickForUs(venues, { random: () => r })!.name).toBe("open");
  });

  it("picks indoor places when it's raining", () => {
    const venues = [venue({ name: "park", indoor: false, rating: 5 }), venue({ name: "mall", indoor: true, rating: 3.6 })];
    for (const r of [0, 0.5, 0.999]) expect(pickForUs(venues, { raining: true, random: () => r })!.name).toBe("mall");
  });

  it("favours better-rated places", () => {
    const venues = [venue({ name: "great", rating: 4.8 }), venue({ name: "meh", rating: 3.4 })];
    let great = 0;
    for (let i = 0; i < 100; i++) if (pickForUs(venues, { random: () => i / 100 })!.name === "great") great++;
    expect(great).toBeGreaterThan(80);
  });

  it("returns null when nothing is open", () => {
    expect(pickForUs([venue({ openNow: false })])).toBeNull();
  });

  it("lists indoor places first when it rains", () => {
    const sorted = sortVenues([venue({ name: "park", indoor: false, rating: 5 }), venue({ name: "mall", rating: 4 })], true);
    expect(sorted[0].name).toBe("mall");
  });
});

describe("meetups", () => {
  const A = { name: "Jason", lat: 1.33321, lng: 103.74219 }; // Jurong East
  const B = { name: "Mei", lat: 1.35344, lng: 103.94519 }; // Tampines

  it("creates, joins and shows results without start points", async () => {
    const store = new MemoryStore();
    const { id, hostKey } = await createMeetup({ host: A }, store);
    const waiting = await viewMeetup(id, hostKey, store);
    expect(waiting).toMatchObject({ role: "host", joined: false, hostName: "Jason" });
    expect(waiting!.areas).toBeUndefined();

    const joined = await joinMeetup(id, B, store);
    expect(joined).not.toBeNull();
    const view = await viewMeetup(id, joined!.guestKey, store);
    expect(view!.role).toBe("guest");
    expect(view!.areas).toHaveLength(3);
    const json = JSON.stringify(view);
    // The stored (rounded) start points must not appear anywhere in the answer.
    expect(json).not.toMatch(/1\.333[,}]/);
    expect(json).not.toMatch(/103\.945[,}]/);
    expect(json).not.toMatch(/"(lat|lng)":(1\.333|103\.742|1\.353|103\.945)\b/);
  });

  it("lets only one person join", async () => {
    const store = new MemoryStore();
    const { id } = await createMeetup({ host: A }, store);
    expect(await joinMeetup(id, B, store)).not.toBeNull();
    expect(await joinMeetup(id, B, store)).toBeNull();
  });

  it("rounds stored start points", async () => {
    const store = new MemoryStore();
    const { id } = await createMeetup({ host: A, guest: B }, store);
    const m = await store.get(id);
    expect(m!.host.lat).toBe(1.333);
    expect(m!.guest!.lng).toBe(103.945);
  });

  it("rejects start points outside Singapore", async () => {
    await expect(createMeetup({ host: { lat: 51.5, lng: -0.1 } }, new MemoryStore())).rejects.toThrow(/Singapore/);
  });

  it("expires after its lifetime", async () => {
    const store = new MemoryStore();
    const { id } = await createMeetup({ host: A }, store, new Date(Date.now() - 7 * 3600_000));
    expect(await viewMeetup(id, null, store)).toBeNull();
  });

  it("lets only the two people delete it", async () => {
    const store = new MemoryStore();
    const { id, hostKey } = await createMeetup({ host: A }, store);
    expect(await deleteMeetup(id, "wrong", store)).toBe(false);
    expect(await deleteMeetup(id, hostKey, store)).toBe(true);
    expect(await store.get(id)).toBeNull();
  });

  it("works out who is asking", async () => {
    const store = new MemoryStore();
    const { id, hostKey, guestKey } = await createMeetup({ host: A, guest: B }, store);
    const m = (await store.get(id))!;
    expect(roleFor(m, hostKey)).toBe("host");
    expect(roleFor(m, guestKey)).toBe("guest");
    expect(roleFor(m, null)).toBe("viewer");
    expect(m.hostKeyHash).toBe(hashKey(hostKey));
  });

  it("cleans names", () => {
    expect(cleanName("  <b>Mei</b>  ")).toBe("bMei/b");
    expect(cleanName("")).toBeNull();
    expect(cleanName(42)).toBeNull();
  });
});

describe("Supabase store", () => {
  it("joins with a conditional update so only one guest can win", async () => {
    const calls: Array<{ url: string; method: string }> = [];
    const fakeFetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, method: init.method ?? "GET" });
      return new Response(JSON.stringify([]), { status: 200 });
    }) as unknown as typeof fetch;
    const store = new SupabaseStore("https://x.supabase.co", "key", fakeFetch);
    expect(await store.join("abc", { name: null, lat: 1.3, lng: 103.8 }, "h")).toBe(false);
    expect(calls[0].method).toBe("PATCH");
    expect(calls[0].url).toContain("guest_lat=is.null");
  });
});
