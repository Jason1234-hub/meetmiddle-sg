"use client";

/** Browser helpers: the key that proves you're one of the two people. */
const keyName = (id: string) => `meetmiddle:key:${id}`;
const roleName = (id: string) => `meetmiddle:role:${id}`;

export function saveKey(id: string, key: string, role: "host" | "guest") {
  try {
    localStorage.setItem(keyName(id), key);
    localStorage.setItem(roleName(id), role);
  } catch {
    // Private browsing can block storage; the meetup still works as a viewer.
  }
}

export function loadKey(id: string): string | null {
  try {
    return localStorage.getItem(keyName(id));
  } catch {
    return null;
  }
}

export function forgetKey(id: string) {
  try {
    localStorage.removeItem(keyName(id));
    localStorage.removeItem(roleName(id));
  } catch {}
}

export async function api<T>(path: string, init: RequestInit & { key?: string | null } = {}): Promise<T> {
  const { key, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    headers: { "content-type": "application/json", ...(key ? { "x-meetup-key": key } : {}), ...(headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Something went wrong (${res.status}).`);
  return body as T;
}
