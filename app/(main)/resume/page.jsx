import { notFound } from "next/navigation";
import { getResume, listResumeVersions } from "@/actions/resume";
import ResumeBuilder from "./_components/resume-builder";

export default async function ResumePage({ searchParams }) {
  const { version } = await searchParams;
  if (version !== undefined && (typeof version !== "string" || !version)) notFound();
  const [resume, versions] = await Promise.all([getResume(version), listResumeVersions()]);
  if (version && !resume) notFound();
  return (
    <div className="container mx-auto py-6">
      <ResumeBuilder key={version ?? "primary"} versionId={version} versions={versions} initialContent={resume?.content} />
    </div>
  );
}
