import { NextResponse } from "next/server";
import { deleteMeetup, viewMeetup } from "@/lib/meetup-service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const view = await viewMeetup(id, req.headers.get("x-meetup-key"));
    if (!view) return NextResponse.json({ error: "This meetup has ended or doesn't exist." }, { status: 404 });
    return NextResponse.json(view, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Couldn't load the meetup." }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const ok = await deleteMeetup(id, req.headers.get("x-meetup-key"));
  return ok ? new NextResponse(null, { status: 204 }) : NextResponse.json({ error: "Only the two of you can end it." }, { status: 403 });
}
