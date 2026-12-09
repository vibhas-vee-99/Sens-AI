import Link from "next/link";
import { listResumeVersions } from "@/actions/resume";
import JobPractice from "./job-practice";

export default async function JobPracticePage() {
  const versions = await listResumeVersions();
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link href="/interview" className="text-sm underline">Back to Interview Practice</Link>
      <h1 className="text-4xl font-bold gradient-title">Practice for a job posting</h1>
      <JobPractice versions={versions} />
    </main>
  );
}
