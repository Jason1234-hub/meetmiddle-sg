import { NextResponse } from "next/server";
import { InputError, joinMeetup } from "@/lib/meetup-service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const result = await joinMeetup(id, await req.json());
    if (!result) return NextResponse.json({ error: "Someone has already joined, or this meetup has ended." }, { status: 409 });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof InputError) return NextResponse.json({ error: err.message }, { status: 400 });
    if (err instanceof SyntaxError) return NextResponse.json({ error: "Send JSON." }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Couldn't join the meetup." }, { status: 500 });
  }
}
