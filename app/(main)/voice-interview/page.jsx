import { auth } from "@clerk/nextjs/server";
import { listResumeVersions } from "@/actions/resume";
import VoiceInterview from "./voice-interview";

export default async function VoicePage() {
  const { userId } = await auth();
  const versions = await listResumeVersions();
  return (
    <div className="mx-auto max-w-4xl px-4 py-5">
      <h1 className="gradient-title mb-6 text-4xl font-bold md:text-5xl">AI Voice Interview</h1>
      <VoiceInterview versions={versions} userId={userId} elevenLabs={Boolean(process.env.ELEVENLABS_API_KEY)} />
    </div>
  );
}
