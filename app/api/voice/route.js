import { auth } from "@clerk/nextjs/server";
import Groq from "groq-sdk";

async function speak(request) {
  const key = process.env.ELEVENLABS_API_KEY;
  const { text } = await request.json();
  if (!key || typeof text !== "string" || !text.trim() || text.length > 500) {
    return new Response(null, { status: 400 });
  }
  const headers = { "xi-api-key": key, "Content-Type": "application/json" };
  const account = await fetch("https://api.elevenlabs.io/v1/user/subscription", {
    headers, cache: "no-store", signal: AbortSignal.timeout(3500),
  });
  if (!account.ok) return new Response(null, { status: 503 });
  const plan = await account.json();
  if (plan.tier !== "free" || !(plan.character_limit - plan.character_count >= text.length)) {
    return new Response(null, { status: 403 });
  }
  const audio = await fetch("https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL", {
    method: "POST", headers, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }),
  });
  if (!audio.ok) return new Response(null, { status: 503 });
  return new Response(audio.body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
}

export async function POST(request) {
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });
  try {
    if (request.headers.get("content-type") === "application/json") return await speak(request);
    const file = (await request.formData()).get("audio");
    if (!(file instanceof File) || !file.type.startsWith("audio/") || !file.size || file.size > 4000000) {
      return Response.json({ error: "Record a shorter answer and try again." }, { status: 400 });
    }
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 30000, maxRetries: 0 });
    const result = await groq.audio.transcriptions.create({
      file, model: "whisper-large-v3-turbo", language: "en", temperature: 0,
    });
    return Response.json({ text: result.text.trim() });
  } catch (error) {
    return Response.json({ error: error.status === 429 ? "Transcription limit reached. Type your answer or try again later." : "Couldn’t transcribe. Record again or type your answer." }, { status: 503 });
  }
}
