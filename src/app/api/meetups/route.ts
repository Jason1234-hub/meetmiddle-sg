import { NextResponse } from "next/server";
import { InputError, createMeetup } from "@/lib/meetup-service";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    return NextResponse.json(await createMeetup(body), { status: 201 });
  } catch (err) {
    if (err instanceof InputError) return NextResponse.json({ error: err.message }, { status: 400 });
    if (err instanceof SyntaxError) return NextResponse.json({ error: "Send JSON." }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Couldn't create the meetup." }, { status: 500 });
  }
}
