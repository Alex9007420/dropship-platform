import { listVoices } from "@/lib/elevenlabs";

export async function GET() {
  if (!process.env.ELEVENLABS_API_KEY) {
    return Response.json(
      { error: "ELEVENLABS_API_KEY not configured. Add it to your .env file." },
      { status: 503 }
    );
  }

  try {
    const voices = await listVoices();
    return Response.json(voices);
  } catch (err) {
    return Response.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }
}
