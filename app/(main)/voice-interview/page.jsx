import { auth } from "@clerk/nextjs/server";
import { listResumeVersions } from "@/actions/resume";
import Waveform from "./waveform";
import VoiceInterview from "./voice-interview";

export default async function VoicePage() {
  const { userId } = await auth();
  const versions = await listResumeVersions();
  return (
    <div className="mx-auto max-w-6xl px-4 py-3">
      <header className="relative mb-5 overflow-hidden rounded-3xl border border-indigo-300/20 bg-linear-to-r from-[#101626] via-[#162044] to-[#321960] px-6 py-7 text-white md:px-9 md:py-9">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[42%] opacity-25 sm:opacity-100">
          <Waveform />
        </div>
        <h1 className="relative text-3xl font-semibold tracking-tight md:text-5xl">AI Voice Interview</h1>
        <p className="relative mt-3 max-w-sm text-sm text-indigo-100">Up to 40 questions including follow-ups, within your selected time.</p>
      </header>
      <VoiceInterview versions={versions} userId={userId} elevenLabs={Boolean(process.env.ELEVENLABS_API_KEY)} />
    </div>
  );
}
