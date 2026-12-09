import Link from "next/link";
import { getAssessments } from "@/actions/interview";
import StatsCards from "./_components/stats-cards";
import PerformanceChart from "./_components/performace-chart";
import QuizList from "./_components/quiz-list";

export default async function InterviewPrepPage() {
  const assessments = await getAssessments();

  const serialized = assessments.map(a => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt?.toISOString(),
  }));

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-4xl md:text-6xl font-bold gradient-title">
          Interview Practice
        </h1>
      </div>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/interview/mock" className="rounded-xl border p-5 hover:border-primary focus-visible:outline-primary">
            <h2 className="text-lg font-semibold">Practice with my skills</h2>
            <p className="mt-1 text-sm text-muted-foreground">Use the industry and skills from your profile.</p>
          </Link>
          <Link href="/quiz?mode=new" className="rounded-xl border p-5 hover:border-primary focus-visible:outline-primary">
            <h2 className="text-lg font-semibold">Customize my quiz</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose the language, topic, difficulty, and number of questions.</p>
          </Link>
        </div>
        <StatsCards assessments={serialized} />
        <PerformanceChart assessments={serialized} />
        <QuizList assessments={serialized} />
      </div>
    </div>
  );
}