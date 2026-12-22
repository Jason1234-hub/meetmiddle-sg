import { NextResponse } from "next/server";
import { getNetwork } from "@/lib/network/network";
import { geocode } from "@/lib/providers/geocode";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 100) return NextResponse.json({ results: [] });
  const results = await geocode(q, getNetwork());
  return NextResponse.json({ results });
}
