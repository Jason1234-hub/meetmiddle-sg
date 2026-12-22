import { MeetupScreen } from "@/components/MeetupScreen";

export default async function MeetupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MeetupScreen id={id} />;
}
